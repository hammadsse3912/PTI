"""Local invoice reader. Loads Qwen3 8B MLX once, then serves localhost.

  PTI_QWEN_MODEL=/path/to/snapshot PTI_QWEN_MODEL_ID=Qwen/Qwen3-8B-MLX-4bit \\
    ~/mlx-env/bin/python services/qwen/app.py
"""

from __future__ import annotations

import os
import threading
from contextlib import asynccontextmanager
from typing import Any

import uvicorn
from fastapi import FastAPI, HTTPException
from pydantic import BaseModel, Field

from json_invoice import parse_json

MODEL = os.environ.get(
    "PTI_QWEN_MODEL",
    os.path.expanduser(
        "~/.cache/huggingface/hub/models--Qwen--Qwen3-8B-MLX-4bit/snapshots/383413e909f3bc5303ce195ebbdf0339c5a1a2a3"
    ),
)
MODEL_ID = os.environ.get("PTI_QWEN_MODEL_ID", "Qwen/Qwen3-8B-MLX-4bit")
PORT = int(os.environ.get("PTI_QWEN_PORT", "8000"))

_infer_lock = threading.Lock()
_model: Any = None
_tokenizer: Any = None


@asynccontextmanager
async def lifespan(_app: FastAPI):
    global _model, _tokenizer
    from mlx_lm import load

    _model, _tokenizer = load(MODEL)
    yield


app = FastAPI(title="PTI Qwen", lifespan=lifespan)


class GenerateInvoiceRequest(BaseModel):
    prompt: str = Field(min_length=1, max_length=8000)
    today: str
    default_currency: str = "USD"
    default_tax_rate: float = 0


def chat_prompt(tokenizer: Any, system: str, user: str) -> str:
    messages = [{"role": "system", "content": system}, {"role": "user", "content": user}]
    try:
        return tokenizer.apply_chat_template(messages, add_generation_prompt=True, enable_thinking=False)
    except TypeError:
        return tokenizer.apply_chat_template(messages, add_generation_prompt=True)


def instructions(body: GenerateInvoiceRequest) -> str:
    return f"""Extract one invoice from the sentence. Reply with a single JSON object and no other text.
Today is {body.today}. The business default currency is {body.default_currency}. The business default tax rate is {body.default_tax_rate}.
Use this shape and no extra keys:
{{
  "clientName": "",
  "issuerName": "",
  "currency": "USD",
  "taxRate": 0,
  "discountRate": 0,
  "discountAmount": 0,
  "shippingAmount": 0,
  "exchangeRate": 0,
  "exchangeCurrency": "",
  "notes": "",
  "issueDate": "{body.today}",
  "dueDate": "{body.today}",
  "warnings": [],
  "items": [{{"description": "", "quantity": 1, "rate": 0, "taxRate": 0}}]
}}
Rules:
- Match the sentence. Leave clientName empty when no person or company is named. Do not invent a client, a price, or a line.
- description is the work only. quantity and rate are separate. rate is the unit price. A credit is a negative rate. A quantity of 0 stays 0.
- Put taxRate on an item only when that item has its own tax. Otherwise leave the item tax at 0 and use the invoice taxRate.
- A percent discount goes in discountRate. A fixed money discount goes in discountAmount. Shipping is shippingAmount, not a line.
- If the sentence gives no due date, set dueDate 30 days after today and say so in warnings.
- If a stated final total conflicts with the lines, keep the lines and describe the conflict in warnings.
- Do not calculate the grand total.
"""


@app.get("/health")
def health() -> dict[str, Any]:
    return {"ok": _model is not None, "modelLoaded": _model is not None, "model": MODEL, "modelId": MODEL_ID}


@app.post("/generate-invoice")
def generate_invoice(body: GenerateInvoiceRequest) -> dict[str, Any]:
    from mlx_lm import generate

    if _model is None or _tokenizer is None:
        raise HTTPException(status_code=503, detail="The model is still loading.")
    prompt = chat_prompt(_tokenizer, instructions(body), body.prompt.strip())
    with _infer_lock:
        text = generate(_model, _tokenizer, prompt=prompt, max_tokens=900, verbose=False)
    try:
        return parse_json(text)
    except (ValueError, TypeError) as error:
        raise HTTPException(status_code=422, detail=str(error)) from error


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=PORT)

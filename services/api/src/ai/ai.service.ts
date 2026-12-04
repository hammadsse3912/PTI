import { HttpService } from "@nestjs/axios"
import { BadGatewayException, GatewayTimeoutException, Injectable } from "@nestjs/common"
import { isAxiosError } from "axios"
import { firstValueFrom } from "rxjs"
import type { InterpretDto } from "../invoice/interpret.dto"
import { validateInvoice } from "./validate-invoice"

@Injectable()
export class AiService {
  private readonly qwenUrl = process.env.PTI_QWEN_URL ?? "http://127.0.0.1:8000"
  private readonly timeout = Number(process.env.PTI_QWEN_TIMEOUT_MS ?? 180_000)

  constructor(private readonly http: HttpService) {}

  async generate(input: InterpretDto) {
    const raw = await this.askModel(input)
    try {
      const checked = validateInvoice(raw, input)
      return { ok: true as const, saved: false as const, ...checked }
    } catch (error) {
      throw new BadGatewayException(error instanceof Error ? error.message : "Qwen returned an unusable invoice.")
    }
  }

  private async askModel(input: InterpretDto) {
    try {
      const response = await firstValueFrom(
        this.http.post(
          `${this.qwenUrl}/generate-invoice`,
          {
            prompt: input.prompt,
            today: input.today,
            default_currency: input.defaultCurrency,
            default_tax_rate: input.defaultTaxRate,
          },
          { timeout: this.timeout },
        ),
      )
      return response.data
    } catch (error) {
      if (isAxiosError(error) && (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT")) {
        throw new GatewayTimeoutException("Qwen took too long to answer.")
      }
      if (error instanceof BadGatewayException || error instanceof GatewayTimeoutException) throw error
      throw new BadGatewayException("The Qwen service is not running on this Mac.")
    }
  }
}

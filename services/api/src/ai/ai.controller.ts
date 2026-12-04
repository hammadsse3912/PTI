import { Body, Controller, Get, Post } from "@nestjs/common"
import { InterpretDto } from "../invoice/interpret.dto"
import { AiService } from "./ai.service"

@Controller()
export class AiController {
  constructor(private readonly ai: AiService) {}

  @Get("health")
  health() {
    return { ok: true }
  }

  @Post("ai/generate-invoice")
  generate(@Body() body: InterpretDto) {
    return this.ai.generate(body)
  }
}

import { Type } from "class-transformer"
import { ArrayMaxSize, IsArray, IsIn, IsNumber, IsOptional, IsString, Max, MaxLength, Min, MinLength } from "class-validator"

export class InterpretDto {
  @IsString()
  @MinLength(1)
  @MaxLength(8000)
  prompt!: string

  @IsString()
  today!: string

  @IsIn(["USD", "EUR"])
  defaultCurrency!: "USD" | "EUR"

  @Type(() => Number)
  @IsNumber()
  @Min(0)
  @Max(100)
  defaultTaxRate!: number

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsString({ each: true })
  knownClients?: string[]
}

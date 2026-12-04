import type { Currency } from "@/lib/types"

export function round2(value: number) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

export function toISODate(date: Date) {
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, "0")
  const day = String(date.getDate()).padStart(2, "0")
  return `${year}-${month}-${day}`
}

export function parseISODate(iso: string) {
  const [year, month, day] = iso.split("-").map(Number)
  return new Date(year, (month || 1) - 1, day || 1)
}

export function todayISO(now = new Date()) {
  return toISODate(now)
}

export function addDays(iso: string, days: number) {
  const date = parseISODate(iso)
  date.setDate(date.getDate() + days)
  return toISODate(date)
}

export function shiftMonth(iso: string, months: number, day: number) {
  const date = parseISODate(iso)
  return toISODate(new Date(date.getFullYear(), date.getMonth() + months, day))
}

export function formatDisplay(iso: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  }).format(parseISODate(iso))
}

export function formatMoney(amount: number, currency: Currency) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
  }).format(round2(amount))
}

export function formatCompact(amount: number, currency: Currency) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(round2(amount))
}

export function formatQty(value: number) {
  return new Intl.NumberFormat("en-US", { maximumFractionDigits: 2 }).format(value)
}

export function parseAmount(raw: string): { amount: number; currency?: Currency } {
  const hasEur = /€|\beuros?\b|\beur\b/i.test(raw)
  const hasUsd = /\$|\bdollars?\b|\busd\b/i.test(raw)
  const currency: Currency | undefined =
    hasEur && !hasUsd ? "EUR" : hasUsd && !hasEur ? "USD" : hasEur ? "EUR" : hasUsd ? "USD" : undefined
  const numeric = raw
    .replace(/[$€]/g, "")
    .replace(/\b(?:usd|eur|dollars?|euros?)\b/gi, "")
    .replace(/,/g, "")
    .trim()
  return { amount: Number(numeric), currency }
}

export function monthKeyFromTimestamp(iso: string) {
  const date = new Date(iso)
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`
}

export function lastMonths(today: string, count: number) {
  const date = parseISODate(today)
  const months: { key: string; label: string }[] = []
  for (let index = count - 1; index >= 0; index -= 1) {
    const month = new Date(date.getFullYear(), date.getMonth() - index, 1)
    months.push({
      key: `${month.getFullYear()}-${String(month.getMonth() + 1).padStart(2, "0")}`,
      label: month.toLocaleDateString("en-US", { month: "short" }),
    })
  }
  return months
}

export function atNoon(iso: string) {
  const date = parseISODate(iso)
  date.setHours(12, 0, 0, 0)
  return date.toISOString()
}

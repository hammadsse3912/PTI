import type { PlanId } from "@/lib/types"

export const PLAN_LIMITS: Record<
  PlanId,
  { invoicesPerMonth: number; businesses: number; analytics: boolean; brand: boolean; generation: boolean }
> = {
  starter: { invoicesPerMonth: 5, businesses: 1, analytics: false, brand: false, generation: false },
  professional: {
    invoicesPerMonth: Number.POSITIVE_INFINITY,
    businesses: 1,
    analytics: true,
    brand: true,
    generation: true,
  },
  business: {
    invoicesPerMonth: Number.POSITIVE_INFINITY,
    businesses: 3,
    analytics: true,
    brand: true,
    generation: true,
  },
}

export const PLAN_CATALOG: {
  id: PlanId
  name: string
  price: string
  cadence: string
  who: string
  points: string[]
}[] = [
  {
    id: "starter",
    name: "Starter",
    price: "Free",
    cadence: "",
    who: "Freelancers and solo founders",
    points: ["Up to 5 invoices a month", "1 business profile", "USD and EUR"],
  },
  {
    id: "professional",
    name: "Professional",
    price: "$15",
    cadence: "/month",
    who: "Growing small businesses",
    points: [
      "Unlimited invoices",
      "Draft an invoice from a sentence",
      "Branded invoice color",
      "Billing analytics",
    ],
  },
  {
    id: "business",
    name: "Business",
    price: "$39",
    cadence: "/month",
    who: "Agencies and multi-client teams",
    points: ["Up to 3 business profiles", "Everything in Professional", "Built for more than one brand"],
  },
]

export const ACCENTS = [
  { id: "pine", name: "Pine", value: "#1c6b4a" },
  { id: "sea", name: "Sea", value: "#1e4d7b" },
  { id: "clay", name: "Clay", value: "#8d3d32" },
  { id: "ink", name: "Ink", value: "#17241e" },
  { id: "brass", name: "Brass", value: "#8a6a2f" },
]

export function planName(plan: PlanId) {
  return PLAN_CATALOG.find((item) => item.id === plan)?.name ?? "Starter"
}

export function planAllows(plan: PlanId, feature: "analytics" | "brand" | "generation") {
  return PLAN_LIMITS[plan][feature]
}

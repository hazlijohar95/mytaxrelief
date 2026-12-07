import type { Break } from "@etr/data"

export const rm = (n: number): string =>
  `RM${n.toLocaleString("en-MY", { maximumFractionDigits: n % 1 === 0 ? 0 : 2, minimumFractionDigits: n % 1 === 0 ? 0 : 2 })}`

/** The most a break can cut from the tax bill in one year: the cap at the top rate, or a rebate's face value. Null when there is no fixed cap. */
export function worthRm(b: Break, topRatePercent: number): number | null {
  if (b.kind === "rebate") return b.rebate_rm
  if (b.cap_rm === null || !(b.kind === "relief" || b.kind === "deduction" || b.kind === "exemption")) return null
  return Math.round((b.cap_rm * topRatePercent) / 100)
}

export function worthLine(b: Break, topRatePercent: number): string | null {
  const w = worthRm(b, topRatePercent)
  if (w === null) return null
  if (b.rebate_rm !== null) return `${rm(w)} off your tax`
  const per = b.cap_basis === "per child" ? " a child" : b.cap_basis === "per parent" ? " a parent" : ""
  return `Up to ${rm(w)}${per} on ${rm(b.cap_rm ?? 0)}, at ${topRatePercent}%`
}

export const deadlineLabel = (b: Break): string =>
  b.deadline === "dec-31" ? "Dec 31" : b.deadline === "filing" ? "When you file" : "See page"

// Pure tax maths shared by the build and the browser. Only types come from @etr/data, so the client bundle stays small.
import type { Break } from "@etr/data"

export type Band = { from_rm: number; to_rm: number | null; rate_percent: number }

/** One entry as the browser sees it: the fields the calculators and filters need. */
export type Entry = {
  slug: string
  name: string
  kind: string
  topic: string
  cap: number | null
  rebate: number | null
  basis: string
  parent: string | null
  group: string | null
  deadline: string
  audience: string[]
  confidence: string
}

export type ClientData = { ya: string; bands: Band[]; selfRelief: number; rebateCeilings: Record<string, number>; entries: Entry[] }

/** Tax on chargeable income, in RM, before rebates. */
export function taxOn(bands: Band[], chargeable: number): number {
  let tax = 0
  for (const b of bands) {
    if (chargeable <= b.from_rm) break
    const top = b.to_rm === null ? chargeable : Math.min(chargeable, b.to_rm)
    tax += ((top - b.from_rm) * b.rate_percent) / 100
  }
  return Math.round(tax * 100) / 100
}

/** The rate on the next ringgit of chargeable income. */
export function marginalRate(bands: Band[], chargeable: number): number {
  let rate = bands[0]?.rate_percent ?? 0
  for (const b of bands) if (chargeable > b.from_rm) rate = b.rate_percent
  return rate
}

/** What taking `amount` off chargeable income saves, counting every band it crosses. */
export function saving(bands: Band[], chargeable: number, amount: number): number {
  return Math.round((taxOn(bands, chargeable) - taxOn(bands, Math.max(0, chargeable - amount))) * 100) / 100
}

/** Chargeable income for a yearly income, after the automatic self relief only. */
export const baseChargeable = (income: number, selfRelief: number): number => Math.max(0, income - selfRelief)

/** Counts multiply caps given per child or per parent. */
export const multiplies = (basis: string): boolean => basis === "per child" || basis === "per parent"

export type Pick = { amount: number; count: number }

export type PlanLine = { slug: string; name: string; kind: string; asked: number; allowed: number; note: string | null }

export type Plan = {
  income: number
  lines: PlanLine[]
  reliefs: number
  chargeableBefore: number
  chargeable: number
  taxBefore: number
  taxGross: number
  rebates: number
  tax: number
  saved: number
  marginal: number
  /** Entries in the plan that do not change this sum (rules, exemptions, incentives, business deductions). */
  outside: string[]
}

/**
 * The tax bill with the reliefs and rebates a person has picked. Caps are applied per entry, then inside a parent's
 * limit (parent first, then its sub-limits in order) and inside a shared limit, so no ringgit is counted twice.
 */
export function plan(data: ClientData, income: number, picks: Record<string, Pick>): Plan {
  const bySlug = new Map(data.entries.map((e) => [e.slug, e]))
  const lines: PlanLine[] = []
  const outside: string[] = []
  const usedParent = new Map<string, number>()
  const usedGroup = new Map<string, number>()
  const groupCap = new Map<string, number>()
  const parents = new Set<string>()
  for (const e of data.entries) {
    if (e.group && e.cap !== null) groupCap.set(e.group, Math.max(groupCap.get(e.group) ?? 0, e.cap))
    if (e.parent) parents.add(e.parent)
  }

  // Parents before their sub-limits, so a parent's own spending takes its limit first.
  const slugs = Object.keys(picks).filter((s) => bySlug.has(s) && s !== "self-relief")
  slugs.sort((a, b) => Number(bySlug.get(a)!.parent !== null) - Number(bySlug.get(b)!.parent !== null))

  let reliefs = data.selfRelief
  let rebates = 0
  const rebateLines: { entry: Entry; asked: number }[] = []

  for (const slug of slugs) {
    const e = bySlug.get(slug)!
    const pick = picks[slug]!
    const asked = Math.max(0, pick.amount || 0)
    if (e.kind === "rebate") {
      rebateLines.push({ entry: e, asked })
      continue
    }
    if (e.kind !== "relief") {
      outside.push(slug)
      continue
    }
    const count = multiplies(e.basis) ? Math.max(1, Math.floor(pick.count || 1)) : 1
    let allowed = e.cap === null ? asked : Math.min(asked, e.cap * count)
    let note: string | null = allowed < asked ? `Capped at the RM${(e.cap ?? 0) * count} limit` : null

    const rootSlug = e.parent ?? slug
    const root = bySlug.get(rootSlug)
    if (root && root.cap !== null && (e.parent !== null || parents.has(slug))) {
      const rootCount = e.parent === null ? count : 1
      const room = Math.max(0, root.cap * rootCount - (usedParent.get(rootSlug) ?? 0))
      if (allowed > room) {
        allowed = room
        note = room === 0 ? `Nothing counted: this sits inside the ${root.name} limit, which is already full` : `Only RM${room} left inside the ${root.name} limit`
      }
      usedParent.set(rootSlug, (usedParent.get(rootSlug) ?? 0) + allowed)
    }
    if (e.group) {
      const room = Math.max(0, (groupCap.get(e.group) ?? Infinity) - (usedGroup.get(e.group) ?? 0))
      if (allowed > room) {
        allowed = room
        note = room === 0 ? "Nothing counted: the limit this shares is already full" : `Only RM${room} left in the shared limit`
      }
      usedGroup.set(e.group, (usedGroup.get(e.group) ?? 0) + allowed)
    }
    reliefs += allowed
    lines.push({ slug, name: e.name, kind: e.kind, asked, allowed, note })
  }

  const chargeableBefore = baseChargeable(income, data.selfRelief)
  const chargeable = Math.max(0, income - reliefs)
  const taxBefore = taxOn(data.bands, chargeableBefore)
  const taxGross = taxOn(data.bands, chargeable)

  let left = taxGross
  for (const { entry, asked } of rebateLines) {
    const ceiling = data.rebateCeilings[entry.slug]
    let allowed = Math.min(asked, entry.rebate ?? asked, left)
    let note: string | null = allowed < asked ? (left < asked ? "A rebate cannot take tax below zero" : `Capped at RM${entry.rebate}`) : null
    if (ceiling !== undefined && chargeable > ceiling) {
      allowed = 0
      note = `Only when chargeable income is RM${ceiling.toLocaleString("en-MY")} or less`
    }
    left -= allowed
    rebates += allowed
    lines.push({ slug: entry.slug, name: entry.name, kind: entry.kind, asked, allowed, note })
  }

  const tax = Math.max(0, Math.round((taxGross - rebates) * 100) / 100)
  return {
    income,
    lines,
    reliefs,
    chargeableBefore,
    chargeable,
    taxBefore,
    taxGross,
    rebates,
    tax,
    saved: Math.round((taxBefore - tax) * 100) / 100,
    marginal: marginalRate(data.bands, chargeable),
    outside,
  }
}

/** The slim data the browser script reads: one record per entry, plus the bands and rebate ceilings. */
export function toClientData(
  breaks: readonly Break[],
  bands: Band[],
  ya: string,
  selfRelief: number,
  rebateCeilings: Record<string, number>,
): ClientData {
  return {
    ya,
    bands,
    selfRelief,
    rebateCeilings,
    entries: breaks.map((b) => ({
      slug: b.slug,
      name: b.name_en,
      kind: b.kind,
      topic: b.topic,
      cap: b.cap_rm,
      rebate: b.rebate_rm,
      basis: b.cap_basis,
      parent: b.sub_limit_of,
      group: b.shares_limit_with,
      deadline: b.deadline,
      audience: b.audience,
      confidence: b.confidence,
    })),
  }
}

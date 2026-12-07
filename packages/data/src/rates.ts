import { readFileSync } from "node:fs"
import { join } from "node:path"
import { z } from "zod"
import { Source } from "./schema.ts"

export const Band = z.object({
  from_rm: z.number().nonnegative(),
  to_rm: z.number().positive().nullable(),
  rate_percent: z.number().min(0).max(100),
})

export const Rates = z
  .object({
    ya: z.string().min(1),
    bands: z.array(Band).min(2),
    sources: z.array(Source).min(1),
  })
  .superRefine((r, ctx) => {
    r.bands.forEach((b, i) => {
      const prev = r.bands[i - 1]
      if (i === 0 && b.from_rm !== 0) ctx.addIssue({ code: "custom", message: "first band must start at RM0" })
      if (prev && prev.to_rm !== b.from_rm) ctx.addIssue({ code: "custom", message: `band ${i} does not start where band ${i - 1} ends` })
      if (prev && b.rate_percent < prev.rate_percent) ctx.addIssue({ code: "custom", message: `band ${i} rate is lower than band ${i - 1}` })
      if (i < r.bands.length - 1 && b.to_rm === null) ctx.addIssue({ code: "custom", message: `only the last band can be open-ended` })
    })
    if (r.bands.at(-1)?.to_rm !== null) ctx.addIssue({ code: "custom", message: "last band must be open-ended" })
  })
export type Rates = z.infer<typeof Rates>

export const RATES_FILE = join(import.meta.dir, "..", "rates.json")

export function loadRates(file: string = RATES_FILE): Rates {
  return Rates.parse(JSON.parse(readFileSync(file, "utf8")))
}

export function topRate(rates: Rates): number {
  const last = rates.bands.at(-1)
  if (!last) throw new Error("rates has no bands")
  return last.rate_percent
}

/** Tax on chargeable income, in RM, before rebates. */
export function taxOn(rates: Rates, chargeable: number): number {
  let tax = 0
  for (const b of rates.bands) {
    if (chargeable <= b.from_rm) break
    const top = b.to_rm === null ? chargeable : Math.min(chargeable, b.to_rm)
    tax += ((top - b.from_rm) * b.rate_percent) / 100
  }
  return Math.round(tax * 100) / 100
}

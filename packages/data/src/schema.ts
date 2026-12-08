import { z } from "zod"

export const Topic = z.enum([
  "employee",
  "family",
  "health",
  "education",
  "savings-retirement",
  "home",
  "lifestyle",
  "giving-religion",
  "self-employed",
  "investing",
  "rebate",
  "exemption",
  "filing",
])
export type Topic = z.infer<typeof Topic>

export const Kind = z.enum(["relief", "rebate", "deduction", "exemption", "incentive", "rule"])
export type Kind = z.infer<typeof Kind>

export const CapBasis = z.enum([
  "per individual",
  "per child",
  "per couple",
  "per parent",
  "percent-of-aggregate-income",
  "none",
])

export const Deadline = z.enum(["dec-31", "filing", "other"])
export type Deadline = z.infer<typeof Deadline>

export const Confidence = z.enum(["high", "medium", "low"])

/** Who an entry is for, used for the "who you are" filter. "everyone" means any resident individual. */
export const Audience = z.enum([
  "everyone",
  "employee",
  "self-employed",
  "married",
  "parent",
  "carer",
  "disabled",
  "student",
  "senior",
  "homeowner",
  "landlord",
  "investor",
  "muslim",
  "donor",
])
export type Audience = z.infer<typeof Audience>

const Url = z.url({ protocol: /^https?$/ })

export const Source = z.object({
  url: Url,
  title: z.string().min(1),
  quote: z.string().min(1),
  accessed: z.iso.date(),
})

export const Break = z.object({
  slug: z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/),
  name_en: z.string().min(1),
  name_ms: z.string().min(1),
  summary: z.string().min(1),
  topic: Topic,
  kind: Kind,
  audience: z.array(Audience).min(1),
  cap_rm: z.number().nonnegative().nullable(),
  cap_basis: CapBasis,
  rebate_rm: z.number().nonnegative().nullable(),
  shares_limit_with: z.string().nullable(),
  sub_limit_of: z.string().nullable(),
  deadline: Deadline,
  deadline_note: z.string(),
  who: z.string().min(1),
  law: z.object({ ref: z.string().min(1), url: Url.nullable() }),
  sources: z.array(Source).min(1),
  steps: z.array(z.string().min(1)).min(1),
  need: z.array(z.string().min(1)),
  watch_out: z.array(z.string().min(1)),
  efiling_field: z.string().nullable(),
  ya2027: z.string().nullable(),
  confidence: Confidence,
  open_questions: z.array(z.string()),
})
export type Break = z.infer<typeof Break>

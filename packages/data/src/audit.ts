import type { Break } from "./schema.ts"

export type Finding = { slug: string; level: "error" | "warn"; message: string }

/** High confidence means nothing is left open. */
const STRICT = true

/** The ways a source can write an RM amount: 2500, 2,500, 2 500, RM2.5k is not accepted. */
function spellings(n: number): string[] {
  const plain = String(n)
  const comma = n.toLocaleString("en-US")
  const out = new Set([plain, comma, comma.replace(/,/g, " "), comma.replace(/,/g, ".")])
  if (n >= 1000 && n % 1000 === 0) {
    const k = n / 1000
    out.add(`${k} thousand`)
    out.add(`${k},000`)
  }
  if (n >= 1_000_000 && n % 1_000_000 === 0) out.add(`${n / 1_000_000} million`)
  return [...out]
}

const ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve", "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]

/** English words for 1–999, the way Malaysian statutes write them ("one hundred and fifty"). */
function under1000(n: number): string[] {
  const h = Math.floor(n / 100)
  const r = n % 100
  const rest = r < 20 ? ONES[r]! : `${TENS[Math.floor(r / 10)]}${r % 10 ? ` ${ONES[r % 10]}` : ""}`
  if (!h) return [rest]
  if (!r) return [`${ONES[h]} hundred`]
  return [`${ONES[h]} hundred and ${rest}`, `${ONES[h]} hundred ${rest}`]
}

/** Statutes write ringgit amounts in words: "fifty thousand", "two thousand five hundred", "one million". */
export function inWords(n: number): string[] {
  if (!Number.isInteger(n) || n <= 0 || n >= 1_000_000_000) return []
  if (n < 1000) return under1000(n)
  if (n % 1_000_000 === 0) return under1000(n / 1_000_000).map((w) => `${w} million`)
  if (n < 1_000_000) {
    const heads = under1000(Math.floor(n / 1000)).map((w) => `${w} thousand`)
    const tail = n % 1000
    return tail ? heads.flatMap((h) => under1000(tail).map((t) => `${h} ${t}`)) : heads
  }
  return []
}

export function quoted(n: number, quotes: string[]): boolean {
  const hay = quotes.map((q) => q.toLowerCase().replace(/\u00a0/g, " ").replace(/\s+/g, " "))
  const forms = [...spellings(n), ...inWords(n)].map((s) => s.toLowerCase())
  return hay.some((h) =>
    forms.some((f) => {
      const i = h.indexOf(f)
      if (i < 0) return false
      // Reject a match inside a longer number, e.g. 2,500 inside 12,500.
      const before = h[i - 1] ?? " "
      const after = h[i + f.length] ?? " "
      return !/[\d,.]/.test(before) && !/\d/.test(after) && !(after === "," && /\d/.test(h[i + f.length + 1] ?? ""))
    }),
  )
}

/** Checks a dataset against its own sources. Errors mean a figure is not backed by any quote. */
export function audit(breaks: Break[]): Finding[] {
  const findings: Finding[] = []
  for (const b of breaks) {
    const quotes = b.sources.map((s) => s.quote)
    if (b.cap_rm !== null && !quoted(b.cap_rm, quotes))
      findings.push({ slug: b.slug, level: "error", message: `cap RM${b.cap_rm} does not appear in any source quote` })
    if (b.rebate_rm !== null && !quoted(b.rebate_rm, quotes))
      findings.push({ slug: b.slug, level: "error", message: `rebate RM${b.rebate_rm} does not appear in any source quote` })
    const primary = b.sources.filter((s) => /(^|\.)(hasil|mof|agc|kwsp|perkeso|ptptn|ppa|treasury|parlimen|sc|bnm)\.gov\.my$|(^|\.)(kwsp|ptptn|ppa)\.(gov\.)?my$|lom\.agc\.gov\.my$/.test(new URL(s.url).hostname))
    if (primary.length === 0) findings.push({ slug: b.slug, level: "warn", message: "no primary (.gov.my) source" })
    if (b.confidence === "high" && b.open_questions.length > 0)
      findings.push({ slug: b.slug, level: STRICT ? "error" : "warn", message: `confidence is high but ${b.open_questions.length} open question(s) remain` })
    // A rebate with no figure is uncapped (zakat comes off tax ringgit for ringgit); its summary must say so.
    if (b.kind === "rebate" && b.rebate_rm === null && b.cap_rm === null && !/ringgit for ringgit|up to the tax/i.test(b.summary))
      findings.push({ slug: b.slug, level: "warn", message: "a rebate with no figure must say in its summary how much it takes off" })
    if (b.audience.includes("everyone") && b.audience.length > 1)
      findings.push({ slug: b.slug, level: "warn", message: `audience "everyone" plus others; drop "everyone" or the rest` })
    if (b.confidence !== "high" && b.open_questions.length === 0)
      findings.push({ slug: b.slug, level: "warn", message: `confidence is ${b.confidence} but no open question says why` })
    if (b.deadline === "dec-31" && !/2026|31 dec|december|basis (year|period)|calendar year|in the year|that year|same year/i.test(b.deadline_note))
      findings.push({ slug: b.slug, level: "warn", message: "Dec 31 deadline note does not say which year" })
  }
  return findings
}

import type { Break, Rates } from "@etr/data"
import { SITE, TOPICS } from "./site.ts"
import { deadlineLabel, rm, worthLine } from "./worth.ts"

const md = (s: string): string => s.replace(/([\\`*_[\]<>])/g, "\\$1")

export function breakMarkdown(b: Break, top: number, updated: string, bySlug: Map<string, Break>): string {
  const worth = worthLine(b, top)
  const lines: string[] = [`# ${md(b.name_en)}, ${SITE.ya}`, "", `${md(b.name_ms)}`, "", md(b.summary), ""]

  const facts: string[] = []
  if (worth) facts.push(`- Worth: ${worth}, before any other relief.`)
  if (b.cap_rm !== null) facts.push(`- Limit: ${rm(b.cap_rm)}${b.cap_basis === "none" ? "" : ` ${b.cap_basis}`}`)
  if (b.sub_limit_of) {
    const parent = bySlug.get(b.sub_limit_of)
    if (parent) facts.push(`- Inside the limit of: ${md(parent.name_en)} (${SITE.url}/${parent.slug}.md). It does not add to it.`)
  }
  if (b.shares_limit_with) {
    const others = [...bySlug.values()].filter((o) => o.shares_limit_with === b.shares_limit_with && o.slug !== b.slug)
    if (others.length) facts.push(`- Shares one limit with: ${others.map((o) => `${md(o.name_en)} (${SITE.url}/${o.slug}.md)`).join(", ")}. Count them once.`)
  }
  facts.push(`- Deadline: ${deadlineLabel(b)}${b.deadline_note ? `. ${md(b.deadline_note)}` : ""}`)
  facts.push(`- Who: ${md(b.who)}`)
  facts.push(`- Kind: ${b.kind}`)
  facts.push(`- For: ${b.audience.join(", ")}`)
  facts.push(`- Law: ${md(b.law.ref)}${b.law.url ? ` (${b.law.url})` : ""}`)
  if (b.efiling_field) facts.push(`- On the form: ${md(b.efiling_field)}`)
  if (b.ya2027) facts.push(`- In YA 2027: ${md(b.ya2027)}`)
  facts.push(`- Confidence: ${b.confidence}`)
  facts.push(`- Updated: ${updated}`)
  lines.push(...facts, "")

  lines.push("## How to do it", "", ...b.steps.map((s, i) => `${i + 1}. ${md(s)}`), "")
  if (b.need.length) lines.push("## What you need", "", ...b.need.map((s) => `- ${md(s)}`), "")
  if (b.watch_out.length) lines.push("## Watch out for", "", ...b.watch_out.map((s) => `- ${md(s)}`), "")
  if (b.open_questions.length)
    lines.push(b.confidence === "high" ? "## Open questions" : "## Not yet confirmed", "", ...b.open_questions.map((s) => `- ${md(s)}`), "")
  lines.push("## Sources", "", ...b.sources.map((s) => `- ${md(s.title)}: ${s.url} (read ${s.accessed}). "${md(s.quote)}"`), "")
  lines.push(`Information, not advice. ${SITE.url}/${b.slug}`, "")
  return lines.join("\n")
}

export function listMarkdown(breaks: Break[], rates: Rates, top: number, updated: string): string {
  const dec31 = breaks.filter((b) => b.deadline === "dec-31").length
  const out: string[] = [
    `# Every Malaysian tax relief, ${SITE.ya}`,
    "",
    `From ${SITE.url}, updated ${updated}. ${breaks.length} entries for resident individuals: reliefs, rebates, deductions, tax-free income and the rules that change your bill. ${dec31} close on 31 December ${SITE.incomeYear}. Each shows what it can save at the top rate of ${top}%, its deadline and the section of the Income Tax Act 1967 it comes from. Each line links to the entry's own page in Markdown, with steps, what you need and what to watch out for. Information, not advice. Free to use with a link back (${SITE.license}).`,
    "",
    SITE.filingNote,
    "",
    "Reliefs come off chargeable income, so what a relief saves you is its amount times your top rate. Rebates come off the tax itself. Entries marked as inside another's limit, or sharing one, must be counted once.",
    "",
    `## Tax rates, ${rates.ya}`,
    "",
    "| Chargeable income | Rate |",
    "| --- | --- |",
    ...rates.bands.map((b) => `| ${rm(b.from_rm)}${b.to_rm === null ? " and above" : ` to ${rm(b.to_rm)}`} | ${b.rate_percent}% |`),
    "",
  ]
  for (const t of TOPICS) {
    const items = breaks.filter((b) => b.topic === t.id)
    if (!items.length) continue
    out.push(`## ${t.en}`, "")
    for (const b of items) {
      const worth = worthLine(b, top)
      const bits = [`- **${md(b.name_en)}** (${md(b.law.ref)}): ${md(b.summary)}`]
      if (worth) bits.push(`${worth}.`)
      const parent = b.sub_limit_of ? breaks.find((p) => p.slug === b.sub_limit_of) : undefined
      if (parent) bits.push(`Inside the ${md(parent.name_en)} limit.`)
      bits.push(`Deadline: ${deadlineLabel(b)}.`)
      bits.push(`${SITE.url}/${b.slug}.md`)
      out.push(bits.join(" "))
    }
    out.push("")
  }
  return out.join("\n")
}

export function llmsTxt(breaks: Break[]): string {
  const out = [
    `# ${SITE.name}`,
    "",
    `> Every Malaysian income tax relief, rebate and exemption for ${SITE.ya} in one list, each with its limit, deadline, the law it comes from and LHDN sources. Information, not advice.`,
    "",
    `Every page has a Markdown twin at the same address plus .md. The whole list is ${SITE.url}/breaks.md and the data is ${SITE.url}/breaks.json (${SITE.license}).`,
    "",
    "## The list",
    "",
    `- [Every entry as Markdown](${SITE.url}/breaks.md)`,
    `- [The data as JSON](${SITE.url}/breaks.json)`,
    `- [For your agent: the prompt](${SITE.url}/agent.md)`,
    "",
  ]
  for (const t of TOPICS) {
    const items = breaks.filter((b) => b.topic === t.id)
    if (!items.length) continue
    out.push(`## ${t.en}`, "", ...items.map((b) => `- [${md(b.name_en)}](${SITE.url}/${b.slug}.md): ${md(b.summary)}`), "")
  }
  return out.join("\n")
}

export const AGENT_PROMPT = `Read ${SITE.url}/breaks.md, the list of every Malaysian income tax relief, rebate and exemption for ${SITE.ya}. I'll attach last year's Form BE or B (or my EA form and receipts); if they aren't attached, ask me for them, or for the figures you need, before you start. Tell me which entries apply to me, what each is worth at my own top tax rate, and which close on 31 December. For each one that fits, open its page (the .md link on its line) and use its steps, what you need and what to watch out for to tell me exactly what to do and by when. Never count two that share a limit twice, and say what you would need to know to be sure.`

export function agentMarkdown(): string {
  return [
    `# For your agent`,
    "",
    "Paste this into Claude, ChatGPT or any assistant that can read web pages, with your last return attached.",
    "",
    "```",
    AGENT_PROMPT,
    "```",
    "",
    "Files:",
    "",
    `- ${SITE.url}/breaks.md: the whole list`,
    `- ${SITE.url}/breaks.json: the data`,
    `- ${SITE.url}/llms.txt: the index`,
    "",
  ].join("\n")
}

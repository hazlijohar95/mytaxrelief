import { expect, test } from "bun:test"
import { loadRates } from "@etr/data"
import { type ClientData, type Entry, marginalRate, plan, saving, taxOn } from "../src/tax.ts"

const bands = loadRates().bands

const entry = (over: Partial<Entry>): Entry => ({
  slug: "x",
  name: "X",
  kind: "relief",
  topic: "lifestyle",
  cap: 1000,
  rebate: null,
  basis: "per individual",
  parent: null,
  group: null,
  deadline: "dec-31",
  audience: ["everyone"],
  confidence: "high",
  ...over,
})

const data = (entries: Entry[], rebateCeilings: Record<string, number> = {}): ClientData => ({ ya: "YA 2026", bands, selfRelief: 9000, rebateCeilings, entries })

test("tax follows the bands", () => {
  expect(taxOn(bands, 5000)).toBe(0)
  expect(taxOn(bands, 20000)).toBe(150)
  expect(taxOn(bands, 50000)).toBe(1500)
  expect(taxOn(bands, 100000)).toBe(9400)
  expect(marginalRate(bands, 100000)).toBe(19)
  expect(marginalRate(bands, 100001)).toBe(25)
})

test("a saving counts every band it crosses", () => {
  // RM2,000 off RM51,000: RM1,000 at 11% and RM1,000 at 6%.
  expect(saving(bands, 51000, 2000)).toBe(170)
  expect(saving(bands, 3000, 2000)).toBe(0)
})

test("a plan caps each entry, then the parent's limit, counting each ringgit once", () => {
  const d = data([
    entry({ slug: "parent", name: "Medical", cap: 10000 }),
    entry({ slug: "child-a", name: "Dental", cap: 1000, parent: "parent" }),
    entry({ slug: "child-b", name: "Exam", cap: 1000, parent: "parent" }),
  ])
  const p = plan(d, 100000, { "child-a": { amount: 5000, count: 1 }, parent: { amount: 9500, count: 1 }, "child-b": { amount: 800, count: 1 } })
  const by = Object.fromEntries(p.lines.map((l) => [l.slug, l.allowed]))
  expect(by.parent).toBe(9500)
  expect(by["child-a"]).toBe(500)
  expect(by["child-b"]).toBe(0)
  expect(p.reliefs).toBe(9000 + 10000)
  expect(p.chargeable).toBe(81000)
  expect(p.saved).toBe(Math.round((taxOn(bands, 91000) - taxOn(bands, 81000)) * 100) / 100)
})

test("per-child caps multiply by the count", () => {
  const d = data([entry({ slug: "kid", cap: 2000, basis: "per child" })])
  expect(plan(d, 100000, { kid: { amount: 10000, count: 3 } }).lines[0]?.allowed).toBe(6000)
})

test("a shared limit is counted once across its members", () => {
  const d = data([entry({ slug: "a", cap: 3000, group: "g" }), entry({ slug: "b", cap: 3000, group: "g" })])
  const p = plan(d, 100000, { a: { amount: 2000, count: 1 }, b: { amount: 2000, count: 1 } })
  expect(p.reliefs - 9000).toBe(3000)
})

test("a rebate stops at its ceiling and never takes tax below zero", () => {
  const d = data([entry({ slug: "r", kind: "rebate", cap: null, rebate: 400 })], { r: 35000 })
  expect(plan(d, 40000, { r: { amount: 400, count: 1 } }).tax).toBe(Math.max(0, taxOn(bands, 31000) - 400))
  expect(plan(d, 100000, { r: { amount: 400, count: 1 } }).rebates).toBe(0)
  expect(plan(d, 20000, { r: { amount: 400, count: 1 } }).tax).toBe(0)
})

test("rules and exemptions sit outside the sum", () => {
  const d = data([entry({ slug: "rule", kind: "rule", cap: null })])
  const p = plan(d, 50000, { rule: { amount: 0, count: 1 } })
  expect(p.outside).toEqual(["rule"])
  expect(p.saved).toBe(0)
})

test("the published data: RM400 rebate stops above RM35,000 chargeable income, and shared limits hold", async () => {
  const { loadBreaks } = await import("@etr/data")
  const { REBATE_CEILINGS } = await import("../src/site.ts")
  const { toClientData } = await import("../src/tax.ts")
  const d = toClientData(loadBreaks(), bands, "YA 2026", 9000, REBATE_CEILINGS)
  const picks = { "individual-rebate-400": { amount: 400, count: 1 }, "epf-contributions": { amount: 4000, count: 1 } }
  // 40,000 − 9,000 − 4,000 = 27,000 chargeable: under the ceiling, but the tax is only RM360, and a rebate
  // cannot take tax below zero.
  const low = plan(d, 40000, picks)
  expect(low.chargeable).toBe(27000)
  expect(low.taxGross).toBe(360)
  expect(low.rebates).toBe(360)
  expect(low.tax).toBe(0)
  // 46,000 − 13,000 = 33,000: tax RM540, the full RM400 off.
  expect(plan(d, 46000, picks).rebates).toBe(400)
  // 50,000 − 13,000 = 37,000: over it, so no rebate.
  expect(plan(d, 50000, picks).rebates).toBe(0)
  // Life insurance and EPF together never pass RM7,000.
  const life = plan(d, 100000, { "epf-contributions": { amount: 4000, count: 1 }, "life-insurance-takaful": { amount: 3000, count: 1 }, "life-insurance-epf": { amount: 7000, count: 1 } })
  expect(life.reliefs - 9000).toBe(7000) // reliefs include the automatic RM9,000 self relief
  // Lifestyle parts share RM2,500.
  const ls = plan(d, 100000, { "lifestyle-computer-smartphone-tablet": { amount: 2500, count: 1 }, "lifestyle-internet-subscription": { amount: 2500, count: 1 } })
  expect(ls.reliefs - 9000).toBe(2500)
})

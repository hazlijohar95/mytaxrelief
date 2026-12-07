import { describe, expect, test } from "bun:test"
import { Rates, taxOn, topRate } from "../src/index.ts"

const src = [{ url: "https://www.hasil.gov.my/", title: "t", quote: "q", accessed: "2026-12-07" }]

const sample = Rates.parse({
  ya: "test",
  bands: [
    { from_rm: 0, to_rm: 5000, rate_percent: 0 },
    { from_rm: 5000, to_rm: 20000, rate_percent: 1 },
    { from_rm: 20000, to_rm: null, rate_percent: 10 },
  ],
  sources: src,
})

describe("taxOn", () => {
  test("zero and inside the first band", () => {
    expect(taxOn(sample, 0)).toBe(0)
    expect(taxOn(sample, 5000)).toBe(0)
  })
  test("across bands", () => {
    expect(taxOn(sample, 20000)).toBe(150)
    expect(taxOn(sample, 30000)).toBe(1150)
  })
  test("top rate", () => {
    expect(topRate(sample)).toBe(10)
  })
})

describe("Rates validation", () => {
  test("rejects gaps, falling rates and a closed last band", () => {
    const bad = Rates.safeParse({
      ya: "x",
      bands: [
        { from_rm: 0, to_rm: 5000, rate_percent: 5 },
        { from_rm: 6000, to_rm: 9000, rate_percent: 1 },
      ],
      sources: src,
    })
    expect(bad.success).toBe(false)
    const msgs = bad.success ? [] : bad.error.issues.map((i) => i.message)
    expect(msgs).toContain("band 1 does not start where band 0 ends")
    expect(msgs).toContain("band 1 rate is lower than band 0")
    expect(msgs).toContain("last band must be open-ended")
  })
})

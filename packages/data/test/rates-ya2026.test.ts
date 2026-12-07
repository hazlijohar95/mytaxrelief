import { expect, test } from "bun:test"
import { loadRates, taxOn, topRate } from "../src/index.ts"

// LHDN's published "Tax (RM)" column for YA 2023–2025 (unchanged for YA 2026 per ITA Schedule 1 as at 1 Jan 2026).
const LHDN: [number, number][] = [
  [5_000, 0],
  [20_000, 150],
  [35_000, 600],
  [50_000, 1_500],
  [70_000, 3_700],
  [100_000, 9_400],
  [400_000, 84_400],
  [600_000, 136_400],
  [2_000_000, 528_400],
]

test("rates.json reproduces LHDN's cumulative tax at every band edge", () => {
  const rates = loadRates()
  for (const [income, tax] of LHDN) expect(taxOn(rates, income)).toBe(tax)
  expect(topRate(rates)).toBe(30)
})

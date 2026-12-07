import { expect, test } from "bun:test"
import type { Break } from "@etr/data"
import { rm, worthLine, worthRm } from "../src/worth.ts"

const base = { cap_rm: 2500, rebate_rm: null, cap_basis: "per individual" } as const
const b = (over: Partial<Break>): Break => ({ ...base, kind: "relief", ...over }) as Break

test("a relief is worth its cap at the top rate", () => {
  expect(worthRm(b({}), 30)).toBe(750)
  expect(worthLine(b({}), 30)).toBe("Up to RM750 on RM2,500, at 30%")
})

test("a rebate is worth its face value, whatever the rate", () => {
  expect(worthRm(b({ kind: "rebate", cap_rm: null, rebate_rm: 400 }), 30)).toBe(400)
  expect(worthLine(b({ kind: "rebate", cap_rm: null, rebate_rm: 400 }), 30)).toBe("RM400 off your tax")
})

test("rules, incentives and capless entries have no fixed worth", () => {
  expect(worthRm(b({ kind: "rule", cap_rm: 100000 }), 30)).toBeNull()
  expect(worthRm(b({ kind: "incentive", cap_rm: 500 }), 30)).toBeNull()
  expect(worthRm(b({ cap_rm: null }), 30)).toBeNull()
  expect(worthRm(b({ kind: "rebate", cap_rm: null, rebate_rm: null }), 30)).toBeNull()
})

test("per-child caps say so", () => {
  expect(worthLine(b({ cap_rm: 8000, cap_basis: "per child" }), 30)).toBe("Up to RM2,400 a child on RM8,000, at 30%")
})

test("rm formats ringgit", () => {
  expect(rm(1234567)).toBe("RM1,234,567")
  expect(rm(12.5)).toBe("RM12.50")
})

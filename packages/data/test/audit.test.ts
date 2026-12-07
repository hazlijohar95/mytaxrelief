import { describe, expect, test } from "bun:test"
import { audit, inWords, quoted } from "../src/audit.ts"
import { loadBreaks } from "../src/index.ts"

describe("quoted", () => {
  test("finds common spellings", () => {
    expect(quoted(2500, ["limited to RM2,500"])).toBe(true)
    expect(quoted(2500, ["limited to RM2500"])).toBe(true)
    expect(quoted(20000, ["twenty thousand ringgit"])).toBe(true)
    expect(quoted(100000, ["RM100 thousand"])).toBe(true)
  })
  test("reads statute wording", () => {
    expect(quoted(100000, ["in excess of one hundred thousand ringgit"])).toBe(true)
    expect(quoted(150000, ["does not exceed one hundred and fifty thousand ringgit"])).toBe(true)
    expect(quoted(2500, ["two thousand five hundred ringgit"])).toBe(true)
    expect(quoted(50000, ["shall not exceed fifty\nthousand ringgit"])).toBe(true)
    expect(inWords(1_000_000)).toEqual(["one million"])
  })
  test("does not match inside a longer number", () => {
    expect(quoted(2500, ["RM12,500"])).toBe(false)
    expect(quoted(2500, ["RM2,5000"])).toBe(false)
    expect(quoted(500, ["RM2,500"])).toBe(false)
    expect(quoted(2000, ["RM2,000,000"])).toBe(false)
  })
})

test("every RM figure in the published dataset is backed by a source quote", () => {
  const errors = audit(loadBreaks()).filter((f) => f.level === "error")
  expect(errors).toEqual([])
})

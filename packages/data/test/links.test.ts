import { describe, expect, test } from "bun:test"
import { mkdtempSync, writeFileSync } from "node:fs"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { type Break, checkLinks, DataError, loadBreaks } from "../src/index.ts"

function entry(over: Partial<Break>): Break {
  return {
    slug: "x",
    name_en: "X",
    name_ms: "X",
    summary: "s",
    topic: "lifestyle",
    kind: "relief",
    audience: ["everyone"],
    cap_rm: 1000,
    cap_basis: "per individual",
    rebate_rm: null,
    shares_limit_with: null,
    sub_limit_of: null,
    deadline: "dec-31",
    deadline_note: "Pay in 2026.",
    who: "w",
    law: { ref: "ITA 1967 s.46", url: null },
    sources: [{ url: "https://www.hasil.gov.my/", title: "t", quote: "q", accessed: "2026-12-07" }],
    steps: ["do it"],
    need: [],
    watch_out: [],
    efiling_field: null,
    ya2027: null,
    confidence: "high",
    open_questions: [],
    ...over,
  }
}

describe("checkLinks", () => {
  test("accepts a parent with a smaller sub-limit", () => {
    expect(checkLinks([entry({ slug: "a", cap_rm: 10000 }), entry({ slug: "b", cap_rm: 1000, sub_limit_of: "a" })])).toEqual([])
  })

  test("rejects a sub-limit bigger than its parent", () => {
    const p = checkLinks([entry({ slug: "a", cap_rm: 1000 }), entry({ slug: "b", cap_rm: 2000, sub_limit_of: "a" })])
    expect(p).toEqual(['b: sub-limit RM2000 is larger than its parent\'s RM1000'])
  })

  test("rejects a missing parent, nested sub-limits, duplicates and lone groups", () => {
    const p = checkLinks([
      entry({ slug: "a" }),
      entry({ slug: "a" }),
      entry({ slug: "b", sub_limit_of: "nope" }),
      entry({ slug: "c", sub_limit_of: "a" }),
      entry({ slug: "d", sub_limit_of: "c" }),
      entry({ slug: "e", shares_limit_with: "solo" }),
    ])
    expect(p).toContain('duplicate slug "a"')
    expect(p).toContain('b: sub_limit_of "nope" does not exist')
    expect(p).toContain('d: parent "c" is itself a sub-limit')
    expect(p).toContain('limit group "solo" has only one member (e)')
  })

  test("rejects a Dec 31 deadline without a note", () => {
    expect(checkLinks([entry({ slug: "r", deadline_note: " " })])).toEqual(["r: a Dec 31 deadline needs deadline_note"])
  })
})

describe("loadBreaks", () => {
  test("reports bad JSON, schema errors and file-name mismatches together", () => {
    const dir = mkdtempSync(join(tmpdir(), "etr-"))
    writeFileSync(join(dir, "broken.json"), "{")
    writeFileSync(join(dir, "wrong-name.json"), JSON.stringify(entry({ slug: "right-name" })))
    writeFileSync(join(dir, "bad.json"), JSON.stringify({ ...entry({ slug: "bad" }), cap_rm: -1 }))
    try {
      loadBreaks(dir)
      throw new Error("expected loadBreaks to throw")
    } catch (err) {
      if (!(err instanceof DataError)) throw err
      expect(err.problems.some((x) => x.startsWith("broken.json: not valid JSON"))).toBe(true)
      expect(err.problems).toContain('wrong-name.json: slug "right-name" does not match the file name')
      expect(err.problems.some((x) => x.startsWith("bad.json: cap_rm:"))).toBe(true)
    }
  })

  test("loads a valid directory", () => {
    const dir = mkdtempSync(join(tmpdir(), "etr-"))
    writeFileSync(join(dir, "ok.json"), JSON.stringify(entry({ slug: "ok" })))
    expect(loadBreaks(dir).map((b) => b.slug)).toEqual(["ok"])
  })
})

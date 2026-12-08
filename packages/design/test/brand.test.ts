import { expect, test } from "bun:test"
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { PALETTE } from "../src/brand/carta.ts"

const src = join(import.meta.dir, "../src")

test("vendored flag colours match the logo's palette", () => {
  const css = readFileSync(join(src, "brand/colours.css"), "utf8")
  for (const [name, c] of Object.entries(PALETTE)) expect(css).toContain(`--bm-flag-${name}: ${c.hex};`)
})

test("the Build Malaysia theme changes tokens and skins only, never the foundation's layout", () => {
  const theme = readFileSync(join(src, "themes/buildmalaysia.css"), "utf8")
  expect(theme).toContain('@import "../index.css";')
  // Layout belongs to the foundation: a theme that sets these would fork it.
  for (const prop of ["grid-template", "margin-inline-start", "--sidebar-width", "--page-max", "--block-space", "--edge", "--gutter"])
    expect(theme).not.toContain(prop)
  const used = [...theme.matchAll(/var\((--bm-[a-z]+-\w+)/g)].map((m) => m[1]!)
  const defined = readFileSync(join(src, "brand/colours.css"), "utf8")
  for (const token of new Set(used)) {
    if (/--bm-(emerald|kuning)-/.test(token)) continue // used with a fallback; not every scale is vendored
    expect(defined).toContain(`${token}:`)
  }
})

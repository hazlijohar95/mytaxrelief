// Vendors the Build Malaysia brand from a hazlijohar95/buildmalaysia checkout (MIT): the Carta logo geometry, the
// wordmark outline, the colour scales the theme maps to, the logo's motion CSS, and its three fonts (SIL OFL 1.1).
// Geist comes from @fontsource-variable/geist, the same package buildmalaysia.com uses.
// Usage: BUILDMALAYSIA_REPO=/path/to/buildmalaysia bun run packages/design/script/sync-brand.ts
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"

const repo = process.env.BUILDMALAYSIA_REPO
if (!repo) throw new Error("set BUILDMALAYSIA_REPO to a buildmalaysia checkout")
const web = join(repo, "web/src")
const root = join(import.meta.dir, "..")
const brandOut = join(root, "src/brand")
const fontsOut = join(root, "fonts")
mkdirSync(brandOut, { recursive: true })

const sha = Bun.spawnSync(["git", "-C", repo, "rev-parse", "HEAD"]).stdout.toString().trim() || "unknown"
const from = (path: string) => `hazlijohar95/buildmalaysia web/src/${path} @ ${sha} (MIT)`
const note = (path: string) => `Vendored from ${from(path)}. Do not edit; run packages/design/script/sync-brand.ts.`

// Logo geometry: carta.ts imports only ./wordmark, so both copy as they are.
for (const f of ["carta.ts", "wordmark.ts"]) {
  const src = readFileSync(join(web, "brand", f), "utf8")
  writeFileSync(join(brandOut, f), `// ${note(`brand/${f}`)}\n${src}`)
}

// The scales the theme uses, renamed --bm-<scale>-<step> so they never collide with the foundation's tokens.
const SCALES = ["linen", "charcoal", "nickel", "steel", "biru", "merah", "kuning", "maritime"]
const lines: string[] = []
for (const scale of SCALES) {
  let css: string
  try {
    css = readFileSync(join(web, "styles/colours", `${scale}.css`), "utf8")
  } catch {
    continue
  }
  const steps = [...css.matchAll(/--color-([a-z]+)-(\d+):\s*(#[0-9a-f]{3,8})/gi)].filter((m) => m[1] === scale)
  if (!steps.length) throw new Error(`no steps found in colours/${scale}.css`)
  lines.push(`  /* ${scale} */`, ...steps.map((m) => `  --bm-${scale}-${m[2]}: ${m[3]!.toLowerCase()};`))
}
// The flag's own colours, from the logo palette.
const palette = readFileSync(join(web, "brand/carta.ts"), "utf8")
for (const name of ["biru", "merah", "kuning", "putih"]) {
  const hex = palette.match(new RegExp(`${name}:\\s*\\{[^}]*hex:\\s*"(#[0-9a-f]{6})"`, "i"))?.[1]
  if (!hex) throw new Error(`flag colour ${name} not found in carta.ts`)
  lines.push(`  --bm-flag-${name}: ${hex.toLowerCase()};`)
}
writeFileSync(join(brandOut, "colours.css"), `/* ${note("styles/colours/*.css")} */\n:root {\n${lines.join("\n")}\n}\n`)

// The logo's motion: brand.css without its Tailwind @theme block, which plain CSS cannot read.
const motion = readFileSync(join(web, "styles/brand.css"), "utf8").replace(/@theme\s*\{[^}]*\}\s*/, "")
writeFileSync(join(brandOut, "carta.css"), `/* ${note("styles/brand.css")} */\n${motion}`)

// Fonts. Cal Sans and Paper Mono are vendored in the repo; Geist is the fontsource file.
const geistDir = dirname(Bun.resolveSync("@fontsource-variable/geist/package.json", root))
copyFileSync(join(web, "assets/fonts/CalSansVF.woff2"), join(fontsOut, "calsans-vf.woff2"))
copyFileSync(join(web, "assets/fonts/PaperMono-VF.woff2"), join(fontsOut, "papermono-vf.woff2"))
copyFileSync(join(geistDir, "files/geist-latin-wght-normal.woff2"), join(fontsOut, "geist-latin-wght.woff2"))
copyFileSync(join(repo, "web/THIRD_PARTY_NOTICES.md"), join(fontsOut, "BuildMalaysia-NOTICES.md"))
copyFileSync(join(geistDir, "LICENSE"), join(fontsOut, "Geist-OFL.txt"))

const range = readFileSync(join(web, "styles/fonts.css"), "utf8").match(/unicode-range:\s*([^;]+);/)?.[1]?.replace(/\s+/g, " ")
const geistRange = readFileSync(join(geistDir, "wght.css"), "utf8").match(/geist-latin-wght-normal \*\/[\s\S]*?unicode-range:\s*([^;]+);/)?.[1]
if (!range || !geistRange) throw new Error("unicode-range not found upstream")
const face = (family: string, file: string, weight: string, r: string) =>
  `@font-face {\n  font-family: "${family}";\n  src: url("../../fonts/${file}") format("woff2");\n  font-weight: ${weight};\n  font-display: swap;\n  unicode-range: ${r};\n}`
writeFileSync(
  join(brandOut, "fonts.css"),
  `/* ${note("styles/fonts.css")} Geist from @fontsource-variable/geist. All three SIL OFL 1.1. */\n\n` +
    [face("Cal Sans", "calsans-vf.woff2", "400 700", range), face("Paper Mono", "papermono-vf.woff2", "100 800", range), face("Geist", "geist-latin-wght.woff2", "100 900", geistRange)].join("\n\n") +
    "\n",
)

console.log(`synced Build Malaysia brand @ ${sha.slice(0, 9)}: logo, ${SCALES.length} colour scales, motion, 3 fonts`)

// Vendors the opencode.ai website's fonts (OFL 1.1) and their @font-face rules from anomalyco/opencode services/site (MIT).
// Only Latin files are copied: the site is English and Bahasa Malaysia.
// Usage: OPENCODE_REPO=/path/to/anomalyco/opencode bun run packages/design/script/sync.ts
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs"
import { join } from "node:path"

const repo =
  process.env.OPENCODE_REPO ?? join(process.env.HOME ?? "", ".local/share/opencode/repos/github.com/anomalyco/opencode")
const site = join(repo, "services/site/src")
const root = join(import.meta.dir, "..")
const fontsOut = join(root, "fonts")

const FILES = ["inter-latin.woff2", "inter-rest.woff2", "openmono-regular-latin.woff2", "openmono-bold-latin.woff2"]
const STAND_INS = ["OpenMono Menlo", "OpenMono Consolas", "OpenMono Courier"]

rmSync(fontsOut, { recursive: true, force: true })
mkdirSync(fontsOut, { recursive: true })
for (const f of FILES) copyFileSync(join(site, "asset/fonts", f), join(fontsOut, f))
copyFileSync(join(site, "asset/fonts/OpenMono-OFL.txt"), join(fontsOut, "OpenMono-OFL.txt"))

const css = readFileSync(join(site, "style/fonts.css"), "utf8")
const faces = css.match(/@font-face\s*\{[^}]*\}/g) ?? []
const kept = faces
  .filter((face) => {
    const family = face.match(/font-family:\s*"([^"]+)"/)?.[1] ?? ""
    if (STAND_INS.includes(family)) return true
    const url = face.match(/url\("\.\.\/asset\/fonts\/([^"]+)"\)/)?.[1]
    return url !== undefined && FILES.includes(url)
  })
  .map((face) => face.replace(/url\("\.\.\/asset\/fonts\//g, 'url("../fonts/'))

const found = new Set(kept.flatMap((f) => [...f.matchAll(/url\("\.\.\/fonts\/([^"]+)"\)/g)].map((m) => m[1])))
const missing = FILES.filter((f) => !found.has(f))
if (missing.length) throw new Error(`upstream fonts.css has no @font-face for: ${missing.join(", ")}`)

const sha = Bun.spawnSync(["git", "-C", repo, "rev-parse", "HEAD"]).stdout.toString().trim() || "unknown"
writeFileSync(
  join(root, "src/fonts.css"),
  `/* Vendored from anomalyco/opencode services/site/src/style/fonts.css @ ${sha} (MIT). Fonts: OpenMono and Inter, SIL OFL 1.1.\n   Do not edit; run packages/design/script/sync.ts. */\n\n${kept.join("\n\n")}\n`,
)
console.log(`synced ${FILES.length} fonts and ${kept.length} @font-face rules @ ${sha.slice(0, 9)}`)

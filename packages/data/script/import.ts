// Splits research/*.json (arrays from the research passes) into breaks/<slug>.json, one file per entry,
// then validates the whole dataset. Existing files are overwritten only when their slug appears in research.
// Usage: bun run packages/data/script/import.ts [research files...]
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from "node:fs"
import { join } from "node:path"
import { BREAKS_DIR, Break, DataError, loadBreaks } from "../src/index.ts"

const researchDir = join(import.meta.dir, "../../../research")
const files = process.argv.slice(2).length
  ? process.argv.slice(2)
  : readdirSync(researchDir).filter((f) => /^[a-z]-.*\.json$/.test(f)).map((f) => join(researchDir, f))

mkdirSync(BREAKS_DIR, { recursive: true })
const problems: string[] = []
let written = 0

for (const file of files) {
  const raw: unknown = JSON.parse(readFileSync(file, "utf8"))
  if (!Array.isArray(raw)) {
    problems.push(`${file}: expected a JSON array`)
    continue
  }
  raw.forEach((item: unknown, i) => {
    const parsed = Break.safeParse(item)
    const label = typeof item === "object" && item && "slug" in item ? String(item.slug) : `#${i}`
    if (!parsed.success) {
      for (const issue of parsed.error.issues) problems.push(`${file.split("/").pop()} ${label}: ${issue.path.join(".")}: ${issue.message}`)
      return
    }
    writeFileSync(join(BREAKS_DIR, `${parsed.data.slug}.json`), JSON.stringify(parsed.data, null, 2) + "\n")
    written++
  })
}

console.log(`wrote ${written} entries from ${files.length} file(s)`)
try {
  const all = loadBreaks()
  console.log(`dataset ok: ${all.length} entries`)
} catch (err) {
  if (err instanceof DataError) problems.push(...err.problems)
  else throw err
}
if (problems.length) {
  console.error(problems.map((p) => `- ${p}`).join("\n"))
  process.exit(1)
}

import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { Break } from "./schema.ts"

export * from "./schema.ts"
export * from "./rates.ts"
export * from "./audit.ts"

export const BREAKS_DIR = join(import.meta.dir, "..", "breaks")

export class DataError extends Error {
  constructor(readonly problems: string[]) {
    super(`Dataset has ${problems.length} problem(s):\n- ${problems.join("\n- ")}`)
  }
}

/** Reads every breaks/*.json file, validates it, and checks the links between entries. Throws DataError listing every problem at once. */
export function loadBreaks(dir: string = BREAKS_DIR): Break[] {
  const problems: string[] = []
  const breaks: Break[] = []

  const files = readdirSync(dir)
    .filter((f) => f.endsWith(".json"))
    .sort()

  for (const file of files) {
    let raw: unknown
    try {
      raw = JSON.parse(readFileSync(join(dir, file), "utf8"))
    } catch (err) {
      problems.push(`${file}: not valid JSON (${err instanceof Error ? err.message : String(err)})`)
      continue
    }
    const parsed = Break.safeParse(raw)
    if (!parsed.success) {
      for (const issue of parsed.error.issues) problems.push(`${file}: ${issue.path.join(".") || "(root)"}: ${issue.message}`)
      continue
    }
    if (`${parsed.data.slug}.json` !== file) problems.push(`${file}: slug "${parsed.data.slug}" does not match the file name`)
    breaks.push(parsed.data)
  }

  problems.push(...checkLinks(breaks))
  if (problems.length > 0) throw new DataError(problems)
  return breaks
}

export function checkLinks(breaks: Break[]): string[] {
  const problems: string[] = []
  const bySlug = new Map<string, Break>()
  for (const b of breaks) {
    if (bySlug.has(b.slug)) problems.push(`duplicate slug "${b.slug}"`)
    bySlug.set(b.slug, b)
  }

  for (const b of breaks) {
    if (b.sub_limit_of !== null) {
      const parent = bySlug.get(b.sub_limit_of)
      if (!parent) problems.push(`${b.slug}: sub_limit_of "${b.sub_limit_of}" does not exist`)
      else if (parent.sub_limit_of !== null) problems.push(`${b.slug}: parent "${parent.slug}" is itself a sub-limit`)
      else if (b.cap_rm !== null && parent.cap_rm !== null && b.cap_rm > parent.cap_rm)
        problems.push(`${b.slug}: sub-limit RM${b.cap_rm} is larger than its parent's RM${parent.cap_rm}`)
    }
    if (b.deadline === "dec-31" && b.deadline_note.trim() === "") problems.push(`${b.slug}: a Dec 31 deadline needs deadline_note`)
  }

  const groups = new Map<string, Break[]>()
  for (const b of breaks) {
    if (b.shares_limit_with === null) continue
    groups.set(b.shares_limit_with, [...(groups.get(b.shares_limit_with) ?? []), b])
  }
  for (const [group, members] of groups) {
    if (members.length < 2) problems.push(`limit group "${group}" has only one member (${members[0]?.slug})`)
  }
  return problems
}

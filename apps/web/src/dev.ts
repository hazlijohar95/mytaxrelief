// Builds once, then serves dist/ the way Cloudflare static assets does: /x serves x.html, unknown paths get 404.html.
import { existsSync, statSync } from "node:fs"
import { join, normalize } from "node:path"
import { build } from "./build.ts"

const DIST = join(import.meta.dir, "../../../dist")
await build(process.env.UPDATED)

const TYPES: Record<string, string> = { ".md": "text/markdown; charset=utf-8", ".txt": "text/plain; charset=utf-8" }

function resolve(pathname: string): string | null {
  const clean = normalize(decodeURIComponent(pathname)).replace(/^(\.\.[/\\])+/, "")
  for (const candidate of [clean, `${clean}.html`, join(clean, "index.html")]) {
    const full = join(DIST, candidate)
    if (full.startsWith(DIST) && existsSync(full) && statSync(full).isFile()) return full
  }
  return null
}

const server = Bun.serve({
  port: Number(process.env.PORT ?? 4321),
  fetch(req) {
    const url = new URL(req.url)
    const file = resolve(url.pathname)
    if (!file) return new Response(Bun.file(join(DIST, "404.html")), { status: 404, headers: { "content-type": "text/html; charset=utf-8" } })
    const ext = file.slice(file.lastIndexOf("."))
    return new Response(Bun.file(file), TYPES[ext] ? { headers: { "content-type": TYPES[ext] } } : undefined)
  },
})
console.log(`serving dist/ on http://localhost:${server.port}`)

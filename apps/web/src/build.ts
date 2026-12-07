import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { type Break, loadBreaks, loadRates, topRate } from "@etr/data"
import { agentMarkdown, breakMarkdown, listMarkdown, llmsTxt } from "./markdown.ts"
import { aboutPage, agentPage, breakPage, type Ctx, dec31Page, homePage, notFoundPage, ratesPage } from "./pages.ts"
import { SITE, THEME_BOOT, TOPICS } from "./site.ts"
import { worthRm } from "./worth.ts"

const OUT = join(import.meta.dir, "../../../dist")
const DESIGN = join(import.meta.dir, "../../../packages/design")

const hash = (data: string | Uint8Array): string => new Bun.CryptoHasher("sha256").update(data).digest("hex").slice(0, 10)

function write(path: string, data: string | Uint8Array): void {
  const full = join(OUT, path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, data)
}

/** Orders entries the way a reader scans them: topic order, then parents before their sub-limits, then by largest saving. */
function ordered(breaks: Break[], top: number): Break[] {
  const topicIndex = new Map(TOPICS.map((t, i) => [t.id, i]))
  const bySlug = new Map(breaks.map((b) => [b.slug, b]))
  const rootOf = (b: Break): Break => (b.sub_limit_of ? (bySlug.get(b.sub_limit_of) ?? b) : b)
  return [...breaks].sort((a, b) => {
    const ta = topicIndex.get(a.topic) ?? 99
    const tb = topicIndex.get(b.topic) ?? 99
    if (ta !== tb) return ta - tb
    const ra = rootOf(a)
    const rb = rootOf(b)
    if (ra.slug !== rb.slug) return (worthRm(rb, top) ?? -1) - (worthRm(ra, top) ?? -1) || ra.name_en.localeCompare(rb.name_en)
    if (a.sub_limit_of === null) return -1
    if (b.sub_limit_of === null) return 1
    return (b.cap_rm ?? 0) - (a.cap_rm ?? 0)
  })
}

export async function build(updated: string = new Date().toISOString().slice(0, 10)): Promise<{ pages: number; breaks: number }> {
  const rates = loadRates()
  const top = topRate(rates)
  const breaks = ordered(loadBreaks(), top)
  const bySlug = new Map(breaks.map((b) => [b.slug, b]))

  rmSync(OUT, { recursive: true, force: true })
  mkdirSync(OUT, { recursive: true })

  // Fonts: content-hashed, referenced from the stylesheet.
  const fontNames = new Map<string, string>()
  for (const f of readdirSync(join(DESIGN, "fonts")).filter((f) => f.endsWith(".woff2"))) {
    const bytes = readFileSync(join(DESIGN, "fonts", f))
    const name = f.replace(/\.woff2$/, `.${hash(bytes)}.woff2`)
    fontNames.set(f, name)
    write(`fonts/${name}`, bytes)
  }
  copyFileSync(join(DESIGN, "fonts/OpenMono-OFL.txt"), join(OUT, "fonts/OpenMono-OFL.txt"))

  const fontsCss = readFileSync(join(DESIGN, "src/fonts.css"), "utf8")
  const css = readFileSync(join(DESIGN, "src/index.css"), "utf8")
    .replace('@import "./fonts.css";', fontsCss)
    .replace(/url\("\.\.\/fonts\/([^"]+)"\)/g, (_m, f: string) => {
      const name = fontNames.get(f)
      if (!name) throw new Error(`stylesheet references missing font ${f}`)
      return `url("/fonts/${name}")`
    })
  const minCss = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, "\n").trim()
  const cssPath = `/assets/site.${hash(minCss)}.css`
  write(cssPath, minCss)

  const js = await Bun.build({ entrypoints: [join(import.meta.dir, "client.ts")], minify: true, target: "browser" })
  if (!js.success) throw new AggregateError(js.logs, "client build failed")
  const jsText = await js.outputs[0]!.text()
  const jsPath = `/assets/site.${hash(jsText)}.js`
  write(jsPath, jsText)

  const latin = fontNames.get("inter-latin.woff2")
  if (!latin) throw new Error("inter-latin.woff2 missing")
  const ctx: Ctx = { top, updated, assets: { css: cssPath, js: jsPath, fontLatin: `/fonts/${latin}` }, bySlug }

  const pages: [string, string][] = [
    ["index.html", homePage(ctx, breaks, rates)],
    ["dec-31.html", dec31Page(ctx, breaks)],
    ["rates.html", ratesPage(ctx, rates)],
    ["agent.html", agentPage(ctx)],
    ["about.html", aboutPage(ctx, breaks)],
    ["404.html", notFoundPage(ctx)],
    ...breaks.map((b): [string, string] => [`${b.slug}.html`, breakPage(ctx, b)]),
  ]
  for (const [path, body] of pages) write(path, body)

  for (const b of breaks) write(`${b.slug}.md`, breakMarkdown(b, top, updated, bySlug))
  write("breaks.md", listMarkdown(breaks, rates, top, updated))
  write("agent.md", agentMarkdown())
  write("llms.txt", llmsTxt(breaks))
  write(
    "breaks.json",
    JSON.stringify(
      {
        name: `Every Malaysian tax relief, ${SITE.ya}`,
        url: SITE.url,
        updated,
        license: `${SITE.license}, with a link to ${SITE.url}`,
        note: `Information, not advice. "up_to_rm" is the most an entry can cut from the tax bill in a year at the top rate of ${top}%. Entries with sub_limit_of sit inside their parent's limit; entries with the same shares_limit_with share one limit.`,
        rates,
        breaks: breaks.map((b) => ({ ...b, url: `${SITE.url}/${b.slug}`, up_to_rm: worthRm(b, top) })),
      },
      null,
      1,
    ),
  )

  const urls = ["", "/dec-31", "/rates", "/agent", "/about", ...breaks.map((b) => `/${b.slug}`)]
  write(
    "sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE.url}${u}</loc><lastmod>${updated}</lastmod></url>`).join("\n")}\n</urlset>\n`,
  )
  write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`)
  write(
    "favicon.svg",
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 25"><style>rect{fill:#161616}@media(prefers-color-scheme:dark){rect{fill:#fafafa}}</style><rect x="2" y="3" width="16" height="3"/><rect x="2" y="10" width="16" height="3"/><rect x="2" y="17" width="9" height="3"/></svg>`,
  )
  write(
    "_headers",
    [
      "/*",
      "  X-Content-Type-Options: nosniff",
      "  Referrer-Policy: strict-origin-when-cross-origin",
      "  Content-Security-Policy: default-src 'self'; script-src 'self' 'sha256-" +
        new Bun.CryptoHasher("sha256").update(THEME_BOOT).digest("base64") +
        "'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
      "  Access-Control-Allow-Origin: *",
      "/assets/*",
      "  Cache-Control: public, max-age=31536000, immutable",
      "/fonts/*",
      "  Cache-Control: public, max-age=31536000, immutable",
      "/*.md",
      "  Content-Type: text/markdown; charset=utf-8",
      "/llms.txt",
      "  Content-Type: text/plain; charset=utf-8",
      "",
    ].join("\n"),
  )
  return { pages: pages.length, breaks: breaks.length }
}

if (import.meta.main) {
  const r = await build(process.env.UPDATED)
  console.log(`built ${r.pages} pages for ${r.breaks} entries into dist/`)
}

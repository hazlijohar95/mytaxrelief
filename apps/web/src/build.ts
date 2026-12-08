import { copyFileSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs"
import { dirname, join } from "node:path"
import { type Break, loadBreaks, loadRates, quoted, topRate } from "@etr/data"
import { agentMarkdown, breakMarkdown, listMarkdown, llmsTxt } from "./markdown.ts"
import { aboutPage, agentPage, breakPage, type Ctx, dec31Page, homePage, notFoundPage, planPage, ratesPage } from "./pages.ts"
import { faviconSvg } from "./logo.ts"
import { REBATE_CEILINGS, SITE, THEME, THEME_BOOT, TOPICS } from "./site.ts"
import { toClientData } from "./tax.ts"
import { worthRm } from "./worth.ts"

const OUT = join(import.meta.dir, "../../../dist")
const DESIGN = join(import.meta.dir, "../../../packages/design")

const hash = (data: string | Uint8Array): string => new Bun.CryptoHasher("sha256").update(data).digest("hex").slice(0, 10)

function write(path: string, data: string | Uint8Array): void {
  const full = join(OUT, path)
  mkdirSync(dirname(full), { recursive: true })
  writeFileSync(full, data)
}

/** Inlines every local @import, depth first and once each, so the site ships one stylesheet. */
function inlineCss(file: string, seen: Set<string> = new Set()): string {
  if (seen.has(file)) return ""
  seen.add(file)
  return readFileSync(file, "utf8").replace(/@import\s+"(\.[^"]+)";/g, (_m, rel: string) => inlineCss(join(dirname(file), rel), seen))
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

  // Fonts: content-hashed, and only those the theme's stylesheet references are shipped.
  const fontNames = new Map<string, string>()
  const css = inlineCss(join(DESIGN, "src", THEME.css)).replace(/url\("(?:\.\.\/)+fonts\/([^"]+)"\)/g, (_m, f: string) => {
    let name = fontNames.get(f)
    if (!name) {
      const bytes = readFileSync(join(DESIGN, "fonts", f))
      name = f.replace(/\.woff2$/, `.${hash(bytes)}.woff2`)
      fontNames.set(f, name)
      write(`fonts/${name}`, bytes)
    }
    return `url("/fonts/${name}")`
  })
  for (const f of readdirSync(join(DESIGN, "fonts")).filter((f) => /\.(txt|md)$/.test(f))) copyFileSync(join(DESIGN, "fonts", f), join(OUT, "fonts", f))
  const minCss = css.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\s*\n\s*/g, "\n").trim()
  const cssPath = `/assets/site.${hash(minCss)}.css`
  write(cssPath, minCss)

  const js = await Bun.build({ entrypoints: [join(import.meta.dir, "client.ts")], minify: true, target: "browser" })
  if (!js.success) throw new AggregateError(js.logs, "client build failed")
  const jsText = await js.outputs[0]!.text()
  const jsPath = `/assets/site.${hash(jsText)}.js`
  write(jsPath, jsText)

  const latin = fontNames.get(THEME.preload)
  if (!latin) throw new Error(`theme preload font ${THEME.preload} is not referenced by ${THEME.css}`)

  const self = bySlug.get("self-relief")
  if (!self || self.cap_rm === null) throw new Error("self-relief entry with a cap is required for the calculators")
  for (const [slug, ceiling] of Object.entries(REBATE_CEILINGS)) {
    const entry = bySlug.get(slug)
    if (!entry) throw new Error(`REBATE_CEILINGS names missing entry ${slug}`)
    if (!quoted(ceiling, entry.sources.map((s) => s.quote))) throw new Error(`REBATE_CEILINGS ${slug}: RM${ceiling} is in no source quote`)
  }
  const clientData = toClientData(breaks, rates.bands, SITE.ya, self.cap_rm, REBATE_CEILINGS)
  const dataText = JSON.stringify(clientData)
  const dataPath = `/assets/data.${hash(dataText)}.json`
  write(dataPath, dataText)

  const ctx: Ctx = { top, updated, assets: { css: cssPath, js: jsPath, fontLatin: `/fonts/${latin}`, data: dataPath }, bySlug, rates, selfRelief: self.cap_rm }

  const pages: [string, string][] = [
    ["index.html", homePage(ctx, breaks, rates)],
    ["dec-31.html", dec31Page(ctx, breaks)],
    ["plan.html", planPage(ctx, breaks)],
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

  const urls = ["", "/plan", "/dec-31", "/rates", "/agent", "/about", ...breaks.map((b) => `/${b.slug}`)]
  write(
    "sitemap.xml",
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.map((u) => `<url><loc>${SITE.url}${u}</loc><lastmod>${updated}</lastmod></url>`).join("\n")}\n</urlset>\n`,
  )
  write("robots.txt", `User-agent: *\nAllow: /\n\nSitemap: ${SITE.url}/sitemap.xml\n`)
  write("favicon.svg", faviconSvg())
  write(
    "_headers",
    [
      "/*",
      "  X-Content-Type-Options: nosniff",
      "  Referrer-Policy: strict-origin-when-cross-origin",
      "  Content-Security-Policy: default-src 'self'; script-src 'self'" +
        (THEME.darkMode ? ` 'sha256-${new Bun.CryptoHasher("sha256").update(THEME_BOOT).digest("base64")}'` : "") +
        "; style-src 'self' 'unsafe-inline'; img-src 'self' data:; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'",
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

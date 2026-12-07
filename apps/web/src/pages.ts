import type { Break, Rates } from "@etr/data"
import { type Html, html, raw } from "./html.ts"
import { AGENT_PROMPT } from "./markdown.ts"
import { SITE, THEME_BOOT, TOPICS } from "./site.ts"
import { deadlineLabel, rm, worthLine, worthRm } from "./worth.ts"

export type Ctx = { top: number; updated: string; assets: { css: string; js: string; fontLatin: string }; bySlug: Map<string, Break> }

const LOGO = raw(
  `<svg viewBox="0 0 20 25" aria-hidden="true"><rect x="0.5" y="0.5" width="19" height="24" fill="none" stroke="currentColor"/><rect x="4" y="5" width="12" height="2" fill="currentColor"/><rect x="4" y="10" width="12" height="2" fill="currentColor"/><rect x="4" y="15" width="7" height="2" fill="currentColor"/></svg>`,
)

const NAV: { href: string; label: string; key: string }[] = [
  { href: "/", label: "All", key: "home" },
  { href: "/dec-31", label: "Dec 31", key: "dec-31" },
  { href: "/rates", label: "Rates", key: "rates" },
  { href: "/agent", label: "Agent", key: "agent" },
  { href: "/about", label: "About", key: "about" },
]

function nav(current: string, numbered: boolean): Html {
  return html`<nav class="nav" aria-label="Main"><ul>${NAV.map(
    (n, i) =>
      html`<li><a href="${n.href}"${current === n.key ? raw(' aria-current="page"') : ""}>${numbered ? html`<span class="index">[${i + 1}]</span>` : ""}<span>${n.label}</span></a></li>`,
  )}</ul></nav>`
}

type Layout = { path: string; title: string; description: string; current: string; md?: string; body: Html; jsonLd?: object }

export function layout(ctx: Ctx, p: Layout): string {
  const canonical = `${SITE.url}${p.path === "/" ? "" : p.path}`
  return `<!doctype html>${html`<html lang="en"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${p.title}</title><meta name="description" content="${p.description}">
<link rel="canonical" href="${canonical}">
${p.md ? html`<link rel="alternate" type="text/markdown" href="${p.md}">` : ""}
<link rel="preload" href="${ctx.assets.fontLatin}" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="${ctx.assets.css}">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<meta name="theme-color" content="#fbfbfb" media="(prefers-color-scheme: light)"><meta name="theme-color" content="#0c0c0c" media="(prefers-color-scheme: dark)">
<meta property="og:type" content="website"><meta property="og:site_name" content="${SITE.name}"><meta property="og:title" content="${p.title}"><meta property="og:description" content="${p.description}"><meta property="og:url" content="${canonical}">
<meta name="twitter:card" content="summary">
<script>${raw(THEME_BOOT)}</script>
${p.jsonLd ? raw(`<script type="application/ld+json">${JSON.stringify(p.jsonLd).replace(/</g, "\\u003c")}</script>`) : ""}
<script type="module" src="${ctx.assets.js}"></script>
</head><body>
<a class="skip" href="#main">Skip to content</a>
<aside class="sidebar"><a class="logo" href="/">${LOGO}<span>everytaxrelief</span></a>${nav(p.current, true)}<p class="aside">${SITE.ya}<br>Updated ${ctx.updated}</p></aside>
<header class="topbar"><a class="logo" href="/">${LOGO}<span>everytaxrelief</span></a>${nav(p.current, false)}</header>
<main id="main">${p.body}${footer(ctx, p.md)}</main>
</body></html>`}`
}

function footer(ctx: Ctx, md: string | undefined): Html {
  return html`<footer class="footer">
<ul>
<li><a href="/breaks.md"><span class="box">[ ]</span>breaks.md</a></li>
<li><a href="/breaks.json"><span class="box">[ ]</span>breaks.json</a></li>
<li><a href="/llms.txt"><span class="box">[ ]</span>llms.txt</a></li>
${md ? html`<li><a href="${md}"><span class="box">[ ]</span>This page as Markdown</a></li>` : ""}
</ul>
<div>
<p>Information, not advice. Every figure links to its LHDN or legal source; check it there, or with a licensed tax agent, before you file. Free to use with a link back (${SITE.license}). Updated ${ctx.updated}.</p>
<div class="theme-toggle" role="group" aria-label="Theme" style="margin-top:1.5rem">
<button type="button" data-theme-set="system" aria-pressed="true">Auto</button><button type="button" data-theme-set="light" aria-pressed="false">Light</button><button type="button" data-theme-set="dark" aria-pressed="false">Dark</button>
</div>
</div>
</footer>`
}

function badges(b: Break): Html {
  return html`<div class="meta">
${b.deadline === "dec-31" ? html`<span class="badge badge--due">Dec 31</span>` : ""}
<span class="badge">${b.kind}</span>
${b.sub_limit_of ? html`<span class="badge">Inside a limit</span>` : ""}
${b.shares_limit_with ? html`<span class="badge">Shared limit</span>` : ""}
${b.confidence !== "high" ? html`<span class="badge badge--warn">Check source</span>` : ""}
</div>`
}

function row(b: Break, ctx: Ctx): Html {
  const w = worthRm(b, ctx.top)
  const search = [b.name_en, b.name_ms, b.summary, b.law.ref, b.who].join(" ").toLowerCase()
  return html`<li class="row" data-topic="${b.topic}" data-deadline="${b.deadline}" data-search="${search}">
<h3><a href="/${b.slug}">${b.name_en}</a></h3>
<p>${b.summary}</p>
<div class="worth num">${w !== null ? html`${b.rebate_rm !== null ? "" : "Up to "}${rm(w)}<small>${b.rebate_rm !== null ? "off your tax" : `on ${rm(b.cap_rm ?? 0)}`}</small>` : html`<small>${deadlineLabel(b)}</small>`}</div>
${badges(b)}
</li>`
}

export function homePage(ctx: Ctx, breaks: Break[], rates: Rates): string {
  const dec31 = breaks.filter((b) => b.deadline === "dec-31")
  const days = Math.max(0, Math.ceil((Date.UTC(SITE.incomeYear, 11, 31, 16) - Date.parse(`${ctx.updated}T16:00:00Z`)) / 86_400_000))
  const topics = TOPICS.filter((t) => breaks.some((b) => b.topic === t.id))
  const body = html`
<section class="hero">
<h1>Every Malaysian tax relief for ${SITE.ya}</h1>
<p class="lead"><strong>${breaks.length} reliefs, rebates and rules</strong> for resident individuals, each with its limit, what it can save at the top rate of ${ctx.top}%, its deadline and the section of the Income Tax Act behind it. <strong>${dec31.length} close on 31 December.</strong></p>
<div class="actions"><a class="btn" href="/dec-31">See the ${dec31.length} that close Dec 31</a><a class="btn btn--secondary" href="/agent">Check yours with an agent</a></div>
</section>

<section class="block" aria-labelledby="numbers">
<h2 class="label" id="numbers">${SITE.ya}</h2>
<div class="stats">
<div class="stat"><b class="num">${breaks.length}</b><span>entries, each with its source</span></div>
<div class="stat"><b class="num">${dec31.length}</b><span>close on 31 December ${SITE.incomeYear}</span></div>
<div class="stat"><b class="num">${days}</b><span>days left to act on them</span></div>
<div class="stat"><b class="num">${ctx.top}%</b><span>top rate, above ${rm(rates.bands.at(-1)?.from_rm ?? 0)}</span></div>
</div>
</section>

<section class="block" aria-labelledby="all">
<h2 class="label" id="all">Every entry <span class="count num" data-count>${breaks.length}</span></h2>
<div class="body" style="max-width:none">
<form class="filters" role="search" onsubmit="return false" style="display:grid;gap:1rem;margin-bottom:1.5rem">
<label class="field"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor"/><path d="M11 11l4 4" stroke="currentColor"/></svg><span class="sr-only">Search</span><input type="search" name="q" placeholder="Search: lifestyle, SSPN, zakat, s.46…" autocomplete="off" data-search-input></label>
<div class="chips" role="group" aria-label="Filter by topic">
<button type="button" class="chip" data-filter="dec-31" aria-pressed="false">Closes Dec 31</button>
${topics.map((t) => html`<button type="button" class="chip" data-topic="${t.id}" aria-pressed="false">${t.en}</button>`)}
</div>
</form>
${topics.map(
  (t) => html`<div class="group" data-group="${t.id}" style="margin-top:2.5rem">
<h3 class="label" style="margin-bottom:0.75rem">${t.en}</h3>
<ul class="rows">${breaks.filter((b) => b.topic === t.id).map((b) => row(b, ctx))}</ul>
</div>`,
)}
<p class="empty" hidden style="margin-top:2rem;color:var(--text-weak)">Nothing matches. Try another word, or clear the filters.</p>
</div>
</section>

<section class="block" aria-labelledby="how">
<h2 class="label" id="how">How to read it</h2>
<div class="prose">
<p>A relief comes off your chargeable income, so what it saves is the amount times your own top rate. The figures here use the top rate of ${ctx.top}%; at 13% a RM2,500 relief saves RM325. A rebate comes off the tax itself, whatever your rate.</p>
<p>Some reliefs sit inside another's limit, and some share one. Each page says which, so you never count the same ringgit twice.</p>
<p>${SITE.filingNote}</p>
</div>
</section>`
  return layout(ctx, {
    path: "/",
    title: `${SITE.title}: all ${breaks.length}, with what each saves`,
    description: `All ${breaks.length} Malaysian income tax reliefs, rebates and rules for ${SITE.ya}, each with its limit, deadline and the law behind it. ${dec31.length} close 31 December.`,
    current: "home",
    md: "/breaks.md",
    body,
    jsonLd: { "@context": "https://schema.org", "@type": "Dataset", name: SITE.title, url: SITE.url, license: "https://creativecommons.org/licenses/by/4.0/", dateModified: ctx.updated, distribution: [{ "@type": "DataDownload", encodingFormat: "application/json", contentUrl: `${SITE.url}/breaks.json` }] },
  })
}

export function dec31Page(ctx: Ctx, breaks: Break[]): string {
  const due = breaks.filter((b) => b.deadline === "dec-31")
  const topics = TOPICS.filter((t) => due.some((b) => b.topic === t.id))
  const body = html`
<section class="hero">
<h1>${due.length} close on 31 December</h1>
<p class="lead">For these, the money has to be paid, spent or put in during ${SITE.incomeYear}. Pay on 1 January and it counts for next year instead. Keep the receipt in your own name.</p>
</section>
${topics.map(
  (t) => html`<section class="block"><h2 class="label">${t.en}</h2><div class="body" style="max-width:none"><ul class="rows">${due.filter((b) => b.topic === t.id).map((b) => row(b, ctx))}</ul></div></section>`,
)}`
  return layout(ctx, { path: "/dec-31", title: `${due.length} Malaysian tax reliefs that close 31 December ${SITE.incomeYear}`, description: `Pay, spend or contribute by 31 December ${SITE.incomeYear} to claim these for ${SITE.ya}.`, current: "dec-31", body })
}

export function breakPage(ctx: Ctx, b: Break): string {
  const worth = worthLine(b, ctx.top)
  const parent = b.sub_limit_of ? ctx.bySlug.get(b.sub_limit_of) : undefined
  const children = [...ctx.bySlug.values()].filter((o) => o.sub_limit_of === b.slug)
  const sharing = b.shares_limit_with ? [...ctx.bySlug.values()].filter((o) => o.shares_limit_with === b.shares_limit_with && o.slug !== b.slug) : []
  const topic = TOPICS.find((t) => t.id === b.topic)
  const body = html`
<section class="hero" style="gap:1.5rem">
<p style="font:400 var(--fs-meta)/1 var(--font-mono);color:var(--text-weak)"><a href="/#all">All</a> / ${topic?.en ?? b.topic}</p>
<h1 class="page-title" style="font-size:clamp(28px,2vw + 16px,44px)">${b.name_en}</h1>
<p style="font:400 var(--fs-ui)/1.4 var(--font-mono);color:var(--text-weak)" lang="ms">${b.name_ms}</p>
<p class="lead">${b.summary}</p>
${badges(b)}
</section>

<section class="block"><h2 class="label">At a glance</h2><div class="body">
<dl class="facts">
${worth ? html`<dt>Worth</dt><dd class="num">${worth}.${b.rebate_rm === null && b.cap_rm !== null ? ` At a 13% top rate it is ${rm(Math.round(b.cap_rm * 0.13))}.` : ""}</dd>` : ""}
${b.cap_rm !== null ? html`<dt>Limit</dt><dd class="num">${rm(b.cap_rm)}${b.cap_basis === "none" ? "" : ` ${b.cap_basis}`}</dd>` : ""}
${parent ? html`<dt>Inside</dt><dd>The <a class="link" href="/${parent.slug}">${parent.name_en}</a> limit. It does not add to it.</dd>` : ""}
${children.length ? html`<dt>Includes</dt><dd>${children.map((c, i) => html`${i ? ", " : ""}<a class="link" href="/${c.slug}">${c.name_en}</a>`)}</dd>` : ""}
${sharing.length ? html`<dt>Shares a limit</dt><dd>${sharing.map((c, i) => html`${i ? ", " : ""}<a class="link" href="/${c.slug}">${c.name_en}</a>`)}. Count them once.</dd>` : ""}
<dt>Deadline</dt><dd>${deadlineLabel(b)}${b.deadline_note ? html`. ${b.deadline_note}` : ""}</dd>
<dt>Who</dt><dd>${b.who}</dd>
<dt>Law</dt><dd>${b.law.url ? html`<a class="link" href="${b.law.url}" rel="noopener">${b.law.ref}</a>` : b.law.ref}</dd>
${b.efiling_field ? html`<dt>On the form</dt><dd>${b.efiling_field}</dd>` : ""}
${b.ya2027 ? html`<dt>YA 2027</dt><dd>${b.ya2027}</dd>` : ""}
</dl>
</div></section>

<section class="block"><h2 class="label">How to do it</h2><div class="prose"><ol>${b.steps.map((s) => html`<li>${s}</li>`)}</ol></div></section>
${b.need.length ? html`<section class="block"><h2 class="label">What you need</h2><div class="prose"><ul>${b.need.map((s) => html`<li>${s}</li>`)}</ul></div></section>` : ""}
${b.watch_out.length ? html`<section class="block"><h2 class="label">Watch out for</h2><div class="prose"><ul>${b.watch_out.map((s) => html`<li>${s}</li>`)}</ul></div></section>` : ""}
${b.open_questions.length ? html`<section class="block"><h2 class="label">${b.confidence === "high" ? "Open questions" : "Not yet confirmed"}</h2><div class="body"><div class="notice${b.confidence === "high" ? "" : " notice--warn"}"><p>${b.confidence === "high" ? html`<strong>The figures above are confirmed.</strong> These edge cases are not settled by the sources.` : html`<strong>We could not confirm these on a primary source.</strong> Check them before you rely on this entry.`}</p><ul style="margin-top:0.5rem;padding-inline-start:1.25em;list-style:square">${b.open_questions.map((s) => html`<li>${s}</li>`)}</ul></div></div></section>` : ""}
<section class="block"><h2 class="label">Sources</h2><div class="prose"><ul>${b.sources.map(
    (s) => html`<li><a href="${s.url}" rel="noopener">${s.title}</a>, read ${s.accessed}<blockquote style="margin-top:0.5rem">${s.quote}</blockquote></li>`,
  )}</ul></div></section>`
  return layout(ctx, {
    path: `/${b.slug}`,
    title: `${b.name_en} (${SITE.ya}): ${b.cap_rm !== null ? `limit ${rm(b.cap_rm)}, ` : ""}${b.deadline === "dec-31" ? "closes 31 Dec" : "how to claim"}`,
    description: b.summary,
    current: "",
    md: `/${b.slug}.md`,
    body,
  })
}

export function ratesPage(ctx: Ctx, rates: Rates): string {
  const body = html`
<section class="hero"><h1>Tax rates, ${rates.ya}</h1><p class="lead">For resident individuals, on chargeable income: what is left after reliefs. Each rate applies only to the ringgit inside its band.</p></section>
<section class="block"><h2 class="label">Bands</h2><div class="body"><div class="table-scroll"><table>
<thead><tr><th>Chargeable income</th><th class="num">Rate</th><th class="num">Tax at the top of the band</th></tr></thead>
<tbody>${rates.bands.map((b) => {
    let cum = 0
    for (const x of rates.bands) {
      if (x.from_rm >= (b.to_rm ?? Infinity)) break
      const top = Math.min(x.to_rm ?? Infinity, b.to_rm ?? Infinity)
      cum += ((top - x.from_rm) * x.rate_percent) / 100
    }
    return html`<tr><td class="num">${rm(b.from_rm)}${b.to_rm === null ? " and above" : ` – ${rm(b.to_rm)}`}</td><td class="num">${b.rate_percent}%</td><td class="num">${b.to_rm === null ? "" : rm(Math.round(cum))}</td></tr>`
  })}</tbody></table></div>
<div class="prose" style="margin-top:1.5rem"><h2>Sources</h2><ul>${rates.sources.map((s) => html`<li><a href="${s.url}" rel="noopener">${s.title}</a>, read ${s.accessed}<blockquote style="margin-top:0.5rem">${s.quote}</blockquote></li>`)}</ul></div>
</div></section>`
  return layout(ctx, { path: "/rates", title: `Malaysian income tax rates, ${rates.ya}`, description: `Resident individual tax bands for ${rates.ya}.`, current: "rates", body })
}

export function agentPage(ctx: Ctx): string {
  const body = html`
<section class="hero"><h1>Check yours with an agent</h1><p class="lead">Paste this into Claude, ChatGPT or any assistant that can read web pages, with last year's Form BE or B attached. It reads the list, picks what fits you and tells you what to do before 31 December.</p></section>
<section class="block"><h2 class="label">The prompt</h2><div class="body">
<div class="code"><div class="code__head"><span>Prompt</span><button class="btn btn--secondary" type="button" data-copy="#prompt">Copy</button></div><pre id="prompt">${AGENT_PROMPT}</pre></div>
</div></section>
<section class="block"><h2 class="label">The files</h2><div class="prose"><ul>
<li><a href="/breaks.md">breaks.md</a>: every entry, one line each, with a link to its page</li>
<li><a href="/breaks.json">breaks.json</a>: the data, with sources and quotes</li>
<li><a href="/llms.txt">llms.txt</a>: the index</li>
<li>Any page plus <code>.md</code>: the same page in Markdown</li>
</ul><p>Leave out your IC number and bank account numbers. The agent does not need them.</p></div></section>`
  return layout(ctx, { path: "/agent", title: "Check your Malaysian tax reliefs with an AI agent", description: "A prompt and the files an AI agent needs to find the reliefs that fit you.", current: "agent", md: "/agent.md", body })
}

export function aboutPage(ctx: Ctx, breaks: Break[]): string {
  const low = breaks.filter((b) => b.confidence !== "high").length
  const body = html`
<section class="hero"><h1>About</h1><p class="lead">One list of every income tax relief, rebate and rule a Malaysian resident can act on, written plainly, with the law and the LHDN page behind every figure.</p></section>
<section class="block"><h2 class="label">How it is checked</h2><div class="prose">
<p>Every limit, age and income test is taken from a primary source: LHDN (hasil.gov.my), the Income Tax Act 1967, the Finance Acts, gazetted P.U.(A) orders or the Budget tax measures. Each entry quotes the line it relies on, with the date it was read.</p>
<p>${low ? `${low} entries are marked "Check source": a figure or condition we could only confirm on a secondary source, or not at all. Their pages list what is still open.` : "Every entry is confirmed on a primary source."}</p>
<p>Information, not advice. Tax law changes every Budget. Check a figure at its source, or with a licensed tax agent, before you file.</p>
</div></section>
<section class="block"><h2 class="label">Use the data</h2><div class="prose"><p>The data is free under ${SITE.license}, with a link back. It is at <a href="/breaks.json">breaks.json</a>, and every page has a Markdown twin.</p><p>Design: the <a href="https://opencode.ai">opencode.ai</a> design system (MIT), with OpenMono and Inter (SIL OFL 1.1).</p></div></section>`
  return layout(ctx, { path: "/about", title: `About ${SITE.name}`, description: "How the list is built and checked.", current: "about", body })
}

export function notFoundPage(ctx: Ctx): string {
  const body = html`<section class="hero"><h1>Not here</h1><p class="lead">That page does not exist. The full list is on the home page.</p><div class="actions"><a class="btn" href="/">Every relief</a></div></section>`
  return layout(ctx, { path: "/404", title: `Not found · ${SITE.name}`, description: "Page not found.", current: "", body })
}

import type { Break, Rates } from "@etr/data"
import { escape, type Html, html, raw } from "./html.ts"
import { AGENT_PROMPT } from "./markdown.ts"
import { carta } from "./logo.ts"
import { AUDIENCES, INCOME_PRESETS, INCOME_STEPS, KINDS, SITE, THEME, THEME_BOOT, TOPICS } from "./site.ts"
import { baseChargeable, multiplies, saving, taxOn } from "./tax.ts"
import { deadlineLabel, rm, worthLine, worthRm } from "./worth.ts"

export type Ctx = {
  top: number
  updated: string
  assets: { css: string; js: string; fontLatin: string; data: string }
  bySlug: Map<string, Break>
  rates: Rates
  selfRelief: number
}

/** Build Malaysia's Carta in its inline lockup, then the product name. */
const logo = (): Html => html`<a class="logo" href="/">${carta({ unit: 1.5 })}<span class="logo__product">Tax relief</span></a>`

const NAV: { href: string; label: string; key: string }[] = [
  { href: "/", label: "All", key: "home" },
  { href: "/plan", label: "My plan", key: "plan" },
  { href: "/dec-31", label: "Dec 31", key: "dec-31" },
  { href: "/rates", label: "Rates", key: "rates" },
  { href: "/agent", label: "Agent", key: "agent" },
  { href: "/about", label: "About", key: "about" },
]

/** Escapes text and turns bare https URLs into links that can wrap, so a long URL never widens the page. */
function linkify(text: string): Html {
  const parts = text.split(/(https:\/\/[^\s)]+[^\s).,;:])/g)
  return raw(parts.map((p, i) => (i % 2 ? `<a class="link link--url" href="${escape(p)}">${escape(p.replace(/^https:\/\//, ""))}</a>` : escape(p))).join(""))
}

function nav(current: string, numbered: boolean): Html {
  return html`<nav class="nav" aria-label="Main"><ul>${NAV.map(
    (n, i) =>
      html`<li><a href="${n.href}"${current === n.key ? raw(' aria-current="page"') : ""}>${numbered ? html`<span class="index">[${i + 1}]</span>` : ""}<span>${n.label}</span>${n.key === "plan" ? html`<span class="plan-count num" data-plan-count hidden></span>` : ""}</a></li>`,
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
<meta name="etr-data" content="${ctx.assets.data}">
<meta name="theme-color" content="${THEME.darkMode ? "#fbfbfb" : "#f6ece3"}">
<meta property="og:type" content="website"><meta property="og:site_name" content="${SITE.name}"><meta property="og:title" content="${p.title}"><meta property="og:description" content="${p.description}"><meta property="og:url" content="${canonical}">
<meta name="twitter:card" content="summary">
${THEME.darkMode ? html`<script>${raw(THEME_BOOT)}</script>` : ""}
${p.jsonLd ? raw(`<script type="application/ld+json">${JSON.stringify(p.jsonLd).replace(/</g, "\\u003c")}</script>`) : ""}
<script type="module" src="${ctx.assets.js}"></script>
</head><body>
<a class="skip" href="#main">Skip to content</a>
<aside class="sidebar">${logo()}${nav(p.current, true)}<p class="aside">${SITE.ya}<br>Updated ${ctx.updated}</p></aside>
<header class="topbar">${logo()}${nav(p.current, false)}</header>
<main id="main">${p.body}${footer(ctx, p.md)}</main>
<div class="toast" role="status" aria-live="polite" data-toast hidden></div>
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
<p>Information, not advice. Every figure links to its LHDN or legal source; check it there, or with a licensed tax agent, before you file. Your income and plan stay in this browser; nothing is sent anywhere. Free to use with a link back (${SITE.license}). Part of <a class="link" href="${SITE.parent.url}">${SITE.parent.name}</a>. Updated ${ctx.updated}.</p>
${THEME.darkMode ? html`<div class="theme-toggle" role="group" aria-label="Theme" style="margin-top:1.5rem">
<button type="button" data-theme-set="system" aria-pressed="true">Auto</button><button type="button" data-theme-set="light" aria-pressed="false">Light</button><button type="button" data-theme-set="dark" aria-pressed="false">Dark</button>
</div>` : ""}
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

const pct = (n: number, max: number): string => `${max > 0 ? Math.max(0, Math.min(100, (n / max) * 100)).toFixed(1) : 0}%`

function saveButton(b: Break, big = false): Html {
  return html`<button type="button" class="${big ? "btn btn--secondary" : "save"}" data-save="${b.slug}" aria-pressed="false" aria-label="Add ${b.name_en} to my plan" title="Add to my plan">${big ? html`<span data-save-label>Add to my plan</span>` : raw('<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M8 3v10M3 8h10" stroke="currentColor" stroke-width="1.5"/></svg>')}</button>`
}

function row(b: Break, ctx: Ctx, max: number): Html {
  const w = worthRm(b, ctx.top)
  const search = [b.name_en, b.name_ms, b.summary, b.law.ref, b.who].join(" ").toLowerCase()
  return html`<li class="row" data-slug="${b.slug}" data-topic="${b.topic}" data-deadline="${b.deadline}" data-kind="${b.kind}" data-audience="${b.audience.join(" ")}" data-name="${b.name_en}" data-search="${search}">
<h3><a href="/${b.slug}">${b.name_en}</a></h3>
<p>${b.summary}</p>
<div class="worth num" data-worth>${w !== null ? html`<span data-worth-value>${b.rebate_rm !== null ? "" : "Up to "}${rm(w)}</span><small data-worth-note>${b.rebate_rm !== null ? "off your tax" : `on ${rm(b.cap_rm ?? 0)}${b.cap_basis === "per child" ? " a child" : b.cap_basis === "per parent" ? " a parent" : ""}`}</small><span class="meter" aria-hidden="true"><span style="width:${pct(w, max)}"></span></span>` : html`<small>${deadlineLabel(b)}</small>`}</div>
${badges(b)}
${saveButton(b)}
</li>`
}

function incomeControl(id: string): Html {
  return html`<div class="income" data-income-control>
<label class="income__field" for="${id}"><span class="income__label">Your income in ${SITE.incomeYear}</span>
<span class="income__input"><span aria-hidden="true">RM</span><input id="${id}" type="text" inputmode="numeric" autocomplete="off" placeholder="e.g. 85,000" data-income></span></label>
<div class="chips" role="group" aria-label="Pick an income">${INCOME_PRESETS.map((n) => html`<button type="button" class="chip" data-income-preset="${n}">${rm(n)}</button>`)}<button type="button" class="chip" data-income-preset="">Top rate</button></div>
<p class="income__readout" data-income-readout>Figures are at the top rate. Add your income to see what each saves you.</p>
</div>`
}

function countdown(ctx: Ctx): Html {
  const now = Date.parse(`${ctx.updated}T12:00:00+08:00`)
  const start = Date.parse(`${SITE.incomeYear}-01-01T00:00:00+08:00`)
  const end = Date.parse(`${SITE.incomeYear + 1}-01-01T00:00:00+08:00`)
  const days = Math.max(0, Math.ceil((end - now) / 86_400_000))
  const done = Math.min(1, Math.max(0, (now - start) / (end - start)))
  return html`<div class="countdown" data-countdown data-end="${end}" data-start="${start}">
<div class="countdown__head"><span><b class="num" data-countdown-days>${days}</b> days until 31 December</span><span class="num" data-countdown-pct>${Math.round(done * 100)}% of ${SITE.incomeYear} gone</span></div>
<div class="track" aria-hidden="true"><span style="width:${(done * 100).toFixed(1)}%" data-countdown-bar></span></div>
</div>`
}

function scaleChart(ctx: Ctx, breaks: Break[]): Html {
  const items = breaks
    .filter((b) => b.kind === "relief" || b.kind === "rebate")
    .map((b) => ({ b, w: worthRm(b, ctx.top) }))
    .filter((x): x is { b: Break; w: number } => x.w !== null && x.w > 0)
    .sort((a, b) => b.w - a.w)
    .slice(0, 14)
  const max = items[0]?.w ?? 1
  return html`<ol class="scale" data-scale>${items.map(
    ({ b, w }) =>
      html`<li data-slug="${b.slug}"><a href="/${b.slug}"><span class="scale__name">${b.name_en}</span><span class="scale__bar"><span style="width:${pct(w, max)}" data-scale-bar></span></span><span class="scale__value num" data-scale-value>${rm(w)}</span></a></li>`,
  )}</ol>`
}

export function homePage(ctx: Ctx, breaks: Break[], rates: Rates): string {
  const dec31 = breaks.filter((b) => b.deadline === "dec-31")
  const topics = TOPICS.filter((t) => breaks.some((b) => b.topic === t.id))
  const audiences = AUDIENCES.filter((a) => breaks.some((b) => b.audience.includes(a.id)))
  const kinds = KINDS.filter((k) => breaks.some((b) => b.kind === k.id))
  const max = Math.max(1, ...breaks.map((b) => worthRm(b, ctx.top) ?? 0))
  const withFigure = breaks.filter((b) => (b.kind === "relief" || b.kind === "rebate") && worthRm(b, ctx.top) !== null).length
  const body = html`
<section class="hero">
<h1>Every Malaysian tax relief for ${SITE.ya}</h1>
<p class="lead"><strong>${breaks.length} reliefs, rebates and rules</strong> for resident individuals, each with its limit, what it can save, its deadline and the section of the Income Tax Act behind it. <strong>${dec31.length} close on 31 December.</strong></p>
${countdown(ctx)}
<div class="actions"><a class="btn" href="/dec-31">See the ${dec31.length} that close Dec 31</a><a class="btn btn--secondary" href="/plan">Build my plan</a><a class="btn btn--ghost" href="/agent">Check with an agent</a></div>
</section>

<section class="block" aria-labelledby="scale">
<h2 class="label" id="scale">What each relief can save <span class="count num">${withFigure}</span></h2>
<div class="body" style="max-width:none">
${incomeControl("income-home")}
${scaleChart(ctx, breaks)}
<p class="hint">The largest personal reliefs and rebates. A relief comes off chargeable income, so what it saves depends on your rate; a rebate comes off the tax itself. Business deductions and tax-free income are in the full list below.</p>
</div>
</section>

<section class="block" aria-labelledby="all">
<h2 class="label" id="all">Every entry <span class="count num" data-count>${breaks.length}</span></h2>
<div class="body" style="max-width:none">
<form class="filters" role="search" onsubmit="return false">
<label class="field"><svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="none" stroke="currentColor"/><path d="M11 11l4 4" stroke="currentColor"/></svg><span class="sr-only">Search</span><input type="search" name="q" placeholder="Search: lifestyle, SSPN, zakat, s.46…" autocomplete="off" data-search-input><kbd>/</kbd></label>
<div class="filter-row"><span class="filter-row__label">Who you are</span><div class="chips" role="group" aria-label="Who you are">${audiences.map((a) => html`<button type="button" class="chip" data-who="${a.id}" aria-pressed="false">${a.en} <span class="chip__n num">${breaks.filter((b) => b.audience.includes(a.id)).length}</span></button>`)}</div></div>
<div class="filter-row"><span class="filter-row__label">When</span><div class="chips" role="group" aria-label="When"><button type="button" class="chip" data-filter="dec-31" aria-pressed="false">Closes Dec 31 <span class="chip__n num">${dec31.length}</span></button><button type="button" class="chip" data-filter="saved" aria-pressed="false">In my plan <span class="chip__n num" data-saved-n>0</span></button></div></div>
<details class="more-filters"><summary>More filters</summary>
<div class="filter-row"><span class="filter-row__label">Kind</span><div class="chips" role="group" aria-label="Kind">${kinds.map((k) => html`<button type="button" class="chip" data-kind="${k.id}" aria-pressed="false">${k.en} <span class="chip__n num">${breaks.filter((b) => b.kind === k.id).length}</span></button>`)}</div></div>
<div class="filter-row"><span class="filter-row__label">Topic</span><div class="chips" role="group" aria-label="Topic">${topics.map((t) => html`<button type="button" class="chip" data-topic="${t.id}" aria-pressed="false">${t.en}</button>`)}</div></div>
</details>
<div class="filter-bar"><label class="select">Sort <select data-sort><option value="topic">By topic</option><option value="worth">Reliefs worth most first</option><option value="az">A to Z</option><option value="due">Dec 31 first</option></select></label><button type="button" class="btn btn--ghost" data-clear hidden>Clear filters</button></div>
</form>
<nav class="toc" aria-label="Topics" data-toc>${topics.map((t) => html`<a href="#t-${t.id}">${t.en}<span class="num">${breaks.filter((b) => b.topic === t.id).length}</span></a>`)}</nav>
<ul class="rows" data-flat hidden></ul>
${topics.map(
  (t) => html`<div class="group" id="t-${t.id}" data-group="${t.id}">
<h3 class="label group__label">${t.en}</h3>
<ul class="rows">${breaks.filter((b) => b.topic === t.id).map((b) => row(b, ctx, max))}</ul>
</div>`,
)}
<p class="empty" hidden>Nothing matches. Try another word, or <button type="button" class="btn btn--ghost" data-clear>clear the filters</button>.</p>
</div>
</section>

<section class="block" aria-labelledby="how">
<h2 class="label" id="how">How to read it</h2>
<div class="prose">
<p>A relief comes off your chargeable income, so what it saves is the amount times your own rate. Without your income the figures use the top rate of ${ctx.top}%; at 11% a RM2,500 relief saves RM275. A rebate comes off the tax itself, whatever your rate.</p>
<p>Some reliefs sit inside another's limit, and some share one. Each page says which, and <a href="/plan">your plan</a> counts each ringgit once.</p>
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
  const max = Math.max(1, ...due.map((b) => worthRm(b, ctx.top) ?? 0))
  const total = due.filter((b) => b.sub_limit_of === null && b.kind === "relief").reduce((s, b) => s + (b.cap_rm ?? 0), 0)
  const body = html`
<section class="hero">
<h1>${due.length} close on 31 December</h1>
<p class="lead">For these, the money has to be paid, spent or put in during ${SITE.incomeYear}. Pay on 1 January and it counts for next year instead. Keep the receipt in your own name.</p>
${countdown(ctx)}
<div class="stats">
<div class="stat"><b class="num">${due.length}</b><span>entries with a 31 December deadline</span></div>
<div class="stat"><b class="num">${rm(total)}</b><span>of relief limits between them, before per-child limits</span></div>
</div>
</section>
<section class="block"><h2 class="label">At your income</h2><div class="body" style="max-width:none">${incomeControl("income-dec31")}</div></section>
${topics.map(
  (t) => html`<section class="block"><h2 class="label">${t.en}</h2><div class="body" style="max-width:none"><ul class="rows">${due.filter((b) => b.topic === t.id).map((b) => row(b, ctx, max))}</ul></div></section>`,
)}`
  return layout(ctx, { path: "/dec-31", title: `${due.length} Malaysian tax reliefs that close 31 December ${SITE.incomeYear}`, description: `Pay, spend or contribute by 31 December ${SITE.incomeYear} to claim these for ${SITE.ya}.`, current: "dec-31", body })
}

/** Bars of what a break's full limit saves at a range of incomes. */
function savingsChart(ctx: Ctx, b: Break): Html {
  if (b.kind === "rebate" && b.rebate_rm !== null) return html``
  if (b.cap_rm === null || !(b.kind === "relief" || b.kind === "deduction" || b.kind === "exemption")) return html``
  const bands = ctx.rates.bands
  const points = INCOME_STEPS.map((inc) => ({ inc, s: saving(bands, b.slug === "self-relief" ? inc : baseChargeable(inc, ctx.selfRelief), b.cap_rm ?? 0) }))
  const max = Math.max(1, ...points.map((p) => p.s))
  return html`<section class="block"><h2 class="label">What it saves, by income</h2><div class="body">
<ol class="cols" aria-label="Saving from the full ${rm(b.cap_rm)} limit at each yearly income">${points.map(
    (p) =>
      html`<li><span class="cols__value num">${rm(Math.round(p.s))}</span><span class="cols__bar"><span style="height:${pct(p.s, max)}"></span></span><span class="cols__label num">${p.inc >= 1_000_000 ? `RM${p.inc / 1_000_000}m` : `RM${p.inc / 1000}k`}</span></li>`,
  )}</ol>
<p class="hint">The full ${rm(b.cap_rm)}${b.cap_basis === "per child" ? " for one child" : b.cap_basis === "per parent" ? " for one parent" : ""}, at each yearly income${b.slug === "self-relief" ? " with no other relief" : ` after the automatic ${rm(ctx.selfRelief)} self relief and nothing else`}.</p>
</div></section>`
}

function limitChart(ctx: Ctx, b: Break): Html {
  const root = b.sub_limit_of ? ctx.bySlug.get(b.sub_limit_of) : b
  if (!root || root.cap_rm === null) return html``
  const kids = [...ctx.bySlug.values()].filter((o) => o.sub_limit_of === root.slug && o.cap_rm !== null)
  if (!kids.length) return html``
  return html`<section class="block"><h2 class="label">Inside the limit</h2><div class="body">
<ul class="limits">
<li class="limits__root${root.slug === b.slug ? " is-current" : ""}"><a href="/${root.slug}"><span class="limits__name">${root.name_en}</span><span class="limits__bar"><span style="width:100%"></span></span><span class="num">${rm(root.cap_rm)}</span></a></li>
${kids.map(
  (k) =>
    html`<li class="${k.slug === b.slug ? "is-current" : ""}"><a href="/${k.slug}"><span class="limits__name">${k.name_en}</span><span class="limits__bar"><span style="width:${pct(k.cap_rm ?? 0, root.cap_rm ?? 1)}"></span></span><span class="num">${rm(k.cap_rm ?? 0)}</span></a></li>`,
)}
</ul>
<p class="hint">Each part has its own cap, but together they can never pass ${rm(root.cap_rm)}.</p>
</div></section>`
}

function calculator(ctx: Ctx, b: Break): Html {
  const counts = b.kind === "relief" && b.cap_rm !== null
  const isRebate = b.kind === "rebate" && b.rebate_rm !== null
  if (!counts && !isRebate) return html``
  const unit = b.cap_basis === "per child" ? "children" : b.cap_basis === "per parent" ? "parents" : null
  return html`<section class="block"><h2 class="label">Your saving</h2><div class="body">
<div class="calc" data-calc="${b.slug}">
<div class="calc__inputs">
<label class="calc__field"><span>Your income in ${SITE.incomeYear}</span><span class="income__input"><span aria-hidden="true">RM</span><input type="text" inputmode="numeric" autocomplete="off" placeholder="e.g. 85,000" data-income></span></label>
${counts ? html`<label class="calc__field"><span>You spend or pay</span><span class="income__input"><span aria-hidden="true">RM</span><input type="text" inputmode="numeric" autocomplete="off" value="${(b.cap_rm ?? 0).toLocaleString("en-MY")}" data-calc-amount></span></label>` : ""}
${unit && multiplies(b.cap_basis) ? html`<label class="calc__field calc__field--short"><span>How many ${unit}</span><span class="income__input"><input type="number" min="1" max="20" value="1" data-calc-count></span></label>` : ""}
</div>
<div class="calc__out" aria-live="polite">
<b class="num" data-calc-saving>—</b>
<span data-calc-detail>Add your income to see what this cuts from your tax.</span>
</div>
</div>
</div></section>`
}

export function breakPage(ctx: Ctx, b: Break): string {
  const worth = worthLine(b, ctx.top)
  const parent = b.sub_limit_of ? ctx.bySlug.get(b.sub_limit_of) : undefined
  const children = [...ctx.bySlug.values()].filter((o) => o.sub_limit_of === b.slug)
  // A sub-limit already shown under Inside/Includes is not repeated as a shared limit.
  const sharing = b.shares_limit_with
    ? [...ctx.bySlug.values()].filter((o) => o.shares_limit_with === b.shares_limit_with && o.slug !== b.slug && o.slug !== b.sub_limit_of && o.sub_limit_of !== b.slug)
    : []
  const topic = TOPICS.find((t) => t.id === b.topic)
  const related = [...ctx.bySlug.values()].filter((o) => o.topic === b.topic && o.slug !== b.slug && o.sub_limit_of !== b.slug && o.slug !== b.sub_limit_of).slice(0, 6)
  const body = html`
<section class="hero" style="gap:1.5rem">
<p class="crumbs"><a href="/#all">All</a> / <a href="/?topic=${b.topic}#all">${topic?.en ?? b.topic}</a></p>
<h1 class="page-title" style="font-size:clamp(28px,2vw + 16px,44px)">${b.name_en}</h1>
<p style="font:400 var(--fs-ui)/1.4 var(--font-mono);color:var(--text-weak)" lang="ms">${b.name_ms}</p>
<p class="lead">${b.summary}</p>
${badges(b)}
<div class="actions">${saveButton(b, true)}<a class="btn btn--ghost" href="/${b.slug}.md">Markdown</a></div>
</section>

<section class="block"><h2 class="label">At a glance</h2><div class="body">
<dl class="facts">
${worth ? html`<dt>Worth</dt><dd class="num">${worth}.</dd>` : ""}
${b.cap_rm !== null ? html`<dt>Limit</dt><dd class="num">${rm(b.cap_rm)}${b.cap_basis === "none" ? "" : ` ${b.cap_basis}`}</dd>` : ""}
${parent ? html`<dt>Inside</dt><dd>The <a class="link" href="/${parent.slug}">${parent.name_en}</a> limit. It does not add to it.</dd>` : ""}
${children.length ? html`<dt>Includes</dt><dd>${children.map((c, i) => html`${i ? ", " : ""}<a class="link" href="/${c.slug}">${c.name_en}</a>`)}</dd>` : ""}
${sharing.length ? html`<dt>Shares a limit</dt><dd>${sharing.map((c, i) => html`${i ? ", " : ""}<a class="link" href="/${c.slug}">${c.name_en}</a>`)}. Count them once.</dd>` : ""}
<dt>Deadline</dt><dd>${deadlineLabel(b)}${b.deadline_note ? html`. ${b.deadline_note}` : ""}</dd>
<dt>Who</dt><dd>${linkify(b.who)}</dd>
<dt>Law</dt><dd>${b.law.url ? html`<a class="link" href="${b.law.url}" rel="noopener">${b.law.ref}</a>` : b.law.ref}</dd>
${b.efiling_field ? html`<dt>On the form</dt><dd>${linkify(b.efiling_field)}</dd>` : ""}
${b.ya2027 ? html`<dt>YA 2027</dt><dd>${linkify(b.ya2027)}</dd>` : ""}
</dl>
</div></section>

${calculator(ctx, b)}
${savingsChart(ctx, b)}
${limitChart(ctx, b)}

<section class="block"><h2 class="label">How to do it</h2><div class="body"><ol class="steps">${b.steps.map((s) => html`<li>${linkify(s)}</li>`)}</ol></div></section>
${b.need.length ? html`<section class="block"><h2 class="label">What you need</h2><div class="body"><ul class="checklist" data-checklist="${b.slug}">${b.need.map((s, i) => html`<li><label><input type="checkbox" data-check="${i}"><span>${s}</span></label></li>`)}</ul></div></section>` : ""}
${b.watch_out.length ? html`<section class="block"><h2 class="label">Watch out for</h2><div class="prose"><ul>${b.watch_out.map((s) => html`<li>${linkify(s)}</li>`)}</ul></div></section>` : ""}
${b.open_questions.length ? html`<section class="block"><h2 class="label">Not yet confirmed</h2><div class="body"><div class="notice notice--warn"><p><strong>We could not settle these on a primary source.</strong> Check them before you rely on this entry.</p><ul style="margin-top:0.5rem;padding-inline-start:1.25em;list-style:square">${b.open_questions.map((s) => html`<li>${s}</li>`)}</ul></div></div></section>` : ""}
<section class="block"><h2 class="label">Sources <span class="count num">${b.sources.length}</span></h2><div class="body"><ul class="sources">${b.sources.map(
    (s) => html`<li><details><summary><a href="${s.url}" rel="noopener">${s.title}</a><span class="sources__date">read ${s.accessed}</span></summary><blockquote>${s.quote}</blockquote></details></li>`,
  )}</ul></div></section>
${related.length ? html`<section class="block"><h2 class="label">Also in ${topic?.en ?? b.topic}</h2><div class="body" style="max-width:none"><ul class="rows">${related.map((o) => row(o, ctx, Math.max(1, ...related.map((r) => worthRm(r, ctx.top) ?? 0))))}</ul></div></section>` : ""}`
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
  const maxRate = Math.max(...rates.bands.map((b) => b.rate_percent))
  const body = html`
<section class="hero"><h1>Tax rates, ${rates.ya}</h1><p class="lead">For resident individuals, on chargeable income: what is left after reliefs. Each rate applies only to the ringgit inside its band, so moving up a band never makes your whole income dearer.</p></section>

<section class="block"><h2 class="label">Your tax</h2><div class="body">
<div class="calc" data-rates-calc>
<div class="calc__inputs">
<label class="calc__field"><span>Chargeable income</span><span class="income__input"><span aria-hidden="true">RM</span><input type="text" inputmode="numeric" autocomplete="off" placeholder="e.g. 76,000" data-chargeable></span></label>
</div>
<div class="stats stats--tight">
<div class="stat"><b class="num" data-r-tax>—</b><span>tax before rebates</span></div>
<div class="stat"><b class="num" data-r-eff>—</b><span>of chargeable income, on average</span></div>
<div class="stat"><b class="num" data-r-marg>—</b><span>on your next ringgit</span></div>
</div>
</div>
</div></section>

<section class="block"><h2 class="label">The bands</h2><div class="body">
<ol class="cols cols--rates" data-band-cols>${rates.bands.map(
    (b, i) =>
      html`<li data-band="${i}"><span class="cols__value num">${b.rate_percent}%</span><span class="cols__bar"><span style="height:${pct(Math.max(b.rate_percent, 0.6), maxRate)}"></span></span><span class="cols__label num">${b.to_rm === null ? `${short(b.from_rm)}+` : short(b.to_rm)}</span></li>`,
  )}</ol>
<div class="table-scroll" style="margin-top:2rem"><table data-band-table>
<thead><tr><th>Chargeable income</th><th class="num">Rate</th><th class="num">Tax at the top of the band</th><th class="num">Your tax in this band</th></tr></thead>
<tbody>${rates.bands.map((b, i) => {
    const cum = b.to_rm === null ? null : taxOn(rates.bands, b.to_rm)
    return html`<tr data-band="${i}"><td class="num">${rm(b.from_rm)}${b.to_rm === null ? " and above" : ` – ${rm(b.to_rm)}`}</td><td class="num">${b.rate_percent}%</td><td class="num">${cum === null ? "" : rm(Math.round(cum))}</td><td class="num" data-band-tax></td></tr>`
  })}</tbody></table></div>
<div class="prose" style="margin-top:1.5rem"><h2>Sources</h2><ul>${rates.sources.map((s) => html`<li><a href="${s.url}" rel="noopener">${s.title}</a>, read ${s.accessed}<blockquote style="margin-top:0.5rem">${s.quote}</blockquote></li>`)}</ul></div>
</div></section>`
  return layout(ctx, { path: "/rates", title: `Malaysian income tax rates, ${rates.ya}`, description: `Resident individual tax bands for ${rates.ya}, with a calculator.`, current: "rates", body })
}

const short = (n: number): string => (n >= 1_000_000 ? `${n / 1_000_000}m` : `${n / 1000}k`)

export function planPage(ctx: Ctx, breaks: Break[]): string {
  const starters = breaks.filter((b) => b.kind === "relief" && b.sub_limit_of === null && b.slug !== "self-relief" && b.cap_rm !== null && b.audience.includes("everyone")).slice(0, 10)
  const body = html`
<section class="hero"><h1>My plan</h1><p class="lead">Pick the reliefs and rebates you can claim, say what you spent, and see your ${SITE.ya} tax with them. Limits inside limits are counted once. Everything stays in this browser.</p></section>

<section class="block"><h2 class="label">Your income</h2><div class="body">
<label class="calc__field"><span>Total income in ${SITE.incomeYear}, after tax-free income</span><span class="income__input"><span aria-hidden="true">RM</span><input type="text" inputmode="numeric" autocomplete="off" placeholder="e.g. 85,000" data-income data-plan-income></span></label>
<p class="hint">Your employment, business, rental and other taxable income for the year, before reliefs. The ${rm(ctx.selfRelief)} self relief is added for you.</p>
</div></section>

<section class="block"><h2 class="label">Your tax</h2><div class="body" style="max-width:none" data-plan-summary>
<div class="stats">
<div class="stat"><b class="num" data-p-saved>—</b><span>saved by your plan</span></div>
<div class="stat"><b class="num" data-p-tax>—</b><span>tax with your plan</span></div>
<div class="stat"><b class="num" data-p-before>—</b><span>tax with self relief only</span></div>
<div class="stat"><b class="num" data-p-rate>—</b><span>rate on your next ringgit</span></div>
</div>
<div class="split" aria-hidden="true" data-p-split><span class="split__relief"></span><span class="split__taxed"></span></div>
<p class="split__legend"><span class="key key--relief"></span>Reliefs <b class="num" data-p-reliefs>—</b><span class="key key--taxed"></span>Chargeable <b class="num" data-p-chargeable>—</b></p>
</div></section>

<section class="block"><h2 class="label">In your plan <span class="count num" data-plan-count-label>0</span></h2><div class="body" style="max-width:none">
<ul class="plan" data-plan-list></ul>
<div class="plan-empty" data-plan-empty>
<p>Nothing yet. Add entries with the <b>+</b> on any list, or start with these:</p>
<ul class="quick">${starters.map((b) => html`<li><button type="button" class="chip" data-save="${b.slug}" aria-pressed="false">+ ${b.name_en}</button></li>`)}</ul>
</div>
<div class="actions" style="margin-top:1.5rem"><a class="btn btn--secondary" href="/#all">Add more</a><button type="button" class="btn btn--ghost" data-plan-copy>Copy as text</button><button type="button" class="btn btn--ghost" data-plan-clear>Clear plan</button></div>
</div></section>

<section class="block"><h2 class="label">What this is</h2><div class="prose">
<p>An estimate for a resident individual using the ${SITE.ya} bands. It does not know your exempt income, business deductions or monthly tax deductions (PCB) already paid, and it trusts the amounts you type. Entries that are rules, exemptions or business deductions sit in your plan as reminders but do not change the sum.</p>
</div></section>`
  return layout(ctx, { path: "/plan", title: `My ${SITE.ya} tax relief plan`, description: "Pick your Malaysian tax reliefs, enter what you spent and see your tax.", current: "plan", body })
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
  const sources = breaks.reduce((n, b) => n + b.sources.length, 0)
  const body = html`
<section class="hero"><h1>About</h1><p class="lead">One list of every income tax relief, rebate and rule a Malaysian resident can act on, written plainly, with the law and the LHDN page behind every figure.</p>
<div class="stats">
<div class="stat"><b class="num">${breaks.length}</b><span>entries</span></div>
<div class="stat"><b class="num">${sources}</b><span>quoted sources</span></div>
<div class="stat"><b class="num">${breaks.length - low}</b><span>confirmed on a primary source</span></div>
</div></section>
<section class="block"><h2 class="label">How it is checked</h2><div class="prose">
<p>Every limit, age and income test is taken from a primary source: LHDN (hasil.gov.my), the Income Tax Act 1967, the Finance Acts, gazetted P.U.(A) orders or the Budget tax measures. Each entry quotes the line it relies on, with the date it was read, and a test fails the build if any ringgit figure is missing from its quotes.</p>
<p>${low ? `${low} entries are marked "Check source": something we could not settle on a primary source. Their pages list what is still open.` : "Every entry is confirmed on a primary source."}</p>
<p>Information, not advice. Tax law changes every Budget. Check a figure at its source, or with a licensed tax agent, before you file.</p>
</div></section>
<section class="block"><h2 class="label">Use the data</h2><div class="prose"><p>The data is free under ${SITE.license}, with a link back. It is at <a href="/breaks.json">breaks.json</a>, and every page has a Markdown twin.</p><p>Part of <a href="${SITE.parent.url}">${SITE.parent.name}</a>, with its logo, colours and type: Cal Sans, Geist and Paper Mono (SIL OFL 1.1). Layout and components from the <a href="https://opencode.ai">opencode.ai</a> design system (MIT).</p></div></section>`
  return layout(ctx, { path: "/about", title: `About ${SITE.name}`, description: "How the list is built and checked.", current: "about", body })
}

export function notFoundPage(ctx: Ctx): string {
  const body = html`<section class="hero"><h1>Not here</h1><p class="lead">That page does not exist. The full list is on the home page.</p><div class="actions"><a class="btn" href="/">Every relief</a></div></section>`
  return layout(ctx, { path: "/404", title: `Not found · ${SITE.name}`, description: "Page not found.", current: "", body })
}


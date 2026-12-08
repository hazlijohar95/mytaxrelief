import { baseChargeable, type ClientData, type Entry, marginalRate, multiplies, type Pick, plan, saving, taxOn } from "./tax.ts"

const root = document.documentElement
const $ = <T extends Element = HTMLElement>(sel: string, scope: ParentNode = document): T | null => scope.querySelector<T>(sel)
const $$ = <T extends Element = HTMLElement>(sel: string, scope: ParentNode = document): T[] => [...scope.querySelectorAll<T>(sel)]

/** An income well inside the top band, for "at the top rate" figures. */
const TOP_INCOME = 1e10

const rm = (n: number): string => `RM${Math.round(n).toLocaleString("en-MY")}`
const parseRm = (s: string): number | null => {
  const n = Number(s.replace(/[^\d.]/g, ""))
  return s.trim() === "" || !Number.isFinite(n) ? null : n
}

function el<K extends keyof HTMLElementTagNameMap>(tag: K, attrs: Record<string, string> = {}, ...kids: (Node | string | null)[]): HTMLElementTagNameMap[K] {
  const e = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v)
  for (const k of kids) if (k !== null) e.append(k)
  return e
}

// ── Storage: income and plan live in localStorage only ──

const store = {
  get<T>(key: string, fallback: T): T {
    try {
      const v = localStorage.getItem(key)
      return v === null ? fallback : (JSON.parse(v) as T)
    } catch {
      return fallback
    }
  },
  set(key: string, value: unknown): void {
    try {
      if (value === null) localStorage.removeItem(key)
      else localStorage.setItem(key, JSON.stringify(value))
    } catch {
      /* private mode: the page still works for this visit */
    }
  },
}

let income: number | null = store.get<number | null>("income", null)
let picks: Record<string, Pick> = store.get<Record<string, Pick>>("plan", {})
const listeners: (() => void)[] = []
const changed = (): void => listeners.forEach((f) => f())
const onChange = (f: () => void): void => {
  listeners.push(f)
}

function setIncome(n: number | null): void {
  income = n !== null && n > 0 ? Math.round(n) : null
  store.set("income", income)
  changed()
}
function setPicks(next: Record<string, Pick>): void {
  picks = next
  store.set("plan", picks)
  changed()
}

let dataPromise: Promise<ClientData> | null = null
function data(): Promise<ClientData> {
  if (!dataPromise) {
    const url = $<HTMLMetaElement>('meta[name="etr-data"]')?.content
    dataPromise = url ? fetch(url).then((r) => r.json() as Promise<ClientData>) : Promise.reject(new Error("no data"))
  }
  return dataPromise
}

// ── Theme, copy, toast ──

function setTheme(mode: string): void {
  if (mode === "light" || mode === "dark") {
    root.dataset.theme = mode
    store.set("theme", mode)
  } else {
    delete root.dataset.theme
    store.set("theme", null)
  }
  for (const b of $$<HTMLButtonElement>("[data-theme-set]")) b.setAttribute("aria-pressed", String(b.dataset.themeSet === (root.dataset.theme ?? "system")))
}
function initTheme(): void {
  for (const b of $$<HTMLButtonElement>("[data-theme-set]")) b.addEventListener("click", () => setTheme(b.dataset.themeSet ?? "system"))
  setTheme(root.dataset.theme ?? "system")
}

let toastTimer = 0
function toast(msg: string, link?: { href: string; label: string }): void {
  const t = $("[data-toast]")
  if (!t) return
  t.replaceChildren(msg, ...(link ? [" ", el("a", { href: link.href }, link.label)] : []))
  t.hidden = false
  t.classList.add("is-in")
  clearTimeout(toastTimer)
  toastTimer = window.setTimeout(() => {
    t.classList.remove("is-in")
    window.setTimeout(() => (t.hidden = true), 200)
  }, 2600)
}

async function copyText(text: string, button: HTMLElement): Promise<void> {
  await navigator.clipboard.writeText(text)
  const label = button.textContent
  button.textContent = "Copied"
  setTimeout(() => (button.textContent = label), 1500)
}
function initCopy(): void {
  for (const b of $$<HTMLButtonElement>("[data-copy]"))
    b.addEventListener("click", () => {
      const target = $(b.dataset.copy ?? "")
      if (target?.textContent) void copyText(target.textContent, b)
    })
}

// ── Countdown to 31 December, live ──

function initCountdown(): void {
  for (const c of $$("[data-countdown]")) {
    const start = Number(c.dataset.start)
    const end = Number(c.dataset.end)
    const now = Date.now()
    if (!(now > start && now < end)) continue
    const days = Math.ceil((end - now) / 86_400_000)
    const done = (now - start) / (end - start)
    const d = $("[data-countdown-days]", c)
    const p = $("[data-countdown-pct]", c)
    const bar = $("[data-countdown-bar]", c)
    if (d) d.textContent = String(days)
    if (p) p.textContent = p.textContent?.replace(/^\d+%/, `${Math.round(done * 100)}%`) ?? ""
    if (bar) bar.style.width = `${(done * 100).toFixed(1)}%`
  }
}

// ── Income inputs: every [data-income] field shows and sets the same number ──

function initIncome(): void {
  const inputs = $$<HTMLInputElement>("[data-income]")
  const show = (): void => {
    for (const i of inputs) if (document.activeElement !== i) i.value = income === null ? "" : income.toLocaleString("en-MY")
    for (const p of $$<HTMLButtonElement>("[data-income-preset]")) p.setAttribute("aria-pressed", String((p.dataset.incomePreset ? Number(p.dataset.incomePreset) : null) === income))
  }
  for (const i of inputs) {
    i.addEventListener("input", () => setIncome(parseRm(i.value)))
    i.addEventListener("blur", show)
  }
  for (const p of $$<HTMLButtonElement>("[data-income-preset]")) p.addEventListener("click", () => setIncome(p.dataset.incomePreset ? Number(p.dataset.incomePreset) : null))
  onChange(show)
  show()
}

/** What an entry's full limit saves at the stored income, or null if it has no fixed figure. */
function entryWorth(d: ClientData, e: Entry, inc: number): number | null {
  const chargeable = baseChargeable(inc, d.selfRelief)
  if (e.kind === "rebate") {
    if (e.rebate === null) return null
    const ceiling = d.rebateCeilings[e.slug]
    return ceiling !== undefined && chargeable > ceiling ? 0 : Math.min(e.rebate, taxOn(d.bands, chargeable))
  }
  if (e.cap === null || !(e.kind === "relief" || e.kind === "deduction" || e.kind === "exemption")) return null
  // Self relief is already inside the base, so its worth is measured from income with no relief at all.
  if (e.slug === "self-relief") return saving(d.bands, inc, e.cap)
  return saving(d.bands, chargeable, e.cap)
}

function initWorth(d: ClientData): void {
  const bySlug = new Map(d.entries.map((e) => [e.slug, e]))
  const rows = $$(".row[data-slug]")
  const readout = $("[data-income-readout]")
  const scale = $("[data-scale]")
  const originals = new Map<Element, string>()
  for (const r of rows) {
    const w = $("[data-worth]", r)
    if (w) originals.set(w, w.innerHTML)
  }
  const scaleOriginal = scale?.innerHTML ?? ""

  const update = (): void => {
    if (readout) {
      if (income === null) readout.textContent = "Figures are at the top rate. Add your income to see what each saves you."
      else {
        const c = baseChargeable(income, d.selfRelief)
        readout.replaceChildren(
          "At ",
          el("b", { class: "num" }, rm(income)),
          " your top rate is ",
          el("b", { class: "num" }, `${marginalRate(d.bands, c)}%`),
          " and tax before other reliefs is ",
          el("b", { class: "num" }, rm(taxOn(d.bands, c))),
          ". Every figure below is what it saves you.",
        )
      }
    }

    const values = new Map<string, number>()
    for (const r of rows) {
      const e = bySlug.get(r.dataset.slug ?? "")
      const w = $("[data-worth]", r)
      if (!e || !w) continue
      const v = entryWorth(d, e, income ?? TOP_INCOME)
      if (v !== null) values.set(e.slug, v)
      if (income === null) {
        w.innerHTML = originals.get(w) ?? ""
        continue
      }
      if (v === null) continue
      const per = e.basis === "per child" ? " a child" : e.basis === "per parent" ? " a parent" : ""
      w.replaceChildren(
        el("span", { "data-worth-value": "" }, v === 0 ? "RM0" : `${e.kind === "rebate" ? "" : "Saves "}${rm(v)}`),
        el("small", {}, e.kind === "rebate" ? (v === 0 ? "not at your income" : "off your tax") : `on ${rm(e.cap ?? 0)}${per}`),
        el("span", { class: "meter", "aria-hidden": "true" }, el("span", {})),
      )
    }
    const max = Math.max(1, ...values.values())
    for (const r of rows) {
      const v = values.get(r.dataset.slug ?? "")
      r.dataset.value = String(v ?? -1)
      const bar = $<HTMLElement>(".meter > span", r)
      if (bar && v !== undefined && income !== null) bar.style.width = `${((v / max) * 100).toFixed(1)}%`
    }

    if (scale) {
      if (income === null) scale.innerHTML = scaleOriginal
      else {
        const items = d.entries
          .filter((e) => e.kind === "relief" || e.kind === "rebate")
          .map((e) => ({ e, v: entryWorth(d, e, income!) }))
          .filter((x): x is { e: Entry; v: number } => x.v !== null && x.v > 0)
          .sort((a, b) => b.v - a.v)
          .slice(0, 14)
        const top = items[0]?.v ?? 1
        scale.replaceChildren(
          ...items.map(({ e, v }) => {
            const bar = el("span", {})
            bar.style.width = `${((v / top) * 100).toFixed(1)}%`
            return el("li", { "data-slug": e.slug }, el("a", { href: `/${e.slug}` }, el("span", { class: "scale__name" }, e.name), el("span", { class: "scale__bar" }, bar), el("span", { class: "scale__value num" }, rm(v))))
          }),
        )
        if (!items.length) scale.replaceChildren(el("li", { class: "scale__none" }, "At this income there is no tax to save."))
      }
    }
    sortHook()
  }
  onChange(update)
  update()
}

// ── Filters, search and sort on the home list ──

let sortHook: () => void = () => {}

function initFilters(): void {
  const input = $<HTMLInputElement>("[data-search-input]")
  if (!input) return
  const rows = $$(".row[data-search]")
  const groups = $$("[data-group]")
  const flat = $<HTMLUListElement>("[data-flat]")
  const count = $("[data-count]")
  const empty = $(".empty")
  const sortSel = $<HTMLSelectElement>("[data-sort]")
  const clears = $$<HTMLButtonElement>("[data-clear]")
  const home = new Map(rows.map((r, i) => [r, { parent: r.parentElement!, i }]))
  const toc = $("[data-toc]")
  const tocLinks = new Map(groups.map((g) => [g, toc?.querySelector<HTMLElement>(`a[href="#t-${g.dataset.group}"]`) ?? null]))

  const params = new URLSearchParams(location.search)
  const sets = {
    who: new Set((params.get("who") ?? "").split(",").filter(Boolean)),
    kind: new Set((params.get("kind") ?? "").split(",").filter(Boolean)),
    topic: new Set((params.get("topic") ?? "").split(",").filter(Boolean)),
  }
  const flags = { due: params.get("due") === "1", saved: params.get("saved") === "1" }
  input.value = params.get("q") ?? ""
  if (sortSel) sortSel.value = params.get("sort") ?? "topic"

  const chipGroups: [keyof typeof sets, string][] = [
    ["who", "who"],
    ["kind", "kind"],
    ["topic", "topic"],
  ]

  function arrange(): void {
    const mode = sortSel?.value ?? "topic"
    if (!flat) return
    if (toc) toc.hidden = mode !== "topic"
    if (mode === "topic") {
      flat.hidden = true
      for (const [r, h] of [...home].sort((a, b) => a[1].i - b[1].i)) h.parent.append(r)
      for (const g of groups) {
        g.hidden = !g.querySelector(".row:not([hidden])")
        const link = tocLinks.get(g)
        if (link) link.hidden = g.hidden
      }
      return
    }
    const sorted = [...rows].sort((a, b) => {
      if (mode === "az") return (a.dataset.name ?? "").localeCompare(b.dataset.name ?? "")
      if (mode === "due") return Number(b.dataset.deadline === "dec-31") - Number(a.dataset.deadline === "dec-31") || Number(b.dataset.value ?? -1) - Number(a.dataset.value ?? -1)
      // Personal reliefs and rebates first: a RM50,000 business deduction is worth more on paper but few can claim it.
      const personal = (r: HTMLElement): number => Number(r.dataset.kind === "relief" || r.dataset.kind === "rebate")
      return personal(b) - personal(a) || Number(b.dataset.value ?? -1) - Number(a.dataset.value ?? -1) || (a.dataset.name ?? "").localeCompare(b.dataset.name ?? "")
    })
    flat.replaceChildren(...sorted)
    flat.hidden = false
    for (const g of groups) g.hidden = true
  }
  sortHook = arrange

  function apply(): void {
    const words = input!.value.toLowerCase().split(/\s+/).filter(Boolean)
    let shown = 0
    for (const r of rows) {
      const aud = (r.dataset.audience ?? "").split(" ")
      const ok =
        (sets.who.size === 0 || aud.some((a) => sets.who.has(a))) &&
        (sets.kind.size === 0 || sets.kind.has(r.dataset.kind ?? "")) &&
        (sets.topic.size === 0 || sets.topic.has(r.dataset.topic ?? "")) &&
        (!flags.due || r.dataset.deadline === "dec-31") &&
        (!flags.saved || (r.dataset.slug ?? "") in picks) &&
        words.every((w) => (r.dataset.search ?? "").includes(w))
      r.hidden = !ok
      if (ok) shown++
    }
    arrange()
    for (const [key, attr] of chipGroups) for (const c of $$<HTMLButtonElement>(`.chip[data-${attr}]`)) c.setAttribute("aria-pressed", String(sets[key].has(c.getAttribute(`data-${attr}`) ?? "")))
    $('.chip[data-filter="dec-31"]')?.setAttribute("aria-pressed", String(flags.due))
    $('.chip[data-filter="saved"]')?.setAttribute("aria-pressed", String(flags.saved))
    if (count) count.textContent = String(shown)
    if (empty) empty.hidden = shown > 0
    const active = words.length > 0 || flags.due || flags.saved || Object.values(sets).some((s) => s.size > 0)
    for (const c of clears) if (!c.closest(".empty")) c.hidden = !active

    const next = new URLSearchParams()
    if (input!.value) next.set("q", input!.value)
    for (const [key] of chipGroups) if (sets[key].size) next.set(key, [...sets[key]].join(","))
    if (flags.due) next.set("due", "1")
    if (flags.saved) next.set("saved", "1")
    if (sortSel && sortSel.value !== "topic") next.set("sort", sortSel.value)
    const qs = next.toString()
    history.replaceState(null, "", qs ? `?${qs}${location.hash || "#all"}` : location.pathname + location.hash)
  }

  input.addEventListener("input", apply)
  sortSel?.addEventListener("change", apply)
  for (const [key, attr] of chipGroups)
    for (const c of $$<HTMLButtonElement>(`.chip[data-${attr}]`))
      c.addEventListener("click", () => {
        const v = c.getAttribute(`data-${attr}`) ?? ""
        if (sets[key].has(v)) sets[key].delete(v)
        else sets[key].add(v)
        apply()
      })
  $('.chip[data-filter="dec-31"]')?.addEventListener("click", () => {
    flags.due = !flags.due
    apply()
  })
  $('.chip[data-filter="saved"]')?.addEventListener("click", () => {
    flags.saved = !flags.saved
    apply()
  })
  for (const c of clears)
    c.addEventListener("click", () => {
      input.value = ""
      for (const s of Object.values(sets)) s.clear()
      flags.due = flags.saved = false
      apply()
    })
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && !(document.activeElement instanceof HTMLInputElement)) {
      e.preventDefault()
      input.focus()
    }
  })
  onChange(() => {
    if (flags.saved) apply()
  })
  if ([...params.keys()].length || (sortSel && sortSel.value !== "topic")) apply()
  if (sets.kind.size || sets.topic.size) {
    const more = $<HTMLDetailsElement>(".more-filters")
    if (more) more.open = true
  }
}

// ── Save to plan ──

function initSave(d: ClientData | null): void {
  const bySlug = new Map((d?.entries ?? []).map((e) => [e.slug, e]))
  document.addEventListener("click", (ev) => {
    const b = (ev.target as Element | null)?.closest<HTMLButtonElement>("[data-save]")
    if (!b) return
    ev.preventDefault()
    const slug = b.dataset.save ?? ""
    const next = { ...picks }
    const e = bySlug.get(slug)
    if (slug in next) {
      delete next[slug]
      toast(`Removed ${e?.name ?? "it"} from your plan.`)
    } else {
      next[slug] = { amount: e?.kind === "rebate" ? (e.rebate ?? 0) : (e?.cap ?? 0), count: 1 }
      toast(`Added ${e?.name ?? "it"} to your plan.`, location.pathname === "/plan" ? undefined : { href: "/plan", label: "See my plan" })
    }
    setPicks(next)
  })
  const show = (): void => {
    for (const b of $$<HTMLButtonElement>("[data-save]")) {
      const on = (b.dataset.save ?? "") in picks
      b.setAttribute("aria-pressed", String(on))
      const label = $("[data-save-label]", b)
      if (label) label.textContent = on ? "In my plan ✓" : "Add to my plan"
    }
    const n = Object.keys(picks).length
    for (const c of $$("[data-plan-count]")) {
      c.textContent = String(n)
      c.hidden = n === 0
    }
    for (const c of $$("[data-saved-n]")) c.textContent = String(n)
  }
  onChange(show)
  show()
}

// ── Calculator on a break's page ──

function initCalc(d: ClientData): void {
  for (const c of $$("[data-calc]")) {
    const e = d.entries.find((x) => x.slug === c.dataset.calc)
    if (!e) continue
    const amount = $<HTMLInputElement>("[data-calc-amount]", c)
    const count = $<HTMLInputElement>("[data-calc-count]", c)
    const out = $("[data-calc-saving]", c)
    const detail = $("[data-calc-detail]", c)
    const update = (): void => {
      if (!out || !detail) return
      if (income === null) {
        out.textContent = "—"
        detail.textContent = "Add your income to see what this cuts from your tax."
        return
      }
      const chargeable = e.slug === "self-relief" ? income : baseChargeable(income, d.selfRelief)
      const rate = marginalRate(d.bands, chargeable)
      if (e.kind === "rebate") {
        const ceiling = d.rebateCeilings[e.slug]
        const ok = ceiling === undefined || chargeable <= ceiling
        const v = ok ? Math.min(e.rebate ?? 0, taxOn(d.bands, chargeable)) : 0
        out.textContent = rm(v)
        detail.textContent = ok ? `off your tax at ${rm(income)}.` : `Your chargeable income of about ${rm(chargeable)} is above the ${rm(ceiling ?? 0)} line for this rebate.`
        return
      }
      const n = multiplies(e.basis) ? Math.max(1, Math.floor(Number(count?.value) || 1)) : 1
      const asked = parseRm(amount?.value ?? "") ?? 0
      const limit = (e.cap ?? 0) * n
      const allowed = Math.min(asked, limit)
      const v = saving(d.bands, chargeable, allowed)
      out.textContent = rm(v)
      detail.textContent =
        `off your tax at ${rm(income)}, where the next ringgit is taxed at ${rate}%.` + (asked > limit ? ` Only ${rm(limit)} counts; the rest gets nothing.` : "")
    }
    amount?.addEventListener("input", update)
    count?.addEventListener("input", update)
    onChange(update)
    update()
  }
}

// ── Rates page calculator ──

function initRates(d: ClientData): void {
  const c = $("[data-rates-calc]")
  if (!c) return
  const input = $<HTMLInputElement>("[data-chargeable]", c)
  const update = (): void => {
    const n = parseRm(input?.value ?? "")
    const tax = n === null ? null : taxOn(d.bands, n)
    const set = (sel: string, v: string): void => {
      const t = $(sel, c)
      if (t) t.textContent = v
    }
    set("[data-r-tax]", tax === null ? "—" : rm(tax))
    set("[data-r-eff]", tax === null || !n ? "—" : `${((tax / n) * 100).toFixed(1)}%`)
    set("[data-r-marg]", n === null ? "—" : `${marginalRate(d.bands, n)}%`)
    d.bands.forEach((b, i) => {
      const inBand = n === null ? 0 : Math.max(0, Math.min(n, b.to_rm ?? Infinity) - b.from_rm)
      const current = n !== null && n > b.from_rm && (b.to_rm === null || n <= b.to_rm)
      for (const x of $$(`[data-band="${i}"]`)) x.classList.toggle("is-current", current)
      for (const x of $$(`tr[data-band="${i}"]`)) {
        x.classList.toggle("is-used", inBand > 0)
        const cell = $("[data-band-tax]", x)
        if (cell) cell.textContent = n === null || inBand <= 0 ? "" : rm((inBand * b.rate_percent) / 100)
      }
    })
  }
  if (input && income !== null) input.value = Math.max(0, income - d.selfRelief).toLocaleString("en-MY")
  input?.addEventListener("input", update)
  update()
}

// ── My plan ──

function initPlan(d: ClientData): void {
  const list = $<HTMLUListElement>("[data-plan-list]")
  if (!list) return
  const bySlug = new Map(d.entries.map((e) => [e.slug, e]))
  const empty = $("[data-plan-empty]")
  const label = $("[data-plan-count-label]")
  const set = (sel: string, v: string): void => {
    const t = $(sel)
    if (t) t.textContent = v
  }

  function render(): void {
    const slugs = Object.keys(picks).filter((s) => bySlug.has(s))
    if (label) label.textContent = String(slugs.length)
    if (empty) empty.hidden = slugs.length > 0
    const focused = document.activeElement instanceof HTMLInputElement ? document.activeElement.dataset.key : undefined
    list!.replaceChildren(
      ...slugs.map((slug) => {
        const e = bySlug.get(slug)!
        const pick = picks[slug]!
        const counts = e.kind === "relief" || e.kind === "rebate"
        const fields: HTMLElement[] = []
        if (counts) {
          const a = el("input", { type: "text", inputmode: "numeric", autocomplete: "off", "data-key": `${slug}:amount`, "aria-label": `Amount for ${e.name}` })
          a.value = pick.amount.toLocaleString("en-MY")
          a.addEventListener("input", () => setPicks({ ...picks, [slug]: { ...pick, amount: parseRm(a.value) ?? 0 } }))
          fields.push(el("label", { class: "plan__field" }, el("span", {}, e.kind === "rebate" ? "Rebate" : "Spent"), el("span", { class: "income__input" }, el("span", { "aria-hidden": "true" }, "RM"), a)))
        }
        if (counts && multiplies(e.basis)) {
          const n = el("input", { type: "number", min: "1", max: "20", "data-key": `${slug}:count`, "aria-label": `How many for ${e.name}` })
          n.value = String(pick.count || 1)
          n.addEventListener("input", () => setPicks({ ...picks, [slug]: { ...pick, count: Math.max(1, Number(n.value) || 1) } }))
          fields.push(el("label", { class: "plan__field plan__field--short" }, el("span", {}, e.basis === "per child" ? "Children" : "Parents"), el("span", { class: "income__input" }, n)))
        }
        const remove = el("button", { type: "button", class: "save", "data-save": slug, "aria-pressed": "true", "aria-label": `Remove ${e.name}`, title: "Remove" })
        remove.innerHTML = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M4 4l8 8M12 4l-8 8" stroke="currentColor" stroke-width="1.5"/></svg>'
        const limit = e.kind === "rebate" ? e.rebate : e.cap
        return el(
          "li",
          { class: "plan__item", "data-slug": slug },
          el("div", { class: "plan__head" }, el("a", { href: `/${slug}`, class: "plan__name" }, e.name), el("span", { class: "plan__meta" }, `${e.kind}${limit !== null ? ` · limit ${rm(limit)}${e.basis === "per child" ? " a child" : e.basis === "per parent" ? " a parent" : ""}` : ""}${e.deadline === "dec-31" ? " · closes Dec 31" : ""}`)),
          el("div", { class: "plan__fields" }, ...fields),
          el("div", { class: "plan__result", "data-result": "" }, counts ? "" : "Reminder only. Not in the sum."),
          remove,
        )
      }),
    )
    if (focused) {
      const again = list!.querySelector<HTMLInputElement>(`[data-key="${focused}"]`)
      if (again) {
        again.focus()
        again.setSelectionRange(again.value.length, again.value.length)
      }
    }
    totals()
  }

  function totals(): void {
    const p = plan(d, income ?? 0, picks)
    for (const line of p.lines) {
      const r = list!.querySelector(`[data-slug="${line.slug}"] [data-result]`)
      if (!r) continue
      r.replaceChildren(el("b", { class: "num" }, rm(line.allowed)), line.kind === "rebate" ? " off tax" : " counted", ...(line.note ? [el("span", { class: "plan__note" }, line.note)] : []))
    }
    if (income === null) {
      for (const s of ["[data-p-saved]", "[data-p-tax]", "[data-p-before]", "[data-p-rate]", "[data-p-reliefs]", "[data-p-chargeable]"]) set(s, "—")
      return
    }
    set("[data-p-saved]", rm(p.saved))
    set("[data-p-tax]", rm(p.tax))
    set("[data-p-before]", rm(p.taxBefore))
    set("[data-p-rate]", `${p.marginal}%`)
    set("[data-p-reliefs]", rm(p.reliefs))
    set("[data-p-chargeable]", rm(p.chargeable))
    const split = $("[data-p-split]")
    if (split && income > 0) {
      const r = Math.min(1, Math.min(p.reliefs, income) / income)
      $<HTMLElement>(".split__relief", split)!.style.width = `${(r * 100).toFixed(1)}%`
      $<HTMLElement>(".split__taxed", split)!.style.width = `${((1 - r) * 100).toFixed(1)}%`
    }
  }

  let lastKeys = ""
  onChange(() => {
    const keys = Object.keys(picks).join(",")
    if (keys !== lastKeys) {
      lastKeys = keys
      render()
    } else totals()
  })
  lastKeys = Object.keys(picks).join(",")
  render()

  $("[data-plan-clear]")?.addEventListener("click", () => {
    if (Object.keys(picks).length && confirm("Clear every entry from your plan?")) setPicks({})
  })
  const copy = $<HTMLButtonElement>("[data-plan-copy]")
  copy?.addEventListener("click", () => {
    const p = plan(d, income ?? 0, picks)
    const lines = [
      `My ${d.ya} tax relief plan (${location.host})`,
      income !== null ? `Income: ${rm(income)}. Reliefs: ${rm(p.reliefs)}. Chargeable: ${rm(p.chargeable)}. Tax: ${rm(p.tax)} (saves ${rm(p.saved)}).` : "",
      ...p.lines.map((l) => `- ${l.name}: ${rm(l.allowed)}${l.note ? ` (${l.note})` : ""}`),
      ...p.outside.map((s) => `- ${bySlug.get(s)?.name ?? s}: reminder`),
    ].filter(Boolean)
    void copyText(lines.join("\n"), copy)
  })
}

// ── Checklist of documents on a break's page ──

function initChecklist(): void {
  for (const list of $$("[data-checklist]")) {
    const key = `need:${list.dataset.checklist}`
    const saved = new Set(store.get<number[]>(key, []))
    for (const box of $$<HTMLInputElement>("input[data-check]", list)) {
      box.checked = saved.has(Number(box.dataset.check))
      box.addEventListener("change", () => {
        const now = $$<HTMLInputElement>("input[data-check]", list)
          .filter((b) => b.checked)
          .map((b) => Number(b.dataset.check))
        store.set(key, now.length ? now : null)
      })
    }
  }
}

initTheme()
initCopy()
initCountdown()
initIncome()
initFilters()
initChecklist()
data()
  .then((d) => {
    initSave(d)
    initWorth(d)
    initCalc(d)
    initRates(d)
    initPlan(d)
    root.classList.add("is-ready")
  })
  .catch(() => initSave(null))

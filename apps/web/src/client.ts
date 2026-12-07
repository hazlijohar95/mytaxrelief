const root = document.documentElement

function setTheme(mode: string): void {
  if (mode === "light" || mode === "dark") {
    root.dataset.theme = mode
    localStorage.setItem("theme", mode)
  } else {
    delete root.dataset.theme
    localStorage.removeItem("theme")
  }
  for (const b of document.querySelectorAll<HTMLButtonElement>("[data-theme-set]"))
    b.setAttribute("aria-pressed", String(b.dataset.themeSet === (root.dataset.theme ?? "system")))
}

function initTheme(): void {
  const buttons = document.querySelectorAll<HTMLButtonElement>("[data-theme-set]")
  for (const b of buttons) b.addEventListener("click", () => setTheme(b.dataset.themeSet ?? "system"))
  setTheme(root.dataset.theme ?? "system")
}

function initCopy(): void {
  for (const b of document.querySelectorAll<HTMLButtonElement>("[data-copy]")) {
    b.addEventListener("click", async () => {
      const target = document.querySelector(b.dataset.copy ?? "")
      if (!target?.textContent) return
      await navigator.clipboard.writeText(target.textContent)
      const label = b.textContent
      b.textContent = "Copied"
      setTimeout(() => (b.textContent = label), 1500)
    })
  }
}

function initFilters(): void {
  const input = document.querySelector<HTMLInputElement>("[data-search-input]")
  if (!input) return
  const rows = [...document.querySelectorAll<HTMLElement>(".row[data-search]")]
  const groups = [...document.querySelectorAll<HTMLElement>("[data-group]")]
  const topicChips = [...document.querySelectorAll<HTMLButtonElement>(".chip[data-topic]")]
  const dueChip = document.querySelector<HTMLButtonElement>('.chip[data-filter="dec-31"]')
  const count = document.querySelector<HTMLElement>("[data-count]")
  const empty = document.querySelector<HTMLElement>(".empty")

  const params = new URLSearchParams(location.search)
  input.value = params.get("q") ?? ""
  const topics = new Set((params.get("topic") ?? "").split(",").filter(Boolean))
  let due = params.get("due") === "1"

  function apply(): void {
    const words = input!.value.toLowerCase().split(/\s+/).filter(Boolean)
    let shown = 0
    for (const r of rows) {
      const ok =
        (topics.size === 0 || topics.has(r.dataset.topic ?? "")) &&
        (!due || r.dataset.deadline === "dec-31") &&
        words.every((w) => (r.dataset.search ?? "").includes(w))
      r.hidden = !ok
      if (ok) shown++
    }
    for (const g of groups) g.hidden = !g.querySelector(".row:not([hidden])")
    for (const c of topicChips) c.setAttribute("aria-pressed", String(topics.has(c.dataset.topic ?? "")))
    dueChip?.setAttribute("aria-pressed", String(due))
    if (count) count.textContent = String(shown)
    if (empty) empty.hidden = shown > 0

    const next = new URLSearchParams()
    if (input!.value) next.set("q", input!.value)
    if (topics.size) next.set("topic", [...topics].join(","))
    if (due) next.set("due", "1")
    const qs = next.toString()
    history.replaceState(null, "", qs ? `?${qs}#all` : location.pathname + (location.hash || ""))
  }

  input.addEventListener("input", apply)
  for (const c of topicChips)
    c.addEventListener("click", () => {
      const t = c.dataset.topic ?? ""
      if (topics.has(t)) topics.delete(t)
      else topics.add(t)
      apply()
    })
  dueChip?.addEventListener("click", () => {
    due = !due
    apply()
  })
  document.addEventListener("keydown", (e) => {
    if (e.key === "/" && document.activeElement !== input) {
      e.preventDefault()
      input.focus()
    }
  })
  if (params.size) apply()
}

initTheme()
initCopy()
initFilters()

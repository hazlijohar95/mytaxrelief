/** Escaped HTML. Interpolating a string escapes it; interpolating Html (or an array of Html) inserts it as-is. */
export class Html {
  constructor(readonly value: string) {}
  toString(): string {
    return this.value
  }
}

type Part = Html | string | number | null | undefined | false | readonly Part[]

const ESC: Record<string, string> = { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }
export const escape = (s: string): string => s.replace(/[&<>"']/g, (c) => ESC[c] ?? c)

function render(p: Part): string {
  if (p === null || p === undefined || p === false) return ""
  if (p instanceof Html) return p.value
  if (Array.isArray(p)) return p.map(render).join("")
  return escape(String(p))
}

export function html(strings: TemplateStringsArray, ...parts: Part[]): Html {
  let out = strings[0] ?? ""
  parts.forEach((p, i) => {
    out += render(p) + (strings[i + 1] ?? "")
  })
  return new Html(out)
}

export const raw = (s: string): Html => new Html(s)

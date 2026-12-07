import { expect, test } from "bun:test"
import { html, raw } from "../src/html.ts"

test("escapes strings, keeps nested Html, flattens arrays, drops empties", () => {
  const evil = `<script>alert("x")</script>&'`
  const inner = html`<b>${evil}</b>`
  const out = html`<p>${inner}${["a", html`<i>b</i>`]}${null}${false}${0}${raw("<hr>")}</p>`.toString()
  expect(out).toBe(`<p><b>&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;&amp;&#39;</b>a<i>b</i>0<hr></p>`)
})

test("attribute values are escaped", () => {
  expect(html`<a href="${'"><x'}">`.toString()).toBe(`<a href="&quot;&gt;&lt;x">`)
})

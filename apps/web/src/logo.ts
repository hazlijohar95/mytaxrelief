// The Carta logo as inline SVG, arranged the way buildmalaysia web/src/components/brand/Logo.tsx does it, so the
// vendored motion CSS (packages/design/src/brand/carta.css) moves each stripe and the star on hover.
import {
  CANTON,
  CRESCENT_PATH,
  PALETTE,
  STAR_PATH,
  STAR_STEP_DEG,
  STRIPE,
  STRIPES,
  layout,
  svgImage,
  viewBoxAttr,
  wordColour,
  type Lockup,
} from "@etr/design/brand"
import { WORDMARK } from "@etr/design/wordmark"
import { type Html, raw } from "./html.ts"

const canton = (): string =>
  `<g class="carta-canton"><rect width="${CANTON.width}" height="${CANTON.height}" fill="${PALETTE.biru.hex}" shape-rendering="crispEdges"/>` +
  `<path d="${CRESCENT_PATH}" fill="${PALETTE.kuning.hex}"/><path class="carta-star" d="${STAR_PATH}" fill="${PALETTE.kuning.hex}"/></g>`

/** `unit` is CSS pixels per stripe: 1.5 in the header, as on buildmalaysia.com. */
export function carta(opts: { lockup?: Lockup; unit: number; interactive?: boolean }): Html {
  const { lockup = "inline", unit, interactive = true } = opts
  const l = layout(lockup)
  const box = l.viewBox
  const px = unit / STRIPE
  const stripes = STRIPES.map(
    (s) =>
      `<rect class="carta-stripe" style="--i:${s.n};--g:${((s.width + STRIPE) / s.width).toFixed(4)}" x="${s.x}" y="${s.y}" width="${s.width}" height="${STRIPE}" fill="${PALETTE[s.colour].hex}" shape-rendering="crispEdges"/>`,
  ).join("")
  const word = l.word
    ? `<g class="carta-word"><path transform="translate(${l.word.x} ${l.word.y}) scale(${l.word.scale})" d="${WORDMARK.path}" fill="${wordColour("light")}"/></g>`
    : ""
  return raw(
    `<svg class="carta" viewBox="${viewBoxAttr(box)}" width="${+(box.width * px).toFixed(2)}" height="${+(box.height * px).toFixed(2)}" style="--carta-star-step:${STAR_STEP_DEG}deg"${interactive ? " data-interactive" : ""} role="img" aria-label="Build Malaysia">` +
      `${word}<g transform="translate(${l.flag.x} ${l.flag.y})">${stripes}${canton()}</g></svg>`,
  )
}

/** The favicon: the canton cropped square, as buildmalaysia.com uses. */
export const faviconSvg = (): string => svgImage("icon", { width: 64 }).svg

# everytaxrelief.my

Every Malaysian income tax relief, rebate and rule for resident individuals, one page each, with its limit, deadline, the section of the Income Tax Act 1967 behind it and the LHDN source quoted word for word. Built for people and for AI agents: every page has a Markdown twin, and the whole dataset is one JSON file.

## Layout

```
packages/data      the dataset and its rules
  breaks/*.json    one file per entry (the source of truth)
  rates.json       resident tax bands, checked against LHDN's table in a test
  src/schema.ts    the entry schema (zod)
  src/index.ts     loadBreaks(): validates every file and the links between entries
  src/audit.ts     every RM figure must appear in one of the entry's source quotes
  script/          import (research → breaks/), audit
packages/design    the opencode.ai website design system (MIT) as the foundation, plus brand themes
  src/index.css    foundation: layout, components, type scale, tokens (OpenMono + Inter)
  src/themes/      a theme imports index.css and overrides token values, fonts and the logo only
  src/brand/       Build Malaysia logo (Carta), colours, motion, fonts: vendored by script/sync-brand.ts
apps/web           static site generator: HTML, .md twins, breaks.md, breaks.json, llms.txt
  src/tax.ts       tax maths shared by the build and the browser (bands, savings, the plan)
  src/client.ts    the browser script: income-aware figures, filters, calculators, My plan (localStorage only)
research/          raw research passes and the schema the researchers follow
```

## Commands

```sh
bun install
bun run check        # typecheck + tests (schema, links, rates, source audit)
bun run build        # writes dist/
bun run dev          # builds and serves dist/ on :4321 with Cloudflare's URL rules
bun run audit        # lists every finding, including warnings
cf deploy ./dist     # assets-only Worker (cloudflare.config.ts)
```

## Adding or changing an entry

1. Edit or add `packages/data/breaks/<slug>.json`. The file name must match `slug`.
2. Every RM figure needs a source with a verbatim `quote` that contains it. Primary sources only (hasil.gov.my, the Act, Finance Acts, P.U.(A) orders, mof.gov.my); anything weaker sets `confidence` below `high` and says why in `open_questions`.
3. `audience` says who it is for (the "Who you are" filter): `everyone`, or one or more of employee, self-employed, married, parent, carer, disabled, student, senior, homeowner, landlord, investor, muslim, donor.
4. A sub-limit sets `sub_limit_of` to its parent's slug. Entries that share one cap use the same `shares_limit_with` id. Savings are never counted twice.
5. `bun run check`, then `bun run build`.

## Yearly update

Budget is tabled in October; the Finance Act usually follows in December. Each entry carries a `ya2027` note. When the Act is gazetted: update `rates.json`, move confirmed `ya2027` figures into the entries, bump `SITE.ya` in `apps/web/src/site.ts`, and re-quote the sources.

## Theme

The site uses `THEME` in `apps/web/src/site.ts`: `themes/buildmalaysia.css` for tax.buildmalaysia.com, light only like buildmalaysia.com. Set `css` to `index.css` for the bare foundation. A theme may change token values, fonts and colours; layout stays in the foundation, and a test fails if a theme sets it.

To pick up changes to the Build Malaysia brand, run `BUILDMALAYSIA_REPO=/path/to/buildmalaysia bun run packages/design/script/sync-brand.ts` and commit the result. Never edit `src/brand/` by hand.

## Licences

Data CC BY 4.0. Design tokens and font-face rules from anomalyco/opencode (MIT). Build Malaysia logo, colours and motion from hazlijohar95/buildmalaysia (MIT; the logo's use terms are at buildmalaysia.com/brand). OpenMono, Inter, Cal Sans, Paper Mono and Geist under SIL OFL 1.1 (`packages/design/fonts/`).

Information, not advice.

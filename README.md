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
packages/design    the opencode.ai website design system (MIT), fonts OpenMono + Inter (OFL)
apps/web           static site generator: HTML, .md twins, breaks.md, breaks.json, llms.txt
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
3. A sub-limit sets `sub_limit_of` to its parent's slug. Entries that share one cap use the same `shares_limit_with` id. Savings are never counted twice.
4. `bun run check`, then `bun run build`.

## Yearly update

Budget is tabled in October; the Finance Act usually follows in December. Each entry carries a `ya2027` note. When the Act is gazetted: update `rates.json`, move confirmed `ya2027` figures into the entries, bump `SITE.ya` in `apps/web/src/site.ts`, and re-quote the sources.

## Licences

Data CC BY 4.0. Design tokens and font-face rules from anomalyco/opencode (MIT). OpenMono and Inter under SIL OFL 1.1 (`packages/design/fonts/OpenMono-OFL.txt`).

Information, not advice.

# mytaxrelief

every malaysian tax relief. one page each. sourced.

```
119 entries · YA 2026 · every RM figure quoted from LHDN or the Act
```

## run

```sh
bun install
bun run dev      # http://localhost:4321
```

## commands

```sh
bun run check    # types + tests
bun run build    # -> dist/
bun run audit    # every figure vs its source quote
cf deploy ./dist # ship
```

## add an entry

1. write `packages/data/breaks/<slug>.json`
2. quote the source word for word. no quote, no number.
3. `bun run check`

## data

```
/breaks.json   everything
/breaks.md     everything, for agents
/<slug>.md     one entry
/llms.txt      start here
```

## licence

data CC BY 4.0. design from anomalyco/opencode and buildmalaysia (MIT). fonts OFL (`packages/design/fonts/`).

information, not advice. ask a tax agent before you file.

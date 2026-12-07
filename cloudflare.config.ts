import { defineConfig } from "cf/config"

// Assets-only Worker: `bun run build` writes dist/, `cf deploy ./dist` uploads it.
// /slug serves slug.html, and unknown paths get dist/404.html with a 404 status.
export default defineConfig({
  worker: {
    name: "everytaxrelief-my",
    compatibilityDate: "2026-12-01",
    assets: {
      htmlHandling: "drop-trailing-slash",
      notFoundHandling: "404-page",
    },
    observability: { enabled: true },
  },
})

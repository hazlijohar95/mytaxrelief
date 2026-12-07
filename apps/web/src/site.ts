import type { Topic } from "@etr/data"

export const SITE = {
  url: process.env.SITE_URL ?? "https://everytaxrelief.my",
  name: "Every Tax Relief",
  title: "Every Malaysian tax relief for YA 2026",
  ya: "YA 2026",
  incomeYear: 2026,
  filingNote: "Income earned in 2026 is filed in 2027: Form BE by 30 April, Form B by 30 June (e-Filing gets 15 more days).",
  license: "CC BY 4.0",
} as const

/** Runs before paint so a saved theme never flashes. The CSP in _headers allows exactly this script by hash. */
export const THEME_BOOT = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`

export const TOPICS: { id: Topic; en: string }[] = [
  { id: "employee", en: "Working for an employer" },
  { id: "self-employed", en: "Working for yourself" },
  { id: "family", en: "Family and children" },
  { id: "health", en: "Health and medical" },
  { id: "education", en: "Education" },
  { id: "savings-retirement", en: "Savings, insurance and retirement" },
  { id: "lifestyle", en: "Lifestyle and sports" },
  { id: "home", en: "Home and property" },
  { id: "investing", en: "Investing" },
  { id: "giving-religion", en: "Zakat and donations" },
  { id: "rebate", en: "Rebates" },
  { id: "exemption", en: "Tax-free income" },
  { id: "filing", en: "Rates and filing rules" },
]

import type { Audience, Kind, Topic } from "@etr/data"

export const SITE = {
  url: process.env.SITE_URL ?? "https://tax.buildmalaysia.com",
  name: "Build Malaysia Tax Relief",
  parent: { name: "Build Malaysia", url: "https://buildmalaysia.com" },
  title: "Every Malaysian tax relief for YA 2026",
  ya: "YA 2026",
  incomeYear: 2026,
  filingNote: "Income earned in 2026 is filed in 2027: Form BE by 30 April, Form B by 30 June (e-Filing gets 15 more days).",
  license: "CC BY 4.0",
} as const

/** The design theme: a file in packages/design/src/themes, or "index.css" for the bare opencode foundation. */
export const THEME = { css: "themes/buildmalaysia.css", preload: "geist-latin-wght.woff2", darkMode: false } as const

/** Runs before paint so a saved theme never flashes. The CSP in _headers allows exactly this script by hash. */
export const THEME_BOOT = `try{var t=localStorage.getItem("theme");if(t==="light"||t==="dark")document.documentElement.dataset.theme=t}catch(e){}`

export const AUDIENCES: { id: Audience; en: string }[] = [
  { id: "everyone", en: "Everyone" },
  { id: "employee", en: "Employee" },
  { id: "self-employed", en: "Self-employed" },
  { id: "married", en: "Married" },
  { id: "parent", en: "Parent" },
  { id: "carer", en: "Caring for parents" },
  { id: "disabled", en: "Living with disability" },
  { id: "student", en: "Studying" },
  { id: "senior", en: "Retired or 60+" },
  { id: "homeowner", en: "Homeowner" },
  { id: "landlord", en: "Landlord" },
  { id: "investor", en: "Investor" },
  { id: "muslim", en: "Pay zakat" },
  { id: "donor", en: "I give" },
]

export const KINDS: { id: Kind; en: string }[] = [
  { id: "relief", en: "Reliefs" },
  { id: "rebate", en: "Rebates" },
  { id: "deduction", en: "Deductions" },
  { id: "exemption", en: "Tax-free income" },
  { id: "incentive", en: "Incentives" },
  { id: "rule", en: "Rules" },
]

/** Incomes the break pages chart a relief's saving at. */
export const INCOME_STEPS = [30_000, 50_000, 80_000, 120_000, 200_000, 500_000, 1_000_000, 3_000_000]

/** Income presets on the calculators. */
export const INCOME_PRESETS = [36_000, 60_000, 100_000, 180_000, 400_000]

/** Order on the home page: personal reliefs most people claim first, then work, business and the rules. */
export const TOPICS: { id: Topic; en: string }[] = [
  { id: "family", en: "Family and children" },
  { id: "health", en: "Health and medical" },
  { id: "lifestyle", en: "Lifestyle and sports" },
  { id: "savings-retirement", en: "Savings, insurance and retirement" },
  { id: "education", en: "Education" },
  { id: "home", en: "Home and property" },
  { id: "giving-religion", en: "Zakat and donations" },
  { id: "rebate", en: "Rebates" },
  { id: "employee", en: "Working for an employer" },
  { id: "exemption", en: "Tax-free income" },
  { id: "self-employed", en: "Working for yourself" },
  { id: "investing", en: "Investing" },
  { id: "filing", en: "Rates and filing rules" },
]

/** Rebates that apply only up to a chargeable income (ITA s.6A(2)). The build checks each figure is in a source quote. */
export const REBATE_CEILINGS: Record<string, number> = { "individual-rebate-400": 35000, "spouse-rebate-400": 35000 }

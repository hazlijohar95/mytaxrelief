# Research entry schema

Each research file is a JSON array of entries. One entry = one tax break a Malaysian taxpayer can act on.
Year of assessment (YA) 2026 = income earned 1 Jan to 31 Dec 2026, filed in 2027 (Form BE by 30 April 2027, Form B by 30 June 2027). Today is 7 December 2026.

```jsonc
{
  "slug": "lifestyle-relief",               // kebab-case, unique, stable
  "name_en": "Lifestyle relief",            // plain English
  "name_ms": "Pelepasan gaya hidup",         // official Malay term as used by LHDN / e-Filing
  "summary": "One plain sentence: what it is and the cap.",
  "topic": "employee | family | health | education | savings-retirement | home | lifestyle | giving-religion | self-employed | investing | rebate | exemption | filing",
  "kind": "relief | rebate | deduction | exemption | incentive | rule",
  "audience": ["everyone"],                 // one or more of: everyone, employee, self-employed, married, parent, carer, disabled, student, senior, homeowner, landlord, investor, muslim, donor
  "cap_rm": 2500,                           // max amount of relief/deduction/exemption in RM for YA 2026, or null
  "cap_basis": "per individual | per child | per couple | per parent | percent-of-aggregate-income | none",
  "rebate_rm": null,                        // for rebates: RM off tax directly
  "shares_limit_with": "lifestyle-2500",    // group id if this cap is shared with other entries (sub-limits), else null
  "sub_limit_of": null,                     // slug of parent entry if this is a sub-limit inside another cap
  "deadline": "dec-31 | filing | other",    // dec-31 = money must be spent/paid/contributed by 31 Dec 2026 to count for YA 2026
  "deadline_note": "Payment must be made in 2026.",
  "who": "Who qualifies, conditions, income tests, age tests.",
  "law": { "ref": "ITA 1967 s.46(1)(p)", "url": "https://..." },
  "sources": [
    { "url": "https://www.hasil.gov.my/...", "title": "...", "quote": "verbatim text from the page supporting the cap/condition", "accessed": "2026-12-07" }
  ],
  "steps": ["Imperative step 1", "..."],    // what to actually do, in order
  "need": ["Receipts in your name", "..."], // documents/evidence to keep (LHDN wants 7 years)
  "watch_out": ["Common mistake or trap", "..."],
  "efiling_field": "Where it goes on Form BE/B (e.g. 'Section D, item D9')", // or null if unknown
  "ya2027": "What Budget 2027 changes for YA 2027, with source, or null if unchanged / unknown",
  "confidence": "high | medium | low",
  "open_questions": ["Anything you could not verify"]
}
```

Rules
- Primary sources only for figures: hasil.gov.my (LHDN pages, Public Rulings, Explanatory Notes for Form BE/B 2025 or 2026, Budget touch points), the Income Tax Act 1967 (Act 53) text, Finance Acts, P.U.(A) gazettes (lom.agc.gov.my), mof.gov.my Budget speech/tax measures, kwsp.gov.my, ptptn.gov.my, ppa.my. Use secondary sites (big-4 tax guides, PwC worldwide tax summaries, Ringgitplus, iMoney) only to find leads, then confirm on a primary source. If you can only confirm on a secondary source, say so and set confidence to medium or low.
- Every RM figure and every age/income condition needs a source with a verbatim quote.
- Never fill a figure from memory. If you can't confirm it, put it in open_questions.
- Distinguish YA 2025 vs YA 2026 vs YA 2027 carefully. Budget 2026 (tabled Oct 2025) set most YA 2026 figures. Budget 2027 (tabled Oct 2026) sets YA 2027 changes.
- Write plain, short English. No marketing words.

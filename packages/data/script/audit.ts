// Prints every audit finding for the dataset. Exits 1 on any error.
import { audit, loadBreaks } from "../src/index.ts"

const breaks = loadBreaks()
const findings = audit(breaks)
for (const f of findings) console.log(`${f.level.padEnd(5)} ${f.slug}: ${f.message}`)
const errors = findings.filter((f) => f.level === "error").length
console.log(`\n${breaks.length} entries, ${errors} error(s), ${findings.length - errors} warning(s)`)
if (errors) process.exit(1)

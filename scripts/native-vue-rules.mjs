/**
 * Regenerate configs/native-vue-rules.js from the installed oxlint.
 *
 * The list is committed rather than read at runtime: the schema's location is
 * an internal detail of the oxlint package, and a config that fails to load
 * because that path moved would be far worse than a list that lags a release.
 *
 *   node scripts/native-vue-rules.mjs
 */
import fs from 'node:fs'
import path from 'node:path'
import process from 'node:process'
import { createRequire } from 'node:module'

const require = createRequire(import.meta.url)
const schema = require('oxlint/configuration_schema.json')

const names = [...new Set(JSON.stringify(schema).match(/vue\/[a-z0-9-]+/g) ?? [])].sort()
if (!names.length) {
  console.error('No vue/* rules found in the oxlint schema -- has its shape changed?')
  process.exit(1)
}

const out = `/**
 * The \`vue/*\` rules oxlint implements natively, as of the oxlint in
 * devDependencies. Used only to tell a typo from a real rule name when
 * routing; an unknown name here is a hard error, not a silent pass.
 *
 * Regenerate with: node scripts/native-vue-rules.mjs
 */
export const NATIVE_VUE_RULES = new Set([
${names.map(n => `  '${n}',`).join('\n')}
])
`

const target = path.join(import.meta.dirname, '..', 'configs', 'native-vue-rules.js')
fs.writeFileSync(target, out)
console.log(`Wrote ${names.length} native vue/* rules to ${path.relative(process.cwd(), target)}`)

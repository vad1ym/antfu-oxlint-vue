import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import test from 'node:test'

const ROOT = path.resolve(import.meta.dirname, '..')
const OXLINT = path.join(ROOT, 'node_modules', '.bin', 'oxlint')
const OXFMT = path.join(ROOT, 'node_modules', '.bin', 'oxfmt')

const LINT_PRESET = path.join(ROOT, 'configs', 'antfu.oxlintrc.json')
const FMT_PRESET = path.join(ROOT, 'configs', 'antfu.oxfmtrc.json')

/** Run a binary, treating a non-zero exit (findings) as a normal result. */
function run(bin, args, cwd) {
  try {
    return execFileSync(bin, args, { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] })
  } catch (err) {
    if (typeof err.stdout === 'string') return err.stdout + (err.stderr ?? '')
    throw err
  }
}

function withProject(files, fn) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'antfu-oxlint-vue-'))
  try {
    for (const [name, content] of Object.entries(files)) {
      fs.writeFileSync(path.join(dir, name), content, 'utf8')
    }
    return fn(dir)
  } finally {
    fs.rmSync(dir, { recursive: true, force: true })
  }
}

test('every rule in the lint preset exists in oxlint', () => {
  // oxlint validates its `rules` map strictly: one unknown name and it rejects
  // the whole config, so a preset that drifts takes every rule down with it.
  const schema = JSON.parse(
    fs.readFileSync(
      path.join(ROOT, 'node_modules', 'oxlint', 'configuration_schema.json'),
      'utf8',
    ),
  )
  const known = new Set(Object.keys(schema.definitions.DummyRuleMap.properties))
  const preset = JSON.parse(fs.readFileSync(LINT_PRESET, 'utf8'))

  // regexp/* are provided by eslint-plugin-regexp through `jsPlugins`, so
  // they are absent from oxlint's own schema by definition.
  const unknown = Object.keys(preset.rules)
    .filter(r => !r.startsWith('regexp/'))
    .filter(r => !known.has(r))
  assert.deepEqual(unknown, [], `rules missing from oxlint: ${unknown.join(', ')}`)
})

test('oxlint accepts the lint preset', () => {
  withProject({ 'a.ts': 'export const a = 1\n' }, (dir) => {
    const out = run(OXLINT, ['-c', LINT_PRESET, path.join(dir, 'a.ts')], dir)
    assert.ok(
      !/Failed to parse|unknown field|not found in plugin/i.test(out),
      `oxlint rejected the preset:\n${out}`,
    )
  })
})

test('the lint preset actually reports the things it claims to', () => {
  const source = `export const x: any = 1
if (x == 2) {}
let never = 3
console.log(never)
`
  withProject({ 'a.ts': source }, (dir) => {
    const out = run(OXLINT, ['-c', LINT_PRESET, path.join(dir, 'a.ts')], dir)
    for (const rule of ['eqeqeq', 'prefer-const', 'no-explicit-any', 'no-console']) {
      assert.match(out, new RegExp(rule), `${rule} did not fire:\n${out}`)
    }
  })
})

test('structural rules live under settings, where oxlint ignores them', () => {
  // They are not oxlint rules. Listed under `rules` they would be rejected as
  // unknown names; `settings` is free-form, which is why they sit there.
  const preset = JSON.parse(fs.readFileSync(LINT_PRESET, 'utf8'))
  const structural = preset.settings?.vue?.rules
  assert.ok(structural, 'settings.vue.rules is missing')
  assert.ok(
    Object.keys(structural).length >= 18,
    `expected the full structural set, got ${Object.keys(structural).length}`,
  )
  for (const name of Object.keys(structural)) {
    assert.ok(name.startsWith('vue/'), `unexpected key in settings: ${name}`)
  }
})

test('oxfmt accepts the format preset and applies the antfu style', () => {
  const messy = 'const   msg="hi"\nconst fn = (x) => x * 2\nconst obj = { "key": 1, other: 2 }\nexport { msg, fn, obj }\n'
  withProject({ 'a.ts': messy, '.oxfmtrc.json': fs.readFileSync(FMT_PRESET, 'utf8') }, (dir) => {
    run(OXFMT, ['-c', path.join(dir, '.oxfmtrc.json'), path.join(dir, 'a.ts')], dir)
    const out = fs.readFileSync(path.join(dir, 'a.ts'), 'utf8')

    // The four that distinguish the antfu style from oxfmt's defaults.
    assert.match(out, /const msg = 'hi'/, 'singleQuote + semi:false')
    assert.ok(!/'hi';/.test(out), 'must not add semicolons')
    assert.match(out, /const fn = x => x \* 2/, 'arrowParens: avoid')
    assert.match(out, /\{ key: 1, other: 2 \}/, 'quoteProps: consistent')
  })
})

test('the format preset sorts imports the way perfectionist does', () => {
  const source = `import { b } from '@scope/b'
import type { R } from '@scope/r'
import { z } from 'zod'
export { b, z }
export type { R }
`
  withProject({ 'a.ts': source, '.oxfmtrc.json': fs.readFileSync(FMT_PRESET, 'utf8') }, (dir) => {
    run(OXFMT, ['-c', path.join(dir, '.oxfmtrc.json'), path.join(dir, 'a.ts')], dir)
    const lines = fs.readFileSync(path.join(dir, 'a.ts'), 'utf8').split('\n')
    const firstImport = lines.findIndex(l => l.startsWith('import'))
    assert.match(
      lines[firstImport],
      /^import type/,
      `type imports must come first:\n${lines.join('\n')}`,
    )
  })
})

test('the regexp rules are bundled into the main preset', () => {
  const plugin = JSON.parse(
    fs.readFileSync(
      path.join(ROOT, 'node_modules', 'eslint-plugin-regexp', 'package.json'),
      'utf8',
    ),
  )
  assert.ok(plugin.version, 'eslint-plugin-regexp must be installed to test this')

  const preset = JSON.parse(fs.readFileSync(LINT_PRESET, 'utf8'))
  assert.deepEqual(
    preset.jsPlugins,
    ['eslint-plugin-regexp'],
    'the preset must load the real plugin',
  )
  const regexpRules = Object.keys(preset.rules).filter(r => r.startsWith('regexp/'))
  assert.ok(regexpRules.length > 40, `only ${regexpRules.length} regexp rules`)
})

test('regexp rules fire from the main preset', () => {
  withProject({ 'a.ts': 'export const re = /[0-9]+/\n' }, (dir) => {
    // jsPlugins resolve relative to the CONFIG file, so the preset has to be
    // used from this package's own directory, where the plugin is installed.
    const out = run(OXLINT, ['-c', LINT_PRESET, path.join(dir, 'a.ts')], ROOT)
    assert.match(out, /prefer-d/, `regexp rules did not fire:\n${out}`)
  })
})

test('the README is honest that ignorePatterns is not inherited', () => {
  // oxlint does not merge `ignorePatterns` through `extends`. A preset
  // therefore cannot supply it, and a user who copies the install snippet
  // verbatim would otherwise lint all of node_modules. The snippet has to
  // carry it, so this asserts the README does.
  const readme = fs.readFileSync(path.join(ROOT, 'README.md'), 'utf8')
  assert.match(
    readme,
    /"ignorePatterns"/,
    'the config example must include ignorePatterns',
  )

  // And the preset still ships its own, for anyone pointing -c straight at it.
  const preset = JSON.parse(fs.readFileSync(LINT_PRESET, 'utf8'))
  assert.ok(
    preset.ignorePatterns?.includes('**/node_modules/**'),
    'the preset should still ignore node_modules when used directly',
  )
})

test('the JS and JSON presets carry identical content', async () => {
  // Two formats of one preset drift silently. The JS form is what `init`
  // spreads; the JSON stays for `extends` and non-Node runtimes, and both
  // have to say the same thing.
  for (const [js, json] of [
    ['antfu.oxlintrc.js', 'antfu.oxlintrc.json'],
    ['antfu.oxfmtrc.js', 'antfu.oxfmtrc.json'],
  ]) {
    const fromJs = (await import(path.join(ROOT, 'configs', js))).default
    const fromJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'configs', json), 'utf8'))
    // $schema is an editor hint, meaningless in a JS module.
    delete fromJson.$schema
    assert.deepEqual(fromJs, fromJson, `${js} and ${json} have diverged`)
  }
})

test('the JS presets are importable by their public names', async () => {
  const lint = (await import('antfu-oxlint-vue/oxlintrc')).default
  const fmt = (await import('antfu-oxlint-vue/oxfmtrc')).default
  assert.ok(Object.keys(lint.rules).length > 90, 'lint preset looks empty')
  assert.ok(lint.ignorePatterns?.length, 'ignorePatterns must survive the spread')
  assert.equal(fmt.semi, false, 'format preset should carry the antfu style')
})

test('antfu() routes vue rules by name', async () => {
  const antfu = (await import('antfu-oxlint-vue')).default
  const cfg = antfu({
    rules: {
      'no-console': 'off',
      'vue/no-v-html': 'off', // ours -- a template rule
      'vue/max-props': 'error', // oxlint's -- a script rule
    },
  })

  assert.equal(cfg.settings.vue.rules['vue/no-v-html'], 'off', 'template rule should move to settings')
  assert.ok(!('vue/no-v-html' in cfg.rules), 'template rule must not reach oxlint: it would reject it')
  assert.equal(cfg.rules['vue/max-props'], 'error', 'native vue rule stays in rules')
  assert.equal(cfg.rules['no-console'], 'off')
})

test('antfu() keeps the preset when overriding', async () => {
  const antfu = (await import('antfu-oxlint-vue')).default
  const cfg = antfu({ rules: { 'no-console': 'off' } })
  assert.ok(Object.keys(cfg.rules).length > 90, 'the preset rules must survive')
  assert.equal(Object.keys(cfg.settings.vue.rules).length, 18, 'all template rules must survive')
  assert.ok(cfg.ignorePatterns?.length, 'ignorePatterns must survive')
})

test('antfu() rejects an unknown vue rule with a suggestion', async () => {
  const antfu = (await import('antfu-oxlint-vue')).default
  // Only reached when the config is imported directly -- the CLI currently
  // swallows a config that throws and lints with an empty one instead.
  assert.throws(
    () => antfu({ rules: { 'vue/no-v-htlm': 'off' } }),
    /unknown rule "vue\/no-v-htlm"[\s\S]*Did you mean: vue\/no-v-html/,
  )
})

test('antfu() lets an explicit settings.vue.rules win', async () => {
  const antfu = (await import('antfu-oxlint-vue')).default
  const cfg = antfu({
    rules: { 'vue/no-v-html': 'off' },
    settings: { vue: { rules: { 'vue/no-v-html': 'error' } } },
  })
  assert.equal(cfg.settings.vue.rules['vue/no-v-html'], 'error')
})

test('the two vue rule namespaces never overlap', async () => {
  // Routing by name is only unambiguous while this holds.
  const { structuralRuleNames } = await import('oxlint-vue')
  const { NATIVE_VUE_RULES } = await import('antfu-oxlint-vue/native-vue-rules')
  const clash = structuralRuleNames.filter(n => NATIVE_VUE_RULES.has(n))
  assert.deepEqual(clash, [], `oxlint now implements these natively: ${clash.join(', ')}`)
})

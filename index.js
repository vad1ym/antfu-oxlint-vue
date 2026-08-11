import { structuralRuleNames } from 'oxlint-vue'
import { NATIVE_VUE_RULES } from './configs/native-vue-rules.js'
import preset from './configs/antfu.oxlintrc.js'

const STRUCTURAL = new Set(structuralRuleNames)

/** Levenshtein distance, capped -- only ever used to suggest a near miss. */
function distance(a, b) {
  if (Math.abs(a.length - b.length) > 3) return 99
  let prev = [...Array.from({ length: b.length + 1 }).keys()]
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    for (let j = 1; j <= b.length; j++) {
      row[j] = Math.min(
        prev[j] + 1,
        row[j - 1] + 1,
        prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
    }
    prev = row
  }
  return prev[b.length]
}

/**
 * A `vue/*` name that is neither ours nor oxlint's is a typo, and the whole
 * point of routing by name is that it cannot pass silently: oxlint would
 * reject an unknown rule outright, and `settings` would swallow it.
 */
function rejectUnknown(name) {
  const known = [...STRUCTURAL, ...NATIVE_VUE_RULES]
  const near = known
    .map(k => [distance(name, k), k])
    .filter(([d]) => d <= 3)
    .sort((a, b) => a[0] - b[0])
    .slice(0, 3)
    .map(([, k]) => k)

  throw new Error(
    `antfu-oxlint-vue: unknown rule "${name}".`
    + (near.length ? `\n  Did you mean: ${near.join(', ')}?` : '')
    + '\n  Template rules: https://github.com/vad1ym/oxlint-vue/blob/main/docs/rules.md',
  )
}

/**
 * The antfu style, as an oxlint config.
 *
 * Overrides are written flat -- every rule goes under `rules`, whatever it
 * targets:
 *
 *   export default antfu({
 *     rules: {
 *       'no-console': 'off',
 *       'vue/no-v-html': 'off',    // a template rule, ours
 *       'vue/max-props': 'error',  // a script rule, oxlint's
 *     },
 *   })
 *
 * The two sets of `vue/*` names are disjoint, so each one routes by itself:
 * template rules move to `settings.vue.rules` (a key oxlint ignores, since it
 * does not implement them), everything else stays in `rules`. Writing
 * `settings.vue.rules` by hand still works and wins over anything routed.
 */
export default function antfu(overrides = {}) {
  const { rules = {}, settings, ...rest } = overrides

  const script = { ...preset.rules }
  const template = { ...preset.settings.vue.rules }

  for (const [name, value] of Object.entries(rules)) {
    if (STRUCTURAL.has(name)) template[name] = value
    else if (name.startsWith('vue/') && !NATIVE_VUE_RULES.has(name)) rejectUnknown(name)
    else script[name] = value
  }

  return {
    ...preset,
    ...rest,
    rules: script,
    settings: {
      ...preset.settings,
      ...settings,
      vue: {
        ...preset.settings?.vue,
        ...settings?.vue,
        // An explicit settings.vue.rules is the escape hatch, so it wins.
        rules: { ...template, ...settings?.vue?.rules },
      },
    },
  }
}

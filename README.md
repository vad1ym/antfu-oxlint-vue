# antfu-oxlint-vue

[![npm](https://img.shields.io/npm/v/antfu-oxlint-vue?color=1a7f5a)](https://www.npmjs.com/package/antfu-oxlint-vue)
[![license](https://img.shields.io/npm/l/antfu-oxlint-vue?color=1a7f5a)](./LICENSE)

The [`@antfu/eslint-config`](https://github.com/antfu/eslint-config) style,
ported to **oxlint** and **oxfmt** — the Rust toolchain.

Same rules, same formatting, no ESLint. If you like antfu's config but not
waiting for it, this is that config.

> ### 👉 Writing Vue?
>
> **[oxlint-vue](https://github.com/vad1ym/oxlint-vue)** comes with this
> package. It makes oxlint read `<template>`, which it otherwise skips — so a
> component used only in the template is not reported unused, expressions
> inside `{{ }}` get linted, and the 18 structural rules this preset
> configures come alive.
>
> That package is the engine; this one is the style. Either works alone.

```bash
npm install -D antfu-oxlint-vue
npx oxlint-vue init
```

That is the whole setup. `oxlint-vue` comes with this package and brings
`oxlint` and `oxfmt` with it; `init` finds the presets and writes both configs:

```jsonc
// .oxlintrc.json
{
  "extends": ["./node_modules/antfu-oxlint-vue/configs/antfu.oxlintrc.json"],
  "ignorePatterns": ["**/node_modules/**", "**/dist/**"]
}
```

```bash
npx oxlint-vue src                      # lint
npx oxlint-vue src --fix --format-code  # fix and format
```

<details>
<summary>Writing the config by hand</summary>

`ignorePatterns` has to be repeated in your own config: oxlint does **not**
inherit it through `extends`, so a preset cannot supply it for you. Following
the snippet without it lints all of `node_modules`. A `.gitignore` masks the
problem, which is why it is easy to miss.

oxfmt has no `extends` at all, so its preset is copied rather than referenced —
`init` does this for you:

```bash
cp node_modules/antfu-oxlint-vue/configs/antfu.oxfmtrc.json .oxfmtrc.json
```
</details>

### Without Vue

The presets are plain oxlint and oxfmt configs, so they work on a `.ts`-only
project with the tools directly:

```bash
npm install -D antfu-oxlint-vue oxlint oxfmt
npx oxlint && npx oxfmt --write .
```

Only the 18 template rules under `settings.vue.rules` need `oxlint-vue`; oxlint
ignores that key on its own.

## What you get

| | |
|---|---|
| **47** lint rules | `eslint`, `typescript`, `unicorn`, `import`, `promise`, `node` |
| **22** of them `vue/*` | oxlint's native Vue plugin |
| **57** globals | `defineProps`, `definePageMeta`, `useFetch`, Nuxt auto-imports |
| **16** format options | mapped from antfu's `style/*` and `perfectionist` rules |
| **54** regex rules | optional, via `eslint-plugin-regexp` |
| **18** template rules | optional, needs [`oxlint-vue`](https://github.com/vad1ym/oxlint-vue) |

## How it compares to antfu

Measured against `@antfu/eslint-config@9.3.0` with
`{ vue: true, typescript: true }` — 578 active rules.

| antfu group | Rules | Here |
|---|---|---|
| core ESLint | 105 | **99** |
| `ts`, `unicorn`, `import` | 47 | **47** |
| `regexp` | 60 | **54** — the real plugin, via oxlint's `jsPlugins` |
| `style`, `perfectionist` | 69 | **applied by oxfmt**, not checked |
| `vue/*` | 150 | **22** native + **18** structural (with `oxlint-vue`) |
| `jsonc`, `yaml`, `toml`, `markdown` | 90 | not covered — oxlint is JS/TS only |

The `style` row is the important one. antfu *checks* formatting with 69 lint
rules; here oxfmt *applies* it. Nothing is lost — the code ends up the same
shape — but there is nothing to report, so those rules have no counterpart.

**Not available.** `eslint-plugin-vue` itself (the name `vue` is reserved for
oxlint's native plugin, so it cannot be loaded), 6 core rules
(`dot-notation`, `no-dupe-args`, `no-octal`, `no-octal-escape`,
`no-restricted-syntax`, `no-undef-init`), and anything for JSON/YAML/TOML/
Markdown.

## Formatting

The format preset is aligned to antfu, **not** to oxfmt's defaults — which
ship double quotes and semicolons, exactly what the lint preset forbids.
Without the mapping the two would fight over every file.

| antfu (ESLint) | oxfmt |
|---|---|
| `style/quotes: single` | `singleQuote: true` |
| `style/semi: never` | `semi: false` |
| `style/indent: 2` | `tabWidth: 2` |
| `style/quote-props: consistent-as-needed` | `quoteProps: "consistent"` |
| `style/comma-dangle: always-multiline` | `trailingComma: "all"` |
| `perfectionist/sort-imports` | `sortImports`, same group order |

One known gap: `arrowParens`. antfu uses `as-needed` + `requireForBlockBody`;
oxfmt offers only `always|avoid`, so exact parity is impossible. Measured on
real code, `avoid` disagrees less — roughly 3 differences per 300 lines.

Tailwind class sorting is available but off by default:

```jsonc
{ "sortTailwindcss": {} }   // same algorithm as prettier-plugin-tailwindcss
```

## Regex rules

oxlint has no `regexp` plugin of its own, but it can load real ESLint plugins
through `jsPlugins`, so `eslint-plugin-regexp` works as-is:

```bash
npm install -D eslint-plugin-regexp
```

```jsonc
{
  "extends": [
    "./node_modules/antfu-oxlint-vue/configs/antfu.oxlintrc.json",
    "./node_modules/antfu-oxlint-vue/configs/regexp.oxlintrc.json"
  ]
}
```

Note that `jsPlugins` resolve relative to the **config file's** directory, not
the cwd — so the plugin has to be installed in the project that owns the
`.oxlintrc.json`.

## Vue templates

oxlint reads `<script>` but not `<template>`: it disables `no-unused-vars`
there rather than understanding it, so a component used only in the template
looks unused, and nothing inside `{{ }}` is checked at all.

[`oxlint-vue`](https://github.com/vad1ym/oxlint-vue) closes that gap and adds
18 structural template rules, which this preset already configures under
`settings.vue.rules` — a key oxlint itself ignores. It is a dependency of this
package, so it is already there:

```bash
npx oxlint-vue src
```

Used without it — running `oxlint` directly, as in *Without Vue* above — the
`settings` block is simply inert and the rest of the preset behaves the same.

## Overriding

```jsonc
{
  "extends": ["./node_modules/antfu-oxlint-vue/configs/antfu.oxlintrc.json"],
  "rules": {
    "no-console": "off"           // oxlint rules
  },
  "settings": {
    "vue": {
      "rules": { "vue/no-v-html": "off" }   // template rules
    }
  }
}
```

Severities follow oxlint: `"off"`/`"warn"`/`"error"`, `0`/`1`/`2`,
`["warn", …]`.

## Tested

The presets are verified against the installed toolchain, not assumed:

- every rule name exists in oxlint's schema (one unknown name and oxlint
  rejects the whole config, taking every other rule with it);
- oxlint accepts each preset and the rules actually fire;
- oxfmt produces the antfu style — single quotes, no semicolons, bare arrow
  params, type imports hoisted;
- the regexp preset loads the real plugin and reports.

```bash
pnpm test
```

## License

[MIT](./LICENSE)

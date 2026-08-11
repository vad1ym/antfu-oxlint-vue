# antfu-oxlint-vue

[![npm](https://img.shields.io/npm/v/antfu-oxlint-vue?color=1a7f5a)](https://www.npmjs.com/package/antfu-oxlint-vue)
[![license](https://img.shields.io/npm/l/antfu-oxlint-vue?color=1a7f5a)](./LICENSE)

**The [`@antfu/eslint-config`](https://github.com/antfu/eslint-config) style,
without ESLint.** Same rules, same formatting, on
[oxlint and oxfmt](https://oxc.rs).

```bash
npm install -D antfu-oxlint-vue
npx oxlint-vue init
```

That is the setup. `init` writes both configs and you are done:

```bash
npx oxlint-vue src                      # lint
npx oxlint-vue src --fix --format-code  # fix and format
```

101 lint rules (22 `vue/*`, 54 `regexp/*`), 18 template rules, 57 Vue and Nuxt
globals, and formatting mapped from antfu's `style/*` and `perfectionist`
rules. Everything is included — nothing else to install or enable.

## Overriding

`init` writes `oxlint.config.mjs`, which spreads the preset — so anything you
add wins, and you can see exactly what you inherit.

**oxlint rules** go under `rules`:

```js
import { defineConfig } from 'oxlint'
import preset from 'antfu-oxlint-vue/oxlintrc'

export default defineConfig({
  ...preset,

  rules: {
    ...preset.rules,
    'no-console': 'off',
    'typescript/no-explicit-any': 'error',
    'regexp/prefer-d': 'off',
  },
})
```

**Template rules** go under `settings.vue.rules` — oxlint does not know these
names, so they live in a key it ignores:

```js
export default defineConfig({
  ...preset,

  settings: {
    vue: {
      rules: {
        ...preset.settings.vue.rules,
        'vue/no-v-html': 'off',
        'vue/no-static-inline-styles': 'error',
      },
    },
  },
})
```

Severities are oxlint's throughout: `'off'` / `'warn'` / `'error'`, `0` / `1` /
`2`, or `['warn', …]` with options.
[Template rule list →](https://github.com/vad1ym/oxlint-vue/blob/main/docs/rules.md)

**Formatting** lives in `oxfmt.config.mjs`:

```js
import preset from 'antfu-oxlint-vue/oxfmtrc'

export default {
  ...preset,
  semi: true,              // override the preset
  sortTailwindcss: {},     // opt in to Tailwind class sorting
}
```

> Spread the preset rather than using `extends`. oxlint does **not** inherit
> `ignorePatterns` through `extends`, so a config written that way lints all of
> `node_modules`; a spread carries everything across. oxfmt has no `extends` at
> all.

<details>
<summary>Plain JSON, without the spread</summary>

JS configs are experimental in oxlint and need Node. If you would rather have
JSON, `extends` works for rules — but you have to repeat `ignorePatterns`
yourself, and the formatter preset has to be copied:

The presets ship in both forms — `antfu-oxlint-vue/oxlintrc` is the JS module
spread above, `antfu-oxlint-vue/oxlintrc.json` the same content as JSON.

```jsonc
// .oxlintrc.json
{
  "extends": ["./node_modules/antfu-oxlint-vue/configs/antfu.oxlintrc.json"],
  "ignorePatterns": ["**/node_modules/**", "**/dist/**"],
  "rules": { "no-console": "off" }
}
```

```bash
cp node_modules/antfu-oxlint-vue/configs/antfu.oxfmtrc.json .oxfmtrc.json
```
</details>

## How it compares

Measured against `@antfu/eslint-config@9.3.0` with
`{ vue: true, typescript: true }` — 578 active rules.

| antfu group | Rules | Here |
|---|---|---|
| core ESLint | 105 | **99** |
| `ts`, `unicorn`, `import` | 47 | **47** |
| `regexp` | 60 | **54** — the real plugin, via oxlint's `jsPlugins` |
| `style`, `perfectionist` | 69 | **applied by oxfmt**, not checked |
| `vue/*` | 150 | **22** native + **18** template rules |
| `jsonc`, `yaml`, `toml`, `markdown` | 90 | not covered — oxlint is JS/TS only |

The `style` row is the interesting one: antfu *checks* formatting with 69 lint
rules, here oxfmt *applies* it. The code ends up the same shape, but there is
nothing to report.

**Not available:** `eslint-plugin-vue` itself (the name `vue` is reserved for
oxlint's native plugin), 6 core rules (`dot-notation`, `no-dupe-args`,
`no-octal`, `no-octal-escape`, `no-restricted-syntax`, `no-undef-init`), and
anything for JSON/YAML/TOML/Markdown.

One known formatting gap: `arrowParens`. antfu uses `as-needed` +
`requireForBlockBody`; oxfmt offers only `always|avoid`, so exact parity is
impossible. Measured on real code, `avoid` disagrees less.

## Without Vue

`oxlint-vue` is a drop-in for oxlint: it lints and formats `.ts` and `.js`
exactly as oxlint does, so the setup above is the same on a project with no
`.vue` files at all — the `settings.vue.rules` block is simply inert.

The presets are also plain oxlint and oxfmt configs, so you can point the
tools at them directly if you prefer:

```bash
npm install -D antfu-oxlint-vue oxlint oxfmt
npx oxlint && npx oxfmt --write .
```

## License

[MIT](./LICENSE)

# CLAUDE.md: Clauduo

VS Code extension (TypeScript, built with `tsc`, **no runtime dependencies**) that gives each VS Code window its own Claude Code account while every account shares one conversation history. Open source (MIT). Unofficial: not affiliated with Anthropic.

Repo: <https://github.com/nodenexus25/clauduo> · Site: <https://nodenexus25.github.io/clauduo/> (GitHub Pages from `docs/`)

Owner: Mangalayan. Clauduo is a fork of [Claude Switchboard](https://github.com/hanif-mianjee/claude-switchboard) 0.3.1 by Hanif Mianjee (MIT). Keep his copyright line in LICENSE and the Credits section in README.

The Marketplace publisher ID is `Mangalayan` with a capital M (extension ID `Mangalayan.clauduo`; VS Code treats IDs case-insensitively, so lowercase links still work); create it at marketplace.visualstudio.com/manage. GitHub: `mangalayan/clauduo` (the repo may not exist yet).

## Repo rules (from the owner, always apply)

- **Never add `Co-Authored-By:` (or any AI attribution) trailers to commits in this repo**, and no "Generated with Claude Code" lines in PRs. Plain commit messages only.
- Commit only when asked; never push without being asked.
- Versioning uses **bump2version** only: `npm run bump -- patch|minor|major` (see "Release"). Never hand-edit version numbers.
- Brand and docs conventions: `store-assets/` with an SVG→PNG generator, a `docs/` GitHub Pages site plus privacy page, and a store publishing guide.

## Invariants (public promises; don't break without the owner's decision)

These are stated in README, SECURITY.md, the website, the welcome page and the store listing.

- **Never write Claude Code's configuration:** no `claudeCode.*` VS Code settings, no `~/.claude/settings.json`, no `~/.claude.json`. (Another extension left `claudeCode.claudeProcessWrapper` behind after uninstall and broke Claude Code.)
- **Never read, copy or swap tokens.** Keychain calls are only `security find-generic-password -s <name>` (no `-w`/`-g`) and `delete-generic-password` for our own profiles.
- **No shell, ever.** Use `execFile` with an argument array. Terminal text we type contains only the quoted profile folder path. Profile ids match `^[a-z0-9-]{1,32}$`, and icons come from a fixed list.
- **Never delete outside `~/.clauduo`.** `safeRemove` enforces this and never follows links. In `~/.claude` we only `rmdir` empty folders we created (`createdInMain`).
- **Conversations are never lost:** shared items are links into `~/.claude`. Removal first *rescues* real copies by merging, never overwriting (`.rescued-<id>` for conflicts).
- **Uninstall = full revert** through the `vscode:uninstall` hook (`out/src/uninstall.js` → `revertAll`).
- No network, no telemetry, and all settings application-scoped (a workspace can't influence anything). The welcome webview uses a strict CSP: nonce scripts and styles, no inline `style=`, no remote resources.
- Our own state goes in `~/.clauduo/` (`profiles.json`: profiles, folder rules, new-window default, `unshared`, `createdInMain`; and `handoff.json`), `workspaceState` (per-window choice) and `globalState` (last version seen, hide-what's-new flag). Never write user settings.

## Verified facts the design rests on (Claude Code extension 2.1.341)

- The Claude Code extension spawns the CLI with `{...process.env}` plus `claudeCode.environmentVariables`, which is **machine-scoped**. So per-window accounts are only possible by setting `process.env.CLAUDE_CONFIG_DIR` in the window's extension host **before Claude Code activates**. We use the `*` activation event and apply it synchronously first thing in `activate()`. Claude Code activates on `onStartupFinished`.
- Keychain service name: `Claude Code-credentials-<sha256(configDir NFC)[0:8]>` (plus `Claude Code-<hash>`) when `CLAUDE_CONFIG_DIR` is set; the plain `Claude Code-credentials` is for the default. Confirmed live with a real second account on macOS.
- With `CLAUDE_CONFIG_DIR` set, the global state file is `$CLAUDE_CONFIG_DIR/.claude.json`.
- An empty `CLAUDE_CONFIG_DIR` behaves like an unset one. We use this to force Default in terminals when VS Code was launched with the variable set.
- Claude Code writes some files atomically (tmp + rename), which can replace a file *link* with a real file. Doctor detects this and offers Share Again / Keep Separate.
- `[concurrentSessions] updatePidFile failed: ENOENT … sessions/<pid>.json` in Claude logs is normal noise and also happens without Clauduo.

## Repo map

| Path | What |
| --- | --- |
| `src/extension.ts` | Activation order: resolve + apply the env **synchronously first**, then UI, watchers, welcome, background Doctor |
| `src/state.ts` | Per-window resolution/apply, profile view model, `claudeStartedFirst` |
| `src/commands.ts` | All commands: switcher, `statusBarClick` (sign-in when not signed in), sign-in flow, Edit hub, add/delete, folder rules |
| `src/ui/statusBar.ts`, `treeView.ts`, `doctor.ts`, `welcome.ts` | UI. `treeView.ts` is the **Accounts** sidebar (native tree, flat: this window's account first, other accounts, Add. No expandable rows and no divider rows (the original author rejected both); never a webview, it must not scroll sideways); `welcome.ts` is the install welcome and update "what's new" webview |
| `src/whatsNew.ts` | `WHATS_NEW` keyed `major.minor`; **add an entry for every minor/major** (a test enforces it) |
| `src/core/*` | **No `vscode` imports** (used by the uninstall hook and tests): paths, registry, linker, seed, resolver, handoff, keychain, identity, cli, profiles (create/delete/revert) |
| `src/uninstall.ts` | `vscode:uninstall` entry |
| `test/core.test.ts` | `node:test` against a scratch home through `CLAUDUO_HOME` |
| `media/logo.svg` | Master logo (two chat bubbles, red and silver, with tip dots); `media/icon.png` is generated. The site pages embed a copy inline (`#logo` symbol, privacy and guide headers): update them too |
| `resources/clauduo.svg` | Monochrome activity bar icon |
| `store-assets/build-assets.js` | Generates screenshots, promo and OG images and icons (SVG → PNG via sharp). **Edit here, never the PNG/SVG outputs**; `npm run assets` |
| `docs/index.html`, `docs/privacy.html`, `docs/img/` | Marketing site (title, h1, FAQ and FAQPage structured data are tuned for "multiple Claude Code accounts"; keep FAQ entries and the structured data in sync) |
| `docs/multiple-claude-code-accounts.html` | SEO guide page: CLI aliases vs separate user vs Clauduo. The canonical target for dev.to cross-posts |
| `docs/sitemap.xml`, `docs/robots.txt`, `docs/llms.txt` | Crawling and AI-assistant summary; add new pages to the sitemap |
| `docs/*.md` | User guide, how it works, troubleshooting, development, original plan |
| `PUBLISHING.md` | Marketplace + Open VSX + GitHub release steps, listing copy, release notes, announcements |
| `.bumpversion.cfg`, `scripts/bump.sh` | Versioning |

## Brand

A [Mangalayan](https://mangalayan.com) product. Always say "by Mangalayan" next to the name (README, site, welcome page, store images). Matches the Mangalayan crown-M logo: bold strokes on black, dots on the tips.

- **Colours:** bg `#0B0909` (warm black), card `#1A1514`, ink `#FAF7F5`, sub `#B3A9A3`, **Mangalayan red `#D50C18`** (logo) and accent **`#E54559`** (primary / account A; `C.amber` in build-assets.js), **silver `#CAD5E2`** (account B; `C.violet`), teal `#2DD4BF` (success). The signature is a red→silver gradient.
- **Copy:** "Every window, its own Claude." Always include the unofficial disclaimer.
- **Never** use Anthropic logos or the Claude starburst.
- Images use made-up data only (`alex@personal.dev`, `alex@acme.dev`, "Acme").

## Commands

```sh
npm test                    # compile + unit tests (keep them green)
npm run package             # VSIX
npm run assets              # regenerate images
npm run bump -- minor       # version everywhere + lockfile + commit + tag (needs CHANGELOG/WHATS_NEW first)
```

## Release

1. Add a CHANGELOG section, and a `WHATS_NEW` entry for minor/major releases. Commit.
2. Run `npm run bump -- <part>`.
3. Run `npm test && npm run package`.
4. Follow `PUBLISHING.md`: `npm run publish:vsce`, `npm run publish:ovsx`, `gh release create`.

## Gotchas

- The original author tried a card-style webview sidebar in 0.3.0 and rejected it (too wide, horizontal scroll, too much). Keep the sidebar a native tree: "creative but not complicated". It uses native extras only: `FileDecorationProvider` on `clauduo:` URIs for the ✓/★/! row badges and name colour, `view.badge` for the sign-in count, and `view.message` for one hint line.
- Status bar email: `clauduo.statusBar.email` = `short` (default, `shortEmail()` in `core/identity.ts`), `full` or `hidden`.
- `.vscodeignore` is an allowlist (`**` then `!out/src/**`, `!media/**`, …). New runtime folders must be added there.
- Compiled output is `out/src/...` and `out/test/...`, because `rootDir` is `.`.
- bump2version 1.0.1 can't do multi-line `search`. Use a `file(label):path` section for a second pattern in the same file, and keep version strings in unique forms (`>v0.2.0<`, `"softwareVersion":"0.2.0"`, `clauduo-0.2.0.vsix`).
- The display name contains the trademark "Claude". If a store objects, rename to "Clauduo for Claude Code" (see PUBLISHING.md).

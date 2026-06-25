# Tooling: axe, tabbable, guidepup, and source-tracing

Load when running the harness, writing assertions, or tracing a finding to source. Harness files:
`${CLAUDE_PLUGIN_ROOT}/assets/harness/`. Setup/preflight: `SETUP.md`.

## Tier-1 — axe-core (always, every mode)

- `axeScan(page)` = `AxeBuilder` with the pinned `axe-core` (see `deps.json`) and tags
  `wcag2a,wcag2aa,wcag21a,wcag21aa,wcag22aa`; best-practice/experimental excluded from the report.
- Use `.include()`/`.exclude()` for diff-scoped runs and to fence off third-party widgets you
  can't fix (still *note* a vendored-widget issue; don't silently drop it).
- **Settle before `analyze()`:** `waitForLoadState('load')` + a web-first assertion on a known
  element. **Never `networkidle` on htmx/SSE apps** — csfeer's `htmx-ext-sse` keeps a stream open,
  so networkidle never fires and the run hangs.
- axe confirms *resting-state*: missing alt/label/lang, resting contrast, ARIA misuse, duplicate
  id, role problems. It does **not** confirm keyboard operation, focus order/trap, hover content,
  reflow, live-region announcement, or label-in-name behavior — use the tools below.

## Tier-1 — tabbable + a real Tab loop

- `getTabbableCount(page)` = static reachability count (tabbable). `getTabOrder(page)` = the
  **real** `Tab` loop capturing `document.activeElement` per step → actual order, `tabindex>0`
  reorders, and traps. The loop is authoritative; tabbable alone can't see a trap or a reorder.
- **Trap:** the bounded loop never returns to the start / never reaches `body`.

## Tier-2 — guidepup / VoiceOver (proportional by mode)

- macOS only; **serial, `--workers=1`** (VoiceOver is a machine-global singleton). Specs are
  platform-guarded (`test.skip(process.platform !== 'darwin', ...)`).
- Per test: `navigateToWebContent()` (known origin) → `clearSpokenPhraseLog()` → loop
  `next()` + `lastSpokenPhrase()` → attach the log → teardown stops VoiceOver (the `voiceOverTest`
  `voiceOver` fixture manages start/stop). Activate with `act()`/`interact()` when a flow needs it.

## Assertion strategy

- **Prefer the accessibility tree** for role/name/state: `getByRole`, `toHaveAccessibleName`,
  `aria-*` assertions. Deterministic and fast.
- **Reserve guidepup strings** for genuinely SR-specific behavior: announcement *timing/occurrence*,
  reading order *as spoken*, "the error is announced on submit".
- Assert **occurrence + key tokens** (name/role/state) on the **normalized** utterance
  (`normalizeSR`: lowercase, strip SR punctuation, collapse whitespace) with `toContain`. **Never**
  assert the verbatim string — it shifts with VoiceOver version/verbosity.

## Determinism rules (recap)

Pin axe-core · explicit tags · exclude best-practice/experimental · tier1 parallel / sr workers:1 ·
`retries:0` locally (raise SR retries only on real flake) · scan after settle · `include`/`exclude`
for scope · reset SR state every test (clear log, known origin, stop in teardown).

## Contrast in states (beyond axe's resting check)

axe checks resting text contrast only. For hover/focus/active/disabled/visited/placeholder: drive
the state (`page.hover`, `.focus()`, set `:disabled`), then sample computed colors or re-run
`axeScan` on the stateful DOM. Report state-specific failures the single resting pass misses.

## Source-tracing — fix-routing + dedup, NOT a reporting gate

Report **every** DOM-confirmed finding regardless of source match. Confidence comes from **tool
agreement + DOM reproducibility**, not grep success.

1. **Capture a stable handle** for the flagged node: accessible name, nearby text, role, key attrs,
   DS class/component marker, axe `target` selector + `html`.
2. **Locate the producing source** by name / text / id / class / component match.
3. **Attach `source_location`** (`file:line`) when found.
4. **Degraded path** (runtime-injected ARIA, dynamic state, build transforms, Shadow DOM): label
   `source: runtime-only` and **still report** at full severity — these are often the worst bugs.

### csfeer mapping (rendered DOM → template)

The rendered DOM is **expanded USWDS markup**, not `<c-*>` tags. Match by `usa-*` class + structure
+ text/id, then resolve:

| Finding shape | Trace to |
|---|---|
| Cotton component (`<c-foo-bar>`) | `**/templates/cotton/foo_bar.html` (drop `c-`, hyphen→underscore) |
| Form input rendered by a widget | `form_manager/templates/form_manager/widgets/<widget>.html` (e.g. `usa-date-picker` → `widgets/date_picker.html`) |
| Missing/loose **label** on a widget input | the **field wrapper** (`.../forms/field.html`), not the widget — the widget template often omits the label |
| lang / `<title>` / skipnav / `<main>` | `csfeer/templates/base.html`, `cotton/app_shell.html` |
| Node injected by htmx swap / Alpine / USWDS JS-enhanced widget (date-picker, combo-box, modal trap) | **`runtime-only`** — note the producing `hx-*` / `x-*` / `data-*` attribute on the trigger as a hint |

- **grep tactics:** search the accessible-name text, the id *suffix* for dynamic ids
  (`{{ id }}-heading` → search `-heading`), or the `usa-*` class across `*/templates/`.
- **Match-rate expectation:** USWDS class + cotton naming + widget conventions give a high
  clean-match rate for *static* template findings. Runtime-injected nodes being `runtime-only` is
  the **correct** outcome, not a tracing failure.

## Spec-authoring durability (when `debug` writes specs)

- **Role/name locators only** (`getByRole`/`getByLabel`); never generated CSS/`nth-child`.
- **No `waitForTimeout`**; web-first assertions / `waitForLoadState('load')`.
- **One state per test** (open the modal, *then* scan).
- **Tier-1 and SR in separate spec files.**
- **Platform-guard guidepup specs** (`test.skip(process.platform !== 'darwin', ...)`) so committed
  specs don't hard-fail for a teammate on a non-SR machine.
- Capture the **baseline SR phrase in a comment**; assert token/`contains` on normalized text.
- **Never commit `auth.json`, machine paths, or authenticated artifacts.**

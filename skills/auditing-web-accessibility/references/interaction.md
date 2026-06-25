# Interaction: keyboard, focus, forms, live regions + the blind-QA lens

Load when auditing behavior — keyboard, focus, modals, forms, dynamic/async content — or applying
the experiential lens. Pairs with `semantics-and-aria.md` (structure) and `tooling.md` (confirm).

## Keyboard operability (2.1.1, 2.1.2)

- **Everything interactive is reachable and operable by keyboard.** Confirm with the real Tab loop
  (`getTabOrder`), not by reading the DOM. A `<div>`/`<span>` with an `onclick`/Alpine `@click` and
  no `tabindex`/role is invisible to keyboard + SR users — a common, high-impact finding.
- Buttons activate on Enter **and** Space; links on Enter. Custom widgets implement the expected
  keys (arrow keys for menus/tabs/radio groups, Home/End, Escape to dismiss).
- **No keyboard trap (2.1.2):** focus can always move *out*. The Tab loop is bounded so a trap
  shows up as the loop never returning to the start / never reaching `document.body`.

## Focus management (2.4.3, 2.4.7, 2.4.11)

- **Focus visible (2.4.7):** a global `*:focus { outline: none }` with no replacement is a finding.
  Provide a clear `:focus-visible` indicator meeting contrast/appearance.
- **Focus order (2.4.3):** DOM order is logical; **positive `tabindex` is a finding** (it reorders
  focus). The Tier-1 Tab-loop spec flags `tabindex>0`.
- **Move focus on change:** route changes, dialog open/close, content reveal, and deletions must
  manage focus (e.g. skip link → `main[tabindex="-1"]`; dialog → first control → return to trigger
  on close). Focus must never be lost to `<body>` after an action.
- **2.4.11 Focus Not Obscured:** a sticky header/overlay must not fully hide the focused element.

## Modals & overlays

Verify *behavior*, not markup (DS markup can be perfect yet untrapped if JS didn't run):
- Focus moves into the dialog on open; **focus is trapped** while open (Tab cycles within);
  **Escape** closes; focus **returns to the trigger** on close; background is inert.
- Dialog has an accessible name (`aria-labelledby`/`aria-label`) and `aria-modal="true"`.
- A dialog rendered open-on-load with focus left outside is a finding.

## Forms (1.3.1, 3.3.1, 3.3.3, 3.3.2, 3.2.1, 3.2.2)

- Persistent `<label for>` per field; group related controls with `<fieldset>`/`<legend>`; mark
  required with `required`/`aria-required` **and** a visible indicator.
- **Error identification (3.3.1) + suggestion (3.3.3):** on invalid submit, each error is (a) in
  text, (b) **programmatically associated** (`aria-describedby` → the message, `aria-invalid="true"`
  on the field), (c) **announced** (the error region is a live region or focus moves to the first
  error). Visually-shown-but-unassociated errors are the most common form finding.
- **On Focus / On Input (3.2.1/3.2.2):** focusing or typing must not cause an unexpected context
  change (auto-submit, surprise navigation, focus jump).
- `autocomplete` on identifying inputs (1.3.5).

## Dynamic & async content — htmx / Alpine / SSE (4.1.3, 3.2.x)

csfeer uses **htmx** (DOM-fragment swaps), **Alpine** (`x-data`/`x-show` reactive state), and
**htmx-ext-sse** (server-streamed updates). These are where the hardest findings live:

- **Status Messages (4.1.3):** content that appears without a reload — toasts, save confirmations,
  validation summaries, SSE pushes, htmx swap results — must be announced. Use a live region
  (`role="status"`/`aria-live="polite"`, or `role="alert"` for errors) that exists **before** the
  update, or move focus to the new content. A `<div>` filled via `textContent`/swap with no live
  region is silent to SR users. Confirm by occurrence (guidepup before/after, or the a11y tree).
- **htmx swaps** that replace a region can **destroy focus** — verify focus lands somewhere sane
  after `hx-swap`. New interactive content injected at runtime won't be in the static template →
  source-traces as `runtime-only` (still reported; see `tooling.md`).
- **Alpine `x-show`/`x-if` toggles** must update ARIA state (`aria-expanded`, `aria-pressed`) and
  manage focus, not just CSS visibility. A `usa-toggle` div that flips a class but exposes no
  role/state is a finding.

## Coverage beyond axe's resting-state scan

Instrument these with tabbable / the Tab loop / guidepup / Playwright viewport+keyboard (see
`tooling.md`). axe alone does not confirm them:

| SC | Level | Check |
|----|-------|-------|
| 2.1.1 / 2.1.2 Keyboard / No Trap | A | Full keyboard operation of custom widgets; bounded Tab loop |
| 2.4.7 Focus Visible | AA | Indicator *presence* on every focus stop |
| 2.4.11 Focus Not Obscured | AA (2.2) | Sticky header/overlay doesn't hide the focused element |
| 1.4.10 Reflow | AA | 320px CSS width: no loss / horizontal scroll (viewport resize) |
| 1.4.4 Resize Text | AA | 200% text zoom without clipping (distinct from Reflow) |
| 1.4.13 Content on Hover/Focus | AA | Hover/focus content is dismissable, hoverable, persistent |
| 2.5.8 Target Size (Min) | AA (2.2) | ≥24×24 CSS px, honoring spacing/inline/essential exceptions (confidence-flag size alone, don't auto-fail) |
| 2.5.3 Label in Name | A | Accessible name contains the visible label |
| 1.3.1 Info & Relationships | A | Programmatic structure via the a11y tree / announcements |
| 3.3.1 / 3.3.3 Error ID / Suggestion | A/AA | Submit invalid: error text + association + focus-to-first-error |
| 3.2.1 / 3.2.2 On Focus / On Input | A | No unexpected context change |
| 4.1.3 Status Messages | AA | Live-region announcement occurrence (before/after diff) |
| 2.2.2 Pause, Stop, Hide | A | Moving/auto-updating content can be paused/stopped/hidden |
| Contrast in states | AA | hover/focus/active/disabled/visited/placeholder, beyond axe's resting check |

## The blind-QA lens (methodology, not tool usage)

Approximate the *testing approach* of a skilled blind QA tester: start from the task, navigate
without visual affordances, build a mental model from semantics + announcements, and judge whether
the workflow is understandable, efficient, and recoverable. **This is an approximation, not a claim
of lived experience, and never a compliance shield.**

- **Unit of review = task flows** (forms, multi-step wizards, auth, upload→review→confirm),
  discovered from interactive sequences in scope. Single static pages get a lighter per-page pass.
  Full lens for debug and full audits; scoped to changed flows for a diff audit.
- **User-impact severity modulates priority.** Score each flow finding on a second axis —
  **annoying → workflow-blocking → trust-breaking → abandonment** — *over* the engineering severity
  (critical/serious/moderate/minor). A technically *minor* finding the lens marks workflow-blocking
  or trust-breaking is **escalated** in the report.

**Blind QA Trace (per changed route / component / critical flow):**
1. **Task frame** — what is the user accomplishing? success condition? route/component state.
2. **Non-visual map** — do purpose, structure, headings, landmarks, labels, control names, and
   grouping let the user build a model *without* visual position, color, spacing, or icons?
3. **Action path** — can the task be completed with keyboard + SR? Are name/role/state, order,
   focus visibility, and grouping sufficient at each step?
4. **Change & recovery** — are errors, async updates, disabled states, modal state, confirmations,
   timeouts, and live changes announced/discoverable? Can the user recover and return to the task?
5. **Friction** — is it efficient for repeated use, or merely *technically possible* (noisy labels,
   weak headings, repeated navigation, long tab paths, verbose announcements, focus loss)?
6. **Evidence chain** — route/state → DOM / a11y-tree / focus behavior → user-task impact →
   source/fix, including the inferred impact severity.

**Guardrails.** Automated checks + scripted SR cannot replace QA by blind/low-vision users on real
tasks. One disabled tester is not a universal oracle. The right model is automated checks + expert
review + **paid disabled-user QA on representative tasks**, mapped to WCAG/508 only when defensible.

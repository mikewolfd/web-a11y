# Semantics, ARIA, and the design-system prior

Load when auditing structure, naming, images, or design-system components. Pairs with
`interaction.md` (behavior) and `tooling.md` (how to confirm + trace).

## Semantic HTML before ARIA

- Use the native element. `<button>` not `<div role="button">`; `<a href>` for navigation;
  `<input>`/`<select>`/`<textarea>` for input; `<nav>`, `<main>`, `<header>`, `<footer>`,
  `<table>`. Native elements bring focus, keyboard, and role/state for free.
- ARIA is a patch, not an upgrade. The first rule of ARIA: don't use ARIA if a native element
  works. A wrong role is worse than no role.
- **Never** put `aria-hidden="true"` on a focusable element (it stays in the tab order but
  vanishes from the a11y tree → a phantom stop). Confirm with the Tab loop, not just the DOM.

## Landmarks & page structure

- Exactly one `<main>`; wrap primary content in it. Header/nav/footer as landmarks. A
  `usa-skipnav` link must target a real focus destination.
  - csfeer does this right (`cotton/app_shell.html`): `<a class="usa-skipnav" href="#main-content">`
    → `<main id="main-content" tabindex="-1">`. The `tabindex="-1"` lets the skip link move focus.
- One `<h1>` per page; never skip heading levels (h1→h3 is a finding). Headings must be *real*
  headings — a `<div class="...__heading">` styled to look like one is **DS drift** (below).
- **Page title (2.4.2):** every route needs a unique, descriptive `<title>`. Real csfeer finding:
  `csfeer/templates/base.html:7` hardcodes `<title>CORE</title>` with no `{% block title %}`, so
  **every page shares one title** — surface this once as systemic.

## Names, labels, alt text

- Every control has an accessible name (visible `<label for>`, `aria-label`, or
  `aria-labelledby`). Placeholder is **not** a label.
- **2.5.3 Label in Name:** the accessible name must *contain* the visible text label (so speech
  users can say what they see). `aria-label="Send form"` on a button reading "Submit" fails.
- Images: meaningful → descriptive `alt`; decorative → `alt=""` (or `aria-hidden` on inline SVG).
  - Good SVG pattern (USWDS banner, `cotton/app_shell.html`): `role="img"` + `<title>`/`<desc>` +
    `focusable="false"`. Decorative icons use `aria-hidden="true" focusable="false"` (USWDS
    `usa-icon` + `<use href>` — see `determination_modal.html:51`).
- **Surface-but-don't-auto-pass** (semantic judgment, never a high-confidence machine pass/fail):
  1.1.1 alt *quality*, 2.4.4 link *purpose* ("click here" is a clear fail; nuanced cases are
  human-review), 2.4.6 heading *descriptiveness*.

## ARIA correctness quick checks

- Roles match behavior; required states are present and *updated* (`aria-expanded`,
  `aria-checked`/`aria-pressed`, `aria-selected`, `aria-current`).
- `aria-describedby`/`aria-labelledby`/`for` point at **existing, unique** ids. Duplicate ids
  break association (and `getElementById`).
- Custom widget? It needs role + state + keyboard (see `interaction.md`). A `<div>` with an Alpine
  `@click` and a CSS class is not a control to assistive tech.

## Design system as a triage prior — NOT an exemption

csfeer ships **USWDS** (`@uswds/uswds@3.13.0`, via `django-cotton-uswds`, `usa-*` classes).

**Detect name + version** from `package.json`/lockfile + class-prefix / token fingerprint. Version
decides whether the prior is valid and which components are **known-bad at that version** (the prior
*inverts* — raise scrutiny — on components with documented regressions).

**Rules:**
- **DS-correct is necessary, not sufficient.** Every DS component still passes the full battery.
  Suppress nothing on a DS marker alone.
  - Example: `cotton/determination_modal.html` has *correct* USWDS modal markup (`role="dialog"`,
    `aria-modal="true"`, labelledby/describedby, `data-close-modal`, named close button). But the
    focus trap, Escape, and `data-close-modal` wiring depend on **USWDS JS actually running**.
    **Verify the behavior** (Tab-loop trap test + Escape) — do not pass it on markup alone.
- **Drift detection** — flag a DS class without matching DS semantics/structure:
  - `usa-button` on a `<div>`/`<span>` (not `<button>`/`<a>`) → not focusable/operable.
  - `usa-card__heading` (or any `*__heading`) on a `<div>` instead of a real heading.
  - Tokens diverged from DS defaults (overridden colors that drop below contrast).
- **Systemic escalation** — a DS-component failure is **one finding, one fix, every instance**.
  This is the highest-leverage output: report it once, flag it systemic, give the fix at the
  component source.
- **Fallback is per-component, not per-project.** "No DS" = full scrutiny, no triage discount for
  hand-rolled UI. Mixed apps get the DS prior on DS components and full scrutiny on the rest.

## Where DS components live (for source-tracing — see `tooling.md`)

- Cotton component `<c-foo-bar>` → `**/templates/cotton/foo_bar.html` (drop `c-`, hyphen→underscore).
- Django form widgets → `form_manager/templates/form_manager/widgets/<widget>.html`
  (e.g. `<c-checkbox>` via `widgets/checkbox.html`, `usa-date-picker` via `widgets/date_picker.html`).
- The **rendered DOM is the expanded USWDS markup**, not the `<c-*>` tag — match by `usa-*` class +
  structure + text/id, then resolve to the component file.

# web-a11y

An opinionated, **DOM-first** web accessibility audit + interactive debug tool, packaged as a
Claude Code plugin. One skill + one auditor agent drive a real **Playwright + axe-core + tabbable +
guidepup** harness. Target conformance: **WCAG 2.2 Level AA**. Local CLI only (macOS + VoiceOver) —
no MCP, no CI gate.

## Why

It replaces a sprawl of ~30 narrow "specialist" a11y agents with one coherent tool. The premise,
confirmed by baseline testing: a capable model already *knows* WCAG — so the value isn't a
knowledge dump, it's **pipeline discipline**: run the toolchain, report only what the tools
confirm, trace each finding to source, and stay honest about scope.

## Install

A standard Claude Code plugin (`.claude-plugin/plugin.json` + `agents/`, `commands/`, `skills/`).
Add `web-a11y/` to your plugin marketplace or local plugins and enable it (see Claude Code's plugin
docs for the install command on your setup). Then run **preflight** before first use:
[`assets/harness/SETUP.md`](assets/harness/SETUP.md).

## Use

```
/a11y audit [scope]    # batch sweep -> prioritized report (dispatches the web-a11y-auditor agent)
                       #   scope: explicit routes, a path, or --since <ref> for a diff
/a11y debug <target>   # inline diagnosis of a component / issue / flow; fixes only on confirmation,
                       #   optional Playwright specs (commit only with --commit)
/a11y                  # asks which mode
```

Inline `debug` also auto-discovers when you describe a screen-reader / keyboard / focus / contrast /
ARIA / form-error / live-region / modal problem mid-task.

## How it works

```
scope -> preflight -> authenticate -> discover routes -> run tools (tiered)
      -> blind-QA lens -> trace to source -> emit report
```

- **Tier 1 (always):** `@axe-core/playwright` (pinned axe-core, WCAG 2.2 A/AA tags) + `tabbable` +
  a **real `Tab` loop** (actual focus order + trap detection). Deterministic, parallel.
- **Tier 2 (proportional):** real **VoiceOver** via guidepup (`workers:1` — VO is a global
  singleton). Platform-guarded so committed SR specs don't fail off-macOS.
- **Source-tracing** maps each finding to `file:line`, or labels it `runtime-only` (still reported).
- **Blind-QA lens** reviews task *flows* and adds a user-impact axis (annoying → abandonment) over
  engineering severity.
- **Design-system prior** (e.g. USWDS): a triage hint, never an exemption — full battery on every
  DS component; DS failures escalate to one *systemic* fix.

Detail lives in the skill: [`skills/auditing-web-accessibility/`](skills/auditing-web-accessibility/)
(`SKILL.md` + `references/semantics-and-aria.md`, `interaction.md`, `tooling.md`).

## Coverage ceiling

Runs/reports **WCAG 2.2 A/AA only** (no AAA). Alt/link/heading *quality*, cognitive/3.3.x, and
other semantic-judgment criteria are **surfaced for human review, not auto-passed**. A clean report
is an **engineering signal, not a WCAG/Section 508 conformance claim** — the real model is automated
checks + expert review + **paid disabled-user QA**.

## Requirements

macOS + VoiceOver · Node ≥ 18 · the deps in [`assets/harness/deps.json`](assets/harness/deps.json).
guidepup needs a one-time `npx @guidepup/setup` + macOS TCC (Accessibility + Automation) grants —
preflight **stops with instructions** rather than hanging on a permission dialog.

## Status (v0.1.0)

Built test-first (baseline without the skill → write to close the gaps → re-verify). Tier-1 harness
is verified by direct run; Tier-2 (VoiceOver) is wired and compiles, with the live run gated on the
one-time TCC grant (see SETUP.md). A bundled known-bad fixture
([`assets/harness/fixtures/known-bad.html`](assets/harness/fixtures/known-bad.html)) self-tests the
harness.

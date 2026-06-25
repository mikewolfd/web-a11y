# web-a11y harness — preflight & setup

The skill runs **preflight** before any audit. Preflight's job is to **STOP with the exact
next step** rather than hang on a permission dialog or silently produce a "clean" report from
a half-working toolchain. If any check below fails, surface the step to the user and halt.

> Reference assets only via `${CLAUDE_PLUGIN_ROOT}/assets/harness/...`, never relative paths.

---

## Preflight checklist (stop on the first failure)

### 1. Node + deps present?
The harness needs Node ≥ 18 and the deps in [`deps.json`](./deps.json). Check, and if missing
**point the user at the install step — never silently `npm init`/`npm install` into a (possibly
Node-less) repo.**

```bash
node -v   # expect >= 18
# Install the harness deps into the target project (run from the repo root, with consent):
npm install -D \
  @playwright/test@^1.57.0 @axe-core/playwright@^4.10.0 axe-core@4.10.2 \
  tabbable@^6.2.0 @guidepup/guidepup@^0.27.0 @guidepup/playwright@^0.17.0 @guidepup/setup@^0.22.0
```
(The screen-reader core is the scoped `@guidepup/guidepup`; the bare `guidepup` is unpublished.
`@guidepup/playwright` requires `@playwright/test ^1.57.0`.)

`axe-core` is **hard-pinned** (scan output changes between axe versions). The rest are caret
ranges. If a pinned version is unavailable, report it; do not silently float it.

### 2. Existing Playwright config?
Detect a host Playwright config and **merge into a non-colliding a11y project rather than
clobbering it.** Run the harness with an explicit `--config` so the host's config is untouched:

```bash
npx playwright test --config "${CLAUDE_PLUGIN_ROOT}/assets/harness/playwright.config.ts" --project=tier1
```

> csfeer note: the host uses **Python** Playwright (`playwright.config.py`) — no Node config
> collision, but still always pass `--config` so you never pick up the wrong one.

### 3. Browser binaries?
`playwright install` is a large download — surface it as a **consent step**, don't auto-run:

```bash
npx playwright install chromium   # ask first
```

### 4. guidepup / VoiceOver automation (macOS, REQUIRED)
guidepup is required. If SR automation isn't permitted yet, **STOP with these exact steps** —
never proceed into a state where the run hangs on a permission dialog it cannot dismiss:

```bash
npx @guidepup/setup     # enables VoiceOver automation + scripting
```

Then grant macOS TCC permissions (System Settings → Privacy & Security):
- **Accessibility** → enable your terminal / the Node process.
- **Automation** → allow control of **VoiceOver** and **System Events**.

The **first SR run** triggers macOS **Automation** prompts (to control VoiceOver + System
Events) — approve them. If automation isn't permitted, the run stops; grant the two TCC items
above and re-run. (Verify with the SR self-test at the bottom of this file.)

If not permitted, STOP and show the user the two grants above. Tier-1 can still run; the SR
project is platform/permission-gated (`test.skip`) so it won't hard-fail elsewhere.

---

## Authentication (storageState)

Authenticated targets are first-class. A one-time login produces `auth.json`, reused across
pages. **`auth.json` carries live session material — git-ignore it** (critical, since debug
mode may write/commit specs in this repo). Add to the host `.gitignore`:

```
.a11y/
auth.json
```

Pick a mode via env (see [`a11y.setup.ts`](./a11y.setup.ts)):

| `A11Y_AUTH` | Use when | Needs |
|-------------|----------|-------|
| `none` | unauthenticated app | — |
| `form` | username/password or OIDC-mock/Keycloak login form | `A11Y_USERNAME`, `A11Y_PASSWORD`, optional `A11Y_*_SELECTOR` |
| `interactive` | SSO/MFA or anything scripted login can't do | run with `--headed`; log in by hand, press Resume |

Set `A11Y_LOGGEDIN_SELECTOR` to a selector that exists **only when logged in** — the setup
asserts it so an **expired session fails loudly** instead of auditing the login page.

**Privacy:** authenticated audit artifacts can contain DOM text/HTML from behind the login.
Treat `.a11y/results.json`, traces, and the report as **sensitive — keep them out of commits**,
and require explicit user opt-in before running against production data. Replayed sessions may
break non-GET requests (CSRF on mutation) in debug mode.

---

## Routes to audit

The harness reads `A11Y_ROUTES` (newline- or comma-separated paths). The skill resolves the
list by cascade (explicit list → `sitemap.xml`/`robots.txt` → bounded crawl) and **reports
which source was used and the count** so an under-discovered sitemap can't look clean.

```bash
export A11Y_ROUTES="/dashboard
/forms/new
/forms/123/review"
```

---

## Running

```bash
H="${CLAUDE_PLUGIN_ROOT}/assets/harness"
# Tier-1: deterministic, parallel
npx playwright test --config "$H/playwright.config.ts" --project=tier1
# SR: VoiceOver, serial (REQUIRED --workers=1; VoiceOver is a global singleton)
npx playwright test --config "$H/playwright.config.ts" --project=sr --workers=1
```

Evidence lands in `.a11y/results.json` (+ attachments). The skill reads it, source-traces, and
writes the human report. The runner's "failures" ARE the findings — there is no CI gate.

---

## csfeer example (host app)

```bash
# 1. Start services (Django at http://ui.csfeer:8000, mock OIDC at http://oauth.csfeer:8081)
make start                 # or: make start-local  (db+oauth+storage; run app natively)
#    /etc/hosts needs: 127.0.0.1 ui.csfeer oauth.csfeer
#    Seed users: handled by app post_start (manage.py seed_test_users)

# 2. Point the harness at it (form login via the Keycloak mock)
export A11Y_BASE_URL="http://ui.csfeer:8000"
export A11Y_AUTH="form"
export A11Y_LOGIN_URL="/"                 # app redirects to the OIDC mock
export A11Y_USERNAME="<seeded test user>"
export A11Y_PASSWORD="<seeded test password>"
export A11Y_LOGGEDIN_SELECTOR="nav"       # a marker present only post-login
```

### Self-test against the bundled known-bad fixture
```bash
npx http-server "${CLAUDE_PLUGIN_ROOT}/assets/harness/fixtures" -p 4555 -s &
A11Y_BASE_URL="http://localhost:4555" A11Y_AUTH="none" A11Y_ROUTES="/known-bad.html" \
  npx playwright test --config "${CLAUDE_PLUGIN_ROOT}/assets/harness/playwright.config.ts" --project=tier1
# Expect axe + the Tab-loop checks to flag the seeded issues (see fixtures/known-bad.html).
```

### SR (Tier-2) self-test — one-time TCC grant required

`npx @guidepup/setup` enables VoiceOver AppleScript control (`SCREnableAppleScript=1`). The only
remaining gate is macOS **TCC**, which a human must grant:

- System Settings → Privacy & Security → **Accessibility** → enable the app you run from
  (Terminal / iTerm / VS Code).
- On the first SR run, approve the **Automation** prompts — "<app> wants to control
  **VoiceOver**" and "**System Events**" → Allow.

Then (VoiceOver speaks and takes over the machine for ~30–60s):

```bash
npx http-server "${CLAUDE_PLUGIN_ROOT}/assets/harness/fixtures" -p 4555 -s &
A11Y_BASE_URL="http://localhost:4555" A11Y_AUTH="none" A11Y_ROUTES="/known-bad.html" \
  npx playwright test --config "${CLAUDE_PLUGIN_ROOT}/assets/harness/playwright.config.ts" \
  --project=sr --workers=1
# Spoken-phrase log -> .a11y/test-results/.../voiceover-log. Tier-1 stays the deterministic backbone.
```

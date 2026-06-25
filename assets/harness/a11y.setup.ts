import { test as setup, expect } from '@playwright/test';

/**
 * Setup project — produces storageState (auth.json) reused by the audit projects.
 *
 * Why a setup-project dependency and not a committed file: auth.json carries LIVE session
 * material. It MUST be git-ignored (see SETUP.md) and regenerated, never committed — this
 * is critical because debug mode may write/commit specs in the same repo.
 *
 * An expired session must FAIL LOUDLY here: the audit specs also assert a logged-in marker,
 * so we never silently audit the login page and call it "clean".
 *
 * Modes (env A11Y_AUTH):
 *   none         unauthenticated app; writes an empty state.
 *   form         scripted username/password (covers OIDC mock / Keycloak, Django login, most forms).
 *   interactive  opens a headed browser; a human logs in, then resumes (run with --headed).
 */
const STORAGE_STATE = process.env.A11Y_STORAGE_STATE || '.a11y/auth.json';

setup('authenticate', async ({ page }) => {
  const mode = process.env.A11Y_AUTH || 'none';

  if (mode === 'none') {
    await page.context().storageState({ path: STORAGE_STATE });
    return;
  }

  await page.goto(process.env.A11Y_LOGIN_URL || '/');

  if (mode === 'form') {
    const user = process.env.A11Y_USERNAME;
    const pass = process.env.A11Y_PASSWORD;
    if (!user || !pass) {
      throw new Error('A11Y_AUTH=form needs A11Y_USERNAME and A11Y_PASSWORD (see SETUP.md).');
    }
    // Optional: click through a landing-page link to reach the SSO/login form first
    // (e.g. a "Sign in" link that redirects to Keycloak/Okta) — common in OIDC apps.
    const preLink = process.env.A11Y_PRELOGIN_LINK;
    if (preLink) {
      await page.getByRole('link', { name: preLink, exact: true }).first().click();
      await page.waitForLoadState('load');
    }
    // Selectors are overridable for apps whose fields differ from these defaults.
    await page.fill(process.env.A11Y_USER_SELECTOR || 'input[name="username"]', user);
    await page.fill(process.env.A11Y_PASS_SELECTOR || 'input[name="password"]', pass);
    await page.click(
      process.env.A11Y_SUBMIT_SELECTOR || 'button[type="submit"], input[type="submit"]',
    );
  } else if (mode === 'interactive') {
    // Headed: the human completes login (incl. OAuth redirects), then presses Resume.
    await page.pause();
  }

  // Logged-in marker: a selector present ONLY when authenticated. REQUIRED so an expired
  // session fails here instead of silently producing a "clean" audit of the login screen.
  const marker = process.env.A11Y_LOGGEDIN_SELECTOR;
  if (marker) {
    await expect(page.locator(marker)).toBeVisible({ timeout: 15_000 });
  } else {
    await expect(page, 'still on a login URL — auth did not complete')
      .not.toHaveURL(/login|signin|auth|realms/i);
  }

  await page.context().storageState({ path: STORAGE_STATE });
});

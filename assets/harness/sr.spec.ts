import { voiceOverTest as test } from '@guidepup/playwright';
import { expect } from '@playwright/test';
import { normalizeSR } from './fixtures';

/**
 * SR (Tier-2) — real VoiceOver announcements via guidepup.
 *
 * Platform-guarded with test.skip so committed specs DO NOT hard-fail for a teammate on a
 * non-SR machine (e.g. Linux/Windows or a Mac without VoiceOver automation permitted).
 * VoiceOver is a machine-global singleton -> serial, and run with `--workers=1`.
 *
 * Assertion strategy (see tooling reference): assert OCCURRENCE + key TOKENS (name / role /
 * state) on the NORMALIZED utterance, never the verbatim string. Prefer the accessibility
 * tree (getByRole / toHaveAccessibleName) for role/name/state; reserve guidepup strings for
 * genuinely SR-specific behavior (announcement timing/occurrence, reading order as spoken).
 * Each test starts from a known origin (navigateToWebContent) and clears the phrase log.
 */

test.skip(process.platform !== 'darwin', 'VoiceOver SR specs run on macOS only');
test.describe.configure({ mode: 'serial' });

const routes = (process.env.A11Y_ROUTES || '/')
  .split(/[\n,]/)
  .map((r) => r.trim())
  .filter(Boolean);

for (const route of routes) {
  test(`sr announcements ${route}`, async ({ page, voiceOver }, testInfo) => {
    await page.goto(route);
    await page.waitForLoadState('load');

    await voiceOver.navigateToWebContent(); // known starting origin
    await voiceOver.clearSpokenPhraseLog();

    // Walk a bounded number of stops; record what VoiceOver actually says.
    const spoken: string[] = [];
    for (let i = 0; i < 30; i++) {
      await voiceOver.next();
      spoken.push(await voiceOver.lastSpokenPhrase());
    }

    await testInfo.attach('voiceover-log', {
      body: spoken.join('\n'),
      contentType: 'text/plain',
    });

    const normalized = spoken.map(normalizeSR);

    // Generic occurrence check: VoiceOver produced reading output at all (a dead page that
    // announces nothing is itself a finding). Route-specific token assertions below.
    expect(normalized.filter(Boolean).length, 'VoiceOver announced nothing on this route')
      .toBeGreaterThan(0);

    // ---- Route-specific token assertions: ADD per audited flow. Examples (commented) ----
    // Prefer the a11y tree for static role/name/state:
    //   await expect(page.getByRole('button', { name: /submit/i })).toBeVisible();
    // Reserve guidepup for SR-specific behavior (e.g. an error is ANNOUNCED on submit):
    //   expect(normalized.some((p) => p.includes('amount') && p.includes('invalid'))).toBeTruthy();
  });
}

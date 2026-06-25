import { test, expect, axeScan, getTabOrder, getTabbableCount } from './fixtures';

/**
 * TIER-1 — axe-core + tabbable + a real Tab loop. Deterministic, parallel.
 *
 * This spec CAPTURES evidence (axe violations, tab order) into the JSON report and
 * attachments; the skill reads `.a11y/results.json` and turns it into the human report.
 * Assertions are `expect.soft` so ONE run collects ALL findings (every DOM-confirmed
 * finding is reported — nothing is a gate). The "failures" you see in the runner ARE the
 * findings list; there is no CI exit-code contract.
 *
 * Routes come from A11Y_ROUTES (newline- or comma-separated paths). Default: "/".
 */

const routes = (process.env.A11Y_ROUTES || '/')
  .split(/[\n,]/)
  .map((r) => r.trim())
  .filter(Boolean);

/**
 * Settle the page before scanning. Do NOT use networkidle on htmx/SSE apps (an open SSE
 * stream — e.g. csfeer's htmx-ext-sse — never goes idle, so networkidle hangs). Wait for
 * 'load' and, per route, prefer an explicit web-first assertion on a known element.
 */
async function settle(page: import('@playwright/test').Page) {
  await page.waitForLoadState('load');
  await page.waitForLoadState('domcontentloaded');
}

for (const route of routes) {
  test.describe(`tier1 ${route}`, () => {
    test('axe-core WCAG 2.2 A/AA', async ({ page }, testInfo) => {
      await page.goto(route);
      await settle(page);

      const results = await axeScan(page).analyze();
      await testInfo.attach('axe-violations', {
        body: JSON.stringify(results.violations, null, 2),
        contentType: 'application/json',
      });

      // Soft: surface every violation without aborting evidence capture.
      expect
        .soft(results.violations, formatViolations(results.violations))
        .toEqual([]);
    });

    test('keyboard: focus order, traps, positive tabindex', async ({ page }, testInfo) => {
      await page.goto(route);
      await settle(page);

      const order = await getTabOrder(page);
      const tabbableCount = await getTabbableCount(page);
      await testInfo.attach('tab-order', {
        body: JSON.stringify({ tabbableCount, order }, null, 2),
        contentType: 'application/json',
      });

      // 2.4.3 — positive tabindex reorders focus away from DOM order.
      const positive = order.filter((s) => s.tabindex && Number(s.tabindex) > 0);
      expect
        .soft(positive, `positive tabindex breaks focus order (WCAG 2.4.3): ${describe(positive)}`)
        .toEqual([]);

      // Reachability sanity: an interactive page that yields zero Tab stops is suspect
      // (e.g. div/span faux-controls that never receive focus).
      expect
        .soft(order.length, 'no keyboard-focusable elements reached — check for div/span controls')
        .toBeGreaterThan(0);
    });
  });
}

function describe(steps: { tag: string; name: string; tabindex: string | null }[]): string {
  return steps.map((s) => `${s.tag}[tabindex=${s.tabindex}]"${s.name}"`).join(', ');
}

function formatViolations(v: { impact?: string; id: string; help: string; helpUrl: string; nodes: unknown[] }[]): string {
  if (!v.length) return 'no axe violations';
  return v
    .map((x) => `[${x.impact}] ${x.id}: ${x.help} (${x.nodes.length} node(s)) -> ${x.helpUrl}`)
    .join('\n');
}

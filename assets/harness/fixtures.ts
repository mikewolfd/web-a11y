import { test as base, expect, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * Tier-1 fixtures: axe-core + tabbable + a real keyboard Tab loop.
 * SR (guidepup) is wired separately in sr.spec.ts via @guidepup/playwright's voiceOverTest.
 */

// Mirror of deps.json -> axe.runOnlyTags. WCAG 2.2 A/AA only; best-practice/experimental
// are excluded from the reported set (see deps.json, which is the install/scan source of truth).
export const WCAG_TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'];

/** axe builder pinned to the WCAG 2.2 A/AA tag set. */
export function axeScan(page: Page) {
  return new AxeBuilder({ page }).withTags(WCAG_TAGS);
}

export type TabStep = {
  index: number;
  tag: string;
  role: string | null;
  name: string;
  tabindex: string | null;
};

/**
 * Real keyboard Tab loop. Captures document.activeElement at each step — this is what
 * catches actual focus ORDER, tabindex>0 reordering, and focus traps. tabbable's static
 * reachability set CANNOT see a non-dismissable trap or a tabindex>0 reorder; this can.
 * Bounded by maxSteps so a trap can't hang the run.
 */
export async function getTabOrder(page: Page, maxSteps = 60): Promise<TabStep[]> {
  await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
  const steps: TabStep[] = [];
  for (let i = 0; i < maxSteps; i++) {
    await page.keyboard.press('Tab');
    const step = await page.evaluate(() => {
      const el = document.activeElement as HTMLElement | null;
      if (!el || el === document.body) return null;
      return {
        tag: el.tagName.toLowerCase(),
        role: el.getAttribute('role'),
        name: (el.getAttribute('aria-label') || el.textContent || '').trim().slice(0, 80),
        tabindex: el.getAttribute('tabindex'),
      };
    });
    if (!step) break;
    steps.push({ index: i, ...step });
  }
  return steps;
}

/**
 * tabbable set (static reachability count) injected in-page; complements the live loop.
 * Best-effort: falls back to a selector count if the tabbable UMD build can't be injected.
 */
export async function getTabbableCount(page: Page): Promise<number> {
  try {
    // tabbable v6 ships a UMD build exposing window.tabbable
    const dist = require.resolve('tabbable/dist/index.umd.js');
    await page.addScriptTag({ path: dist });
    return await page.evaluate(() => {
      const g = (window as unknown as { tabbable?: any }).tabbable;
      const fn = g?.tabbable || g;
      return fn ? fn(document.documentElement).length : -1;
    });
  } catch {
    return page.evaluate(() => {
      const sel = 'a[href],button,input,select,textarea,[tabindex]:not([tabindex="-1"])';
      return Array.from(document.querySelectorAll(sel)).filter(
        (el) => !(el as HTMLElement).hasAttribute('disabled'),
      ).length;
    });
  }
}

/** Normalize an SR utterance before token assertions. NEVER assert the verbatim string. */
export function normalizeSR(s: string): string {
  return s
    .toLowerCase()
    .replace(/[.,;:!?"'`]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export const test = base;
export { expect };

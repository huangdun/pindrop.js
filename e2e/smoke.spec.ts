import { test, expect, type Page } from '@playwright/test';

declare global {
  interface Window {
    pindropLayer: {
      addComment(options: { selector?: string; x?: number; y?: number; text: string; author?: string }): unknown;
      addReply(options: { commentId: string; text: string; author?: string }): unknown;
      getComments(): Array<{ id: string; anchor: { selector: string } }>;
      toggle(): void;
    };
  }
}

function collectPageErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on('pageerror', (err) => errors.push(err.message));
  return errors;
}

test('viewport-only comments (no element under the point) render without errors', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/');

  const anchor = await page.evaluate(() => {
    // Bottom-right corner is outside the page's centered content column
    const comment = window.pindropLayer.addComment({ x: 0.99, y: 0.99, text: 'Floating note' }) as { anchor: { selector: string } };
    return comment.anchor;
  });
  expect(anchor.selector).toBe('');

  // Pins show in comment mode; the viewport-anchored pin must render
  await page.keyboard.press('c');
  await expect(page.locator('#pindrop-web-pins [data-comment-id]')).toHaveCount(1);
  expect(errors).toEqual([]);
});

test('toggle() while in comment mode removes the click-blocking overlay', async ({ page }) => {
  await page.goto('/');
  const overlay = page.locator('#pindrop-web-overlay');
  const root = page.locator('#pindrop-web-root');

  await page.keyboard.press('c');
  await expect(overlay).toBeVisible();

  await page.evaluate(() => window.pindropLayer.toggle());
  await expect(overlay).toBeHidden();
  // The root is a 0x0 shadow host, so assert on computed display rather than visibility
  await expect(root).toHaveCSS('display', 'none');

  // Shortcuts are inert while hidden
  await page.keyboard.press('c');
  await expect(overlay).toBeHidden();

  await page.evaluate(() => window.pindropLayer.toggle());
  await expect(root).not.toHaveCSS('display', 'none');
  await page.keyboard.press('c');
  await expect(overlay).toBeVisible();
});

test('mobile review sheet has no header buttons and closes via scrim tap', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');

  await page.keyboard.press('r');
  const header = page.locator('.pindrop-sidebar-header');
  await expect(header).toBeVisible();

  // Sheets are dismissed by swipe or scrim tap — both header buttons are
  // invisible spacers on mobile.
  await expect(header.locator('button[title="Move to left"], button[title="Move to right"]')).toBeHidden();
  await expect(header.locator('button[title="Exit review mode"]')).toBeHidden();

  // Tapping the scrim closes the sheet and exits review mode
  await page.locator('.pindrop-sheet-scrim').click({ position: { x: 20, y: 20 } });
  await expect(page.locator('.pindrop-sidebar')).toBeHidden();
});

test('popover renders comment threads with replies', async ({ page }) => {
  const errors = collectPageErrors(page);
  await page.goto('/');

  await page.evaluate(() => {
    const comment = window.pindropLayer.addComment({ selector: '#page-title', text: 'Main comment', author: 'Alice' }) as { id: string };
    window.pindropLayer.addReply({ commentId: comment.id, text: 'A reply', author: 'Bob' });
  });

  await page.keyboard.press('c');
  await page.locator('#pindrop-web-pins [data-comment-id]').click();

  const popover = page.locator('.pindrop-popover');
  await expect(popover).toBeVisible();
  await expect(popover).toContainText('Main comment');
  await expect(popover).toContainText('Alice');
  await expect(popover).toContainText('A reply');
  await expect(popover).toContainText('Bob');
  expect(errors).toEqual([]);
});

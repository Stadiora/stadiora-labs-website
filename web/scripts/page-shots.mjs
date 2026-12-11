// Full-page screenshots of built pages at 390 and 1440 px, plus the open desktop menus and the mobile drawer.
// Usage (after a build): node scripts/page-shots.mjs <outDir> [/path/ ...]
// With no paths it shoots every page the product/team lane touched, EN and ES.
import { chromium } from 'playwright';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { serve } from './lib/static-server.mjs';

const [outDir = '.evidence/page-shots', ...only] = process.argv.slice(2);
const PAGES = [
  '/', '/about/', '/contact/',
  '/solutions/coaches/', '/solutions/teams-and-clubs/', '/solutions/schools/', '/solutions/athletes/',
  '/platform/programs/', '/platform/nutrition/', '/platform/readiness/', '/platform/power-lab/',
  '/platform/messaging/', '/platform/guardian-portal/', '/platform/teams/', '/platform/custom-branded-apps/',
  '/platform/integrations/',
];
const paths = only.length ? only : PAGES.flatMap((p) => [p, `/es${p}`]);
const WIDTHS = [390, 1440];

await mkdir(outDir, { recursive: true });
const { url: origin, close } = await serve(process.env.SHOTS_DIST ?? 'dist');
const browser = await chromium.launch();
const name = (p) => (p.replace(/^\/|\/$/g, '').replace(/\//g, '_') || 'home');

async function settle(page) {
  await page.evaluate(async () => {
    // Scroll through once so lazy images and reveals resolve, then back to the top.
    for (let y = 0; y < document.body.scrollHeight; y += 600) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 60));
    }
    window.scrollTo(0, 0);
    // A lazy image that never entered the viewport never decodes, so the wait is capped.
    const decoded = Promise.all([...document.images].map((img) => (img.complete ? null : img.decode().catch(() => null))));
    await Promise.race([decoded, new Promise((r) => setTimeout(r, 3000))]);
  });
  await page.waitForTimeout(400);
}

try {
  for (const width of WIDTHS) {
    const ctx = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const page = await ctx.newPage();
    for (const p of paths) {
      await page.goto(origin + p, { waitUntil: 'load' });
      await settle(page);
      await page.screenshot({ path: join(outDir, `${name(p)}-${width}.png`), fullPage: true });
    }
    // Menus on the home page of each language.
    for (const home of ['/', '/es/']) {
      const lang = home === '/' ? 'en' : 'es';
      await page.goto(origin + home, { waitUntil: 'load' });
      if (width >= 1025) {
        const triggers = page.locator('header [aria-haspopup], header button[aria-expanded]');
        const n = await triggers.count();
        for (let i = 0; i < n; i++) {
          const t = triggers.nth(i);
          if (!(await t.isVisible())) continue;
          await t.click();
          await page.waitForTimeout(350);
          await page.screenshot({ path: join(outDir, `menu-${lang}-${i}-${width}.png`) });
          await page.keyboard.press('Escape');
          await page.waitForTimeout(200);
        }
      } else {
        const burger = page.locator('header button[aria-controls]').filter({ visible: true }).last();
        await burger.click();
        await page.waitForTimeout(400);
        await page.screenshot({ path: join(outDir, `drawer-${lang}-${width}.png`), fullPage: false });
      }
    }
    await ctx.close();
  }
} finally {
  await browser.close();
  await close();
}
console.log(`screenshots in ${outDir}`);

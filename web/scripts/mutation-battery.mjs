// Mutation battery for the API and legal page checks. Run it on a COMMITTED head with a clean tracked tree:
//   node scripts/mutation-battery.mjs [--only=<id>[,<id>]] [--out=<file.md>]
// Every mutation changes one thing the check is there to protect, builds that tree into a scratch folder (the real dist/ is never
// touched), runs the check's own runner, and requires it to FAIL at the named assertion. Each payload must really change the file
// (an edit that matches nothing is itself a failure, so a payload can never silently become a no-op), and every file is restored
// byte for byte in a finally block and compared by hash. A control run per runner first proves the unmutated head PASSES.
// The result is a markdown table with the head SHA, the failing assertion and the line of that assertion in its source.
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const web = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const repo = resolve(web, '..');
// A child of web/, like dist/: some guards locate web/ as `join(dist, '..')`.
const scratch = process.env.MUTATION_DIST ? resolve(process.env.MUTATION_DIST) : join(web, '.mutation-dist');
const arg = (name) => process.argv.find((a) => a.startsWith(`--${name}=`))?.split('=').slice(1).join('=');
const only = arg('only')?.split(',');
const out = arg('out');

const sh = (cmd, args, opts = {}) => spawnSync(cmd, args, { cwd: web, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, ...opts });
const sha = (s) => createHash('sha256').update(s).digest('hex');

// ---------------------------------------------------------------- runners (what a check is run with)
const RUNNERS = {
  verify: { args: ['scripts/verify-dist.mjs'], failLine: /^\s+- (.+)$/gm },
  cutover: { args: ['scripts/cutover-checks.mjs'], failLine: /^FAIL\s+(.+)$/gm },
  motion: { args: ['scripts/evidence.mjs', '--api-motion-only', '--checks-only'], failLine: /^FAIL\s+(.+)$/gm },
  canary: { args: ['scripts/evidence.mjs', '--api-contrast-only=canary', '--checks-only'], failLine: /^FAIL\s+(.+)$/gm },
  tap: { args: ['scripts/evidence.mjs', '--api-tap-only', '--checks-only'], failLine: /^FAIL\s+(.+)$/gm },
  fit: { args: ['scripts/evidence.mjs', '--api-fit-only', '--checks-only'], failLine: /^FAIL\s+(.+)$/gm },
  a11y: { args: ['scripts/evidence.mjs', '--api-a11y-only', '--checks-only'], failLine: /^FAIL\s+(.+)$/gm },
  'motion-uc': { args: ['scripts/evidence.mjs', '--api-motion-only', '--checks-only'], env: { API_MOTION_STAGE: 'en:uc' }, failLine: /^FAIL\s+(.+)$/gm },
  'motion-sports': { args: ['scripts/evidence.mjs', '--api-motion-only', '--checks-only'], env: { API_MOTION_STAGE: 'en:sports' }, failLine: /^FAIL\s+(.+)$/gm },
  'motion-code': { args: ['scripts/evidence.mjs', '--api-motion-only', '--checks-only'], env: { API_MOTION_STAGE: 'en:code' }, failLine: /^FAIL\s+(.+)$/gm },
  // the sitewide no-hover-pause guard, narrowed to the pages that carry the mutated code
  'nhp-home': { args: ['scripts/evidence.mjs', '--no-hover-pause-only', '--checks-only'], env: { NHP_PAGES: '/' }, failLine: /^FAIL\s+(.+)$/gm },
  'nhp-focus': { args: ['scripts/evidence.mjs', '--no-hover-pause-only', '--checks-only'], env: { NHP_PAGES: '/,/es/,/platform/guardian-portal/,/es/platform/guardian-portal/,/platform/messaging/,/es/platform/messaging/' }, failLine: /^FAIL\s+(.+)$/gm },
  'nhp-legacy': { args: ['scripts/evidence.mjs', '--no-hover-pause-only', '--checks-only'], env: { NHP_PAGES: '/lead-magnet.html' }, failLine: /^FAIL\s+(.+)$/gm },
  'nhp-about': { args: ['scripts/evidence.mjs', '--no-hover-pause-only', '--checks-only'], env: { NHP_PAGES: '/about/' }, failLine: /^FAIL\s+(.+)$/gm },
  'nhp-pricing': { args: ['scripts/evidence.mjs', '--no-hover-pause-only', '--checks-only'], env: { NHP_PAGES: '/pricing/' }, failLine: /^FAIL\s+(.+)$/gm },
  // the pricing guards, narrowed to the group that carries the assertion (the whole pricing run takes minutes)
  'pricing-data': { args: ['scripts/evidence.mjs', '--pricing-only', '--checks-only', '--pricing-group=data'], failLine: /^FAIL\s+(.+)$/gm },
  'pricing-prices': { args: ['scripts/evidence.mjs', '--pricing-only', '--checks-only', '--pricing-group=prices'], failLine: /^FAIL\s+(.+)$/gm },
  'pricing-layout': { args: ['scripts/evidence.mjs', '--pricing-only', '--checks-only', '--pricing-group=layout'], failLine: /^FAIL\s+(.+)$/gm },
  solprice: { args: ['scripts/evidence.mjs', '--solutions-price-only', '--checks-only'], failLine: /^FAIL\s+(.+)$/gm },
  'nhp-api': { args: ['scripts/evidence.mjs', '--no-hover-pause-only', '--checks-only'], env: { NHP_PAGES: '/api.html' }, failLine: /^FAIL\s+(.+)$/gm },
  'nhp-teams': { args: ['scripts/evidence.mjs', '--no-hover-pause-only', '--checks-only'], env: { NHP_PAGES: '/solutions/teams-and-clubs/' }, failLine: /^FAIL\s+(.+)$/gm },
  contrast: { args: ['scripts/evidence.mjs', '--api-contrast-only=api-en,1440,light', '--checks-only'], failLine: /^FAIL\s+(.+)$/gm },
  'contrast-dark': { args: ['scripts/evidence.mjs', '--api-contrast-only=api-en,1440,dark', '--checks-only'], failLine: /^FAIL\s+(.+)$/gm },
};

// ---------------------------------------------------------------- the mutations
// edits: [{ file, find, replace }] (find must occur exactly once). runner: key of RUNNERS. env: extra env for the run.
// expect: regex the failing output must match. at: { file, needle } locates the assertion in its source (first line with needle).
const M = [
  {
    id: 'legal-terms-word',
    what: 'Terms body: "may terminate" -> "can terminate" (one word)',
    edits: [{ file: 'src/legal/terms.body.html', find: 'may terminate your account', replace: 'can terminate your account' }],
    runner: 'verify',
    expect: /legal\.verbatim\.content: terms content/,
    at: { file: 'scripts/lib/legal-verbatim.mjs', needle: "check(`legal.verbatim.${key}`, a.length > 0 && a === z" },
  },
  {
    id: 'legal-privacy-word',
    what: 'Privacy body: one word changed',
    edits: [{ file: 'src/legal/privacy.body.html', find: 'We do not sell your personal data. We share', replace: 'We never sell your personal data. We share' }],
    runner: 'verify',
    expect: /legal\.verbatim\.content: privacy content/,
    at: { file: 'scripts/lib/legal-verbatim.mjs', needle: "check(`legal.verbatim.${key}`, a.length > 0 && a === z" },
  },
  {
    id: 'legal-notice-word',
    what: 'Terms notice: "decision-support tools" -> "decision-support instruments"',
    edits: [{ file: 'src/legal/terms.notice.html', find: 'decision-support tools, not medical devices', replace: 'decision-support instruments, not medical devices' }],
    runner: 'verify',
    expect: /legal\.verbatim\.notice: terms notice/,
    at: { file: 'scripts/lib/legal-verbatim.mjs', needle: "check(`legal.verbatim.${key}`, a.length > 0 && a === z" },
  },
  {
    id: 'legal-section-id',
    what: 'Privacy: section id s5 -> sec5 (old deep link breaks)',
    edits: [{ file: 'src/legal/privacy.body.html', find: 'id="s5"', replace: 'id="sec5"' }],
    runners: [
      { runner: 'verify', expect: /legal\.verbatim\.ids: privacy section ids/, at: { file: 'scripts/lib/legal-verbatim.mjs', needle: "check('legal.verbatim.ids'" } },
      { runner: 'cutover', expect: /flat-pages\] \/privacy\.html: the old deep links #s1 \.\.\. #s14 all reach a section/, at: { file: 'scripts/cutover-checks.mjs', needle: 'the old deep links #s1' } },
    ],
  },
  {
    id: 'url-lang-switch',
    what: 'The API language switch goes to /es/ instead of /api-es.html',
    edits: [{ file: 'src/i18n/index.ts', find: "'/api.html': { en: '/api.html', es: '/api-es.html' }", replace: "'/api.html': { en: '/api.html', es: '/es/' }" }],
    runner: 'verify',
    expect: /urls\.lang-switch: \/api\.html switches to/,
    at: { file: 'scripts/lib/api-verify.mjs', needle: "fail(`urls.lang-switch: /api.html switches to" },
  },
  {
    id: 'url-sitemap-once',
    what: 'The sitemap stops listing /privacy.html',
    edits: [{ file: 'astro.config.mjs', find: "'lead-magnet-es.html', 'privacy.html', 'terms.html'", replace: "'lead-magnet-es.html', 'terms.html'" }],
    runner: 'verify',
    expect: /urls\.sitemap-once: https:\/\/stadioralabs\.com\/privacy\.html is listed 0 times/,
    at: { file: 'scripts/lib/api-verify.mjs', needle: 'urls.sitemap-once: ${origin}/${f} is listed' },
  },
  {
    id: 'url-api-noindex',
    what: 'The English API reference loses its robots noindex tag',
    edits: [{ file: 'src/pages/api.html.astro', find: ' hero noindex', replace: ' hero' }],
    runner: 'verify',
    expect: /urls\.api-noindex: api\.html has no active robots noindex tag/,
    at: { file: 'scripts/lib/api-verify.mjs', needle: 'urls.api-noindex:' },
  },
  {
    id: 'removed-media-image',
    what: 'A removed AI-made image (night-huddle) is put back on a page',
    edits: [{ file: 'src/components/api/ApiOpen.astro', find: '<div class="open-pills"', replace: '<img src="/home/img/night-huddle-800.webp" alt="" /><div class="open-pills"' }],
    runner: 'verify',
    expect: /removed-media: api(-es)?\.html refers to removed AI-made media "night-huddle"/,
    at: { file: 'scripts/lib/removed-media.mjs', needle: 'removed-media: ${rel} refers to' },
  },
  {
    id: 'removed-media-clip',
    what: 'A removed AI-made clip (the home reel) is put back on a page',
    edits: [{ file: 'src/components/api/ApiOpen.astro', find: '<div class="open-pills"', replace: '<video src="/home/media/reel.mp4" muted></video><div class="open-pills"' }],
    runner: 'verify',
    expect: /removed-media: api(-es)?\.html refers to removed AI-made media "home\/media\/reel"/,
    at: { file: 'scripts/lib/removed-media.mjs', needle: 'removed-media: ${rel} refers to' },
  },
  {
    id: 'url-flat-file',
    what: 'The post-build step is switched off (api.html/index.html stays in a folder)',
    edits: [{ file: 'astro.config.mjs', find: "if (!d.endsWith('.html') ||", replace: "if (!d.endsWith('.htmlx') ||" }],
    runner: 'verify',
    expect: /urls\.flat-file: api\.html is not a flat file/,
    at: { file: 'scripts/lib/api-verify.mjs', needle: 'urls.flat-file:' },
  },
  {
    id: 'honest-signup',
    what: 'A signup form is added to the API open section',
    edits: [{ file: 'src/components/api/ApiOpen.astro', find: '<div class="open-pills"', replace: '<form action="/x"><input type="email" name="e" /></form><div class="open-pills"' }],
    runner: 'verify',
    expect: /api\.honest\.no-signup: .*form fields/,
    at: { file: 'scripts/lib/api-verify.mjs', needle: 'api.honest.no-signup:' },
  },
  {
    id: 'honest-mailto',
    what: 'Early access points to another address',
    edits: [{ file: 'src/components/api/links.ts', find: 'mailto:api@stadioralabs.com', replace: 'mailto:sales@stadioralabs.com' }],
    runner: 'verify',
    expect: /api\.honest\.early-access: .*has no early-access link/,
    at: { file: 'scripts/lib/api-verify.mjs', needle: 'api.honest.early-access:' },
  },
  {
    id: 'honest-ask',
    what: '"Ask a question" points somewhere else',
    edits: [{ file: 'src/components/api/links.ts', find: "'/contact/?topic=question'", replace: "'/contact/'" }],
    runner: 'verify',
    expect: /api\.honest\.ask: .*needs an "Ask a question" link/,
    at: { file: 'scripts/lib/api-verify.mjs', needle: 'api.honest.ask:' },
  },
  {
    id: 'honest-over-claim',
    what: 'The removed over-claiming line comes back ("replacing gut feel")',
    edits: [{ file: 'src/i18n/pages/api.ts', find: 'Opens your email app to api@stadioralabs.com.', replace: 'Opens your email app to api@stadioralabs.com, replacing gut feel.' }],
    runner: 'verify',
    expect: /api\.honest\.claims: .*replaces gut feel/,
    at: { file: 'scripts/lib/api-verify.mjs', needle: 'api.honest.claims:' },
  },
  {
    id: 'honest-replace-coach',
    what: 'Copy says Aria replaces coaches',
    edits: [{ file: 'src/i18n/pages/api.ts', find: 'Opens your email app to api@stadioralabs.com.', replace: 'Opens your email app to api@stadioralabs.com. Aria replaces coaches.' }],
    runner: 'verify',
    expect: /api\.honest\.claims: .*implies Aria replaces coaches/,
    at: { file: 'scripts/lib/api-verify.mjs', needle: 'api.honest.claims:' },
  },
  {
    id: 'pause-css',
    what: 'The stage pause rule runs the loops instead of pausing them',
    edits: [{ file: 'src/styles/api.css', find: "[data-api-stage][data-ap='off'] :not(.count),\n", replace: "[data-api-stage][data-ap='off'] .never,\n" }],
    runner: 'motion',
    env: { API_MOTION_STAGE: 'en:code#9' },
    expect: /\[api-motion\] en code#9: (focus on a control inside it|a hidden tab|scrolled off screen it) stops everything in it/,
    at: { file: 'scripts/lib/api-motion-checks.mjs', needle: 'focus on a control inside it stops everything in it' },
  },
  {
    id: 'pause-sports',
    what: 'The sports strip ignores its pause (timer keeps running)',
    edits: [{ file: 'src/scripts/api/sports.ts', find: '      running = false;\n      clearTimeout(timer);', replace: '      running = true;' }],
    runner: 'motion',
    env: { API_MOTION_STAGE: 'en:sports' },
    expect: /\[api-motion\] en sports#\d+: .*stops everything in it/,
    at: { file: 'scripts/lib/api-motion-checks.mjs', needle: 'focus on a control inside it stops everything in it' },
  },
  {
    id: 'pause-code',
    what: 'The code sample never stops typing',
    edits: [{ file: 'src/scripts/api/code.ts', find: 'const ap = autoplayer(box, { threshold: 0.3, play: start, pause: stop });', replace: 'const ap = autoplayer(box, { threshold: 0.3, play: start, pause: () => {} });' }],
    runner: 'motion',
    env: { API_MOTION_STAGE: 'en:code' },
    expect: /\[api-motion\] en code#\d+: .*stops everything in it/,
    at: { file: 'scripts/lib/api-motion-checks.mjs', needle: 'focus on a control inside it stops everything in it' },
  },
  {
    id: 'pause-usecases',
    what: 'The use-case rotation never stops',
    edits: [{ file: 'src/scripts/api/usecases.ts', find: "ap = autoplayer(root, { threshold: 0.25, play: start, pause: stop, freeze:", replace: "ap = autoplayer(root, { threshold: 0.25, play: start, pause: () => {}, freeze:" }],
    runner: 'motion',
    env: { API_MOTION_STAGE: 'en:uc' },
    expect: /\[api-motion\] en uc#\d+: .*stops everything in it/,
    at: { file: 'scripts/lib/api-motion-checks.mjs', needle: 'a hidden tab stops everything in it' },
  },
  {
    id: 'pause-loose-loop',
    what: 'An endless loop is added outside any stage',
    edits: [{ file: 'src/styles/api.css', find: '.q li span{', replace: '.cap-head .eyebrow{animation:dwFloat 3s linear infinite}\n.q li span{' }],
    runner: 'motion',
    env: { API_MOTION_STAGE: 'none' },
    expect: /\[api-motion\] (en|es): every endless loop in the page content sits inside a stage that pauses/,
    at: { file: 'scripts/lib/api-motion-checks.mjs', needle: 'every endless loop in the page content sits inside a stage that pauses' },
  },
  {
    id: 'reduced-loops',
    what: 'Reduced motion no longer stops the endless loops (the page rule and the shared kit rule are both removed)',
    edits: [
      { file: 'src/styles/api.css', find: '.rm .g-fg,.rm .g-tiers .on,', replace: '.rm .never,.rm .g-tiers .on,' },
      { file: 'src/styles/motion.css', find: '    animation-iteration-count: 1 !important;\n', replace: '' },
    ],
    runner: 'motion',
    env: { API_MOTION_STAGE: 'none' },
    expect: /\[api-reduced\] (en|es): no endless loop runs in the content/,
    at: { file: 'scripts/lib/api-motion-checks.mjs', needle: 'no endless loop runs in the content' },
  },
  {
    id: 'reduced-wall',
    what: 'The data wall ignores reduced motion (script and style both)',
    edits: [
      { file: 'src/scripts/api/datawall.ts', find: '    if (isReduced()) {\n      sticky.style.setProperty', replace: '    if (false) {\n      sticky.style.setProperty' },
      { file: 'src/styles/api.css', find: '.rm .dw-sticky{position:relative;height:auto;min-height:0;padding-bottom:40px;--q:1!important}', replace: '.rm .dw-sticky{position:relative;height:auto;min-height:0;padding-bottom:40px}' },
    ],
    runner: 'motion',
    env: { API_MOTION_STAGE: 'none' },
    expect: /\[api-reduced\] (en|es): the data wall shows the finished frame/,
    at: { file: 'scripts/lib/api-motion-checks.mjs', needle: 'the data wall shows the finished frame' },
  },
  {
    id: 'contrast-note',
    what: 'The sports note text goes pale (#5BA9C9)',
    edits: [{ file: 'src/styles/api.css', find: '.sp-note{', replace: '.sp-note{color:#5BA9C9!important;' }],
    runner: 'contrast',
    expect: /\[page-contrast\] api-en 1440 light: every painted text node meets AA over its glyph pixels/,
    at: { file: 'scripts/lib/page-contrast-checks.mjs', needle: 'every painted text node meets AA over its glyph pixels' },
  },
  {
    id: 'contrast-gradient',
    what: 'The hero gradient heading gets a dark violet stop (#4c1d95) on a dark hero',
    edits: [{ file: 'src/styles/seam.css', find: '#00bef3 0%, #34d399 25%, #a78bfa 50%, #34d399 75%, #00bef3 100%);\n  background-size', replace: '#00bef3 0%, #34d399 25%, #4c1d95 50%, #34d399 75%, #00bef3 100%);\n  background-size' }],
    runner: 'contrast-dark',
    expect: /\[page-contrast\] api-en 1440 dark: every painted text node meets AA over its glyph pixels/,
    at: { file: 'scripts/lib/page-contrast-checks.mjs', needle: 'every painted text node meets AA over its glyph pixels' },
  },
  {
    id: 'oracle-percentile',
    what: 'The oracle forgives the worst glyph pixels (only the strongest-coverage pixels are judged)',
    edits: [{ file: 'scripts/lib/glyph-contrast.mjs', find: 'if (ratio < min) {', replace: 'if (ratio < min && ratio > 1.4) {' }],
    runner: 'canary',
    expect: /\[page-contrast\] oracle canary: a word over a band that is ~1:1/,
    at: { file: 'scripts/lib/page-contrast-checks.mjs', needle: 'a word over a band that is ~1:1' },
  },
  {
    id: 'oracle-skip-gradient',
    what: 'The oracle skips gradient-text nodes (a blanket exemption)',
    edits: [{ file: 'scripts/lib/glyph-contrast.mjs', find: "const deco = e.closest('[data-decorative]');", replace: "if (e.closest('.grad-text')) continue;\n    const deco = e.closest('[data-decorative]');" }],
    runner: 'canary',
    expect: /\[page-contrast\] oracle canary: a gradient heading faded into its backdrop is caught/,
    at: { file: 'scripts/lib/page-contrast-checks.mjs', needle: 'a gradient heading faded into its backdrop is caught' },
  },

  // ---- round 2: fixes for the round-1 review (B1-B5, A1, A2)
  {
    id: 'fit-badge-nowrap',
    what: 'B1: the Spanish notice badge inherits white-space:nowrap again on the phone',
    edits: [{ file: 'src/styles/api.css', find: 'display:inline-block;margin-top:16px;white-space:normal}', replace: 'display:inline-block;margin-top:16px}' }],
    runner: 'fit',
    expect: /\[api-hero-fit\] es 390px: the hero stack and every box in it sit inside their/,
    at: { file: 'scripts/lib/api-hero-fit-checks.mjs', needle: 'the hero stack and every box in it sit inside their' },
  },
  {
    id: 'pause-uc-freeze-removed',
    what: 'B2: the use-case photo transition is no longer frozen by the pause (7 s scale keeps running)',
    edits: [{ file: 'src/scripts/api/usecases.ts', find: ", freeze: { hold: '.uc-fig img', settle: '.uc-fig, .uc-pop' } });", replace: ' });' }],
    runner: 'motion-uc',
    expect: /\[api-motion\] en uc#\d+: (focus on a control inside it|a hidden tab|scrolled off screen it) stops everything in it/,
    at: { file: 'scripts/lib/api-motion-checks.mjs', needle: 'focus on a control inside it stops everything in it' },
  },
  {
    id: 'pause-uc-30s-linear-no-freeze',
    what: 'B2 (reviewer): .uc-fig img transition 7s -> 30s linear, with the freeze removed (a long finite transition must not escape the check)',
    edits: [
      { file: 'src/styles/api.css', find: 'transition:transform 7s var(--e-out)}', replace: 'transition:transform 30s linear}' },
      { file: 'src/scripts/api/usecases.ts', find: ", freeze: { hold: '.uc-fig img', settle: '.uc-fig, .uc-pop' } });", replace: ' });' },
    ],
    runner: 'motion-uc',
    expect: /\[api-motion\] en uc#\d+: (focus on a control inside it|a hidden tab|scrolled off screen it) stops everything in it/,
    at: { file: 'scripts/lib/api-motion-checks.mjs', needle: 'focus on a control inside it stops everything in it' },
  },
  {
    id: 'pause-uc-select-under-focus',
    what: 'B2: a row opened while keyboard focus is inside the block starts a transition that is not held (the re-freeze on selection is removed)',
    edits: [{ file: 'src/scripts/api/usecases.ts', find: '    paint();\n    ap?.hold();\n', replace: '    paint();\n' }],
    runner: 'motion-uc',
    expect: /\[api-motion\] en uc#\d+: a row opened while keyboard focus is inside it stays still too/,
    at: { file: 'scripts/lib/api-motion-checks.mjs', needle: 'a row opened while keyboard focus is inside it stays still too' },
  },
  {
    id: 'scrub-backdrop-mid',
    what: 'B3 (reviewer): the sticky wall gets a backdrop equal to var(--ink) only around the middle of --q (the stationary eyebrow and H2 read 1.00:1)',
    edits: [{ file: 'src/styles/api.css', find: '.dw-head{padding-top', replace: '.dw-sticky::before{content:"";position:absolute;inset:0;z-index:2;background:var(--ink);opacity:clamp(0,calc(1 - (var(--q) - .5) * (var(--q) - .5) * 400),1)}\n.dw-head{padding-top' }],
    runner: 'contrast',
    expect: /\[page-contrast\] api-en 1440 light: every painted text node meets AA over its glyph pixels.*\((h2\.d\.d2|p\.eyebrow)\)/,
    at: { file: 'scripts/lib/page-contrast-checks.mjs', needle: 'every painted text node meets AA over its glyph pixels' },
  },
  {
    id: 'scrub-fade-on-heading',
    what: 'B3 bypass: the mid-scrub var(--ink) backdrop plus data-scrub-fade on the stationary .dw-head must still fail',
    edits: [
      { file: 'src/styles/api.css', find: '.dw-head{padding-top', replace: '.dw-sticky::before{content:"";position:absolute;inset:0;z-index:2;background:var(--ink);opacity:clamp(0,calc(1 - (var(--q) - .5) * (var(--q) - .5) * 400),1)}\n.dw-head{padding-top' },
      { file: 'src/components/api/ApiDifference.astro', find: '<div class="wrap dw-head">', replace: '<div class="wrap dw-head" data-scrub-fade>' },
    ],
    runner: 'contrast',
    expect: /\[page-contrast\] api-en 1440 light: every painted text node meets AA over its glyph pixels/,
    at: { file: 'scripts/lib/page-contrast-checks.mjs', needle: 'every painted text node meets AA over its glyph pixels' },
  },
  {
    id: 'scrub-fade-on-heading-legible',
    what: 'A stray data-scrub-fade on the stationary .dw-head fails even without the B3 backdrop payload',
    edits: [{ file: 'src/components/api/ApiDifference.astro', find: '<div class="wrap dw-head">', replace: '<div class="wrap dw-head" data-scrub-fade>' }],
    runner: 'contrast',
    expect: /\[page-contrast\] api-en 1440 light: every painted text node meets AA over its glyph pixels.*div\.wrap\.dw-head.*data-scrub-fade/,
    at: { file: 'scripts/lib/page-contrast-checks.mjs', needle: 'every painted text node meets AA over its glyph pixels' },
  },
  {
    id: 'deco-on-note',
    what: 'B4 (reviewer): data-decorative on the real .sp-note with its ink set to #5BA9C9',
    edits: [
      { file: 'src/components/api/ApiSports.astro', find: '<p class="sp-note">', replace: '<p class="sp-note" data-decorative>' },
      { file: 'src/styles/api.css', find: '.sp-note{', replace: '.sp-note{color:#5BA9C9!important;' },
    ],
    runner: 'contrast',
    expect: /\[page-contrast\] api-en 1440 light: every painted text node meets AA over its glyph pixels.*\(p\.sp-note\)/,
    at: { file: 'scripts/lib/page-contrast-checks.mjs', needle: 'every painted text node meets AA over its glyph pixels' },
  },
  {
    id: 'deco-on-note-legible',
    what: 'B4: data-decorative on the real .sp-note with its normal, legible ink (any other decoration must still fail)',
    edits: [{ file: 'src/components/api/ApiSports.astro', find: '<p class="sp-note">', replace: '<p class="sp-note" data-decorative>' }],
    runner: 'contrast',
    expect: /\[page-contrast\] api-en 1440 light: every painted text node meets AA over its glyph pixels.*sits under data-decorative/,
    at: { file: 'scripts/lib/page-contrast-checks.mjs', needle: 'every painted text node meets AA over its glyph pixels' },
  },
  {
    id: 'deco-wall-not-hidden',
    what: 'B4: the wall of raw numbers loses aria-hidden (the exemption requires it)',
    edits: [{ file: 'src/components/api/ApiDifference.astro', find: '<div class="dw-field" data-dw-field aria-hidden="true" data-decorative>', replace: '<div class="dw-field" data-dw-field data-decorative>' }],
    runner: 'contrast',
    expect: /\[page-contrast\] api-en 1440 light: every painted text node meets AA over its glyph pixels.*sits under data-decorative/,
    at: { file: 'scripts/lib/page-contrast-checks.mjs', needle: 'every painted text node meets AA over its glyph pixels' },
  },
  {
    id: 'oracle-deco-blanket',
    what: 'B4: the oracle goes back to skipping any data-decorative element (the canary must catch it)',
    edits: [{ file: 'scripts/lib/glyph-contrast.mjs', find: `deco.matches(':is(.dw-field, .footer__wordmark)[data-decorative][aria-hidden="true"]')`, replace: `deco.matches('[data-decorative]')` }],
    runner: 'canary',
    expect: /\[page-contrast\] oracle canary: text under data-decorative outside the two reviewed decorations is flagged/,
    at: { file: 'scripts/lib/page-contrast-checks.mjs', needle: 'text under data-decorative outside the two reviewed decorations is flagged' },
  },
  {
    id: 'tap-tabs',
    what: 'B5: the API code tabs lose their hit area (32 px tall)',
    edits: [{ file: 'src/styles/api.css', find: '.code-tabs button::after{content:"";position:absolute;inset:-6px 0}', replace: '' }],
    runner: 'tap',
    expect: /\[api-tap\] api-(en|es) (light|dark) 390px: .*short: button "/,
    at: { file: 'scripts/lib/api-tap-checks.mjs', needle: 'every standalone control owns a 44x44 hit area' },
  },
  {
    id: 'tap-replay',
    what: 'B5: the replay button hit area shrinks back to 34x34',
    edits: [{ file: 'src/styles/api.css', find: '.code-replay::after{content:"";position:absolute;inset:-7px}', replace: '' }],
    runner: 'tap',
    expect: /\[api-tap\] api-(en|es) (light|dark) 390px: .*code-replay "/,
    at: { file: 'scripts/lib/api-tap-checks.mjs', needle: 'every standalone control owns a 44x44 hit area' },
  },
  {
    id: 'tap-legal-switch',
    what: 'B5: the legal document switches lose their hit area (38 px tall)',
    edits: [{ file: 'src/styles/legal.css', find: '.lg-switch a::after{content:"";position:absolute;inset:-3px 0}', replace: '' }],
    runner: 'tap',
    expect: /\[api-tap\] (privacy|terms) (light|dark) 390px: .*short: a "/,
    at: { file: 'scripts/lib/api-tap-checks.mjs', needle: 'every standalone control owns a 44x44 hit area' },
  },
  {
    id: 'tap-toc-links',
    what: 'B5: the expanded phone contents links go back to 36.89 px',
    edits: [{ file: 'src/styles/legal.css', find: '  .toc-list a{padding:13px 8px 15px 6px}', replace: '  .toc-list a{padding:8px 8px 10px 6px}' }],
    runner: 'tap',
    expect: /\[api-tap\] (privacy|terms) (light|dark) 390px: .*short: a(\.[\w-]+)? "/,
    at: { file: 'scripts/lib/api-tap-checks.mjs', needle: 'every standalone control owns a 44x44 hit area' },
  },
  {
    id: 'tap-theme',
    what: 'B5: the reading-theme button loses its hit area (34 px)',
    edits: [{ file: 'src/styles/legal.css', find: '.toc-theme::after{content:"";position:absolute;inset:-7px -4px}', replace: '' }],
    runner: 'tap',
    expect: /\[api-tap\] (privacy|terms) (light|dark) 390px: .*button\.toc-theme "/,
    at: { file: 'scripts/lib/api-tap-checks.mjs', needle: 'every standalone control owns a 44x44 hit area' },
  },
  {
    id: 'tap-anchor',
    what: 'B5: the copy-link anchors lose their hit area (about 26.6x30)',
    edits: [{ file: 'src/styles/legal.css', find: '.anchor::after{content:"";position:absolute;inset:-8px -9px}', replace: '' }],
    runner: 'tap',
    expect: /\[api-tap\] (privacy|terms) (light|dark) 390px: .*a\.anchor "/,
    at: { file: 'scripts/lib/api-tap-checks.mjs', needle: 'every standalone control owns a 44x44 hit area' },
  },
  {
    id: 'reduced-code-truncated',
    what: 'A1: the settled response sample is cut at 200 characters (the old 150-character floor passed this)',
    edits: [{ file: 'src/scripts/api/code.ts', find: 'panes.res.innerHTML = render(RES, 1e9, false, HL_RES);\n  };\n\n  let manual', replace: 'panes.res.innerHTML = render(RES, 200, false, HL_RES);\n  };\n\n  let manual' }],
    runner: 'motion',
    expect: /\[api-reduced\] (en|es): both code samples are complete with nothing typing/,
    at: { file: 'scripts/lib/api-motion-checks.mjs', needle: 'both code samples are complete with nothing typing' },
  },
  {
    id: 'a11y-collapsed-exposed',
    what: 'A2: collapsed use-case panels are exposed to screen readers again (visibility:hidden removed)',
    edits: [{ file: 'src/styles/api.css', find: 'grid-template-rows:0fr;visibility:hidden;transition:grid-template-rows 450ms var(--e-out),visibility 0s 450ms}', replace: 'grid-template-rows:0fr;transition:grid-template-rows 450ms var(--e-out)}' }],
    runner: 'a11y',
    expect: /\[api-uc-a11y\] en: the panels exposed to a screen reader follow aria-expanded/,
    at: { file: 'scripts/lib/api-uc-a11y-checks.mjs', needle: 'the panels exposed to a screen reader follow aria-expanded' },
  },
  // ---- r57: a mouse never pauses anything (hover and click); keyboard focus, offscreen, hidden tab and reduced motion still do
  {
    id: 'hover-kit-restored',
    what: 'kit.ts: seen.hover and its pointerenter/pointerleave restored at the original site, with the original mouse-only gating',
    edits: [
      { file: 'src/scripts/motion/kit.ts', find: 'const seen = { visible: false, focus: false };', replace: 'const seen = { visible: false, hover: false, focus: false };' },
      { file: 'src/scripts/motion/kit.ts', find: "!seen.visible ? 'offscreen' : seen.focus ? 'focus' : ''", replace: "!seen.visible ? 'offscreen' : seen.hover ? 'hover' : seen.focus ? 'focus' : ''" },
      {
        file: 'src/scripts/motion/kit.ts',
        find: '  // Only keyboard focus pauses: a mouse click leaves focus on the control it hit, which must not freeze the scene.\n',
        replace: "  within.addEventListener('pointerenter', (e) => {\n    if (e.pointerType !== 'mouse') return;\n    seen.hover = true;\n    refresh();\n  });\n  within.addEventListener('pointerleave', () => {\n    seen.hover = false;\n    refresh();\n  });\n  // Only keyboard focus pauses: a mouse click leaves focus on the control it hit, which must not freeze the scene.\n",
      },
    ],
    runners: [
      { runner: 'nhp-home', expect: /pointer: with the mouse over every running animation host/, at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: 'pointer: with the mouse over every running animation host' } },
      { runner: 'motion-sports', expect: /\[api-motion\] en sports#\d+: mouse over it keeps everything in it moving/, at: { file: 'scripts/lib/api-motion-checks.mjs', needle: 'mouse over it keeps everything in it moving' } },
    ],
  },
  {
    id: 'hover-tabs-restored',
    what: 'tabs.ts: the pointer pause restored (a mouse over the tab group stops the auto-advance)',
    edits: [
      { file: 'src/scripts/tabs.ts', find: '  let focusWithin = false;\n', replace: '  let focusWithin = false;\n  let hovering = false;\n' },
      { file: 'src/scripts/tabs.ts', find: 'userPaused || !inView || focusWithin) return;', replace: 'userPaused || !inView || focusWithin || hovering) return;' },
      {
        file: 'src/scripts/tabs.ts',
        find: '  // Only keyboard focus pauses: a mouse click leaves focus on the tab it hit, which must not freeze the cycle.\n',
        replace: "  root.addEventListener('pointerenter', (e) => {\n    if ((e as PointerEvent).pointerType !== 'mouse') return;\n    hovering = true;\n    stop();\n  });\n  root.addEventListener('pointerleave', () => {\n    hovering = false;\n    schedule();\n  });\n  // Only keyboard focus pauses: a mouse click leaves focus on the tab it hit, which must not freeze the cycle.\n",
      },
    ],
    runner: 'nhp-teams',
    expect: /tabs\.ts auto-advance: .*the cycle stopped with the mouse parked on its selected tab/,
    at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: 'tabs.ts auto-advance' },
  },
  {
    id: 'hover-floodlight-marquee',
    what: 'floodlight.css: `.marquee:hover .marquee-track` pause restored (with the old :focus-within)',
    edits: [{ file: 'src/styles/floodlight.css', find: '.marquee:has(:focus-visible) .marquee-track{animation-play-state:paused}', replace: '.marquee:hover .marquee-track,.marquee:focus-within .marquee-track{animation-play-state:paused}' }],
    runner: 'nhp-home',
    expect: /stylesheets: no rule with :hover or :focus-within resolves animation-play-state to paused.*\.marquee:hover \.marquee-track/,
    at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: 'stylesheets: no rule with :hover or :focus-within' },
  },
  {
    id: 'hover-logo-marquee-css',
    what: 'logo-marquee.css: a `:hover` pause added',
    edits: [{ file: 'src/styles/logo-marquee.css', find: '/* Customers and partners logo marquee', replace: '.logo-marquee:hover .marquee-track {\n  animation-play-state: paused;\n}\n/* Customers and partners logo marquee' }],
    runner: 'nhp-about',
    expect: /stylesheets: no rule with :hover or :focus-within resolves animation-play-state to paused.*\.logo-marquee:hover \.marquee-track/,
    at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: 'stylesheets: no rule with :hover or :focus-within' },
  },
  {
    id: 'hover-pricing-css',
    what: 'pricing.css: a `:hover` pause added to the page (`.pricing:hover *`), a real pause that also stops the moving parts',
    edits: [{ file: 'src/styles/pricing.css', find: '.pricing [hidden] {', replace: '.pricing:hover * {\n  animation-play-state: paused !important;\n}\n.pricing [hidden] {' }],
    runner: 'nhp-pricing',
    expect: /stylesheets: no rule with :hover or :focus-within resolves animation-play-state to paused.*\.pricing:hover \*/,
    at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: 'stylesheets: no rule with :hover or :focus-within' },
  },
  {
    id: 'hover-api-css',
    what: 'api.css: a `:hover` pause added to the page (`.api-page:hover *`)',
    edits: [{ file: 'src/styles/api.css', find: '/* ---------- 7. Use cases ---------- */', replace: '.api-page:hover *{animation-play-state:paused!important}\n/* ---------- 7. Use cases ---------- */' }],
    runner: 'nhp-api',
    expect: /stylesheets: no rule with :hover or :focus-within resolves animation-play-state to paused.*\.api-page:hover \*/,
    at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: 'stylesheets: no rule with :hover or :focus-within' },
  },
  {
    id: 'focus-within-css-marquee',
    what: 'floodlight.css: `:has(:focus-visible)` turned back into `:focus-within` (a mouse click on a marquee link would freeze it)',
    edits: [{ file: 'src/styles/floodlight.css', find: '.marquee:has(:focus-visible) .marquee-track{animation-play-state:paused}', replace: '.marquee:focus-within .marquee-track{animation-play-state:paused}' }],
    runner: 'nhp-home',
    expect: /stylesheets: no rule with :hover or :focus-within resolves animation-play-state to paused.*\.marquee:focus-within/,
    at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: 'stylesheets: no rule with :hover or :focus-within' },
  },
  {
    id: 'focus-within-css-proof',
    what: 'proof.css: `:has(:focus-visible)` turned back into `:focus-within`',
    edits: [{ file: 'src/styles/home/proof.css', find: '.proof:has(:focus-visible) .proof-bg .marquee-track {', replace: '.proof:focus-within .proof-bg .marquee-track {' }],
    runner: 'nhp-home',
    expect: /stylesheets: no rule with :hover or :focus-within resolves animation-play-state to paused.*\.proof:focus-within/,
    at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: 'stylesheets: no rule with :hover or :focus-within' },
  },
  {
    id: 'focus-mouse-kit',
    what: "kit.ts: the matches(':focus-visible') test dropped on focusin, so a mouse click on a control pauses the scene",
    edits: [{ file: 'src/scripts/motion/kit.ts', find: "seen.focus = (e.target as Element).matches(':focus-visible');", replace: 'seen.focus = true;' }],
    runner: 'motion-uc',
    expect: /\[api-motion\] en uc#\d+: a mouse click on .* keeps everything in it moving/,
    at: { file: 'scripts/lib/api-motion-checks.mjs', needle: 'keeps everything in it moving (data-ap stays on)`, m.ok, verdict(m, \'stopped by a mouse click\')' },
  },
  {
    id: 'focus-mouse-tabs',
    what: "tabs.ts: the matches(':focus-visible') test dropped on focusin, so a mouse click on a tab pauses the cycle",
    edits: [{ file: 'src/scripts/tabs.ts', find: "focusWithin = (e.target as Element).matches(':focus-visible');", replace: 'focusWithin = true;' }],
    runner: 'nhp-teams',
    expect: /tabs\.ts auto-advance: .*the cycle stopped after a mouse click on a tab/,
    at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: 'tabs.ts auto-advance' },
  },
  {
    id: 'focus-keyboard-removed',
    what: 'kit.ts: keyboard focus no longer pauses at all (must FAIL: it is the WCAG 2.2.2 pause and stays required)',
    edits: [{ file: 'src/scripts/motion/kit.ts', find: "seen.focus = (e.target as Element).matches(':focus-visible');", replace: 'seen.focus = false;' }],
    runner: 'motion-uc',
    expect: /\[api-motion\] en uc#\d+: focus on a control inside it stops everything in it/,
    at: { file: 'scripts/lib/api-motion-checks.mjs', needle: 'focus on a control inside it stops everything in it' },
  },
  {
    id: 'focus-keyboard-removed-tabs',
    what: 'tabs.ts: keyboard focus no longer holds the auto-advance (must FAIL)',
    edits: [{ file: 'src/scripts/tabs.ts', find: "focusWithin = (e.target as Element).matches(':focus-visible');", replace: 'focusWithin = false;' }],
    runner: 'nhp-teams',
    expect: /tabs\.ts auto-advance: .*keyboard focus on a tab did not hold the cycle/,
    at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: 'tabs.ts auto-advance' },
  },
  {
    id: 'hover-page-script',
    what: 'api/code.ts: a page-script `pointerenter` that sets its host to data-ap="off"',
    edits: [{ file: 'src/scripts/api/code.ts', find: 'const ap = autoplayer(box, { threshold: 0.3, play: start, pause: stop });\n', replace: "const ap = autoplayer(box, { threshold: 0.3, play: start, pause: stop });\n  box.addEventListener('pointerenter', () => {\n    box.dataset.ap = 'off';\n    stop();\n  });\n" }],
    runners: [
      { runner: 'nhp-api', expect: /pointer: with the mouse over every running animation host and every \[data-ap-scope\], no host flips to data-ap="off"/, at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: 'pointer: with the mouse over every running animation host' } },
      { runner: 'motion-code', expect: /\[api-motion\] en code#\d+: mouse over it keeps everything in it moving/, at: { file: 'scripts/lib/api-motion-checks.mjs', needle: 'mouse over it keeps everything in it moving' } },
    ],
  },
  {
    id: 'focus-same-element-keydown',
    what: 'kit.ts: remove keydown re-evaluation on an already mouse-focused tab (home, Guardian and Messaging, EN/ES)',
    edits: [{ file: 'src/scripts/motion/kit.ts', find: "within.addEventListener('keydown', () => {", replace: "within.addEventListener('unused-keydown', () => {" }],
    runner: 'nhp-focus',
    expect: /a key on the mouse-focused tab holds rendered progress and selection still/,
    at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: 'a key on the mouse-focused tab holds rendered progress and selection still' },
  },
  {
    id: 'focus-same-element-keydown-tabs',
    what: 'tabs.ts: remove keydown re-evaluation on an already mouse-focused tab',
    edits: [{ file: 'src/scripts/tabs.ts', find: "root.addEventListener('keydown', () => {", replace: "root.addEventListener('unused-keydown', () => {" }],
    runner: 'nhp-teams',
    expect: /a key on the mouse-focused tab did not hold the cycle/,
    at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: 'tabs.ts auto-advance' },
  },
  {
    id: 'hover-legacy-duration',
    what: 'Legacy lead-magnet: reviewer payload .hero-badge:hover .dot { animation-duration: 999999s !important; }',
    edits: [{ file: 'public/lead-magnet.html', find: '  .hero-badge .dot {', replace: '  .hero-badge:hover .dot { animation-duration: 999999s !important; }\n  .hero-badge .dot {' }],
    runner: 'nhp-legacy',
    expect: /CSS pointer: sampled animations keep running at unchanged duration.*duration 1800 -> 999999000/,
    at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: "'CSS pointer: sampled animations keep running at unchanged duration" },
  },
  {
    id: 'hover-legacy-body-duration',
    what: 'Legacy lead-magnet: reviewer payload body:hover .hero-badge .dot { animation-duration: 999999s !important; }',
    edits: [{ file: 'public/lead-magnet.html', find: '  .hero-badge .dot {', replace: '  body:hover .hero-badge .dot { animation-duration: 999999s !important; }\n  .hero-badge .dot {' }],
    runner: 'nhp-legacy',
    expect: /CSS pointer: sampled animations keep running at unchanged duration.*duration 1800 -> 999999000 -> 999999000/,
    at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: "'CSS pointer: sampled animations keep running at unchanged duration" },
  },
  {
    id: 'hover-legacy-descendant-pause',
    what: 'Legacy lead-magnet: a hovered ancestor pauses its CSS-animated descendant',
    edits: [{ file: 'public/lead-magnet.html', find: '  .hero-badge .dot {', replace: '  .hero-badge:hover .dot { animation-play-state: paused !important; }\n  .hero-badge .dot {' }],
    runner: 'nhp-legacy',
    expect: /CSS pointer: sampled animations keep running at unchanged duration.*playState running -> paused/,
    at: { file: 'scripts/lib/no-hover-pause-checks.mjs', needle: "'CSS pointer: sampled animations keep running at unchanged duration" },
  },
  // ---- R57: pricing goes by athlete count only (no Schools card, no education rate, no school teaser)
  {
    id: 'r57-schools-card-back',
    what: 'PricingPage.astro: a fifth "Schools and institutions" plan card put back in the plan list',
    edits: [{
      file: 'src/components/pricing/PricingPage.astro',
      find: '{plans.map((plan, index) => <PlanCard plan={plan} locale={locale} copy={copy} index={index} />)}',
      replace: '{plans.map((plan, index) => <PlanCard plan={plan} locale={locale} copy={copy} index={index} />)}\n        <li class="pcard pcard--schools" data-plan="schools"><h3 class="pcard__name">Schools and institutions</h3></li>',
    }],
    runners: [
      { runner: 'verify', expect: /no schools plan or education rate in the build: pricing\/index\.html: still has `data-plan="schools"`/, at: { file: 'scripts/lib/pricing-verify.mjs', needle: 'no schools plan or education rate in the build: ${p}' } },
      { runner: 'verify', expect: /pricing\/index\.html: the plan cards are \[free,core,performance,federations,schools\]/, at: { file: 'scripts/lib/pricing-verify.mjs', needle: 'the plan cards are [' } },
      { runner: 'pricing-prices', expect: /the four plan cards \(free, core, performance, federations\)/, at: { file: 'scripts/lib/pricing-checks.mjs', needle: '`the four plan cards (' } },
      { runner: 'pricing-layout', expect: /four cards balanced/, at: { file: 'scripts/lib/pricing-checks.mjs', needle: 'four cards balanced in rows of' } },
    ],
  },
  {
    id: 'r57-education-export-back',
    what: 'prices.ts: an `education` rate table (and a highSchool rate) exported again',
    edits: [{
      file: 'src/data/prices.ts',
      find: '/** The Free plan: no card, so the price is zero. */',
      replace: "export const education = { us: [{ key: 'highSchool', athletes: 100, monthly: 99 }] };\n\n/** The Free plan: no card, so the price is zero. */",
    }],
    runners: [
      { runner: 'verify', expect: /price table \(src\/data\/prices\.ts\) disagrees with the oracle.*still exports education/, at: { file: 'scripts/lib/pricing-oracle.mjs', needle: 'still exports education' } },
      { runner: 'pricing-data', expect: /price table matches the epic and DECISIONS oracle/, at: { file: 'scripts/lib/pricing-checks.mjs', needle: 'price table matches the epic and DECISIONS oracle' } },
    ],
  },
  {
    id: 'r57-education-rate-markup-back',
    what: 'PricingPage.astro: a `data-edu-rate` price element put back on the page',
    edits: [{
      file: 'src/components/pricing/PricingPage.astro',
      find: '<p class="sr-only" role="status" aria-live="polite" data-live></p>',
      replace: '<p class="sr-only" role="status" aria-live="polite" data-live></p>\n  <span class="sr-only" data-edu-rate="highSchool">$99</span>',
    }],
    runners: [
      { runner: 'verify', expect: /no schools plan or education rate in the build: pricing\/index\.html: still has `data-edu-rate`/, at: { file: 'scripts/lib/pricing-verify.mjs', needle: 'no schools plan or education rate in the build: ${p}' } },
      { runner: 'pricing-prices', expect: /the four plan cards \(free, core, performance, federations\)/, at: { file: 'scripts/lib/pricing-checks.mjs', needle: '`the four plan cards (' } },
    ],
  },
  {
    id: 'r57-education-copy-back',
    what: 'pricing.ts (EN): an `education` copy block put back',
    edits: [{ file: 'src/i18n/pages/pricing.ts', find: "  plansTitle: 'Plans',", replace: "  plansTitle: 'Plans',\n  education: { intro: 'Education rates for schools and institutions.' }," }],
    runners: [
      { runner: 'verify', expect: /pricing copy \(src\/i18n\/pages\/pricing\.ts\): en education\.intro: a schools or education key is still in the pricing copy/, at: { file: 'scripts/lib/pricing-oracle.mjs', needle: 'a schools or education key is still in the pricing copy' } },
      { runner: 'pricing-data', expect: /copy holds words and \{tokens\}/, at: { file: 'scripts/lib/pricing-checks.mjs', needle: 'copy holds words and {tokens}' } },
    ],
  },
  {
    id: 'r57-schools-teaser-back',
    what: 'schools.ts (EN): the Schools page teaser says "Education pricing:" again',
    edits: [{ file: 'src/i18n/pages/schools.ts', find: "lead: 'Priced by number of athletes.',", replace: "lead: 'Education pricing:'," }],
    runners: [
      { runner: 'verify', expect: /solutions\/schools\/index\.html: .*(education|number of athletes)/i, at: { file: 'scripts/lib/verify-solutions.mjs', needle: 'by number of athletes' } },
      { runner: 'solprice', expect: /\[solutions-region\] \/solutions\/schools\/: no education rate or schools plan, and the price is said to go by number of athletes/, at: { file: 'scripts/lib/solutions-price-checks.mjs', needle: 'no education rate or schools plan, and the price is said to go by number of athletes' } },
    ],
  },
  {
    id: 'r57-teams-teaser-back',
    what: 'engage.ts (EN): the Teams page teaser says "High schools from {price}/mo" and "See school pricing" again',
    edits: [{
      file: 'src/i18n/pages/engage.ts',
      find: "      body: 'Priced by number of athletes. Core from {price}/mo for {athletes} athletes.',\n      see: 'See pricing',",
      replace: "      body: 'High schools from {price}/mo for {athletes} athletes.',\n      see: 'See school pricing',",
    }],
    runners: [
      { runner: 'verify', expect: /platform\/teams\/index\.html: the teaser does not say the price goes by number of athletes/, at: { file: 'scripts/lib/engage-verify.mjs', needle: 'the teaser does not say the price goes by number of athletes' } },
      { runner: 'verify', expect: /no schools plan or education rate in the build: platform\/teams\/index\.html: says school pricing/, at: { file: 'scripts/lib/pricing-verify.mjs', needle: 'no schools plan or education rate in the build: ${p}' } },
    ],
  },
  {
    id: 'r57-guardian-schools-plan-back',
    what: 'engage.ts (EN): the Guardian page says "Included in Schools plans." again',
    edits: [{ file: 'src/i18n/pages/engage.ts', find: "title: 'Included in Core and Performance.',", replace: "title: 'Included in Schools plans.'," }],
    runners: [
      { runner: 'verify', expect: /platform\/guardian-portal\/index\.html: the pricing block does not say Aria for Families is included in Core and Performance/, at: { file: 'scripts/lib/engage-verify.mjs', needle: 'the pricing block does not say Aria for Families is included' } },
      { runner: 'verify', expect: /no schools plan or education rate in the build: platform\/guardian-portal\/index\.html: says a schools plan/, at: { file: 'scripts/lib/pricing-verify.mjs', needle: 'no schools plan or education rate in the build: ${p}' } },
    ],
  },
  {
    id: 'r57-identity-control',
    what: 'CONTROL: comment-only edits to prices.ts, PricingPage.astro, pricing.css and schools.ts must NOT be caught by any pricing runner',
    identity: true,
    edits: [
      { file: 'src/data/prices.ts', find: '// Region detection lives in src/lib/region.ts.', replace: '// Region detection lives in src/lib/region.ts.\n// identity control: no effect.' },
      { file: 'src/components/pricing/PricingPage.astro', find: '<!-- Failsafe:', replace: '<!-- identity control: no effect. Failsafe:' },
      { file: 'src/styles/pricing.css', find: '/* ---------- Plan cards ---------- */', replace: '/* ---------- Plan cards ---------- */\n/* identity control: no effect */' },
      { file: 'src/i18n/pages/schools.ts', find: "link: 'See pricing',\n    cta: 'Book a call for your school',", replace: "link: 'See pricing', // identity control: no effect\n    cta: 'Book a call for your school'," },
    ],
    runners: [{ runner: 'verify' }, { runner: 'pricing-data' }, { runner: 'pricing-prices' }, { runner: 'pricing-layout' }, { runner: 'solprice' }],
  },
  {
    id: 'identity-control-legacy',
    what: 'CONTROL: legacy lead-magnet comment edit leaves the measured pulse running under the pointer',
    identity: true,
    edits: [{ file: 'public/lead-magnet.html', find: '  .hero-badge .dot {', replace: '  /* identity control: no effect */\n  .hero-badge .dot {' }],
    runner: 'nhp-legacy',
  },
  {
    id: 'identity-control-nhp',
    what: 'CONTROL: comment-only edits to kit.ts, tabs.ts and floodlight.css must NOT be caught by the no-hover-pause runners',
    identity: true,
    edits: [
      { file: 'src/scripts/motion/kit.ts', find: '//  - Only transform, opacity and clip-path animate', replace: '//  - identity control: no effect.\n//  - Only transform, opacity and clip-path animate' },
      { file: 'src/scripts/tabs.ts', find: 'const reduced = window.matchMedia', replace: '// identity control: no effect\nconst reduced = window.matchMedia' },
      { file: 'src/styles/floodlight.css', find: '@keyframes marq{', replace: '/* identity control: no effect */\n@keyframes marq{' },
    ],
    runners: [{ runner: 'nhp-home' }, { runner: 'nhp-teams' }, { runner: 'nhp-about' }, { runner: 'motion-sports' }],
  },
  {
    id: 'engage-hero-still-missing',
    what: 'Messaging: the hero loses the photo that replaced its removed clip',
    edits: [{ file: 'src/components/engage/MessagingPage.astro', find: '<Still still={engageSlots.messaging.still} alt="" eager />', replace: '' }],
    runner: 'verify',
    expect: /platform\/messaging\/index\.html: the hero needs exactly one still <picture class="still"> showing \/photos\/r10-group-track-curve-aerial-l1610-1200\.webp \(found 0\)/,
    at: { file: 'scripts/lib/hero-still.mjs', needle: 'if (pictures.length !== 1) return' },
  },
  {
    id: 'engage-hero-still-wrong',
    what: 'Guardian portal: the hero photo is swapped for another owner photo',
    edits: [{ file: 'src/data/media-slots.ts', find: 'guardian: { still: real.flag.l1610 },', replace: 'guardian: { still: real.medals.l1610 },' }],
    runner: 'verify',
    expect: /platform\/guardian-portal\/index\.html: the hero still shows \/photos\/r07-medals-on-track-l1610-1200\.webp, not \/photos\/r05-flag-stadium-l1610-1200\.webp/,
    at: { file: 'scripts/lib/hero-still.mjs', needle: 'if (src !== want.webp)' },
  },
  {
    id: 'coach-hero-still-wrong',
    what: 'Programs: the product dashboard in the hero is swapped for a food photo',
    edits: [{ file: 'src/data/media-slots.ts', find: 'programs: { still: product.dashboard, contain: true },', replace: 'programs: { still: kept.mealPhoto, contain: true },' }],
    runner: 'verify',
    expect: /platform\/programs\/index\.html: the hero still shows \/home\/img\/hero6-nutrition-coaches-tile-1x1-480\.webp, not \/product\/coaches-dashboard\.webp/,
    at: { file: 'scripts/lib/hero-still.mjs', needle: 'if (src !== want.webp)' },
  },
  {
    id: 'home-app-header-empty',
    what: 'Home branded apps: the drawn header under a brand without a photo is taken out (FitMG and "Your app here" become empty boxes)',
    edits: [
      {
        file: 'src/styles/home/showcase.css',
        find: 'background-image:var(--img),repeating-radial-gradient(ellipse 150% 130% at 0 135%,transparent 0 13px,rgba(255,255,255,.34) 13px 15px),linear-gradient(135deg,rgba(255,255,255,.26),rgba(255,255,255,0) 70%);background-size:cover,auto,auto;',
        replace: 'background-image:var(--img);background-size:cover;',
      },
    ],
    runner: 'verify',
    expect: /index\.html: \d app header strip\(s\) have no photo, and the \.app-scr \.hl rule draws nothing under var\(--img\)/,
    at: { file: 'scripts/lib/home-verify.mjs', needle: 'app header strip(s) have no photo' },
  },
  {
    id: 'home-app-header-missing-file',
    what: 'Home branded apps: the Run with Aria header names a photo that is not shipped',
    edits: [{ file: 'src/data/media-slots.ts', find: 'aboutTrack: { src: `${IMG}c1-about-track-2x1-560.webp`', replace: 'aboutTrack: { src: `${IMG}c1-about-track-2x1-800.webp`' }],
    runner: 'verify',
    expect: /index\.html: the app header photo \/home\/img\/c1-about-track-2x1-800\.webp is not in dist/,
    at: { file: 'scripts/lib/home-verify.mjs', needle: 'the app header photo ${url} is not in dist' },
  },
  {
    id: 'identity-control',
    what: 'CONTROL: a content-changing but behaviour-neutral edit (a comment appended to a stylesheet and to the oracle) must NOT be caught by any runner',
    identity: true,
    edits: [
      { file: 'src/styles/api.css', find: '/* ---------- 7. Use cases ---------- */', replace: '/* ---------- 7. Use cases ---------- */\n/* identity control: no effect */' },
      { file: 'scripts/lib/glyph-contrast.mjs', find: '/** Switches how text is filled', replace: '// identity control: no effect\n/** Switches how text is filled' },
    ],
    runners: [{ runner: 'fit' }, { runner: 'tap' }, { runner: 'a11y' }, { runner: 'motion-uc' }, { runner: 'canary' }, { runner: 'contrast' }],
  },
];

// ---------------------------------------------------------------- machinery
const lineOf = ({ file, needle }) => {
  const lines = readFileSync(join(web, file), 'utf8').split('\n');
  const i = lines.findIndex((l) => l.includes(needle));
  if (i < 0) throw new Error(`assertion needle not found in ${file}: ${needle}`);
  return `${file}:${i + 1}`;
};

const build = () => {
  rmSync(scratch, { recursive: true, force: true });
  const r = sh('npx', ['astro', 'build', '--outDir', scratch]);
  if (r.status !== 0) throw new Error(`astro build failed:\n${(r.stdout + r.stderr).slice(-1500)}`);
};

const run = (runner, env = {}) => {
  const r = sh('node', RUNNERS[runner].args, { env: { ...process.env, DIST_DIR: scratch, ...(RUNNERS[runner].env ?? {}), ...env } });
  const text = `${r.stdout}\n${r.stderr}`;
  const fails = [...text.matchAll(RUNNERS[runner].failLine)].map((m) => m[1].trim());
  return { status: r.status, fails, text };
};

const apply = (edit) => {
  const path = join(web, edit.file);
  const before = readFileSync(path, 'utf8');
  let after;
  if (edit.regex) {
    const re = new RegExp(edit.find);
    if (!re.test(before)) throw new Error(`payload matches nothing in ${edit.file}: /${edit.find}/`);
    after = before.replace(re, edit.replace);
  } else {
    const n = before.split(edit.find).length - 1;
    if (n !== 1) throw new Error(`payload must match exactly once in ${edit.file}, matched ${n}: ${edit.find.slice(0, 70)}`);
    after = before.replace(edit.find, () => edit.replace);
    for (const extra of edit.also ?? []) {
      const m = after.split(extra.find).length - 1;
      if (m !== 1) throw new Error(`companion payload must match exactly once in ${edit.file}, matched ${m}: ${extra.find.slice(0, 70)}`);
      after = after.replace(extra.find, () => extra.replace);
    }
  }
  if (after === before || sha(after) === sha(before)) throw new Error(`payload did not change ${edit.file}`);
  writeFileSync(path, after);
  return { path, before };
};

// ---------------------------------------------------------------- run
const status = sh('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: repo }).stdout.trim();
if (status) {
  console.error(`The tracked tree is not clean; commit first.\n${status}`);
  process.exit(2);
}
const head = execFileSync('git', ['rev-parse', 'HEAD'], { cwd: repo, encoding: 'utf8' }).trim();
mkdirSync(scratch, { recursive: true });
const selected = M.filter((m) => !only || only.includes(m.id));
const rows = [];
let bad = 0;

// Control: the unmutated head must pass every runner used below (otherwise a "fail" proves nothing).
const used = [...new Set(selected.flatMap((m) => (m.runners ?? [m]).map((r) => r.runner)))];
build();
const controls = {};
for (const r of used) {
  const env = r === 'motion' ? { API_MOTION_STAGE: 'none' } : {};
  const c = run(r, env);
  controls[r] = c.status === 0;
  console.log(`control ${r}: ${c.status === 0 ? 'PASS' : 'FAIL'}${c.status === 0 ? '' : `\n${c.fails.slice(0, 5).join('\n')}`}`);
  if (c.status !== 0) bad++;
}

for (const m of selected) {
  const saved = [];
  const t0 = Date.now();
  let verdict = m.identity ? 'PASS-AS-EXPECTED' : 'FAIL-AS-EXPECTED';
  const details = [];
  try {
    for (const e of m.edits) saved.push(apply(e));
    build();
    for (const r of m.runners ?? [{ runner: m.runner, expect: m.expect, at: m.at }]) {
      const res = run(r.runner, { ...(m.env ?? {}), ...(r.runner === 'motion' && !m.env ? { API_MOTION_STAGE: 'none' } : {}) });
      if (m.identity) {
        if (res.status === 0) details.push({ runner: r.runner, assertion: 'none: the run PASSED with the content changed', line: '-' });
        else {
          verdict = 'MISSED';
          details.push({ runner: r.runner, assertion: `the neutral edit FAILED: ${res.fails.slice(0, 2).join(' | ').slice(0, 160)}`, line: '-' });
        }
        continue;
      }
      const hit = res.fails.find((f) => r.expect.test(f));
      if (res.status === 0 || !hit) {
        verdict = 'MISSED';
        details.push({ runner: r.runner, assertion: res.status === 0 ? 'the run PASSED' : `failed elsewhere: ${res.fails.slice(0, 2).join(' | ').slice(0, 160)}`, line: lineOf(r.at) });
      } else details.push({ runner: r.runner, assertion: hit, line: lineOf(r.at) });
    }
  } catch (error) {
    verdict = 'ERROR';
    details.push({ runner: '-', assertion: String(error.message).split('\n')[0], line: '-' });
  } finally {
    for (const s of saved.reverse()) writeFileSync(s.path, s.before);
  }
  const clean = sh('git', ['status', '--porcelain', '--untracked-files=no'], { cwd: repo }).stdout.trim() === '';
  if (!clean) {
    console.error('RESTORE FAILED: the tree differs from HEAD after the mutation');
    process.exit(3);
  }
  if (verdict !== 'FAIL-AS-EXPECTED' && verdict !== 'PASS-AS-EXPECTED') bad++;
  for (const d of details) rows.push({ id: m.id, what: m.what, ...d, verdict, secs: Math.round((Date.now() - t0) / 1000) });
  console.log(`${verdict.padEnd(17)} ${m.id}  ${details.map((d) => `${d.runner}: ${d.assertion.slice(0, 110)} @ ${d.line}`).join(' ; ')}  (${Math.round((Date.now() - t0) / 1000)}s)`);
}
rmSync(scratch, { recursive: true, force: true });

const esc = (s) => String(s).replace(/\\/g, '\\\\').replace(/\|/g, '\\|');
const table = [
  `Head: \`${head}\``,
  '',
  '| # | Mutation | Runner | Failing assertion | Assertion line | Result |',
  '|---|----------|--------|-------------------|----------------|--------|',
  ...rows.map((r, i) => `| ${i + 1} | ${esc(r.what)} | ${r.runner} | \`${esc(r.assertion.slice(0, 170))}\` | ${r.line} | ${r.verdict === 'FAIL-AS-EXPECTED' ? 'caught' : r.verdict === 'PASS-AS-EXPECTED' ? 'control: not caught, as required' : r.verdict} |`),
  '',
  `Controls (unmutated head): ${Object.entries(controls).map(([k, v]) => `${k} ${v ? 'PASS' : 'FAIL'}`).join(', ')}`,
].join('\n');
console.log(`\n${table}`);
if (out) writeFileSync(out, `${table}\n`);
process.exit(bad ? 1 : 0);

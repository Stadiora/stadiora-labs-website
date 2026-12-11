// The AI-made photos and clips taken off the site (they showed generated people). Walks every file in dist/ after the
// build and fails, naming the file, when any text file (HTML, CSS, JS, JSON, XML, txt, webmanifest) still refers to one
// of them, or when dist/ holds a file cut from one (Astro hashes src/assets photos to `_astro/<stem>.<hash>.<ext>`).
// The files themselves were deleted from the repo; this guard stops a stale reference, a cached copy or a revert from
// bringing one back. web/IMAGE-SLOTS.md lists what fills each slot now.
// NOT COVERED: a removed picture re-added under a new name; a reference assembled at runtime from parts.
// Run alone: `node scripts/lib/removed-media.mjs [distDir]`.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

/** src/assets/photos stems (rendered by <Photo>). */
const PHOTOS = [
  'a1-athletes-sprinter', 'a2-athletes-dribbling', 'a3-athletes-row', 'a4-athletes-cable', 'c2-contact-coach',
  'f1-programs', 'f2-nutrition', 'f3a-readiness-breathing', 'f3b-readiness-journal', 'f3c-readiness-mood-checkin',
  'f4-powerlab', 'f6-guardian', 'f9-integrations', 'h1-coaches-big', 'h2-academies-big', 'h2-academies-tile-45',
  'h3-highschool-big', 'h5-gyms-big', 'h5-gyms-tile-45', 'h6-nutrition-big', 'h7-universities-tile-45',
  'h7-universities-tile-sq', 'm1-coach', 'm2-engage', 'm3-manage', 'm4-scale', 'p1-training', 'p3-readiness',
  'p4-team-coaching', 's1-schools', 's2-coaches',
];
/** public/home/img stems (each served at one or more widths, `<stem>-<width>.webp`). */
const IMAGES = [
  'A1-athletes-sprinter', 'M1-coach', 'M2-engage', 'M3-manage', 'M4-scale', 'S1-schools',
  'bd-coach-cyan', 'bd-jumper-flare', 'bd-soccer-mint', 'bd-sprinter-violet', 'cine-readiness', 'cine-team-floodlight',
  'cv-hurdler-sunset', 'night-huddle', 'panel-phone-locker', 'panel-sprinter-night',
  'hero1-coaches-big', 'hero1-coaches-tile-4x5',
  'hero2-high-school-teams-big', 'hero2-high-school-teams-tile-1x1', 'hero2-high-school-teams-tile-4x5',
  'hero3-soccer-academies-big', 'hero3-soccer-academies-tile-4x5',
  'hero4-track-and-field-big', 'hero4-track-and-field-tile-1x1', 'hero4-track-and-field-tile-4x5',
  'hero5-gyms-and-studios-big', 'hero5-gyms-and-studios-tile-4x5',
  'hero6-nutrition-coaches-big', 'hero6-nutrition-coaches-tile-4x5',
  'hero7-universities-big', 'hero7-universities-tile-1x1', 'hero7-universities-tile-4x5',
];
/** Clips: WebM, MP4 and a WebP poster per stem. */
const CLIPS = [
  'home/media/coach-powerlab', 'home/media/coach-programs', 'home/media/coach-readiness', 'home/media/engage-bg',
  'home/media/pillar-readiness', 'home/media/pillar-team', 'home/media/pillar-training', 'home/media/reel',
  'home/media/tile-chalk', 'home/media/tile-hurdler', 'solutions/media/sx-coaches',
];

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&');
// A stem counts only as a whole file-name stem: nothing name-like before it, and a width suffix or an extension after.
export const REMOVED = new RegExp(
  [
    ...[...PHOTOS, ...IMAGES].map((s) => `(?<![\\w-])${esc(s)}(?=[-.])`),
    ...CLIPS.map((s) => `${esc(s)}(?=\\.)`),
  ].join('|'),
  'g',
);
const TEXT = /\.(html?|css|js|mjs|json|xml|txt|webmanifest|svg)$/i;

function* walk(dir) {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) yield* walk(p);
    else yield p;
  }
}

export function verifyRemovedMedia({ dist, fail }) {
  for (const file of walk(dist)) {
    const rel = relative(dist, file).split(sep).join('/');
    REMOVED.lastIndex = 0;
    const named = REMOVED.exec(rel);
    if (named) fail(`removed-media: ${rel} is a removed AI-made file (${named[0]})`);
    if (!TEXT.test(file)) continue;
    const hits = new Set(readFileSync(file, 'utf8').match(REMOVED) ?? []);
    for (const h of hits) fail(`removed-media: ${rel} refers to removed AI-made media "${h}"`);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const dist = resolve(process.argv[2] ?? fileURLToPath(new URL('../../dist/', import.meta.url)));
  const errors = [];
  verifyRemovedMedia({ dist, fail: (m) => errors.push(m) });
  for (const e of errors) console.error(`  - ${e}`);
  console.log(errors.length ? `removed-media: ${errors.length} problem(s)` : 'removed-media: ok');
  process.exit(errors.length ? 1 : 0);
}

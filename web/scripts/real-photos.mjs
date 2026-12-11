// Turns the owner's event photos into the files the site serves. Every output is re-encoded by sharp, which writes no
// EXIF, XMP, GPS or ICC metadata unless asked, so nothing from the camera or drone reaches the repo.
// Usage: node scripts/real-photos.mjs <dir with the originals>
//   1. Masters: src/assets/photos/<id>.webp (rotated upright, long side at most 2000 px) for <Photo slot="<id>">.
//   2. Crops: public/photos/<id>-<shape>-<width>.{webp,avif} for slots that take a public path (src/data/media-slots.ts).
// Each crop keeps its focus point (the faces) inside the frame. web/IMAGE-SLOTS.md lists where every file is used.
import sharp from 'sharp';
import { mkdir, readdir } from 'node:fs/promises';
import { join } from 'node:path';

const [srcDir] = process.argv.slice(2);
if (!srcDir) throw new Error('usage: node scripts/real-photos.mjs <originals dir>');

const MASTERS = 'src/assets/photos';
const CROPS = 'public/photos';

/** Original file prefix -> site id. 03, 06, 14 and 15 are left out on purpose (sponsor logos, a university logo,
 *  a photographer's watermark). `maxW` caps a low-resolution original so it is never shown larger than it holds up. */
const PHOTOS = {
  '01': { id: 'r01-masters-podium-men' },
  '02': { id: 'r02-masters-podium-trio' },
  '04': { id: 'r04-indoor-track-kneeling' },
  '05': { id: 'r05-flag-stadium' },
  '07': { id: 'r07-medals-on-track' },
  '08': { id: 'r08-masters-lineup-aerial' },
  '09': { id: 'r09-masters-after-race-aerial' },
  '10': { id: 'r10-group-track-curve-aerial' },
  '11': { id: 'r11-women-podium-flags' },
  '12': { id: 'r12-start-blocks' },
  '13': { id: 'r13-lineup-eight-men', maxW: 800 },
  '16': { id: 'r16-sprint-finish' },
};

/** Shape -> aspect ratio (width / height). */
const SHAPES = { sq: 1, p45: 4 / 5, p34: 3 / 4, l1610: 16 / 10, l32: 3 / 2, l43: 4 / 3, l21: 2, l2610: 26 / 10, p916: 9 / 16 };

/** [photo, shape, output width, focus x, focus y]. Focus is a fraction of the master; the crop is the largest box of
 *  the shape's ratio centred on it, slid back inside the picture when it would overrun an edge. */
const CROP_SPECS = [
  ['01', 'l1610', 1200, 0.56, 0.36],
  ['01', 'l43', 960, 0.56, 0.4],
  ['01', 'l21', 800, 0.56, 0.3],
  ['02', 'sq', 480, 0.48, 0.45],
  ['02', 'p45', 480, 0.48, 0.45],
  ['02', 'l32', 1200, 0.48, 0.4],
  ['02', 'l21', 800, 0.48, 0.36],
  ['04', 'sq', 480, 0.55, 0.37],
  ['04', 'p45', 480, 0.55, 0.47],
  ['04', 'p45', 560, 0.55, 0.47],
  ['04', 'l1610', 1200, 0.55, 0.26],
  ['04', 'l21', 800, 0.55, 0.22],
  ['05', 'sq', 480, 0.53, 0.55],
  ['05', 'p45', 480, 0.53, 0.55],
  ['05', 'l1610', 1200, 0.53, 0.58],
  ['05', 'l21', 800, 0.53, 0.58],
  ['07', 'sq', 480, 0.5, 0.55],
  ['07', 'p45', 480, 0.5, 0.55],
  ['07', 'p45', 560, 0.5, 0.55],
  ['07', 'l1610', 1200, 0.5, 0.42],
  ['07', 'l21', 800, 0.5, 0.42],
  ['08', 'l1610', 1200, 0.5, 0.25],
  ['08', 'l32', 1200, 0.5, 0.26],
  ['08', 'l21', 800, 0.5, 0.2],
  ['09', 'sq', 480, 0.6, 0.45],
  ['09', 'p45', 480, 0.6, 0.47],
  ['09', 'p45', 720, 0.6, 0.47],
  ['09', 'l1610', 1200, 0.6, 0.4],
  ['10', 'sq', 480, 0.48, 0.48],
  ['10', 'l1610', 1200, 0.48, 0.48],
  ['10', 'l21', 800, 0.48, 0.48],
  ['11', 'sq', 480, 0.5, 0.45],
  ['11', 'p45', 480, 0.5, 0.47],
  ['11', 'l1610', 1200, 0.5, 0.3],
  ['11', 'l21', 800, 0.5, 0.26],
  ['12', 'sq', 480, 0.5, 0.5],
  ['12', 'p45', 480, 0.5, 0.5],
  ['12', 'l1610', 1200, 0.5, 0.5],
  ['12', 'l21', 800, 0.5, 0.5],
  ['12', 'p916', 720, 0.5, 0.5],
  ['13', 'l1610', 800, 0.47, 0.5],
  ['13', 'l21', 800, 0.47, 0.42],
  ['16', 'sq', 480, 0.3, 0.45],
  ['16', 'p45', 480, 0.28, 0.45],
  ['16', 'l1610', 1200, 0.4, 0.45],
  ['16', 'l21', 800, 0.4, 0.42],
];

const files = await readdir(srcDir);
const original = (key) => {
  const f = files.find((n) => n.startsWith(`${key}-`));
  if (!f) throw new Error(`no original for ${key} in ${srcDir}`);
  return join(srcDir, f);
};

await mkdir(MASTERS, { recursive: true });
await mkdir(CROPS, { recursive: true });

// Masters first; the crops are cut from them so a crop never holds more than its master.
const master = {};
for (const [key, { id, maxW }] of Object.entries(PHOTOS)) {
  const out = join(MASTERS, `${id}.webp`);
  const info = await sharp(original(key))
    .rotate()
    .resize({ width: maxW ?? 2000, height: maxW ? undefined : 2000, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 82 })
    .toFile(out);
  master[key] = { path: out, w: info.width, h: info.height };
  console.log(`${out} ${info.width}x${info.height}`);
}

for (const [key, shape, width, fx, fy] of CROP_SPECS) {
  const m = master[key];
  const ratio = SHAPES[shape];
  let cw = m.w;
  let ch = Math.round(cw / ratio);
  if (ch > m.h) {
    ch = m.h;
    cw = Math.round(ch * ratio);
  }
  const left = Math.min(Math.max(Math.round(fx * m.w - cw / 2), 0), m.w - cw);
  const top = Math.min(Math.max(Math.round(fy * m.h - ch / 2), 0), m.h - ch);
  const w = Math.min(width, cw);
  const h = Math.round(w / ratio);
  const stem = join(CROPS, `${PHOTOS[key].id}-${shape}-${w}`);
  const img = sharp(m.path).extract({ left, top, width: cw, height: ch }).resize(w, h);
  await img.clone().webp({ quality: 80 }).toFile(`${stem}.webp`);
  await img.clone().avif({ quality: 55 }).toFile(`${stem}.avif`);
  console.log(`${stem} ${w}x${h}`);
}

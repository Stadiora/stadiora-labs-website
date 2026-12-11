// A hero that shows a still where its AI-made clip or photo was removed must show the exact replacement src/data/media-slots.ts
// names for it: one <picture class="still"> whose <img> loads that WebP, whose only <source> is that AVIF (when the slot has
// one), and whose files are in dist. "Some still" is not enough: a missing picture, a food photo in place of the product
// dashboard, or an extra source the browser would pick first all fail here. coach-media-guard.mjs and engage-media-guard.mjs
// call this with their own HERO_STILL maps, which mirror coachSlots and engageSlots.

const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];

/**
 * Judge the still in one hero. `frame` is the hero's HTML, `want` is { webp, avif? } (paths under public/) and `exists(path)`
 * says whether dist has the file. Returns the list of problems (empty: fine).
 */
export function judgeHeroStill(frame, want, exists) {
  const pictures = [...frame.matchAll(/<picture\b[^>]*\bclass="[^"]*\bstill\b[^"]*"[^>]*>([\s\S]*?)<\/picture>/g)].map((m) => m[1]);
  if (pictures.length !== 1) return [`needs exactly one still <picture class="still"> showing ${want.webp} (found ${pictures.length})`];
  const out = [];
  const imgs = [...pictures[0].matchAll(/<img\b[^>]*>/g)].map((m) => m[0]);
  if (imgs.length !== 1) out.push(`still needs exactly one <img> (found ${imgs.length})`);
  else {
    const src = attr(imgs[0], 'src');
    if (src !== want.webp) out.push(`still shows ${src ?? 'no file'}, not ${want.webp}`);
    if (attr(imgs[0], 'srcset') !== undefined) out.push(`still <img> carries a srcset, which would override ${want.webp}`);
  }
  const sources = [...pictures[0].matchAll(/<source\b[^>]*>/g)].map((m) => attr(m[0], 'srcset') ?? '?');
  const wanted = want.avif ? [want.avif] : [];
  if (sources.join() !== wanted.join()) out.push(`still offers [${sources.join(', ')}] ahead of the <img>, expected [${wanted.join(', ')}]`);
  for (const url of [want.webp, want.avif].filter(Boolean)) if (!exists(url)) out.push(`${url} is not in dist`);
  return out;
}

// Plain punctuation in every shipped page (brand/writing-style.md, owner rules 1 and 2). Walks every HTML file in dist/
// and fails, naming the page and the text, on:
//   - an em dash (U+2014), anywhere;
//   - a spaced en dash used as a dash (" – ", any whitespace on both sides);
//   - a rhetorical colon: a colon followed by whitespace and a letter inside one block of text ("Our mission: make …"),
//     or a block of text that ends in a colon (a heading or eyebrow ending in ":" with the elaboration in the next element).
// What is read: the visible text with script, style and comments stripped (screen-reader-only text included, since it is
// read aloud), plus <title>, meta description, OG and Twitter title/description, alt, aria-label and title attributes, and
// the name/description strings of JSON-LD blocks.
// Colons that are data, not rhetoric, pass: times and ratios (no space after the colon), URLs, and the exact label strings
// in DATA_COLONS below (each is cut out of the text before the colon check). Add a label there by its exact text, never by
// pattern.
// Privacy and Terms (LEGAL_PAGES) keep their legal wording, so two structural colons pass there and only there: a lead-in
// that ends in a colon directly before the list, card grid, contact box or sub-heading it introduces (LEAD_IN_NEXT), and a
// bold term label at the start of a block ("<strong>Minors:</strong> Athletes under …"). Every other colon on those pages
// is checked like anywhere else. Em dashes and spaced en dashes are not exempt anywhere.
// Run alone: `node scripts/lib/plain-punctuation.mjs [distDir]`.
import { readdirSync, readFileSync } from 'node:fs';
import { join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// Exact strings whose colon is a data label. Each entry says where it is and why.
export const DATA_COLONS = [
  // Privacy and Terms header: the two dates of the document.
  'Effective Date: May 5, 2026',
  'Last Updated: May 5, 2026',
  // Privacy and Terms contact boxes: a label and an address or a response time, like a contact card.
  'Email: privacy@stadioralabs.com',
  'Response time: within 30 days for standard requests, 72 hours for breach notifications',
  'General legal: legal@stadioralabs.com',
  'Privacy matters: privacy@stadioralabs.com',
  'Security concerns: security@stadioralabs.com',
  'Account support: support@stadioralabs.com',
  // Terms medical notice: the last line names the address for questions.
  'Questions: legal@stadioralabs.com',
];
export const LEGAL_PAGES = new Set(['privacy.html', 'terms.html']);
const LEAD_IN_NEXT = new Set(['ul', 'ol', 'div', 'h3', 'table']);

const INLINE = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'br', 'cite', 'code', 'data', 'dfn', 'em', 'i', 'kbd', 'mark', 'q', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'wbr']);
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const SKIP = new Set(['script', 'style', 'template']);
const META_TEXT = new Set(['description', 'og:title', 'og:description', 'og:image:alt', 'twitter:title', 'twitter:description', 'twitter:image:alt']);
const ATTR_TEXT = ['alt', 'aria-label', 'title', 'placeholder'];
const JSONLD_KEYS = new Set(['name', 'description', 'headline', 'slogan', 'alternateName', 'disambiguatingDescription']);

const NAMED = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', mdash: '—', ndash: '–', hellip: '…', rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', middot: '·', rarr: '→', larr: '←', copy: '©', reg: '®', trade: '™', times: '×' };
const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') return String.fromCodePoint(e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10));
    return NAMED[e.toLowerCase()] ?? m;
  });
const norm = (s) => s.replace(/\s+/g, ' ').trim();

/** Every block of text on the page, in document order: `{ where, text }`. Inline elements join their block; any other
 *  element boundary starts a new block. Attribute and meta texts are blocks of their own. */
export function textBlocks(html) {
  const blocks = [];
  let buf = '';
  let label = null; // the bold label that opens the current block: { name, start } while open, then its text
  let open = null; // the last text block, until the next element after it is known
  const flush = () => {
    const t = norm(buf);
    if (t) {
      open = { where: 'text', text: t, lead: typeof label === 'string' ? label : '', next: '' };
      blocks.push(open);
    }
    buf = '';
    label = null;
  };
  const lower = html.toLowerCase();
  let i = 0;
  while (i < html.length) {
    const lt = html.indexOf('<', i);
    const end = lt === -1 ? html.length : lt;
    if (end > i) buf += decode(html.slice(i, end));
    if (lt === -1) break;
    if (html.startsWith('<!--', lt)) {
      const close = html.indexOf('-->', lt + 4);
      i = close === -1 ? html.length : close + 3;
      continue;
    }
    const next = html[lt + 1] ?? '';
    if (next === '!' || next === '?') {
      i = html.indexOf('>', lt) + 1 || html.length;
      continue;
    }
    if (next === '/') {
      const close = html.indexOf('>', lt);
      const name = lower.slice(lt + 2, close).trim();
      if (label && typeof label === 'object' && label.name === name) label = norm(buf.slice(label.start));
      if (!INLINE.has(name)) flush();
      i = close + 1;
      continue;
    }
    if (!/[a-z]/i.test(next)) {
      buf += '<';
      i = lt + 1;
      continue;
    }
    let p = lt + 1;
    let quote = '';
    while (p < html.length) {
      const c = html[p];
      if (quote) {
        if (c === quote) quote = '';
      } else if (c === '"' || c === "'") quote = c;
      else if (c === '>') break;
      p++;
    }
    const raw = html.slice(lt + 1, p);
    const name = raw.match(/^[^\s/>]+/)[0].toLowerCase();
    const attrs = {};
    for (const m of raw.slice(name.length).matchAll(/([^\s=/>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+)))?/g)) {
      attrs[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '');
    }
    if (!INLINE.has(name)) {
      flush();
      if (open && !open.next) open.next = name;
    } else if ((name === 'strong' || name === 'b') && label === null && !norm(buf)) label = { name, start: buf.length };
    i = p + 1;
    if (name === 'meta') {
      const key = attrs.name ?? attrs.property ?? '';
      if (META_TEXT.has(key) && attrs.content) blocks.push({ where: `meta ${key}`, text: norm(attrs.content) });
      continue;
    }
    for (const a of ATTR_TEXT) if (attrs[a] && norm(attrs[a])) blocks.push({ where: `${name}[${a}]`, text: norm(attrs[a]) });
    if (SKIP.has(name) || (name === 'script' && attrs.type !== 'application/ld+json')) {
      const close = lower.indexOf(`</${name}`, i);
      i = close === -1 ? html.length : html.indexOf('>', close) + 1;
      continue;
    }
    if (name === 'script') {
      // JSON-LD: the name and description strings a search result shows.
      const close = lower.indexOf('</script', i);
      const body = html.slice(i, close === -1 ? html.length : close);
      i = close === -1 ? html.length : html.indexOf('>', close) + 1;
      const walk = (v, key) => {
        if (typeof v === 'string') {
          if (JSONLD_KEYS.has(key)) blocks.push({ where: `JSON-LD ${key}`, text: norm(v) });
        } else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
        else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k);
      };
      try {
        walk(JSON.parse(body), '');
      } catch {
        // verify-dist reports invalid JSON-LD on its own.
      }
    }
    if (VOID.has(name)) continue;
  }
  flush();
  return blocks;
}

/** The rules a block breaks on `page`, as `{ rule, text }`. */
export function punctuationHits(block, page = '') {
  const hits = [];
  const { text } = block;
  if (text.includes('—')) hits.push({ rule: 'em dash', text });
  if (/\s–\s/.test(text)) hits.push({ rule: 'spaced en dash', text });
  let rest = text;
  for (const data of DATA_COLONS) rest = rest.split(data).join(' ');
  rest = rest.replace(/\b[a-z][a-z0-9+.-]*:\/\/\S+/gi, 'URL').replace(/\b(?:mailto|tel):\S+/gi, 'URL').trim();
  if (LEGAL_PAGES.has(page)) {
    if (block.lead && block.lead.endsWith(':') && rest.startsWith(block.lead)) rest = rest.slice(block.lead.length);
    if (/:$/.test(rest) && LEAD_IN_NEXT.has(block.next)) rest = rest.slice(0, -1);
  }
  if (/:\s+[\p{L}¿¡"“'‘(]/u.test(rest)) hits.push({ rule: 'rhetorical colon', text });
  else if (/:$/.test(rest)) hits.push({ rule: 'colon ending a heading or label', text });
  return hits;
}

const htmlFiles = (dir, root = dir, out = []) => {
  for (const name of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, name.name);
    if (name.isDirectory()) htmlFiles(p, root, out);
    else if (name.name.endsWith('.html')) out.push(relative(root, p).split(sep).join('/'));
  }
  return out.sort();
};

/** Every hit in dist/, as `{ page, where, rule, text }`. */
export function scanPunctuation(dist) {
  const out = [];
  for (const page of htmlFiles(dist)) {
    for (const block of textBlocks(readFileSync(join(dist, page), 'utf8'))) {
      for (const hit of punctuationHits(block, page)) out.push({ page, where: block.where, ...hit });
    }
  }
  return out;
}

export function verifyPlainPunctuation({ dist, fail }) {
  for (const h of scanPunctuation(dist)) {
    const text = h.text.length > 160 ? `${h.text.slice(0, 157)}...` : h.text;
    fail(`punctuation.${h.rule.replace(/\s+/g, '-')}: ${h.page} (${h.where}): «${text}»`);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const dist = resolve(process.argv[2] ?? fileURLToPath(new URL('../../dist/', import.meta.url)));
  const errors = [];
  verifyPlainPunctuation({ dist, fail: (m) => errors.push(m) });
  for (const e of errors) console.error(`  - ${e}`);
  console.log(`plain-punctuation: ${errors.length} problem${errors.length === 1 ? '' : 's'}`);
  process.exit(errors.length ? 1 : 0);
}

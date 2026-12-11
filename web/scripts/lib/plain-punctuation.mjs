// Plain punctuation in every shipped page (brand/writing-style.md, owner rules 1 and 2). Walks every HTML file in dist/
// and fails, naming the page and the text, on:
//   - an em dash (U+2014), anywhere;
//   - a spaced en dash used as a dash (" – ", any whitespace on both sides);
//   - a rhetorical colon: a colon followed by whitespace and a letter inside one block of text ("Our mission: make …"),
//     or a block of text that ends in a colon (a heading or eyebrow ending in ":" with the elaboration in the next element).
// What is read: the visible text with style and comments stripped (screen-reader-only text included, since it is read
// aloud, and <br> counted as a space), plus <title>, meta description, OG and Twitter title/description, alt, aria-label,
// title and placeholder attributes, the name/description strings of JSON-LD blocks, every string in an inline
// application/json block or a JSON data-* attribute (strings a script shows later), and the prose string literals of
// inline scripts (copy a script renders later, such as the readiness check results). Tags inside those strings read as a
// space. A script string counts as prose when, with ${…} and tags removed, it has three or more words, or one or two
// words with HTML markup, an em dash, a spaced en dash or a colon before a word, and it is not a CSS media query.
// Colons that are data, not rhetoric, pass: times and ratios (no space after the colon), URLs, and the exact strings in
// DATA_COLONS below (each is cut out of the text before the colon check), and on Privacy and Terms only, the legal labels
// and lead-ins in LEGAL_COLONS. Add one by its exact text, never by pattern. Em dashes and spaced en dashes are not exempt
// anywhere.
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
  // Privacy and Terms header: the document version.
  'Version: 1.0',
  // Contact form and readiness check errors: the script puts the email address right after this lead-in.
  'or reach us directly:',
  'o escríbenos directamente:',
  // Readiness check: the field label in the request it sends, followed by the product the visitor picked.
  'Product interest:',
  'Producto de interés:',
  // Power lab chart: the aria-label reads the chart's data series after this label.
  'Jump height over 8 weeks in centimetres:',
  'Altura del salto en centímetros durante 8 semanas:',
];

// Privacy and Terms keep their legal wording, labels and lists included. Each string here passes only in the body text
// of those pages (not their <title>, meta, attributes or JSON) and only at the start of a block (a bold term label, "<strong>Minors:</strong> Athletes under …") or at its end (the
// sentence that introduces a list, "You must not:"). Exact text, never a pattern.
export const LEGAL_PAGES = new Set(['privacy.html', 'terms.html']);
export const LEGAL_COLONS = [
  // Privacy, section 2: what we collect.
  'Account information:',
  'Profile information:',
  'Athlete performance inputs:',
  'Communications:',
  'This includes, but is not limited to:',
  'Biometric indicators:',
  'Physical health signals:',
  'Mental and psychological readiness:',
  'Reproductive health context:',
  'Nutritional data:',
  'Important:',
  // Privacy: legal bases, sharing, retention, rights, cookies and contact.
  'If you are located in the European Economic Area (EEA) or the United Kingdom, we rely on the following legal bases under Articles 6 and 9 of the GDPR:',
  'We share data only in the following circumstances:',
  'We retain your personal data only for as long as necessary to deliver our services and comply with legal obligations:',
  'Active account data:',
  'Athlete performance history:',
  'Health and biometric data:',
  'Reproductive health data:',
  'Technical and log data:',
  'Anonymised and aggregated analytics:',
  'Depending on your location, you have the following rights over your personal data:',
  'These fall into three categories:',
  'Essential cookies:',
  'Analytics cookies:',
  'Preference cookies:',
  'For all privacy-related enquiries, rights requests, or concerns:',
  // Terms: eligibility and the product list.
  'For organisations and coaches:',
  'Our products are:',
  'Aria:',
  'Aria for Coaches:',
  'Aria 12:',
  'Aria Intelligence API:',
  'To use our Services, you must:',
  'Minors:',
  // Terms: responsibilities, warranties, liability, indemnity, termination, changes and contact.
  'Coaches and organisations that add athletes to their account are responsible for:',
  'You must not:',
  'Developers accessing the Aria Intelligence API are responsible for:',
  'We do not warrant that:',
  'To the maximum extent permitted by applicable law, Stadiora Labs and its officers, directors, employees, and advisors shall not be liable for any:',
  'You agree to indemnify, defend, and hold harmless Stadiora Labs and its officers, directors, employees, contractors, and advisors from and against any claims, liabilities, damages, losses, and expenses (including reasonable legal fees) arising out of or related to:',
  'We may suspend or terminate your access to the Services immediately, without notice, if we determine that you have:',
  'When we make material changes, we will:',
  'For legal and terms-related enquiries:',
];

const INLINE = new Set(['a', 'abbr', 'b', 'bdi', 'bdo', 'br', 'cite', 'code', 'data', 'dfn', 'em', 'i', 'kbd', 'mark', 'q', 's', 'samp', 'small', 'span', 'strong', 'sub', 'sup', 'time', 'u', 'var', 'wbr']);
const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);
const SKIP = new Set(['style', 'template']);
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

const JS_ESCAPE = { n: '\n', r: '\r', t: '\t', b: '\b', f: '\f', v: '\v', 0: '\0' };
const unescapeJs = (s) =>
  s.replace(/\\(u\{[0-9a-f]+\}|u[0-9a-f]{4}|x[0-9a-f]{2}|[\s\S])/gi, (m, e) => {
    if (e.length > 1) return String.fromCodePoint(parseInt(e.replace(/[ux{}]/gi, ''), 16));
    return JS_ESCAPE[e] ?? (e === '\n' ? '' : e);
  });
// After these tokens a "/" starts a regular expression, not a division.
const REGEX_AFTER = /(?:^|[(,=:[!&|?{};+\-*%<>~^]|\b(?:return|typeof|case|do|else|in|of|new|delete|void|throw|yield|await))\s*$/;
const regexAt = (js, i) => REGEX_AFTER.test(js.slice(Math.max(0, i - 12), i));

/** The string literals of a script, in source order. A template literal gives its text with each ${…} replaced by a
 *  space; strings inside a ${…} come out as literals of their own. Comments and regular expressions are skipped. */
export function scriptStrings(js) {
  const out = [];
  let i = 0;
  const quoted = (q) => {
    let t = '';
    for (i++; i < js.length && js[i] !== q && js[i] !== '\n'; i++) {
      if (js[i] === '\\') t += js[i++];
      t += js[i];
    }
    i++;
    out.push(unescapeJs(t));
  };
  const template = () => {
    const at = out.push('') - 1;
    let t = '';
    for (i++; i < js.length && js[i] !== '`'; i++) {
      if (js[i] === '\\') t += js[i++] + js[i];
      else if (js[i] === '$' && js[i + 1] === '{') {
        i += 2;
        code('}');
        t += ' ';
      } else t += js[i];
    }
    i++;
    out[at] = unescapeJs(t);
  };
  // Reads code up to the closing `stop` at depth 0 (or the end), leaving i on it.
  const code = (stop) => {
    let depth = 0;
    while (i < js.length) {
      const c = js[i];
      if (c === stop && depth === 0) return;
      if (c === '"' || c === "'") quoted(c);
      else if (c === '`') template();
      else if (c === '/' && js[i + 1] === '/') i = js.indexOf('\n', i) === -1 ? js.length : js.indexOf('\n', i);
      else if (c === '/' && js[i + 1] === '*') i = js.indexOf('*/', i + 2) === -1 ? js.length : js.indexOf('*/', i + 2) + 2;
      else if (c === '/' && regexAt(js, i)) {
        let cls = false;
        for (i++; i < js.length && js[i] !== '\n'; i++) {
          if (js[i] === '\\') i++;
          else if (js[i] === '[') cls = true;
          else if (js[i] === ']') cls = false;
          else if (js[i] === '/' && !cls) break;
        }
        i++;
      } else {
        if (c === '{' || c === '(' || c === '[') depth++;
        else if (c === '}' || c === ')' || c === ']') depth--;
        i++;
      }
    }
  };
  code('');
  return out;
}
// One condition, then more joined by `and`, a comma or a space. Each separator is matched one way only, so the regex
// cannot backtrack exponentially.
const MEDIA_QUERY = /^\s*\([a-z-]+\s*:\s*[\w.-]+\)(?:\s*(?:(?:and|,)\s*)?\([a-z-]+\s*:\s*[\w.-]+\))*\s*$/i;
// A one- or two-word literal that still reads as copy: an em dash, a spaced en dash or a colon followed by a word.
const SHORT_COPY = /—|\s–\s|:\s+[\p{L}\p{N}]/u;
const WORD = /(?<![\p{L}\p{N}])\p{L}[\p{L}'’]*(?:-\p{L}+)*/gu;

/** Every block of text on the page, in document order: `{ where, text }`. Inline elements join their block; any other
 *  element boundary starts a new block. Attribute and meta texts are blocks of their own. */
export function textBlocks(html) {
  const blocks = [];
  let buf = '';
  let inTitle = false;
  const flush = () => {
    const t = norm(buf);
    if (t) blocks.push({ where: inTitle ? 'title' : 'text', text: t });
    buf = '';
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
      if (!INLINE.has(name)) flush();
      if (name === 'title') inTitle = false;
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
    if (!INLINE.has(name)) flush();
    else if (name === 'br') buf += ' ';
    if (name === 'title') inTitle = true;
    i = p + 1;
    if (name === 'meta') {
      const key = attrs.name ?? attrs.property ?? '';
      if (META_TEXT.has(key) && attrs.content) blocks.push({ where: `meta ${key}`, text: norm(attrs.content) });
      continue;
    }
    for (const a of ATTR_TEXT) if (attrs[a] && norm(attrs[a])) blocks.push({ where: `${name}[${a}]`, text: norm(attrs[a]) });
    for (const [a, v] of Object.entries(attrs)) {
      if (a.startsWith('data-') && /^\s*[[{]/.test(v)) jsonBlocks(v, `${name}[${a}]`, () => true, blocks);
    }
    if (SKIP.has(name) || name === 'script') {
      const close = lower.indexOf(`</${name}`, i);
      const body = html.slice(i, close === -1 ? html.length : close);
      i = close === -1 ? html.length : html.indexOf('>', close) + 1;
      if (name === 'script') scriptBlocks(attrs, body, blocks);
      continue;
    }
    if (VOID.has(name)) continue;
  }
  flush();
  return blocks;
}

/** The strings of a JSON text whose key passes `keep`, as blocks. Text that is not JSON gives none (verify-dist reports
 *  invalid JSON-LD on its own). */
function jsonBlocks(json, where, keep, blocks) {
  const walk = (v, key) => {
    if (typeof v === 'string') {
      const text = norm(decode(v.replace(/<[^>]*>/g, ' ')));
      if (keep(key) && text) blocks.push({ where: key ? `${where} ${key}` : where, text });
    } else if (Array.isArray(v)) v.forEach((x) => walk(x, key));
    else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, k);
  };
  try {
    walk(JSON.parse(json), '');
  } catch {
    // Not JSON.
  }
}

/** The copy inside one <script>: JSON-LD name and description strings, every string of an inline JSON block, and the
 *  prose string literals of an inline script. A script loaded by src has no body here. */
function scriptBlocks(attrs, body, blocks) {
  const type = (attrs.type ?? '').toLowerCase();
  if (type === 'application/ld+json') return jsonBlocks(body, 'JSON-LD', (key) => JSONLD_KEYS.has(key), blocks);
  if (type === 'application/json') return jsonBlocks(body, 'JSON', () => true, blocks);
  for (const literal of scriptStrings(body)) {
    const markup = /<[a-z][^>]*>/i.test(literal);
    const text = norm(decode(literal.replace(/<[^>]*>/g, ' ')));
    const words = (text.match(WORD) ?? []).length;
    // Short literals are mostly code (keys, class names, selectors), so one or two words count only when they carry
    // markup or a dash or colon that would show up as copy.
    const copy = words >= 3 || (words && (markup || SHORT_COPY.test(text)));
    if (copy && !MEDIA_QUERY.test(text)) blocks.push({ where: 'script', text });
  }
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
  if (LEGAL_PAGES.has(page) && block.where === 'text') {
    for (const legal of LEGAL_COLONS) {
      if (rest.startsWith(legal)) rest = rest.slice(legal.length).trim();
      if (rest.endsWith(legal)) rest = rest.slice(0, -legal.length).trim();
    }
  }
  if (/:\s+[\p{L}\p{N}¿¡"“'‘(]/u.test(rest)) hits.push({ rule: 'rhetorical colon', text });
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

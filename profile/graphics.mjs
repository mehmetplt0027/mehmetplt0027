import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import subsetFont from 'subset-font';

export const themes = {
  light: {
    card: '#FAFAFA', surface: '#FFFFFF', border: '#DADADA', text: '#171717', secondary: '#565656', accent: '#262626',
    squares: ['#EDEDED', '#D4D4D4', '#A3A3A3', '#666666', '#262626'],
    portrait: ['#E0E0E0', '#C2C2C2', '#A4A4A4', '#858585', '#616161', '#3D3D3D', '#202020'],
    languages: ['#262626', '#535353', '#777777', '#969696', '#B4B4B4', '#D2D2D2'],
  },
  dark: {
    card: '#121212', surface: '#1B1B1B', border: '#303030', text: '#FAFAFA', secondary: '#B3B3B3', accent: '#E6E6E6',
    squares: ['#202020', '#404040', '#737373', '#A8A8A8', '#ECECEC'],
    portrait: ['#393939', '#505050', '#717171', '#939393', '#B3B3B3', '#D2D2D2', '#F2F2F2'],
    languages: ['#ECECEC', '#C8C8C8', '#A3A3A3', '#808080', '#606060', '#484848'],
  },
};

const symbols = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' };
export const escape = (value) => String(value).replace(/[&<>"']/g, (char) => symbols[char]);
export const chars = (value) => [...String(value)];
export const shorten = (value, limit) => {
  const letters = chars(value);
  return letters.length <= limit ? letters.join('') : `${letters.slice(0, limit - 1).join('')}…`;
};

export function wrap(value, limit, maxLines) {
  const lines = [];
  let remaining = value.trim().replace(/\s+/g, ' ');
  while (remaining && lines.length < maxLines - 1 && chars(remaining).length > limit) {
    const chunk = chars(remaining).slice(0, limit + 1).join('');
    const cut = chunk.lastIndexOf(' ') > 0 ? chunk.lastIndexOf(' ') : chars(remaining).slice(0, limit).join('').length;
    lines.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut).trimStart();
  }
  if (remaining) lines.push(shorten(remaining, limit));
  return lines;
}

const require = createRequire(import.meta.url);
const readFont = (charset) => readFile(require.resolve(`@fontsource/jetbrains-mono/files/jetbrains-mono-${charset}-400-normal.woff2`));
const caches = new Map();
const latinExt = /[\u0100-\u024F\u1E00-\u1EFF]/u;

async function embedFont(values) {
  const all = [...new Set(chars(values.join(' ')))].sort();
  const key = all.join('');
  if (caches.has(key)) return caches.get(key);
  const fontRules = Promise.all(['latin', 'latin-ext'].map(async (charset) => {
    const letters = all.filter((letter) => latinExt.test(letter) === (charset === 'latin-ext'));
    if (!letters.length) return '';
    const font = await subsetFont(await readFont(charset), letters.join(''), { targetFormat: 'woff2' });
    const ranges = letters.map((letter) => `U+${letter.codePointAt(0).toString(16)}`).join(',');
    return `@font-face{font-family:JetBrains;src:url(data:font/woff2;base64,${font.toString('base64')}) format('woff2');unicode-range:${ranges}}`;
  })).then((rules) => rules.join('\n'));
  caches.set(key, fontRules);
  return fontRules;
}

const motion = (kind, delay) => ` class="${kind}" style="--delay:${Math.round(delay)}ms"`;

export function createCard(width, height, title, palette, description) {
  const elements = [
    `<rect x="1" y="1" width="${width - 2}" height="${height - 2}" rx="23" fill="${palette.card}" stroke="${palette.border}" stroke-width="2"/>`,
  ];
  const words = [];

  return {
    rect(x, y, w, h, fill, rx = 3, attributes = '') {
      elements.push(`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${fill}"${attributes}/>`);
    },
    text(value, x, y, { size = 23, fill = palette.text, anchor = 'start', spacing = 0 } = {}) {
      words.push(value);
      elements.push(`<text x="${x}" y="${y}" font-size="${size}" fill="${fill}" text-anchor="${anchor}" letter-spacing="${spacing}">${escape(value)}</text>`);
    },
    add(markup) {
      elements.push(markup);
    },
    group(kind, delay, draw) {
      elements.push(`<g${motion(kind, delay)}>`);
      draw();
      elements.push('</g>');
    },
    async svg() {
      return `<svg xmlns="http://www.w3.org/2000/svg" class="profile-card" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}" role="img">
<title>${escape(title)}</title>${description ? `\n<desc>${escape(description)}</desc>` : ''}
<style>
${await embedFont(words)}
text{font-family:JetBrains,'Courier New',monospace}
.pop,.flip,.drop,.draw,.show,.ghost,.sweep{transform-box:fill-box;transform-origin:center;animation-duration:12s;animation-delay:var(--delay,0ms);animation-iteration-count:infinite;animation-fill-mode:backwards}
.pop{animation-name:pop}.flip{animation-name:flip}.drop{animation-name:drop}.draw{animation-name:draw;transform-origin:top}.show{animation-name:show}
.ghost{opacity:0;animation-name:ghost}.sweep{opacity:0;animation-name:sweep}
@keyframes pop{0%,100%{opacity:0;transform:scale(.65)}8%,88%{opacity:1;transform:scale(1)}95%{opacity:0;transform:scale(.9)}}
@keyframes flip{0%,100%{opacity:0;transform:scaleX(.1)}8%,88%{opacity:1;transform:scaleX(1)}95%{opacity:0;transform:scaleX(.65)}}
@keyframes drop{0%,100%{opacity:0;transform:translateY(-16px)}8%,88%{opacity:1;transform:translateY(0)}95%{opacity:0}}
@keyframes draw{0%,100%{opacity:0;transform:scaleY(0)}13%,88%{opacity:1;transform:scaleY(1)}95%{opacity:0;transform:scaleY(1)}}
@keyframes show{0%,100%{opacity:0}8%,88%{opacity:1}95%{opacity:0}}
@keyframes ghost{0%,13%,100%{opacity:0}2%,7%{opacity:.7}}
@keyframes sweep{0%,18%,29%,100%{opacity:0}21%,25%{opacity:.37}}
@media (prefers-reduced-motion:reduce){.profile-card *{animation:none!important}}
</style>
${elements.join('\n')}
</svg>\n`;
    },
  };
}

const pixels = {
  A: '0E11111F111111', B: '1E11111E11111E', C: '0F10101010100F', D: '1E11111111111E',
  E: '1F10101E10101F', F: '1F10101E101010', G: '0F10101711110F', H: '1111111F111111',
  I: '1F04040404041F', J: '0101010111110E', K: '11121418141211', L: '1010101010101F',
  M: '111B1515111111', N: '11191915131311', O: '0E11111111110E', P: '1E11111E101010',
  Q: '0E11111115120D', R: '1E11111E141211', S: '0F10100E01011E', T: '1F040404040404',
  U: '1111111111110E', V: '11111111110A04', W: '11111115151B11', X: '11110A040A1111',
  Y: '11110A04040404', Z: '1F01020408101F', ' ': '00000000000000',
};

export function wordPixels(name) {
  return chars(name.normalize('NFD').replace(/\p{Diacritic}/gu, '').toUpperCase()).map((letter) => {
    if (!(letter in pixels)) throw new Error(`5×7 karakter seti bu harfi desteklemiyor: ${letter}`);
    return pixels[letter].match(/../g).map((row) => Number.parseInt(row, 16));
  });
}

export const mix = (x, y) => ((Math.imul(x + 1, 1274126177) ^ Math.imul(y + 1, 1597334677)) >>> 0) % 97;

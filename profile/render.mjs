import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';
import { sampleActivity } from './activity.mjs';
import { escape, themes } from './graphics.mjs';
import * as cards from './cards.mjs';

const profile = new URL('./', import.meta.url);
const config = JSON.parse(await readFile(new URL('config.json', profile), 'utf8'));

async function readIfPresent(file) {
  try {
    return await readFile(file);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
    return null;
  }
}

async function readPortrait() {
  if (!config.avatar) return null;
  const source = await readIfPresent(new URL(config.avatar, profile));
  if (!source) return null;
  const grid = 40;
  const resolution = 4;
  const side = grid * resolution;
  const pixels = await sharp(source).autoOrient().flatten({ background: '#ffffff' })
    .resize(side, side, { fit: 'cover', position: 'attention' }).toColourspace('srgb').raw().toBuffer();
  return Array.from({ length: grid ** 2 }, (_, cell) => {
    const left = (cell % grid) * resolution;
    const top = Math.floor(cell / grid) * resolution;
    let covered = 0;
    let luminance = 0;
    // Average foreground samples so the white matte cannot wash out the portrait outline.
    for (let y = top; y < top + resolution; y += 1) {
      for (let x = left; x < left + resolution; x += 1) {
        const offset = 3 * (y * side + x);
        const [r, g, b] = pixels.subarray(offset, offset + 3);
        if (Math.min(r, g, b) > 215) continue;
        luminance += .27 * r + .59 * g + .14 * b;
        covered += 1;
      }
    }
    if (covered < resolution ** 2 * .55) return null;
    return Math.min(6, Math.floor((luminance / covered / 210) ** .83 * 7));
  });
}

function httpsUrl(value) {
  if (!value) return '';
  const url = new URL(value);
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error(`HTTPS bağlantısı gerekli: ${value}`);
  return url.href;
}

function mailto(email) {
  if (!email) return '';
  if (!/^[^\s@?&#]+@[^\s@?&#]+\.[^\s@?&#]+$/u.test(email)) throw new Error('Geçerli bir e-posta adresi gir.');
  return `mailto:${encodeURIComponent(email).replace('%40', '@')}`;
}

const stored = await readIfPresent(new URL('data/github.json', profile));
const live = stored ? JSON.parse(stored) : null;
const activity = live?.login?.toLowerCase() === config.username.toLowerCase() ? live : sampleActivity();
const portrait = await readPortrait();
const projects = config.projects.map((project) => ({ ...project, url: httpsUrl(project.url) }));
const contacts = [
  ['Instagram', httpsUrl(config.links.instagram)],
  ['GitHub', httpsUrl(config.links.github || (activity.login ? `https://github.com/${activity.login}` : ''))],
  ['LinkedIn', httpsUrl(config.links.linkedin)],
  ['E-posta', mailto(config.links.email)],
];

const rows = [
  [{ id: 'header', alt: `${config.name} · ${config.role} · ${config.location}`, draw: (p, light) => cards.header(config, p, portrait, light) }],
  [{ id: 'about', alt: config.about.map(({ message }) => message?.trim()).filter(Boolean).join(' ') || 'Hakkımda · git log', draw: (p) => cards.about(config, p) }],
  [{ id: 'stack', alt: 'Teknolojiler', draw: (p) => cards.stack(config, p) }],
  [
    { id: 'stats', alt: `GitHub istatistikleri${activity.sample ? ' · Sample data' : ''}`, draw: (p) => cards.stats(activity, p) },
    { id: 'languages', alt: `Kod dili dağılımı${activity.sample ? ' · Sample data' : ''}`, draw: (p) => cards.languages(activity, p) },
  ],
  [{ id: 'streak', alt: `Katkı takvimi ve seriler${activity.sample ? ' · Sample data' : ''}`, draw: (p) => cards.streak(activity, p) }],
  [{ id: 'projects', alt: 'Projeler', draw: (p) => cards.projectHeading(p, projects.filter(({ url }) => url).length) }],
  ...[projects.slice(0, 2), projects.slice(2, 4)].map((pair, row) => pair.map((project, column) => {
    const i = row * 2 + column;
    return { id: `project-${i + 1}`, alt: project.name || `Proje ${i + 1} · bağlantı eklenecek`, href: project.url, draw: (p) => cards.project(project, i, p) };
  })),
  contacts.map(([name, href], i) => ({ id: `link-${i + 1}`, alt: href ? name : `${name} · bağlantı eklenecek`, href, draw: (p) => cards.link(name, href, p) })),
  [{ id: 'footer', alt: 'git push origin main · Everything up-to-date', draw: (p) => cards.footer(p) }],
];

const output = new URL('cards/', profile);
await mkdir(output, { recursive: true });
const variants = await Promise.all(rows.flat().flatMap(({ id, draw }) => Object.entries(themes).map(async ([mode, palette]) => ({
  file: new URL(`${id}-${mode}.svg`, output),
  content: await draw(palette, mode === 'light').svg(),
}))));
await Promise.all(variants.map(({ file, content }) => writeFile(file, content)));

function picture({ id, alt, href }, width) {
  const base = `profile/cards/${id}`;
  const image = `<picture><source media="(prefers-color-scheme: light)" srcset="${base}-light.svg"><img width="${width}%" alt="${escape(alt)}" src="${base}-dark.svg"></picture>`;
  return href ? `<a href="${escape(href)}">${image}</a>` : image;
}

const readme = rows.filter((row) => row.length).map((row) => {
  const width = row.length === 1 ? 100 : row.length === 2 ? 49 : 23;
  return `<p align="center">\n  ${row.map((card) => picture(card, width)).join('\n  ')}\n</p>`;
}).join('\n\n');

await writeFile(new URL('../README.md', profile), `<!-- profile/config.json → npm run render -->\n\n${readme}\n`);
console.log(`${variants.length} SVG kartı ve README.md oluşturuldu.`);

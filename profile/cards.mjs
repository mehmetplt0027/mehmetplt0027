import { createHash } from 'node:crypto';
import * as icons from 'simple-icons';
import { chars, createCard, mix, shorten, wordPixels, wrap } from './graphics.mjs';
import { languagePercentages, streaks } from './activity.mjs';

const compact = new Intl.NumberFormat('tr-TR', { notation: 'compact', maximumFractionDigits: 1 });
const counts = new Intl.NumberFormat('tr-TR');
const periodDate = new Intl.DateTimeFormat('tr-TR', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const axisMonth = new Intl.DateTimeFormat('tr-TR', { month: 'short', timeZone: 'UTC' });

const exampleStack = ['HTML', 'CSS', 'JavaScript', 'React', 'jQuery', 'C#', 'Node.js', 'PHP', 'MySQL', 'C', 'NGINX', 'Docker', 'Linux'];
const aliases = { html: 'html5', js: 'javascript', csharp: 'dotnet', 'c#': 'dotnet', 'node.js': 'nodedotjs' };
const index = new Map(Object.values(icons).flatMap((icon) => [[icon.slug, icon], [icon.title.toLowerCase(), icon]]));
const findIcon = (name) => index.get(aliases[name.toLowerCase()] ?? name.toLowerCase());

function drawIcon(card, name, x, y, size, palette) {
  const icon = findIcon(name);
  const color = palette.accent;
  const scale = size / 24;
  const fallback = {
    LinkedIn: 'M7 9v11m0-15v.3M12 20V9m0 5c0-7 8-7 8 0v6',
    'E-posta': 'M3 5h18v14H3z M3 6l9 7 9-7',
  };
  const path = icon
    ? `<path d="${icon.path}" fill="${color}"/>`
    : `<path d="${fallback[name] ?? 'M8 6l-6 6 6 6m8-12 6 6-6 6m-3-15-2 18'}" stroke="${color}" stroke-width="2" fill="none" stroke-linecap="round" stroke-linejoin="round"/>`;
  card.add(`<g transform="translate(${x} ${y}) scale(${scale})">${path}</g>`);
}

function heading(card, palette, name, command, width = 1280, flag = '') {
  card.rect(40, 33, 12, 12, palette.accent, 2);
  card.text(name, 64, 46, { size: 24 });
  if (command) card.text(command, 79 + 14.4 * chars(name).length, 45, { size: 16, fill: palette.secondary });
  if (flag) card.text(flag, width - 40, 45, { size: 16, anchor: 'end', fill: palette.secondary });
}

const wrapWithPosition = (card, text, x, y, limit, lines, options) => {
  const wrapped = wrap(text, limit, lines);
  wrapped.forEach((line, row) => card.text(line, x, y + row * (options.size + 7), options));
  return wrapped.length;
};

export function header(config, palette, portrait, light) {
  const title = `${config.name} · ${config.role} · ${config.location}`;
  const card = createCard(1280, 420, title, palette, portrait ? `40×40 kareden çizilmiş ${config.name} portresi` : 'Fotoğraf yer tutucu');
  card.rect(32, 14, 393, 392, palette.surface, 16, ` stroke="${palette.border}"`);
  for (let y = 0; y < 40; y += 1) {
    for (let x = 0; x < 40; x += 1) {
      const px = 46 + x * 9.15;
      const py = 27 + y * 9.15;
      const tone = portrait?.[y * 40 + x];
      const head = ((x - 19.5) / 9.5) ** 2 + ((y - 15) / 11) ** 2 < 1;
      const shoulders = ((x - 19.5) / 16) ** 2 + ((y - 39) / 10) ** 2 < 1;
      const shade = portrait ? tone : (head || shoulders ? 2 + Math.floor(mix(x, y) / 34) : null);
      card.rect(px.toFixed(1), py.toFixed(1), 8.15, 8.15, palette.squares[0], 1.05);
      if (shade != null) card.group('pop', 9 * x + 11 * y, () => {
        card.rect(px.toFixed(1), py.toFixed(1), 8.15, 8.15, palette.portrait[light ? 6 - shade : shade], 1.05);
      });
    }
  }
  if (!portrait) {
    card.rect(94, 347, 270, 29, palette.card, 4);
    card.text('Fotoğraf yer tutucu', 229, 367, { anchor: 'middle', size: 15, fill: palette.secondary });
  }
  const glyphs = wordPixels(config.name);
  if (glyphs.length === 0 || glyphs.length > 8) throw new Error('Başlık adı 1–8 harf olmalı.');
  const columns = glyphs.length * 6 - 1;
  const pitch = Math.min(29, Math.floor(739 / (columns + 2)));
  const gridWidth = Math.floor(739 / pitch);
  const gridHeight = 9;
  const offset = Math.floor((gridWidth - columns) / 2);
  const left = 474;
  const top = 45 + Math.floor((243 - pitch * gridHeight) / 2);
  for (let y = 0; y < gridHeight; y += 1) {
    for (let x = 0; x < gridWidth; x += 1) {
      const px = left + x * pitch;
      const py = top + y * pitch;
      const size = pitch - 4;
      const letterX = x - offset;
      const col = letterX % 6;
      card.rect(px, py, size, size, palette.squares[0]);
      if (mix(x, y) > 55) card.group('ghost', 7 * x + 11 * y, () => card.rect(px, py, size, size, palette.squares[1 + mix(y, x) % 3]));
      const row = letterX >= 0 && col < 5 ? glyphs[Math.floor(letterX / 6)]?.[y - 1] : 0;
      if (row & (16 >> col)) {
        card.group('pop', 615 + x * 20 + y * 21, () => card.rect(px, py, size, size, palette.accent));
        card.group('sweep', 20 * x, () => card.rect(px, py, size, size, light ? '#777777' : '#FFFFFF'));
      }
    }
  }
  card.rect(left, 302, 715, 1, palette.border, 0);
  const lines = wrapWithPosition(card, config.role, left, 324, 52, 2, { size: 24 });
  const locationY = 354 + (lines - 1) * 27;
  card.rect(left + 1, locationY - 10, 10, 10, palette.accent, 2);
  card.text(shorten(config.location, 57), left + 20, locationY, { size: 19, fill: palette.secondary });
  return card;
}

export function about(config, palette) {
  const prompts = ['Şu an geliştirdiğim proje', 'Bu hafta öğrendiğim konu', 'Geçen ay yayımladığım çalışma', 'Yazılıma başladığım yıl'];
  const dates = ['şimdi', 'bu hafta', 'geçen ay', 'başlangıç'];
  const kinds = ['feat', 'learn', 'release', 'init'];
  const source = config.about.length ? config.about.slice(0, prompts.length) : prompts.map(() => ({}));
  const entries = source.map(({ message, date }, i) => message?.trim()
    ? { message: message.trim(), date }
    : { message: `${kinds[i]}: ${prompts[i]}`, date: date || dates[i] });
  let y = 103;
  const rows = entries.map(({ message, date }, i) => {
    const x = i ? 190 : 357;
    const freeWidth = (date ? 1040 : 1240) - x;
    const lines = wrap(message, Math.floor(freeWidth / 11.4), 3);
    const baseline = y;
    y += 50 + (lines.length - 1) * 26;
    return { message, date, lines, x, baseline };
  });
  const description = entries.map(({ message, date }) => date ? `${message} · ${date}` : message).join('\n');
  const card = createCard(1280, y - 8, 'Hakkımda · git log', palette, description);
  heading(card, palette, 'hakkımda', 'git log --graph', 1280, source.some(({ message }) => !message?.trim()) ? 'Doldurulacak alanlar' : '');
  card.group('draw', 100, () => card.rect(55, rows[0].baseline, 3, rows.at(-1).baseline - rows[0].baseline, palette.accent, 1));
  rows.forEach(({ message, date, lines, x, baseline }, i) => {
    const hash = createHash('sha256').update(message).digest('hex').slice(0, 7);
    card.group('show', 160 + i * 190, () => {
      card.rect(49, baseline - 9, 15, 15, i ? palette.accent : palette.card, 4, ` stroke="${palette.accent}" stroke-width="3"`);
      card.text(hash, 90, baseline + 4, { size: 19, fill: palette.secondary });
      if (i === 0) card.text('(HEAD → main)', 190, baseline + 4, { size: 19, fill: palette.accent });
      lines.forEach((line, j) => card.text(line, x, baseline + 4 + j * 26, { size: 19 }));
      if (date) card.text(shorten(date, 18), 1230, baseline + 4, { size: 17, fill: palette.secondary, anchor: 'end' });
    });
  });
  return card;
}

export function stack(config, palette) {
  const tools = (config.stack.length ? config.stack : exampleStack).slice(0, 16)
    .map((tool) => typeof tool === 'string' ? { name: tool, level: null } : tool);
  const hasLevels = tools.some(({ level }) => level != null);
  const tileHeight = hasLevels ? 141 : 113;
  const rowPitch = tileHeight + 11;
  const height = Math.ceil(tools.length / 8) * rowPitch + 95;
  const detail = tools.map(({ name, level }) => level == null ? name : `${name} %${level}`).join(', ');
  const card = createCard(1280, height, 'Teknolojiler', palette, `${config.stack.length ? '' : 'Örnek liste: '}${detail}`);
  heading(card, palette, 'teknolojiler', `${tools.length} araç`, 1280, config.stack.length ? '' : 'Örnek liste');
  tools.forEach(({ name, level }, i) => {
    if (level != null && (!Number.isFinite(level) || level < 0 || level > 100)) {
      throw new Error(`${name} seviyesi 0–100 arasında bir sayı olmalı.`);
    }
    const x = 40 + (i % 8) * 151;
    const y = 76 + Math.floor(i / 8) * rowPitch;
    card.group('flip', 120 + i * 78, () => {
      card.rect(x, y, 143, tileHeight, palette.surface, 13, ` stroke="${palette.border}"`);
      card.rect(x + 14, y + 14, 49, 49, palette.squares[0], 11);
      drawIcon(card, name, x + 25, y + 25, 27, palette);
      card.text(shorten(name, 13), x + 14, y + 91, { size: 17 });
      if (level == null) return;
      card.rect(x + 72, y + 25, 57, 27, palette.squares[0], 7);
      card.text(`%${level}`, x + 100.5, y + 44, { size: 17, anchor: 'middle', fill: palette.accent });
      for (let step = 0; step < 10; step += 1) {
        const left = x + 14 + step * 12;
        card.rect(left, y + 112, 7, 7, palette.border, 1);
        const fill = Math.min(1, (level - step * 10) / 10);
        if (fill > 0) card.rect(left, y + 112, 7 * fill, 7, palette.accent, 1);
      }
    });
  });
  return card;
}

const sampleFlag = (activity) => activity.sample ? 'Sample data' : '';

export function stats(activity, palette) {
  const metrics = [
    ['Commit', activity.stats.commits], ['PR', activity.stats.prs], ['Issue', activity.stats.issues],
    ['Yıldız', activity.stats.stars], ['Repo', activity.stats.repos],
  ];
  const card = createCard(630, 360, 'GitHub istatistikleri', palette, `${sampleFlag(activity)} ${metrics.map(([name, n]) => `${name}: ${n}`).join(', ')}, Takipçi: ${activity.stats.followers}`);
  heading(card, palette, 'istatistikler', '', 630, sampleFlag(activity));
  const max = Math.max(...metrics.map(([, count]) => count), 1);
  metrics.forEach(([label, count], i) => {
    const x = 43 + i * 113;
    const blocks = count ? Math.max(1, Math.round(10 * Math.log1p(count) / Math.log1p(max))) : 0;
    for (let block = 0; block < 10; block += 1) {
      const y = 249 - block * 16;
      card.rect(x, y, 91, 12, palette.squares[0]);
      if (block < blocks) card.group('drop', 70 + i * 106 + block * 63, () => card.rect(x, y, 91, 12, palette.squares[2 + Math.min(2, Math.floor(block / 3))]));
    }
    card.text(compact.format(count), x + 45.5, 255 - blocks * 16, { size: 19, anchor: 'middle' });
    card.text(label, x + 45.5, 291, { size: 18, fill: palette.secondary, anchor: 'middle' });
  });
  card.text(`Takipçi ${counts.format(activity.stats.followers)}`, 43, 331, { size: 16, fill: palette.secondary });
  card.text('Commit, PR, issue · son 12 ay', 587, 331, { size: 15, fill: palette.secondary, anchor: 'end' });
  return card;
}

export function languages(activity, palette) {
  const shares = languagePercentages(activity.languages);
  const colors = palette.languages;
  const card = createCard(630, 360, 'Programlama dilleri', palette, `${sampleFlag(activity)} ${shares.map(({ name, percent }) => `${name}: %${percent}`).join(', ')}`);
  heading(card, palette, 'diller', 'kod dağılımı', 630, sampleFlag(activity));
  const squares = shares.flatMap(({ percent }, i) => Array.from({ length: percent }, () => colors[i]));
  for (let i = 0; i < 100; i += 1) {
    const x = 41 + (i % 10) * 24;
    const y = 80 + Math.floor(i / 10) * 24;
    card.rect(x, y, 20, 20, palette.squares[0]);
    if (squares[i]) card.group('pop', 120 + 10 * i, () => card.rect(x, y, 20, 20, squares[i]));
  }
  shares.forEach(({ name, percent }, i) => {
    const y = 101 + i * 35;
    card.rect(320, y - 13, 14, 14, colors[i]);
    card.text(shorten(name, 17), 345, y, { size: 22 });
    card.text(`%${percent}`, 587, y, { size: 20, fill: palette.secondary, anchor: 'end' });
  });
  if (!shares.length) card.text('Dil verisi yok', 320, 105, { size: 22, fill: palette.secondary });
  card.text('Her kare %1', 320, 329, { size: 16, fill: palette.secondary });
  return card;
}

export function streak(activity, palette) {
  const { weeks, totalContributions } = activity.calendar;
  const { current, longest } = streaks(weeks);
  const dateRange = (days) => {
    if (!days.length) return '—';
    const first = periodDate.format(new Date(days[0].date));
    const last = periodDate.format(new Date(days.at(-1).date));
    return first === last ? first : `${first} – ${last}`;
  };
  const summary = [
    ['Toplam katkı', counts.format(totalContributions), dateRange(weeks.flatMap((week) => week.contributionDays))],
    ['Güncel seri', `${current.length} gün`, dateRange(current)],
    ['En uzun seri', `${longest.length} gün`, dateRange(longest)],
  ];
  const card = createCard(1280, 331, 'Katkı takvimi ve seriler', palette, `${sampleFlag(activity)} ${summary.map(([key, value, dates]) => `${key}: ${value} (${dates})`).join(', ')}`);
  heading(card, palette, 'katkı takvimi', 'son 12 ay', 1280, sampleFlag(activity));
  const levels = ['NONE', 'FIRST_QUARTILE', 'SECOND_QUARTILE', 'THIRD_QUARTILE', 'FOURTH_QUARTILE'];
  const highlights = new Map(longest.map(({ date }, i) => [date, i]));
  const pitch = Math.min(15.5, 837 / Math.max(1, weeks.length));
  let lastLabel = -8;
  const glowDelay = 650 + Math.min(12, 1000 / longest.length);
  weeks.forEach(({ contributionDays }, column) => {
    const x = (63 + column * pitch).toFixed(1);
    const first = contributionDays[0];
    if (first && column - lastLabel >= 2 && (column === 0 || Number(first.date.slice(-2)) <= 7) && column < weeks.length - 1) {
      card.text(axisMonth.format(new Date(first.date)), x, 88, { size: 14, fill: palette.secondary });
      lastLabel = column;
    }
    contributionDays.forEach(({ date, weekday, contributionLevel }) => {
      const y = 105 + weekday * 20;
      const level = typeof contributionLevel === 'number' ? contributionLevel : Math.max(0, levels.indexOf(contributionLevel));
      card.rect(x, y, 12, 15, palette.squares[0], 2);
      if (level) card.group('pop', 75 + 9 * column + 12 * weekday, () => card.rect(x, y, 12, 15, palette.squares[level], 2));
      if (highlights.has(date)) card.group('show', glowDelay + 975 * highlights.get(date) / longest.length, () => {
        card.rect(x, y, 12, 15, palette.squares[4], 2, ` stroke="${palette.accent}" stroke-width="1.5"`);
      });
    });
  });
  for (const [day, label] of [[1, 'Pt'], [3, 'Ça'], [5, 'Cu']]) card.text(label, 36, 116 + day * 20, { size: 13, fill: palette.secondary });
  card.rect(929, 84, 1, 207, palette.border, 0);
  summary.forEach(([label, value, dates], i) => {
    const y = 103 + i * 69;
    card.text(label, 969, y, { size: 17, fill: palette.secondary });
    card.text(value, 969, y + 26, { size: 23, fill: i === 2 ? palette.accent : palette.text });
    card.text(dates, 1230, y + 24, { size: 15, fill: palette.secondary, anchor: 'end' });
  });
  card.text('Az', 63, 278, { size: 15, fill: palette.secondary });
  palette.squares.forEach((color, i) => card.rect(96 + 20 * i, 267, 14, 14, color, 2));
  card.text('Çok', 203, 278, { size: 15, fill: palette.secondary });
  return card;
}

export function projectHeading(palette, count) {
  const card = createCard(1280, 80, 'Projeler', palette);
  heading(card, palette, 'projeler', 'git remote -v', 1280, count === 4 ? '' : `${count}/4 bağlantı hazır`);
  return card;
}

export function project(item, i, palette) {
  const name = item.name || `Proje ${String(i + 1).padStart(2, '0')}`;
  const description = item.description || 'Repo bağlantısı ve açıklaması eklenecek.';
  const card = createCard(630, 207, name, palette, `${description}${item.language ? ` · ${item.language}` : ''}${item.tags.length ? ` · ${item.tags.join(', ')}` : ''}`);
  card.rect(35, 33, 15, 15, palette.accent, 3);
  card.text(shorten(name, 33), 67, 48, { size: 25 });
  if (item.url) card.text('↗', 593, 48, { size: 24, fill: palette.accent, anchor: 'end' });
  wrapWithPosition(card, description, 36, 92, 46, 2, { size: 20, fill: palette.secondary });
  const y = 161;
  const language = shorten(item.language || 'Dil eklenecek', 16);
  card.group('show', 190, () => {
    card.rect(37, y - 8, 12, 12, palette.accent, 6);
    card.text(language, 57, y + 3, { size: 17 });
    let x = 74 + chars(language).length * 11;
    item.tags.slice(0, 3).forEach((tag) => {
      const label = shorten(tag, 9);
      const width = chars(label).length * 9.6 + 20;
      card.rect(x, y - 17, width, 27, palette.squares[0], 7);
      card.text(label, x + 10, y + 2, { size: 16, fill: palette.secondary });
      x += width + 8;
    });
  });
  return card;
}

export function link(name, href, palette) {
  const card = createCard(290, 78, `${name}${href ? '' : ' · bağlantı eklenecek'}`, palette);
  card.group('flip', 70, () => {
    card.rect(15, 15, 48, 48, palette.squares[0], 12);
    drawIcon(card, name, 26, 26, 26, palette);
    card.text(name, 77, 47, { size: 22, fill: href ? palette.text : palette.secondary });
    card.text(href ? '↗' : '·', 261, 47, { anchor: 'end', size: 23, fill: palette.accent });
  });
  return card;
}

export function footer(palette) {
  const card = createCard(1280, 129, 'git push origin main · Everything up-to-date', palette);
  card.text('$', 42, 47, { size: 23, fill: palette.accent });
  card.text('git push origin main', 70, 47, { size: 23 });
  for (let i = 0; i < 31; i += 1) {
    const x = 44 + i * 23;
    card.rect(x, 72, 17, 17, palette.squares[0]);
    card.group('pop', 60 + i * 41, () => card.rect(x, 72, 17, 17, palette.squares[2 + i % 3]));
  }
  card.group('show', 1350, () => card.text('Everything up-to-date', 1235, 87, { size: 21, anchor: 'end', fill: palette.accent }));
  return card;
}

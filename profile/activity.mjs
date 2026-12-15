import { mix } from './graphics.mjs';

const dayMs = 86_400_000;

export function sampleActivity() {
  const weeks = [];
  const start = Date.UTC(2025, 0, 5);
  for (let index = 0; index < 365; index += 1) {
    const date = new Date(start + index * dayMs).toISOString().slice(0, 10);
    const column = Math.floor(index / 7);
    const weekday = index % 7;
    const roll = mix(column, weekday);
    const activeRun = (index >= 186 && index <= 207) || index >= 358;
    const level = activeRun || roll > (weekday === 0 || weekday === 6 ? 72 : 46) ? 1 + roll % 4 : 0;
    (weeks[column] ??= { contributionDays: [] }).contributionDays.push({
      date, weekday, contributionCount: level * 2, contributionLevel: level,
    });
  }
  return {
    sample: true,
    stats: { commits: 764, prs: 62, issues: 27, stars: 154, repos: 18, followers: 54 },
    calendar: { weeks, totalContributions: weeks.flatMap((week) => week.contributionDays).reduce((sum, day) => sum + day.contributionCount, 0) },
    languages: [
      { name: 'JavaScript', size: 36 }, { name: 'CSS', size: 23 }, { name: 'HTML', size: 18 },
      { name: 'PHP', size: 14 }, { name: 'C#', size: 7 }, { name: 'Diğer', size: 2 },
    ],
  };
}

export function streaks(weeks) {
  const days = weeks.flatMap((week) => week.contributionDays);
  let longest = [];
  let consecutive = [];
  let previous;
  for (const day of days) {
    const date = Date.parse(day.date);
    if (date - previous !== dayMs) consecutive = [];
    if (day.contributionCount > 0) {
      consecutive.push(day);
      if (consecutive.length > longest.length) longest = [...consecutive];
    } else if (day !== days.at(-1)) {
      consecutive = [];
    }
    previous = date;
  }
  return { longest, current: consecutive };
}

export function languagePercentages(languages) {
  const sorted = languages.filter(({ size }) => size > 0).toSorted((a, b) => b.size - a.size);
  const groups = sorted.slice(0, 5);
  if (sorted.length > 5) groups.push({ name: 'Diğer', size: sorted.slice(5).reduce((sum, item) => sum + item.size, 0) });
  const total = groups.reduce((sum, { size }) => sum + size, 0);
  const shares = groups.map((item) => {
    const exact = 100 * item.size / total;
    return { name: item.name, percent: Math.floor(exact), remainder: exact % 1 };
  });
  const remainder = 100 - shares.reduce((sum, { percent }) => sum + percent, 0);
  shares.toSorted((a, b) => b.remainder - a.remainder).slice(0, remainder).forEach((share) => share.percent += 1);
  return shares;
}

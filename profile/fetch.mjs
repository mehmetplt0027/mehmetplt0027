import { mkdir, readFile, rename, writeFile } from 'node:fs/promises';

const token = process.env.GITHUB_TOKEN;
if (!token) {
  console.log('GITHUB_TOKEN bulunamadı. Mevcut veri korunacak, veri yoksa örnek kartlar kullanılacak.');
  process.exit(0);
}

const { username } = JSON.parse(await readFile(new URL('config.json', import.meta.url), 'utf8'));
const dataDir = new URL('data/', import.meta.url);

async function graphql(query, variables) {
  const response = await fetch('https://api.github.com/graphql', {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      'User-Agent': 'contribution-profile',
    },
    body: JSON.stringify({ query, variables }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`GitHub GraphQL HTTP ${response.status}`);
  const { data, errors } = await response.json();
  if (errors?.length) throw new Error(errors.map(({ message }) => message).join('\n'));
  return data;
}

const fields = `edges { size node { name color } } pageInfo { hasNextPage endCursor }`;
const statsQuery = `query Profile($login: String!) {
  repositoryOwner(login: $login) {
    __typename
    ... on User {
      login
      followers { totalCount }
      contributionsCollection {
        totalCommitContributions
        totalPullRequestContributions
        totalIssueContributions
        contributionCalendar {
          totalContributions
          weeks { contributionDays { date weekday contributionCount contributionLevel } }
        }
      }
    }
  }
}`;
const reposQuery = `query Repositories($login: String!, $cursor: String) {
  user(login: $login) {
    repositories(first: 50, after: $cursor, ownerAffiliations: [OWNER], privacy: PUBLIC) {
      nodes { id stargazerCount isFork languages(first: 100) { ${fields} } }
      pageInfo { hasNextPage endCursor }
    }
  }
}`;
const languagesQuery = `query RepositoryLanguages($id: ID!, $cursor: String!) {
  node(id: $id) {
    ... on Repository { languages(first: 100, after: $cursor) { ${fields} } }
  }
}`;

const { repositoryOwner: user } = await graphql(statsQuery, { login: username });
if (user?.__typename !== 'User') {
  throw new Error(`profile/config.json içindeki "${username}" bir kişisel GitHub hesabı olarak doğrulanamadı.`);
}

const languages = new Map();
let repos = 0;
let stars = 0;
let cursor = null;
do {
  const { user: { repositories } } = await graphql(reposQuery, { login: user.login, cursor });
  for (const repo of repositories.nodes) {
    repos += 1;
    stars += repo.stargazerCount;
    if (repo.isFork) continue;
    let page = repo.languages;
    while (page) {
      for (const { size, node } of page.edges) {
        const previous = languages.get(node.name)?.size ?? 0;
        languages.set(node.name, { name: node.name, color: node.color, size: previous + size });
      }
      if (!page.pageInfo.hasNextPage) break;
      const response = await graphql(languagesQuery, { id: repo.id, cursor: page.pageInfo.endCursor });
      page = response.node.languages;
    }
  }
  cursor = repositories.pageInfo.hasNextPage ? repositories.pageInfo.endCursor : null;
} while (cursor);

const activity = user.contributionsCollection;
const data = {
  login: user.login,
  stats: {
    commits: activity.totalCommitContributions,
    prs: activity.totalPullRequestContributions,
    issues: activity.totalIssueContributions,
    stars,
    repos,
    followers: user.followers.totalCount,
  },
  calendar: activity.contributionCalendar,
  languages: [...languages.values()].sort((a, b) => b.size - a.size || a.name.localeCompare(b.name, 'en')),
};

await mkdir(dataDir, { recursive: true });
const temporary = new URL(`github.${process.pid}.tmp`, dataDir);
await writeFile(temporary, `${JSON.stringify(data, null, 2)}\n`);
await rename(temporary, new URL('github.json', dataDir));
console.log(`GitHub verisi güncellendi: ${user.login}`);

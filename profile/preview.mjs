import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const modePattern = /media="\(prefers-color-scheme: light\)"/g;

function preview(readme, mode) {
  const article = (theme) => `<article class="${theme}" aria-label="${theme === 'light' ? 'Açık tema' : 'Koyu tema'}">
    ${readme.replace(modePattern, theme === 'light' ? 'media="all"' : 'media="not all"')}
  </article>`;
  const chosen = (theme) => mode === theme ? ' aria-current="page"' : '';
  return `<!doctype html>
<html lang="tr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>Mehmet · Profil README önizlemesi</title>
<style>
:root{color-scheme:dark;font:16px/1.5 system-ui,sans-serif;background:#0d1117;color:#e6edf3}
body{margin:0;padding:20px 12px 36px}
main{max-width:896px;margin:auto}
nav{display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center;margin:0 0 16px}
nav strong{margin-right:auto}nav a{color:#e6edf3;text-underline-offset:.27em}
nav a[aria-current]{color:#ff888b;text-decoration-thickness:2px}
article{box-sizing:border-box;min-width:0;padding:24px;border:1px solid #30363d;border-radius:8px;margin-bottom:24px;background:#0d1117}
article.light{color-scheme:light;background:#fff;border-color:#d1d9e0}
article.dark{color-scheme:dark}
p{margin:0 0 8px;line-height:1.15}p:last-child{margin:0}
img{max-width:100%;vertical-align:middle;height:auto}
@media(max-width:550px){article{padding:10px}body{padding:12px 6px}}
</style></head>
<body><main><nav aria-label="Tema"><strong>Profil README</strong><a href="/?theme=dark"${chosen('dark')}>Koyu</a><a href="/?theme=light"${chosen('light')}>Açık</a><a href="/"${chosen('both')}>İkisi</a></nav>
${mode === 'both' ? article('dark') + article('light') : article(mode)}
</main></body></html>`;
}

const server = createServer(async (request, response) => {
  try {
    const url = new URL(request.url, 'http://127.0.0.1');
    if (url.pathname === '/') {
      const requested = url.searchParams.get('theme');
      const mode = ['dark', 'light'].includes(requested) ? requested : 'both';
      const readme = await readFile(new URL('README.md', root), 'utf8');
      response.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' });
      response.end(preview(readme, mode));
    } else if (/^\/profile\/cards\/[a-z0-9-]+\.svg$/.test(url.pathname)) {
      const svg = await readFile(new URL(url.pathname.slice(1), root));
      response.writeHead(200, { 'Content-Type': 'image/svg+xml', 'Cache-Control': 'no-store' });
      response.end(svg);
    } else {
      response.writeHead(404).end();
    }
  } catch (error) {
    response.writeHead(error.code === 'ENOENT' ? 404 : 500).end('Önizleme dosyası okunamadı.');
  }
});

const port = Number(process.env.PROFILE_PREVIEW_PORT || 4173);
server.listen(port, '127.0.0.1', () => console.log(`Önizleme: http://127.0.0.1:${port}/`));

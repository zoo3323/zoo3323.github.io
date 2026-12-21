// 블로그 로그인과 글 저장. 비밀번호를 확인하고, 글쓴이 대신 GitHub 저장소의 글 파일을 고친다.
// 비밀 값(BLOG_PASSWORD, GITHUB_TOKEN, SESSION_KEY)은 Cloudflare 에만 있다. 넣는 법은 server/setup.sh.
const SITE = 'https://zoo3323.github.io';
const REPO = 'https://api.github.com/repos/zoo3323/zoo3323.github.io';
const WRITER = { name: 'zoo3323', email: '95582592+zoo3323@users.noreply.github.com' };
const POST = /^content\/posts\/[a-z0-9][a-z0-9-]*\/index\.md$/;
const DAY = 86400000, SPAN = 600000, PER_IP = 8, PER_ALL = 60;

const bytes = (text) => new TextEncoder().encode(text);
const hex = (buffer) => [...new Uint8Array(buffer)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function sign(env, text) {
  const key = await crypto.subtle.importKey('raw', bytes(`${env.SESSION_KEY}\n${env.BLOG_PASSWORD}`), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  return hex(await crypto.subtle.sign('HMAC', key, bytes(text)));
}
// 두 값을 서명해서 견주므로, 걸린 시간으로 글자를 알아낼 수 없다.
const same = async (env, a, b) => await sign(env, `same:${a}`) === await sign(env, `same:${b}`);

const reply = (status, data) => Response.json(data, { status, headers: { 'Cache-Control': 'no-store', 'Access-Control-Allow-Origin': SITE, Vary: 'Origin' } });

async function login(request, env) {
  const { password } = await request.json().catch(() => ({}));
  const now = Date.now(), span = Math.floor(now / SPAN);
  const mine = await sign(env, `ip:${request.headers.get('CF-Connecting-IP') || ''}`);
  const add = env.DB.prepare('INSERT INTO tries (who, span, n) VALUES (?, ?, 1) ON CONFLICT (who, span) DO UPDATE SET n = n + 1 RETURNING n');
  const [, ip, all] = await env.DB.batch([env.DB.prepare('DELETE FROM tries WHERE span < ?').bind(span), add.bind(mine, span), add.bind('all', span)]);
  if (ip.results[0].n > PER_IP || all.results[0].n > PER_ALL) return reply(429, { error: 'many' });
  if (typeof password !== 'string' || !await same(env, password, env.BLOG_PASSWORD)) return reply(401, { error: 'password' });
  await env.DB.prepare('DELETE FROM tries WHERE who = ?').bind(mine).run();
  const until = now + 30 * DAY;
  return reply(200, { token: `${until}.${await sign(env, `session:${until}`)}`, until });
}
async function signedIn(request, env) {
  const [, until, mark] = /^Bearer (\d{13})\.([0-9a-f]{64})$/.exec(request.headers.get('Authorization') || '') || [];
  return !!until && +until > Date.now() && same(env, mark, await sign(env, `session:${until}`));
}

async function github(env, path, options = {}) {
  const response = await fetch(REPO + path, { ...options, headers: { Accept: 'application/vnd.github+json', 'X-GitHub-Api-Version': '2022-11-28', 'User-Agent': 'joo-study', Authorization: `Bearer ${env.GITHUB_TOKEN}` } });
  if (response.ok) return response.json();
  throw { 401: 'token', 403: 'denied', 404: 'denied', 409: 'conflict', 422: 'conflict' }[response.status] || 'github';
}
const encode = (text) => { let out = ''; for (const byte of bytes(text)) out += String.fromCharCode(byte); return btoa(out); };
const decode = (text) => new TextDecoder().decode(Uint8Array.from(atob(text.replace(/\s/g, '')), (c) => c.charCodeAt(0)));

async function read(url, env) {
  const path = url.searchParams.get('path') || '';
  if (!POST.test(path)) return reply(400, { error: 'path' });
  const file = await github(env, `/contents/${path}?ref=main&t=${Date.now()}`);
  return reply(200, { text: decode(file.content), sha: file.sha });
}
async function write(request, env) {
  const { path, text, sha, message } = await request.json().catch(() => ({}));
  if (!POST.test(path || '') || !/^[0-9a-f]{40}$/.test(sha || '') || typeof text !== 'string' || !text.startsWith('---\n') || text.length > 500000) return reply(400, { error: 'path' });
  const done = await github(env, `/contents/${path}`, { method: 'PUT', body: JSON.stringify({ message: String(message || '글 수정').replace(/\s+/g, ' ').slice(0, 120), content: encode(text), sha, branch: 'main', author: WRITER, committer: WRITER }) });
  return reply(200, { sha: done.content.sha, commit: done.commit.sha });
}

export async function onRequest({ request, env }) {
  if (request.headers.get('Origin') !== SITE) return new Response('', { status: 403 });
  if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: { 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Methods': 'GET, POST, PUT', 'Access-Control-Allow-Headers': 'Authorization, Content-Type', 'Access-Control-Max-Age': '86400', Vary: 'Origin' } });
  if (!env.BLOG_PASSWORD || !env.GITHUB_TOKEN || !env.SESSION_KEY) return reply(503, { error: 'setup' });
  const url = new URL(request.url), route = `${request.method} ${url.pathname}`;
  try {
    if (route === 'POST /api/login') return await login(request, env);
    if (!await signedIn(request, env)) return reply(401, { error: 'session' });
    if (route === 'GET /api/post') return await read(url, env);
    if (route === 'PUT /api/post') return await write(request, env);
    return reply(404, { error: 'route' });
  } catch (error) {
    return reply(error === 'conflict' ? 409 : 502, { error: typeof error === 'string' ? error : 'server' });
  }
}

// 블로그 화면에서 바로 글을 고치는 편집기. 글쓴이가 「글 고치기」를 누를 때만 내려받는다.
// 원고(index.md)의 문단과 화면의 문단이 하나씩 대응하므로, 누른 문단의 원고만 그 자리에서 고친다.
// 로그인과 저장은 server/ 의 Cloudflare 서버가 맡는다. 이 브라우저에는 30일짜리 로그인 표시만 남는다.
const SESSION = 'joo-study:session';
let cfg, prose, bar, status, actions;
let source, sha, front, lead, blocks, title, opened, whole;

const wait = (ms) => new Promise((done) => setTimeout(done, ms));
const make = (tag, props = {}, ...kids) => { const el = Object.assign(document.createElement(tag), props); el.append(...kids); return el; };
const button = (text, run, className = '') => make('button', { type: 'button', textContent: text, className: `ed-btn ${className}`, onclick: run });
const digest = async (text) => [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text.trim())))].map((b) => b.toString(16).padStart(2, '0')).join('');

async function server(path, options = {}) {
  let session = '';
  try { session = JSON.parse(localStorage.getItem(SESSION)).token; } catch {}
  const response = await fetch(cfg.api + path, { cache: 'no-store', ...options, headers: { ...(options.body && { 'Content-Type': 'application/json' }), ...(session && { Authorization: `Bearer ${session}` }) } });
  const data = await response.json().catch(() => ({}));
  if (response.ok) return data;
  throw Object.assign(new Error(data.error), { why: data.error });
}
const needCss = (href) => document.querySelector('[data-editor-css]') ? null : new Promise((done) => { const css = make('link', { rel: 'stylesheet', href, onload: done, onerror: done }); css.dataset.editorCss = ''; document.head.append(css); });

/* 로그인. 성공하면 true 를 돌려준다. */
const REASONS = { password: '비밀번호가 맞지 않습니다.', many: '여러 번 틀려서 잠시 막았습니다. 10분 뒤에 다시 시도하세요.', setup: '아직 비밀번호를 정하지 않았습니다. server/setup.sh 를 먼저 실행하세요.' };
export async function login(data, message = '') {
  cfg = data; await needCss(cfg.css);
  return new Promise((done) => {
    const error = make('p', { className: 'ed-error', textContent: message, role: 'alert' });
    const field = make('input', { type: 'password', name: 'password', autocomplete: 'current-password', required: true });
    const submit = make('button', { type: 'submit', className: 'ed-btn ed-btn--main', textContent: '로그인' });
    const form = make('form', { method: 'post' }, make('h2', { textContent: '로그인' }),
      make('input', { type: 'text', name: 'username', autocomplete: 'username', value: 'joo-study', hidden: true }),
      make('label', {}, '비밀번호', field), error, make('div', { className: 'ed-row' }, button('취소', () => dialog.close()), submit));
    const dialog = make('dialog', { className: 'ed-login' }, form);
    let ok = false;
    form.onsubmit = async (event) => {
      event.preventDefault(); submit.disabled = true; error.textContent = '';
      try { localStorage.setItem(SESSION, JSON.stringify(await server('/login', { method: 'POST', body: JSON.stringify({ password: field.value }) }))); ok = true; dialog.close(); }
      catch (e) { error.textContent = REASONS[e.why] || '서버에 연결하지 못했습니다. 잠시 뒤 다시 시도하세요.'; submit.disabled = false; field.select(); }
    };
    dialog.onclose = () => { dialog.remove(); done(ok); };
    document.body.append(dialog); dialog.showModal(); field.focus();
  });
}

/* 원고를 문단으로 나눈다. 고치지 않은 문단은 글자 하나 바뀌지 않게 원래 위치로 잘라 둔다. */
const isList = (text) => /^\s{0,3}([-*+]|\d+[.)])\s/.test(text);
function split(text) {
  const out = []; let at = 0, start = -1, end = 0, fence = '';
  const close = () => {
    if (start < 0) return;
    const src = text.slice(start, end), last = out.at(-1);
    if (last && isList(last.src) && (isList(src) || /^\s{2,}\S/.test(src))) { last.end = end; last.src = text.slice(last.start, end); }
    else out.push({ src, start, end });
    start = -1;
  };
  for (const line of text.split('\n')) {
    const s = line.trim();
    if (!s && !fence) close();
    else {
      if (start < 0) start = at;
      end = at + line.length;
      if (fence) { if (s.startsWith(fence) || (fence === '$$' && s.endsWith('$$'))) fence = ''; }
      else if (/^(```|~~~)/.test(s)) fence = s.slice(0, 3);
      else if (s.startsWith('$$') && !(s.length > 3 && s.endsWith('$$'))) fence = '$$';
    }
    at += line.length + 1;
  }
  close();
  return out;
}
const kindOf = (src) => /^#{1,6}\s/.test(src) ? 'heading' : isList(src) ? 'list' : /^(```|~~~|\||\$\$|\\\[|\{\{|!\[|>|\[\^|<|---)/.test(src) ? 'raw' : 'text';
const matches = (src, el) => ({ heading: /^H[1-6]$/, list: /^[UO]L$/, text: /^P$/, raw: /^(?!P$|H[1-6]$|[UO]L$)/ })[kindOf(src)].test(el.tagName);

/* 저장하기 전 미리 보기. 이미 화면에 있는 수식은 그대로 다시 쓴다. */
const mathKey = (tex) => tex.replace(/\s+/g, '');
const maths = new Map();
function inline(text, into) {
  const rule = /`([^`]+)`|\$([^$\n]+)\$|\*\*(.+?)\*\*|\*([^*\n]+)\*|\[([^\]]+)\]\(([^)\s]+)\)/g; let at = 0;
  for (const m of text.matchAll(rule)) {
    into.append(text.slice(at, m.index)); at = m.index + m[0].length;
    if (m[1]) into.append(make('code', { textContent: m[1] }));
    else if (m[2]) into.append(maths.get(mathKey(m[2]))?.cloneNode(true) || make('code', { textContent: m[2] }));
    else if (m[3]) into.append(inline(m[3], make('strong')));
    else if (m[4]) into.append(inline(m[4], make('em')));
    else into.append(make('a', { href: m[6], textContent: m[5] }));
  }
  into.append(text.slice(at));
  return into;
}
function preview(src) {
  const view = make('div', { className: 'ed-view' });
  for (const { src: part } of split(src)) {
    const kind = kindOf(part);
    if (kind === 'heading') { const [, marks, text] = part.match(/^(#+)\s+([\s\S]*)$/); view.append(inline(text, make(`h${marks.length}`))); }
    else if (kind === 'list') {
      const list = make(/^\s*\d/.test(part) ? 'ol' : 'ul');
      part.split(/\n+(?=\s*(?:[-*+]|\d+[.)])\s)/).forEach((item) => list.append(inline(item.replace(/^\s*([-*+]|\d+[.)])\s+/, ''), make('li'))));
      view.append(list);
    } else if (kind === 'text') view.append(inline(part.replace(/\s*\n\s*/g, ' '), make('p')));
    else {
      const math = /^\$\$([\s\S]*?)\$\$$/.exec(part), known = math && maths.get(mathKey(math[1]));
      view.append(known ? known.cloneNode(true) : make('pre', { className: 'ed-raw', textContent: part }));
    }
  }
  return view;
}

/* 문단 하나 고치기 */
const changed = (b) => b.removed || b.src !== b.original;
const dirty = () => (whole ? whole.value !== whole.dataset.original : [title, ...blocks].some(changed)) || !!opened && opened.area.value !== opened.block.src;
function count() {
  const n = whole ? +dirty() : [title, ...blocks].filter(changed).length + (opened && opened.area.value !== opened.block.src && !changed(opened.block) ? 1 : 0);
  say(n ? (whole ? '고친 내용이 있습니다' : `고친 곳 ${n}곳`) : whole ? '원고 전체를 고칠 수 있습니다' : '고칠 문단을 누르세요', [button('그만두기', quit), Object.assign(button('저장', save, 'ed-btn--main'), { disabled: !n })]);
}
function grow(area) { area.style.height = 'auto'; area.style.height = `${area.scrollHeight}px`; }

function show(block) {
  block.view?.remove(); block.view = null;
  const same = block.src === block.original;
  block.el.hidden = !same && !block.removed;
  block.el.classList.toggle('ed-removed', !!block.removed);
  if (!same && !block.removed) { block.view = block === title ? make('h1', { className: 'post__title', textContent: block.src }) : preview(block.src); ready(block.view); block.el.after(block.view); }
}
function ready(el) { el.classList.add('ed-block'); el.tabIndex = 0; }

function apply() {
  if (!opened) return;
  const { block, area, box } = opened; opened = null;
  const text = block === title ? area.value.replace(/\s+/g, ' ').trim() || block.original : area.value.replace(/^(\s*\n)+|\s+$/g, '');
  box.remove();
  if (!text) { if (block.added) blocks.splice(blocks.indexOf(block), 1), block.el.remove(); else { block.src = block.original; block.removed = true; show(block); } }
  else { block.src = text; show(block); }
  count();
}
function cancel() {
  const { block, box } = opened; opened = null; box.remove();
  if (block.added && !block.src) { blocks.splice(blocks.indexOf(block), 1); block.el.remove(); } else show(block);
  count();
}
function addAfter(block) {
  apply();
  const at = blocks.indexOf(block), el = make('div', { hidden: true });
  (at < 0 ? block.el : block.view || block.el).after(el);
  const added = { src: '', original: '', added: true, el };
  blocks.splice(at + 1, 0, added); open(added);
}
function open(block) {
  if (opened?.block === block) return;
  apply();
  if (block.removed) { block.removed = false; show(block); count(); return; }
  const shown = block.view || block.el, kind = block === title ? 'title' : kindOf(block.src || '글');
  const area = make('textarea', { className: `ed-area ed-area--${kind}`, value: block.src, spellcheck: false, rows: 1, placeholder: '여기에 글을 씁니다. 빈 줄을 넣으면 문단이 나뉩니다.' });
  area.setAttribute('aria-label', block === title ? '제목' : '문단 원고');
  if (kind === 'heading') { const s = getComputedStyle(shown); Object.assign(area.style, { font: s.font, letterSpacing: s.letterSpacing }); }
  const row = make('div', { className: 'ed-row' });
  if (block !== title) row.append(button('아래에 문단 추가', () => addAfter(block)), button('지우기', () => { area.value = ''; apply(); }));
  row.append(make('span', { className: 'ed-gap' }), button('취소', cancel), button('확인', apply, 'ed-btn--main'));
  const box = make('div', { className: 'ed-box' }, area, row);
  shown.after(box); block.view?.remove(); block.view = null; block.el.hidden = true;
  opened = { block, area, box };
  area.oninput = () => { grow(area); count(); };
  area.onkeydown = (event) => {
    if (event.isComposing) return;
    if (event.key === 'Escape') { event.preventDefault(); cancel(); }
    if (event.key === 'Enter' && (event.metaKey || event.ctrlKey || block === title)) { event.preventDefault(); apply(); }
  };
  grow(area); area.focus({ preventScroll: true }); area.setSelectionRange(area.value.length, area.value.length);
  box.scrollIntoView({ block: 'nearest' }); count();
}

/* 화면 아래 막대 */
function say(text, buttons = []) {
  if (!bar) {
    status = make('p', { role: 'status' }); actions = make('div', { className: 'ed-row' });
    bar = make('div', { className: 'ed-bar' }, make('div', { className: 'wrap' }, status, actions)); document.body.append(bar);
  }
  if (status.textContent !== text) status.textContent = text;
  actions.replaceChildren(...buttons);
}
const hideBar = () => { bar?.remove(); bar = null; };

function onClick(event) {
  if (!blocks || event.target.closest('.ed-box, .ed-bar')) return;
  const target = [title, ...blocks].find((b) => b.el.contains(event.target) || b.view?.contains(event.target));
  if (target) { event.preventDefault(); event.stopPropagation(); open(target); }
  else if (opened && !event.target.closest('dialog, .top')) apply();
}
function onKey(event) {
  if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 's') { event.preventDefault(); if (dirty()) save(); return; }
  if (event.key !== 'Enter' || !event.target.classList?.contains('ed-block')) return;
  const target = [title, ...blocks].find((b) => b.el === event.target || b.view === event.target);
  if (target) { event.preventDefault(); open(target); }
}
const onLeave = (event) => { if (dirty()) event.preventDefault(); };

/* 시작과 끝 */
function parse(text) {
  source = text; front = (text.match(/^---\n[\s\S]*?\n---\n/) || [''])[0];
  return text.slice(front.length);
}
function enter(body, full) {
  const h1 = document.getElementById('post-title');
  title = { el: h1, src: h1.textContent.trim(), original: h1.textContent.trim() };
  prose.querySelectorAll('.katex-display, .katex').forEach((el) => { const tex = el.querySelector('annotation[encoding="application/x-tex"]'); if (tex && !maths.has(mathKey(tex.textContent))) maths.set(mathKey(tex.textContent), el); });
  const parts = split(body), kids = [...prose.children];
  blocks = []; whole = null; opened = null;
  if (full || parts.length !== kids.length || !parts.every((p, i) => matches(p.src, kids[i]))) {
    whole = make('textarea', { className: 'ed-area ed-area--whole', value: body.trim(), spellcheck: false });
    whole.dataset.original = whole.value; whole.setAttribute('aria-label', '원고 전체');
    prose.hidden = true; prose.after(whole); whole.oninput = () => { grow(whole); count(); }; grow(whole);
  } else {
    lead = body.slice(0, parts[0]?.start ?? 0);
    blocks = parts.map((p, i) => ({ src: p.src, original: p.src, gap: body.slice(p.end, parts[i + 1]?.start ?? body.length), el: kids[i] }));
    [title, ...blocks].forEach((b) => ready(b.el));
  }
  document.documentElement.classList.add('is-editing');
  document.addEventListener('click', onClick, true); document.addEventListener('keydown', onKey); window.addEventListener('beforeunload', onLeave);
  count();
}
function leave() {
  document.documentElement.classList.remove('is-editing');
  document.removeEventListener('click', onClick, true); document.removeEventListener('keydown', onKey); window.removeEventListener('beforeunload', onLeave);
  document.querySelectorAll('.ed-block').forEach((el) => { el.classList.remove('ed-block'); el.removeAttribute('tabindex'); });
}
function quit() {
  if (dirty() && !confirm('고친 내용을 버릴까요?')) return;
  if (opened) { const { box } = opened; opened = null; box.remove(); }
  [title, ...blocks].forEach((b) => { if (b.added) { b.view?.remove(); b.el.remove(); } else { b.src = b.original; b.removed = false; show(b); } });
  whole?.remove(); prose.hidden = false; leave(); blocks = null; hideBar();
}

function compose() {
  let head = front;
  if (changed(title)) head = head.replace(/^title:.*$/m, () => `title: ${JSON.stringify(title.src)}`);
  if (whole) return `${head}\n${whole.value.trim()}\n`;
  let body = lead; const kept = blocks.filter((b) => !b.removed && b.src);
  kept.forEach((b, i) => { body += b.src + (i === kept.length - 1 ? '\n' : b.gap?.includes('\n\n') ? b.gap : '\n\n'); });
  return head + body;
}
/* 이대로 올리면 블로그를 만들지 못하는 원고를 미리 찾는다. */
function problem(text) {
  for (const line of text.split('\n')) {
    if ((line.match(/\{\{</g) || []).length !== (line.match(/>\}\}/g) || []).length) return '영상·발표자료 줄의 {{< 와 >}} 짝이 맞지 않습니다.';
    if (/\{\{</.test(line) && (line.match(/"/g) || []).length % 2) return '영상·발표자료 줄의 따옴표 짝이 맞지 않습니다.';
  }
  return '';
}
const put = (text, message) => server('/post', { method: 'PUT', body: JSON.stringify({ path: cfg.path, text, sha, message }) });

async function save() {
  apply();
  const text = compose(), before = source, bad = problem(text), retry = [button('그만두기', quit), button('다시 저장', save, 'ed-btn--main')];
  if (text === source) return count();
  if (bad) return say(bad, retry);
  say('저장하는 중입니다');
  let result;
  try { result = await put(text, `글 수정: ${title.src}`); }
  catch (e) {
    if (e.why === 'session') return await login(cfg, '로그인 기한이 지났습니다. 다시 로그인하면 이어서 저장합니다.') ? save() : say('로그인해야 저장할 수 있습니다', retry);
    if (e.why === 'conflict') return say('그사이 다른 곳에서 이 글이 바뀌었습니다. 고친 글을 복사해 두고 새로고침하세요.', retry);
    if (e.why === 'token' || e.why === 'denied') return say('서버의 GitHub 토큰이 만료됐거나 권한이 없습니다. server/setup.sh 를 다시 실행하세요.', retry);
    return say('저장하지 못했습니다. 인터넷 연결을 확인하세요.', retry);
  }
  sha = result.sha; leave(); blocks = null;
  await publish(parse(text), result.commit, before);
}
async function publish(body, commit, before) {
  const want = await digest(body), undo = [button('저장하기 전으로 되돌리기', () => restore(before), 'ed-btn--main')];
  say('저장했습니다. 블로그에 반영하는 중입니다 (1분쯤)');
  for (let i = 1; i <= 60; i++) {
    await wait(5000);
    if (await liveHash() === want) return refresh();
    if (i % 3 === 0 && await failed(commit)) return say('원고에 잘못된 부분이 있어 반영되지 않았습니다. 블로그에는 이전 글이 그대로 있습니다.', undo);
  }
  say('저장은 됐지만 반영이 늦어지고 있습니다. 잠시 뒤 새로고침하세요.', undo);
}
async function restore(text) {
  say('되돌리는 중입니다');
  try { const now = source, result = await put(text, `글 되돌리기: ${title.original}`); sha = result.sha; await publish(parse(text), result.commit, now); }
  catch { say('되돌리지 못했습니다. 인터넷 연결을 확인하세요.', [button('다시 시도', () => restore(text), 'ed-btn--main')]); }
}
async function liveHash() {
  try { return (await (await fetch(`${location.pathname}?t=${Date.now()}`, { cache: 'no-store' })).text()).match(/data-hash="?([0-9a-f]{64})/)?.[1]; } catch { return ''; }
}
async function failed(commit) {
  try { return (await (await fetch(`https://api.github.com/repos/${cfg.repo}/actions/runs?head_sha=${commit}`)).json()).workflow_runs.some((run) => run.conclusion === 'failure'); } catch { return false; }
}
async function refresh() {
  try { await fetch(location.pathname, { cache: 'reload' }); } catch {}
  location.reload();
}

export async function start(data) {
  if (blocks) return;
  cfg = data; prose = document.querySelector('.prose');
  await needCss(cfg.css);
  say('원고를 불러오는 중입니다');
  let file;
  for (;;) {
    try { file = await server(`/post?path=${encodeURIComponent(cfg.path)}`); break; }
    catch (e) {
      if (e.why !== 'session') return say(e.why === 'token' || e.why === 'denied' ? '서버의 GitHub 토큰이 만료됐거나 권한이 없습니다. server/setup.sh 를 다시 실행하세요.' : '원고를 불러오지 못했습니다. 인터넷 연결을 확인하세요.', [button('닫기', hideBar), button('다시 시도', () => start(data), 'ed-btn--main')]);
      if (!await login(cfg, '로그인 기한이 지났습니다.')) return hideBar();
    }
  }
  sha = file.sha;
  const body = parse(file.text), hash = await digest(body);
  if (hash === cfg.hash) return enter(body);
  if (await liveHash() === hash) return refresh();
  enter(body, true);
  status.textContent = '최근에 저장한 내용이 아직 화면에 반영되지 않아 원고 전체를 엽니다';
}

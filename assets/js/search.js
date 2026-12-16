(() => {
  'use strict';
  const me = document.currentScript;
  const form = document.querySelector('[data-search]');
  if (!form || !me) return;
  const input = form.querySelector('input');
  const note = document.querySelector('[data-search-note]');
  const out = document.querySelector('[data-search-results]');
  const hint = document.querySelector('[data-search-hint]');
  const norm = value => String(value ?? '').normalize('NFC').toLowerCase();
  let pending;
  let revision = 0;
  let timer;

  function load() {
    if (!pending) {
      pending = fetch(me.dataset.index).then(response => {
        if (!response.ok) throw new Error('검색 색인 오류');
        return response.json();
      }).then(rows => rows.map(p => {
        const paper = p.paper || {};
        const meta = [...(p.categories || []), ...(p.tags || []), ...(p.series || []), ...(paper.authors || []), paper.venue, paper.year];
        return { ...p, paper, _title: norm([p.title, paper.title].join(' ')), _meta: norm(meta.join(' ')), _all: norm([p.summary, p.content].join(' ')) };
      })).catch(error => { pending = null; throw error; });
    }
    return pending;
  }

  function element(tag, cls, text) {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function highlight(node, value, words) {
    const text = String(value ?? '').normalize('NFC');
    const lower = norm(text);
    const spans = [];
    for (const word of words) {
      let start = 0;
      while ((start = lower.indexOf(word, start)) !== -1) {
        spans.push([start, start + word.length]);
        start += word.length;
      }
    }
    spans.sort((a, b) => a[0] - b[0] || b[1] - a[1]);
    let cursor = 0;
    for (const [start, end] of spans) {
      if (end <= cursor) continue;
      if (start > cursor) node.append(text.slice(cursor, start));
      node.append(element('mark', '', text.slice(Math.max(cursor, start), end)));
      cursor = end;
    }
    node.append(text.slice(cursor));
  }

  function snippet(p, words) {
    if (p.summary && words.some(w => norm(p.summary).includes(w))) return p.summary;
    const text = String(p.content || '').normalize('NFC');
    const lower = norm(text);
    const word = words.find(w => lower.includes(w));
    if (!word) return p.summary || text.slice(0, 110);
    const start = Math.max(0, lower.indexOf(word) - 40);
    return (start ? '…' : '') + text.slice(start, start + 120) + (start + 120 < text.length ? '…' : '');
  }

  function result(p, words) {
    const row = element('li', 'item');
    const title = element('h2', 'item__title');
    const link = element('a');
    const target = new URL(p.url, location.origin);
    if (target.origin !== location.origin) return null;
    link.href = target.href;
    highlight(link, p.title, words);
    title.append(link);
    row.append(title);
    if (p.paper.title) {
      const citation = element('p', 'item__citation');
      const source = [p.paper.venue, p.paper.year].filter(Boolean).join(' ');
      const authors = (p.paper.authors || []).join(', ');
      const fields = [p.paper.title, source];
      if (words.some(w => norm(authors).includes(w))) fields.push(authors);
      highlight(citation, fields.filter(Boolean).join(' · '), words);
      row.append(citation);
    }
    const body = element('p', 'item__sum');
    highlight(body, snippet(p, words), words);
    row.append(body);
    const meta = element('p', 'item__meta');
    for (const category of p.categories || []) meta.append(element('span', '', category));
    meta.append(element('span', '', p.date));
    if (p.minutes) meta.append(element('span', '', `${p.minutes}분`));
    const tags = element('span', 'item__tags');
    for (const tag of p.tags || []) tags.append(element('span', '', `#${tag}`));
    meta.append(tags);
    row.append(meta);
    return row;
  }

  async function run() {
    const token = ++revision;
    const q = input.value.trim();
    const url = new URL(location.href);
    if (q) url.searchParams.set('q', q);
    else url.searchParams.delete('q');
    history.replaceState(null, '', url);
    out.replaceChildren();
    if (hint) hint.hidden = false;
    if (!q) { note.textContent = ''; return; }
    const words = [...new Set(norm(q).split(/\s+/).filter(Boolean))];
    note.textContent = '글을 찾고 있습니다.';
    try {
      const list = await load();
      if (token !== revision || input.value.trim() !== q) return;
      const hits = [];
      for (const p of list) {
        let score = 0;
        for (const word of words) {
          if (p._title.includes(word)) score += 10;
          else if (p._meta.includes(word)) score += 5;
          else if (p._all.includes(word)) score += 1;
          else { score = 0; break; }
        }
        if (score) hits.push([score, p]);
      }
      hits.sort((a, b) => b[0] - a[0]);
      const fragment = document.createDocumentFragment();
      for (const [, p] of hits) {
        const row = result(p, words);
        if (row) fragment.append(row);
      }
      const count = fragment.childElementCount;
      out.replaceChildren(fragment);
      if (hint) hint.hidden = count > 0;
      note.textContent = count ? `‘${q}’ 검색 결과 ${count}편` : `‘${q}’ 검색 결과가 없습니다. 낱말을 줄이거나 바꿔 보세요.`;
    } catch {
      if (token === revision) note.textContent = '검색 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.';
    }
  }

  input.addEventListener('input', () => {
    revision++;
    clearTimeout(timer);
    timer = setTimeout(run, 120);
  });
  form.addEventListener('submit', event => {
    event.preventDefault();
    clearTimeout(timer);
    run();
  });
  const query = new URL(location.href).searchParams.get('q');
  if (query) { input.value = query; run(); }
})();

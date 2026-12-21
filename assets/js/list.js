// 글 목록의 탭, 태그, 검색. 탭과 검색어에 맞고, 고른 태그 가운데 하나라도 가진 글만 보인다.
// 고른 것은 주소(?tag=, ?q=)에 남아 새로고침, 뒤로 가기, 공유가 그대로 된다.
(() => {
  'use strict';
  const form = document.querySelector('[data-find]');
  const body = () => document.querySelector('[data-tab-body]');
  if (!form || !body()) return;
  const input = form.querySelector('input');
  const tabs = [...document.querySelectorAll('.tabs a[data-tab]')];
  const root = document.documentElement;
  const norm = (value) => String(value ?? '').normalize('NFC').toLowerCase();
  const address = (path, tags, q) => {
    const query = new URLSearchParams();
    tags.forEach((tag) => query.append('tag', tag));
    if (q) query.set('q', q);
    return query.size ? `${path}?${query}` : path;
  };
  let picked = new Set();
  let shown = location.pathname;
  let turn = 0; // 거르기 차례
  let visit = 0; // 탭 이동 차례
  let index;

  // 「+ 태그」를 눌러야 태그가 펼쳐진다. 접혀 있을 때는 고른 태그만 보인다.
  const toggle = document.querySelector('[data-tag-toggle]');
  let open = location.hash === '#tags';
  const spread = () => {
    toggle?.setAttribute('aria-expanded', open);
    body().querySelector('[data-tagbar]')?.classList.toggle('is-open', open);
  };

  const pages = new Map();
  const load = (path) => {
    if (!pages.has(path)) pages.set(path, fetch(path).then(async (response) => {
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      if (!response.ok || !page.querySelector('[data-tab-body]')) throw new Error('목록 없음');
      return page;
    }).catch((error) => { pages.delete(path); throw error; }));
    return pages.get(path);
  };

  const texts = () => {
    index ||= fetch(form.dataset.index).then((response) => {
      if (!response.ok) throw new Error('색인 없음');
      return response.json();
    }).then((rows) => new Map(rows.map((p) => {
      const paper = p.paper || {};
      const about = [paper.title, ...(paper.authors || []), paper.venue, paper.year, ...p.categories, ...p.tags, ...p.series].filter(Boolean).join(' · ');
      return [p.url, { title: p.title, parts: [p.summary, about, p.content], all: norm([p.title, p.summary, about, p.content].join(' ')) }];
    }))).catch((error) => { index = null; throw error; });
    return index;
  };

  // 찾은 낱말에 표시를 한다. 낱말이 없으면 글만 넣는다.
  const write = (node, value, words) => {
    if (!node) return;
    const text = String(value ?? '').normalize('NFC');
    const escaped = words.map((word) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).sort((a, b) => b.length - a.length);
    const bits = words.length ? text.split(new RegExp(`(${escaped.join('|')})`, 'gi')) : [text];
    node.replaceChildren(...bits.map((bit, i) => {
      if (i % 2 === 0) return bit;
      const mark = document.createElement('mark');
      mark.textContent = bit;
      return mark;
    }));
  };
  // 요약에 없고 본문에만 있는 낱말이면 그 둘레를 보여 준다. 수식 원문이 섞인 곳은 건너뛴다.
  const excerpt = ([summary, ...rest], words) => {
    if (words.some((word) => norm(summary).includes(word))) return summary;
    for (const part of rest) {
      for (const word of words) {
        for (let at = norm(part).indexOf(word); at >= 0; at = norm(part).indexOf(word, at + word.length)) {
          const start = at < 40 ? 0 : part.lastIndexOf(' ', at - 12) + 1;
          const piece = part.slice(start, start + 90);
          if (!/[\\{}^]/.test(piece)) return (start ? '…' : '') + piece + (start + 90 < part.length ? '…' : '');
        }
      }
    }
    return summary;
  };

  // 목록이 짧아져도 화면이 밀리지 않게, 모자란 높이만 채운다.
  const keep = (change) => {
    const top = scrollY;
    change();
    const box = body();
    box.style.minHeight = '';
    const lack = top + innerHeight - root.scrollHeight;
    if (lack > 0 && top) box.style.minHeight = `${box.offsetHeight + lack}px`;
    scrollTo({ top, behavior: 'instant' });
  };

  const filter = async () => {
    const now = ++turn;
    const q = input.value.trim();
    const words = [...new Set(norm(q).split(/\s+/).filter(Boolean))];
    let rows = null;
    let failed = false;
    if (words.length || index) {
      try { rows = await texts(); } catch { failed = words.length > 0; }
      if (now !== turn) return;
    }
    const cards = [...body().querySelectorAll('.card')];
    const link = (card) => card.querySelector('.card__title a');
    const row = (card) => rows?.get(link(card).getAttribute('href'));
    const hits = cards.filter((card) => {
      const tags = card.dataset.tags.split('|');
      return (!picked.size || tags.some((tag) => picked.has(tag))) && (failed || words.every((word) => row(card)?.all.includes(word)));
    });
    // 한글은 쓰는 도중에 잠깐 맞는 글이 없어진다. 조금 기다렸다가 없다고 알린다.
    if (cards.length && !hits.length && words.length) {
      await new Promise((done) => setTimeout(done, 350));
      if (now !== turn) return;
    }
    keep(() => {
      body().querySelectorAll('[data-tag]').forEach((chip) => chip.setAttribute('aria-pressed', picked.has(chip.dataset.tag)));
      cards.forEach((card) => {
        card.hidden = !hits.includes(card);
        const text = row(card);
        if (!text || card.hidden) return;
        write(link(card), text.title, words);
        write(card.querySelector('.card__sum'), words.length ? excerpt(text.parts, words) : text.parts[0], words);
      });
      const none = body().querySelector('[data-none]');
      if (!none) return;
      none.hidden = !failed && (hits.length > 0 || !cards.length);
      none.textContent = failed ? '검색 정보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.' : none.hidden ? '' : `‘${q}’ 검색 결과가 없습니다. `;
      if (!failed && !none.hidden && (picked.size || tabs[0].pathname !== shown && shown !== '/')) {
        const all = document.createElement('button');
        all.type = 'button';
        all.className = 'empty__all';
        all.textContent = '전체 글에서 찾기';
        all.addEventListener('click', () => go(tabs[0].pathname, [], q));
        none.append(all);
      }
    });
  };

  // 주소에 적힌 탭, 태그, 검색어대로 화면을 맞춘다.
  const sync = async () => {
    const now = ++visit;
    const path = location.pathname;
    const query = new URLSearchParams(location.search);
    if (input.value.trim() !== (query.get('q') || '')) input.value = query.get('q') || '';
    tabs.forEach((tab) => {
      if (tab.pathname === (path === '/' ? tabs[0].pathname : path)) tab.setAttribute('aria-current', 'page');
      else tab.removeAttribute('aria-current');
    });
    if (path !== shown) {
      try {
        const page = await load(path);
        if (now !== visit) return;
        keep(() => { body().replaceWith(document.importNode(page.querySelector('[data-tab-body]'), true)); spread(); });
        document.title = page.title;
        shown = path;
      } catch { if (now === visit) location.reload(); return; }
    }
    const known = new Set([...body().querySelectorAll('[data-tag]')].map((chip) => chip.dataset.tag));
    picked = new Set(new URLSearchParams(location.search).getAll('tag').filter((tag) => known.has(tag)));
    await filter();
  };
  const go = (path, tags, q) => { history.pushState(null, '', address(path, tags, q)); return sync(); };

  const plain = (event) => !(event.metaKey || event.ctrlKey || event.shiftKey || event.altKey);
  // 다른 탭을 누르면 검색어는 남고 태그는 풀린다. 이미 눌린 탭을 다시 누르면 모두 풀린다.
  tabs.forEach((tab) => tab.addEventListener('click', (event) => {
    if (!plain(event)) return;
    event.preventDefault();
    if (!tab.hasAttribute('aria-current')) go(tab.pathname, [], input.value.trim());
    else if (location.search) go(location.pathname, [], '');
  }));
  toggle?.addEventListener('click', () => { open = !open; keep(spread); });
  document.addEventListener('click', (event) => {
    const chip = event.target.closest?.('[data-tag]');
    if (!chip) return;
    const next = new Set(picked);
    if (!next.delete(chip.dataset.tag)) next.add(chip.dataset.tag);
    go(location.pathname, next, input.value.trim());
  });
  input.addEventListener('focus', () => { texts().catch(() => {}); }, { once: true });
  input.addEventListener('input', () => {
    history.replaceState(null, '', address(location.pathname, picked, input.value.trim()));
    filter();
  });
  form.addEventListener('submit', (event) => { event.preventDefault(); input.blur(); });
  addEventListener('popstate', sync);

  // 이 파일을 받기 전에 이미 친 검색어도 살린다.
  const early = input.value.trim();
  const start = new URLSearchParams(location.search);
  if (early || open) history.replaceState(null, '', address(location.pathname, start.getAll('tag'), early || start.get('q')));
  spread();
  if (location.search) sync();
  // 누르는 즉시 바뀌도록 한가할 때 미리 받아 둔다.
  if (!navigator.connection?.saveData) (window.requestIdleCallback || setTimeout)(() => tabs.forEach((tab) => load(tab.pathname).catch(() => {})));
})();

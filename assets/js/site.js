(() => {
  'use strict';
  const root = document.documentElement;
  const key = 'joo-study:theme';
  const theme = document.querySelector('[data-theme-control]');
  const menu = document.querySelector('[data-menu]');
  const disclosures = [theme, menu].filter(Boolean);

  // 저장하지 않은 경우 CSS의 color-scheme이 기기 설정을 따른다.
  if (theme) {
    const system = window.matchMedia('(prefers-color-scheme: dark)');
    const summary = theme.querySelector('summary');
    const names = { system: '시스템 설정', dark: '어둡게', light: '밝게' };
    const update = () => {
      const mode = root.dataset.theme || 'system';
      const actual = system.matches ? '어두운 화면' : '밝은 화면';
      const label = mode === 'system' ? `${names.system}, ${actual}` : names[mode];
      summary.setAttribute('aria-label', `화면 테마 선택, 현재 ${label}`);
      summary.title = `화면 테마 · ${label}`;
      for (const icon of theme.querySelectorAll('[data-theme-icon]')) {
        icon.hidden = icon.dataset.themeIcon !== mode;
      }
      for (const button of theme.querySelectorAll('[data-theme-choice]')) {
        button.setAttribute('aria-pressed', String(button.dataset.themeChoice === mode));
      }
    };
    const apply = mode => {
      if (mode === 'light' || mode === 'dark') root.dataset.theme = mode;
      else delete root.dataset.theme;
      update();
    };
    for (const button of theme.querySelectorAll('[data-theme-choice]')) {
      button.addEventListener('click', () => {
        const mode = button.dataset.themeChoice;
        apply(mode);
        try {
          if (mode === 'system') localStorage.removeItem(key);
          else localStorage.setItem(key, mode);
        } catch {}
        theme.open = false;
        summary.focus();
      });
    }
    system.addEventListener('change', update);
    window.addEventListener('storage', event => {
      if (event.key === key || event.key === null) apply(event.newValue);
    });
    update();
    theme.hidden = false;
  }

  for (const current of disclosures) {
    current.addEventListener('toggle', () => {
      if (!current.open) return;
      for (const other of disclosures) if (other !== current) other.open = false;
    });
    current.addEventListener('focusout', () => {
      requestAnimationFrame(() => {
        if (!current.contains(document.activeElement)) current.open = false;
      });
    });
  }
  document.addEventListener('click', event => {
    for (const current of disclosures) {
      if (!current.contains(event.target) || event.target.closest('a')) current.open = false;
    }
  });
  document.addEventListener('keydown', event => {
    if (event.key !== 'Escape') return;
    for (const current of disclosures) {
      if (!current.open) continue;
      current.open = false;
      current.querySelector('summary').focus();
      event.preventDefault();
    }
  });
  if (menu) {
    window.matchMedia('(max-width: 679px)').addEventListener('change', () => { menu.open = false; });
  }

  // 복사 결과는 실제 단추 안에서 읽어 준다.
  function bindCopy(button, label, getText) {
    const initial = label.textContent;
    let timer;
    label.setAttribute('aria-live', 'polite');
    label.setAttribute('aria-atomic', 'true');
    button.dataset.ready = '';
    button.addEventListener('click', async () => {
      clearTimeout(timer);
      try {
        await navigator.clipboard.writeText(getText());
        label.textContent = '복사함';
      } catch {
        label.textContent = '복사 실패';
      }
      clearTimeout(timer);
      timer = setTimeout(() => { label.textContent = initial; }, 1600);
    });
  }
  for (const button of document.querySelectorAll('[data-copy-url]')) {
    const label = button.querySelector('[data-copy-label]') || button.querySelector('span') || button;
    bindCopy(button, label, () => {
      const url = new URL(location.href);
      url.hash = '';
      return url.href;
    });
  }
  for (const figure of document.querySelectorAll('.prose figure.code')) {
    const bar = figure.querySelector('.code__bar');
    const pre = figure.querySelector('pre');
    if (!bar || !pre || bar.querySelector('.copy')) continue;
    const code = pre.querySelector('code') || pre;
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'copy';
    button.innerHTML = '<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="8" y="8" width="13" height="13" rx="2"/><path d="M16 5V4a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h1"/></svg><span>복사</span>';
    bindCopy(button, button.querySelector('span'), () => {
      const clone = code.cloneNode(true);
      for (const number of clone.querySelectorAll('.ln, .lnt')) number.remove();
      return clone.textContent.replace(/\n$/, '');
    });
    bar.append(button);
  }

  // 가로로 긴 내용에만 키보드 스크롤 초점을 추가한다.
  const scrollables = [...document.querySelectorAll('.prose pre, .prose .katex-display')];
  function updateScrollables() {
    for (const el of scrollables) {
      if (el.scrollWidth > el.clientWidth + 1) {
        el.tabIndex = 0;
        el.setAttribute('role', 'region');
        el.setAttribute('aria-label', el.matches('pre') ? '코드' : '수식');
      } else {
        el.removeAttribute('tabindex');
        el.removeAttribute('role');
        el.removeAttribute('aria-label');
      }
    }
  }
  if (scrollables.length) {
    updateScrollables();
    window.addEventListener('resize', updateScrollables);
    window.addEventListener('load', updateScrollables);
    if (document.fonts) document.fonts.ready.then(updateScrollables);
  }

  // 실제 제목 ID를 기준으로 목차를 연결한다. 해시의 인코딩 오류는 해당 항목만 건너뛴다.
  function targetOf(link) {
    try { return document.getElementById(decodeURIComponent(link.hash.slice(1))); }
    catch { return null; }
  }
  function initToc() {
    const rail = document.querySelector('.toc-rail');
    const inline = document.querySelector('.toc--inline');
    if (!rail || !inline) return;
    const toggle = rail.querySelector('[data-toc-toggle]');
    const panel = rail.querySelector('[data-toc-panel]');
    const ticks = rail.querySelector('.toc-rail__ticks');
    if (!toggle || !panel || !ticks) return;
    const inlineLinks = new Map();
    for (const a of inline.querySelectorAll('a[href^="#"]')) {
      const target = targetOf(a);
      if (target) inlineLinks.set(target, a);
    }
    const entries = [];
    ticks.replaceChildren();
    for (const link of panel.querySelectorAll('a[href^="#"]')) {
      const heading = targetOf(link);
      if (!heading || !heading.matches('.prose h2, .prose h3')) continue;
      const tick = document.createElement('i');
      tick.dataset.level = heading.tagName.slice(1);
      ticks.append(tick);
      entries.push({ heading, link, tick, other: inlineLinks.get(heading) });
    }
    if (entries.length < 3) return;
    const desktop = window.matchMedia('(min-width: 1181px)');
    const hover = window.matchMedia('(hover: hover)');
    let active = -1;
    let pending = false;
    let restoring = false;
    let pinned = false;
    let pointerDown = false;
    let dismissed = false;
    if (!panel.id) panel.id = 'post-toc-panel';
    toggle.setAttribute('aria-controls', panel.id);
    const reveal = () => {
      if (active < 0 || panel.hidden) return;
      const link = entries[active].link;
      const rect = link.getBoundingClientRect();
      const box = panel.getBoundingClientRect();
      if (rect.top < box.top || rect.bottom > box.bottom) panel.scrollTop += rect.top - box.top - panel.clientHeight / 3;
    };
    function open() {
      if (!desktop.matches) return;
      panel.hidden = false;
      toggle.setAttribute('aria-expanded', 'true');
      reveal();
    }
    function close(restore = false) {
      pinned = false;
      panel.hidden = true;
      toggle.setAttribute('aria-expanded', 'false');
      if (restore) {
        restoring = true;
        toggle.focus({ preventScroll: true });
        restoring = false;
      }
    }
    close();
    root.classList.add('has-toc-rail');
    rail.addEventListener('pointerenter', () => {
      if (hover.matches && !dismissed) open();
    });
    rail.addEventListener('pointerleave', () => {
      dismissed = false;
      if (!pinned && !rail.contains(document.activeElement)) close();
    });
    toggle.addEventListener('pointerdown', () => { pointerDown = true; });
    toggle.addEventListener('pointercancel', () => { pointerDown = false; });
    toggle.addEventListener('focus', () => {
      if (!restoring && !pointerDown) { dismissed = false; open(); }
    });
    toggle.addEventListener('click', event => {
      pointerDown = false;
      if (pinned && !panel.hidden) {
        dismissed = true;
        close();
      } else {
        dismissed = false;
        pinned = true;
        open();
        if (event.detail === 0) (panel.querySelector('[aria-current]') || panel.querySelector('a'))?.focus();
      }
    });
    rail.addEventListener('focusout', () => {
      requestAnimationFrame(() => {
        if (!rail.contains(document.activeElement)) close();
      });
    });
    panel.addEventListener('click', event => {
      const a = event.target.closest('a');
      if (!a) return;
      dismissed = true;
      close();
      const destination = targetOf(a);
      if (destination) {
        if (!destination.hasAttribute('tabindex')) destination.setAttribute('tabindex', '-1');
        destination.focus({ preventScroll: true });
      }
    });
    document.addEventListener('pointerdown', event => {
      if (!rail.contains(event.target)) { dismissed = false; close(); }
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && !panel.hidden) {
        event.preventDefault();
        dismissed = true;
        close(rail.contains(document.activeElement));
      }
    });
    desktop.addEventListener('change', () => { close(); inline.open = false; schedule(); });
    function update() {
      pending = false;
      let next = -1;
      const boundary = (document.querySelector('.top')?.getBoundingClientRect().bottom || 56) + 100;
      for (let i = 0; i < entries.length; i++) {
        if (entries[i].heading.getBoundingClientRect().top <= boundary) next = i;
        else break;
      }
      if (window.scrollY > 0 && window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2) next = entries.length - 1;
      if (next === active) return;
      active = next;
      entries.forEach(({ link, tick, other }, i) => {
        tick.classList.toggle('is-on', i === active);
        for (const a of [link, other]) {
          if (!a) continue;
          if (i === active) a.setAttribute('aria-current', 'location');
          else a.removeAttribute('aria-current');
        }
      });
      if (active >= 0) {
        const tick = entries[active].tick;
        const diff = tick.getBoundingClientRect().top - ticks.getBoundingClientRect().top;
        if (diff < 0 || diff + 2 > ticks.clientHeight) ticks.scrollTop += diff - ticks.clientHeight / 2;
      } else ticks.scrollTop = 0;
      if (!panel.contains(document.activeElement)) reveal();
    }
    function schedule() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(update);
    }
    window.addEventListener('scroll', schedule, { passive: true });
    for (const event of ['resize', 'hashchange', 'load', 'pageshow']) window.addEventListener(event, schedule);
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(schedule);
      observer.observe(document.querySelector('.prose'));
    }
    if (document.fonts) document.fonts.ready.then(schedule);
    schedule();
  }
  initToc();

  // 탭을 누르면 다른 쪽으로 가지 않고 아래 목록만 바꾼다. 주소는 그 탭의 주소로 바뀌어 새로고침, 뒤로 가기, 공유가 그대로 된다.
  const tabs = [...document.querySelectorAll('.tabs a[data-tab]')];
  if (tabs.length && document.querySelector('[data-tab-body]')) {
    const pages = new Map();
    let shown = location.pathname + location.search;
    const load = (path) => {
      if (!pages.has(path)) pages.set(path, fetch(path).then(async (response) => {
        const page = new DOMParser().parseFromString(await response.text(), 'text/html');
        if (!response.ok || !page.querySelector('[data-tab-body]')) throw new Error('목록 없음');
        return page;
      }).catch((error) => { pages.delete(path); throw error; }));
      return pages.get(path);
    };
    const mark = (links, on) => links.forEach((link, i) => { if (on(link, i)) link.setAttribute('aria-current', 'page'); else link.removeAttribute('aria-current'); });
    const show = async (path) => {
      shown = path;
      const [name] = path.split('?');
      mark(tabs, (tab) => tab.pathname === (name === '/' ? tabs[0].pathname : name));
      try {
        const page = await load(path);
        if (shown !== path) return;
        const top = scrollY, body = document.importNode(page.querySelector('[data-tab-body]'), true);
        document.querySelector('[data-tab-body]').replaceWith(body);
        // 글이 적은 탭으로 바꿔도 화면이 밀리지 않게, 모자란 높이만 채운다.
        const lack = top + innerHeight - root.scrollHeight;
        if (lack > 0) body.style.minHeight = `${body.offsetHeight + lack}px`;
        scrollTo({ top, behavior: 'instant' });
        document.title = page.title;
        const menu = page.querySelectorAll('.nav a, #mobile-links a');
        mark([...document.querySelectorAll('.nav a, #mobile-links a')], (link, i) => menu[i]?.hasAttribute('aria-current'));
      } catch { location.href = path; }
    };
    tabs.forEach((tab) => tab.addEventListener('click', (event) => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (tab.hasAttribute('aria-current') && !location.search) return;
      history.pushState(null, '', tab.pathname);
      show(tab.pathname);
    }));
    addEventListener('popstate', () => { const path = location.pathname + location.search; if (path !== shown) show(path); });
    // 누르는 즉시 바뀌도록 한가할 때 미리 받아 둔다.
    if (!navigator.connection?.saveData) (window.requestIdleCallback || setTimeout)(() => tabs.forEach((tab) => load(tab.pathname).catch(() => {})));
  }

  // 맨 아래 「로그인」. 로그인한 브라우저에서만 글마다 「글 고치기」가 보인다. 편집기는 누를 때 내려받는다.
  const door = document.querySelector('[data-login]');
  if (door) {
    const sessionKey = 'joo-study:session';
    const signedIn = () => { try { return JSON.parse(localStorage.getItem(sessionKey)).until > Date.now(); } catch { return false; } };
    const buttons = document.querySelectorAll('[data-edit]');
    const update = () => {
      door.hidden = false;
      door.textContent = signedIn() ? '로그아웃' : '로그인';
      buttons.forEach((button) => { button.hidden = !signedIn(); });
    };
    door.addEventListener('click', async () => {
      if (signedIn()) localStorage.removeItem(sessionKey);
      else await (await import(door.dataset.src)).login({ ...door.dataset });
      update();
    });
    buttons.forEach((button) => button.addEventListener('click', async () => {
      await (await import(door.dataset.src)).start({ ...door.dataset, ...button.dataset });
      update();
    }));
    update();
  }

  // 움직임 줄이기를 켠 기기에서는 글 속 영상을 멈춘 채로 둔다. 재생 단추로 직접 볼 수 있다.
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
    document.querySelectorAll('.clip video').forEach((video) => { video.autoplay = false; video.pause(); });
  }
})();

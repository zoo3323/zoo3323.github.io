// 검색: index.json(제목, 요약, 본문, 태그, 연재)을 받아 브라우저에서 찾는다.
// 띄어 쓴 낱말이 모두 든 글만 보이고, 제목에 든 글을 앞에 둔다. 한글은 낱말 일부로도 찾는다(「엔트로」 → 엔트로피).
(() => {
  const me = document.currentScript;
  const form = document.querySelector("[data-search]");
  if (!form) return;
  const input = form.querySelector("input");
  const note = document.querySelector("[data-search-note]");
  const out = document.querySelector("[data-search-results]");
  const hint = document.querySelector("[data-search-hint]");
  const first = note.textContent;
  let index = null;

  const norm = (s) => (s || "").normalize("NFC").toLowerCase();
  const esc = (s) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
  const mark = (text, words) => {
    let html = esc(text);
    for (const w of words) {
      const re = new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").replace(/&/g, "&amp;").replace(/</g, "&lt;"), "gi");
      html = html.replace(re, (m) => `<mark>${m}</mark>`);
    }
    return html;
  };
  // 본문에서 첫 낱말 둘레 글을 잘라 보여 준다
  const around = (text, word) => {
    const i = norm(text).indexOf(word);
    if (i < 0) return text.slice(0, 110);
    const s = Math.max(0, i - 40);
    return (s ? "…" : "") + text.slice(s, s + 120) + (s + 120 < text.length ? "…" : "");
  };

  const load = async () => {
    if (index) return index;
    const res = await fetch(me.dataset.index);
    index = (await res.json()).map((p) => ({
      ...p,
      _title: norm(p.title),
      _meta: norm([...(p.tags || []), ...(p.series || [])].join(" ")),
      _all: norm([p.title, p.summary, p.content].join(" ")),
    }));
    return index;
  };

  const run = async () => {
    const q = input.value.trim();
    const url = new URL(location.href);
    if (q) url.searchParams.set("q", q);
    else url.searchParams.delete("q");
    history.replaceState(null, "", url);
    if (!q) {
      out.innerHTML = "";
      note.textContent = first;
      if (hint) hint.hidden = false;
      return;
    }
    const words = norm(q).split(/\s+/).filter(Boolean);
    const list = await load();
    const hits = [];
    for (const p of list) {
      let score = 0;
      let ok = true;
      for (const w of words) {
        const inTitle = p._title.includes(w);
        const inMeta = p._meta.includes(w);
        if (!inTitle && !inMeta && !p._all.includes(w)) {
          ok = false;
          break;
        }
        score += inTitle ? 10 : inMeta ? 5 : 1;
      }
      if (ok) hits.push([score, p]);
    }
    hits.sort((a, b) => b[0] - a[0]);
    if (hint) hint.hidden = hits.length > 0;
    note.textContent = hits.length ? `‘${q}’ 이(가) 든 글 ${hits.length}편` : `‘${q}’ 이(가) 든 글이 없습니다. 낱말을 줄이거나 바꿔 보세요.`;
    out.innerHTML = hits
      .map(([, p]) => {
        const body = p.summary && words.some((w) => norm(p.summary).includes(w)) ? p.summary : around(p.content, words[0]);
        const tags = (p.tags || []).map((t) => `<span>#${esc(t)}</span>`).join("");
        const rt = p.minutes ? `<span>${esc(String(p.minutes))}분</span>` : "";
        return `<li class="item"><h2 class="item__title"><a href="${esc(p.url)}">${mark(p.title, words)}</a></h2>
<p class="item__sum">${mark(body, words)}</p><p class="item__meta"><span>${esc(p.date)}</span>${rt}<span class="item__tags">${tags}</span></p></li>`;
      })
      .join("");
  };

  let timer = 0;
  input.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(run, 120);
  });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    run();
  });
  const q = new URL(location.href).searchParams.get("q");
  if (q) {
    input.value = q;
    run();
  }
})();

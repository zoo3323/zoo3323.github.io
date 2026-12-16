// Joo's study: 밝은/어두운 화면 바꾸기, 코드 복사 단추, 목차에서 지금 읽는 곳 표시.
(() => {
  const root = document.documentElement;
  const KEY = "joo-study:theme"; // layouts/_partials/head.html 과 같은 키
  const dark = matchMedia("(prefers-color-scheme: dark)");

  // ── 밝은/어두운: 처음에는 기기 설정을 따르고, 단추를 누르면 고른 쪽을 기억한다
  const now = () => root.dataset.theme || (dark.matches ? "dark" : "light");
  const label = () => {
    for (const b of document.querySelectorAll("[data-theme-toggle]")) {
      b.setAttribute("aria-label", now() === "dark" ? "밝은 화면으로" : "어두운 화면으로");
      b.title = b.getAttribute("aria-label");
    }
  };
  for (const b of document.querySelectorAll("[data-theme-toggle]")) {
    b.addEventListener("click", () => {
      const next = now() === "dark" ? "light" : "dark";
      root.dataset.theme = next;
      try {
        localStorage.setItem(KEY, next);
      } catch {}
      label();
    });
  }
  dark.addEventListener("change", label);
  label();

  // ── 코드 블록 복사
  for (const pre of document.querySelectorAll(".prose .highlight pre, .prose pre:not(.highlight pre)")) {
    const box = pre.closest(".highlight") || pre;
    if (box.querySelector(".copy")) continue;
    const code = pre.querySelector("code") || pre;
    const lang = code.dataset.lang;
    if (lang) box.dataset.lang = lang;
    const b = document.createElement("button");
    b.type = "button";
    b.className = "copy";
    b.textContent = "복사";
    b.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(code.innerText.replace(/\n$/, ""));
        b.textContent = "복사함";
      } catch {
        b.textContent = "못 했어요";
      }
      setTimeout(() => (b.textContent = "복사"), 1600);
    });
    box.classList.add("has-copy");
    box.append(b);
  }

  // ── 옆 목차: 지금 읽는 소제목을 밝힌다
  const side = document.querySelector(".toc--side");
  if (side && "IntersectionObserver" in window) {
    const links = new Map();
    for (const a of side.querySelectorAll("a[href^='#']")) links.set(decodeURIComponent(a.hash.slice(1)), a);
    const heads = [...document.querySelectorAll(".prose h2[id], .prose h3[id]")].filter((h) => links.has(h.id));
    let current = null;
    const mark = (id) => {
      if (current) current.removeAttribute("aria-current");
      current = links.get(id) || null;
      if (current) current.setAttribute("aria-current", "true");
    };
    const io = new IntersectionObserver(
      () => {
        // 화면 위쪽 1/3 선을 지난 마지막 소제목
        const line = innerHeight * 0.33;
        let id = heads[0] && heads[0].id;
        for (const h of heads) if (h.getBoundingClientRect().top < line) id = h.id;
        mark(id);
      },
      { rootMargin: "0px 0px -60% 0px", threshold: [0, 1] },
    );
    for (const h of heads) io.observe(h);
  }
})();

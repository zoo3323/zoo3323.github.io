// Joo's study: 밝은/어두운 화면 바꾸기, 코드 복사 단추.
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

  // ── 코드 블록 복사: 위 띠(.code__bar)에 단추를 붙인다
  for (const fig of document.querySelectorAll(".prose figure.code")) {
    const bar = fig.querySelector(".code__bar");
    const code = fig.querySelector("pre code") || fig.querySelector("pre");
    if (!bar || !code || bar.querySelector(".copy")) continue;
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
    bar.append(b);
  }
  // ── 글 주소 복사(동작 줄)
  for (const b of document.querySelectorAll("[data-copy-url]")) {
    const label = b.querySelector("span") || b;
    b.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(location.href.split("#")[0]);
        label.textContent = "복사함";
      } catch {
        label.textContent = "못 했어요";
      }
      setTimeout(() => (label.textContent = "주소 복사"), 1600);
    });
  }
  // ── 오른쪽 목차 단: 지금 읽는 소제목을 굵게
  const rail = document.querySelector(".toc-rail");
  if (rail && "IntersectionObserver" in window) {
    const links = new Map([...rail.querySelectorAll("a[href^='#']")].map((a) => [decodeURIComponent(a.hash.slice(1)), a]));
    const io = new IntersectionObserver(
      (es) => {
        for (const e of es) {
          if (!e.isIntersecting) continue;
          for (const a of links.values()) a.classList.remove("is-on");
          links.get(e.target.id)?.classList.add("is-on");
        }
      },
      { rootMargin: "0px 0px -70% 0px" },
    );
    for (const id of links.keys()) {
      const h = document.getElementById(id);
      if (h) io.observe(h);
    }
  }
})();

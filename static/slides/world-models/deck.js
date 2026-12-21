// 넘기기: → ↓ 스페이스 PageDown Enter 클릭은 다음, ← ↑ PageUp Backspace 는 이전,
// Home·End 는 처음·끝, F 는 전체 화면, R 은 지금 단계 다시. 주소 끝 #번호 로 그 장에서 다시 연다.
// 장 안 단계: 장에 data-steps="N" 과 slide.deckStep(k, how) 를 달면, 넘김 키가 먼저
// 그 장의 단계 1..N 을 지나고 나서 다음 장으로 간다. how 는 enter, enter-back, forward, back, replay.
// 간단한 장은 요소에 data-step="n" 만 달면 된다: 단계 수는 가장 큰 n 이 되고, n 단계부터 보인다.
// 영상: video[data-autoplay] 는 그 장(과 감싼 data-step)이 보일 때 처음부터 틀고, 떠나면 멈춘다.
// slide.deckLeave() 는 장을 떠날 때 불린다.
(() => {
  const stage = document.querySelector(".stage");
  const slides = Array.from(document.querySelectorAll(".slide"));
  const total = slides.length;
  let current = 0;
  let step = 0;
  const stepsOf = (slide) => parseInt(slide.dataset.steps || "0", 10);

  slides.forEach((slide) => {
    if (slide.dataset.steps) return;
    const n = Math.max(0, ...Array.from(slide.querySelectorAll("[data-step]"), (el) => +el.dataset.step));
    if (n > 0) slide.dataset.steps = String(n);
  });

  // 지금 단계에 맞춰 보일 요소를 고르고, 보이는 영상만 튼다
  function syncMedia(slide, active, restart) {
    slide.querySelectorAll("video[data-autoplay]").forEach((v) => {
      const holder = v.closest("[data-step]");
      const visible = active && (!holder || holder.classList.contains("is-shown"));
      if (visible) {
        if (restart || v.paused) {
          v.currentTime = 0;
          const p = v.play();
          if (p && p.catch) p.catch(() => {});
        }
      } else if (!v.paused) {
        v.pause();
      }
    });
  }

  function applyStep(slide, k, how) {
    slide.querySelectorAll("[data-until]").forEach((el) => el.classList.toggle("is-past", k >= +el.dataset.until));
    slide.querySelectorAll("[data-step]").forEach((el) => {
      el.classList.toggle("is-shown", +el.dataset.step <= k);
    });
    syncMedia(slide, true, how === "replay");
    if (slide.deckStep) slide.deckStep(k, how);
  }

  function fit() {
    const scale = Math.min(document.documentElement.clientWidth / 1920, document.documentElement.clientHeight / 1080);
    stage.style.setProperty("--scale", scale);
  }

  function show(index, how) {
    const target = Math.max(0, Math.min(total - 1, index));
    if (target !== current) {
      syncMedia(slides[current], false);
      if (slides[current].deckLeave) slides[current].deckLeave();
    }
    slides.forEach((slide, i) => {
      const active = i === target;
      slide.classList.toggle("is-active", active);
      slide.setAttribute("aria-hidden", active ? "false" : "true");
    });
    current = target;
    const hash = "#" + (current + 1);
    if (location.hash !== hash) history.replaceState(null, "", hash);
    document.title = slides[current].dataset.title + " · World Models 세미나";
    const slide = slides[current];
    step = how === "back" ? stepsOf(slide) : 0;
    applyStep(slide, step, how === "back" ? "enter-back" : "enter");
  }

  function next() {
    const slide = slides[current];
    if (step < stepsOf(slide)) { step += 1; applyStep(slide, step, "forward"); }
    else if (current < total - 1) show(current + 1, "forward");
  }

  function prev() {
    const slide = slides[current];
    if (step > 0) { step -= 1; applyStep(slide, step, "back"); }
    else if (current > 0) show(current - 1, "back");
  }

  function fromHash() {
    const n = parseInt(location.hash.slice(1), 10);
    return Number.isFinite(n) ? n - 1 : 0;
  }

  const NEXT = new Set(["ArrowRight", "ArrowDown", "PageDown", " ", "Enter"]);
  const PREV = new Set(["ArrowLeft", "ArrowUp", "PageUp", "Backspace"]);

  document.addEventListener("keydown", (e) => {
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.target.closest("input, textarea, select, [contenteditable]")) return;
    if (NEXT.has(e.key)) { e.preventDefault(); next(); }
    else if (PREV.has(e.key)) { e.preventDefault(); prev(); }
    else if (e.key === "Home") { e.preventDefault(); show(0, "jump"); }
    else if (e.key === "End") { e.preventDefault(); show(total - 1, "jump"); }
    else if (e.key === "r" || e.key === "R") {
      applyStep(slides[current], step, "replay");
    }
    else if (e.key === "f" || e.key === "F") {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    }
  });

  document.addEventListener("click", (e) => {
    if (e.target.closest("a, button, input, select, textarea, label, [data-no-advance]")) return;
    next();
  });

  // 발표 중 마우스를 2초 안 움직이면 커서를 숨긴다.
  // 클리커로만 넘겨도 숨도록 불러올 때와 전체 화면 전환 때도 타이머를 켠다.
  let idleTimer;
  function wake() {
    document.body.classList.remove("idle");
    clearTimeout(idleTimer);
    idleTimer = setTimeout(() => document.body.classList.add("idle"), 2000);
  }
  document.addEventListener("mousemove", wake);
  document.addEventListener("fullscreenchange", wake);
  wake();

  // 표지를 뺀 장의 번호 칸을 채운다
  document.querySelectorAll("[data-slide-no]").forEach((el) => {
    const n = slides.indexOf(el.closest(".slide")) + 1;
    el.textContent = n + " / " + total;
  });

  window.addEventListener("resize", fit);
  window.addEventListener("hashchange", () => {
    const n = fromHash();
    if (n !== current) show(n, "jump");
  });
  fit();
  show(fromHash(), "jump");
})();

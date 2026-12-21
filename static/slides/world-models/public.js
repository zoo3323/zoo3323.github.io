// 블로그 공개판에만 붙는 것: 밀어서 넘기기, 넘김 단추, 글로 돌아가기, 휴대폰 안내
(() => {
  const press = (key) => document.body.dispatchEvent(new KeyboardEvent("keydown", { key, bubbles: true }));

  const nav = document.createElement("nav");
  nav.className = "pub-nav";
  nav.setAttribute("aria-label", "슬라이드 넘기기");
  nav.innerHTML = `<a href="../../posts/world-models/">글로 돌아가기</a><span><button type="button" data-go="ArrowLeft" aria-label="이전"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg></button><button type="button" data-go="ArrowRight" aria-label="다음"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg></button></span>`;
  document.body.appendChild(nav);
  nav.querySelectorAll("[data-go]").forEach((b) => b.addEventListener("click", () => press(b.dataset.go)));

  const hint = document.createElement("p");
  hint.className = "pub-hint";
  hint.textContent = "휴대폰을 가로로 돌리면 더 크게 보입니다. 화면을 누르거나 옆으로 밀어 넘길 수 있습니다.";
  document.body.appendChild(hint);

  // 단추와 링크에 초점이 있을 때 Enter 와 스페이스는 넘김이 아니라 그 단추를 누르는 키다
  document.querySelectorAll("a, .pub-nav button").forEach((el) => el.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") e.stopPropagation();
  }));

  let start = null;
  document.addEventListener("touchstart", (e) => {
    start = e.touches.length === 1 && !e.target.closest("input, .pub-nav, [data-no-advance]") ? { x: e.touches[0].clientX, y: e.touches[0].clientY } : null;
  }, { passive: true });
  document.addEventListener("touchend", (e) => {
    if (!start) return;
    const dx = e.changedTouches[0].clientX - start.x, dy = e.changedTouches[0].clientY - start.y;
    start = null;
    if (Math.abs(dx) > 40 && Math.abs(dx) > 1.5 * Math.abs(dy)) press(dx < 0 ? "ArrowRight" : "ArrowLeft");
  }, { passive: true });
})();

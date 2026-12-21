// 2장 야구 타자: scene.js 의 장면을 SVG 로 그때그때 그리고, 장 안 단계 넘김으로 한 장면씩 튼다.
(function () {
  "use strict";
  const S = window.BaseballScene;
  const C = S.FIG.canvas;
  const NS = "http://www.w3.org/2000/svg";

  // ---------- SVG 그리기 ----------
  // scene.js 의 frame() 목록을 그대로 SVG 요소로 옮긴다. 요소는 id 마다 한 번 만들고 고쳐 쓴다.
  function makeLive(host) {
    const svg = document.createElementNS(NS, "svg");
    svg.setAttribute("viewBox", `0 0 ${C.w} ${C.h}`);
    svg.setAttribute("width", C.w);
    svg.setAttribute("height", C.h);
    svg.setAttribute("class", "bb-svg");
    svg.setAttribute("aria-hidden", "true");
    host.appendChild(svg);
    const nodes = new Map();
    const TAG = { line: "polyline", poly: "polyline", circle: "circle", rect: "rect", text: "text" };
    const ptsAttr = (list) => list.map(([x, y]) => x.toFixed(1) + "," + y.toFixed(1)).join(" ");

    function node(o) {
      let n = nodes.get(o.id);
      if (!n) {
        n = document.createElementNS(NS, TAG[o.kind]);
        n.setAttribute("class", `bb-${o.kind} bb-s-${o.style}`);
        if (o.width) n.setAttribute("stroke-width", o.width);
        if (o.dash) n.setAttribute("stroke-dasharray", o.dash.join(" "));
        if (o.kind === "text") {
          n.setAttribute("font-size", o.size);
          n.setAttribute("font-weight", o.weight);
          n.setAttribute("text-anchor", o.anchor);
        }
        svg.appendChild(n);
        nodes.set(o.id, n);
      }
      return n;
    }

    function draw(list) {
      for (const o of list) {
        const n = node(o);
        const a = o.alpha === undefined ? 1 : o.alpha;
        n.style.opacity = a;
        n.style.visibility = a > 0 ? "visible" : "hidden";
        if (a <= 0) continue;
        if (o.kind === "line" || o.kind === "poly") n.setAttribute("points", ptsAttr(o.pts));
        else if (o.kind === "circle") { n.setAttribute("cx", o.cx); n.setAttribute("cy", o.cy); n.setAttribute("r", o.r); }
        else if (o.kind === "rect") { n.setAttribute("x", o.x); n.setAttribute("y", o.y); n.setAttribute("width", o.w); n.setAttribute("height", o.h); }
        else if (o.kind === "text") { n.setAttribute("x", o.x); n.setAttribute("y", o.y); if (n.textContent !== o.text) n.textContent = o.text; }
      }
    }

    let raf = 0;
    return {
      showFrame(i, tau) {
        cancelAnimationFrame(raf);
        draw(S.frame(i, tau));
      },
      play(i, done) {
        cancelAnimationFrame(raf);
        const dur = S.SCENES[i].duration;
        const t0 = performance.now();
        const tick = (now) => {
          const tau = (now - t0) / 1000;
          if (tau >= dur) {
            draw(S.frame(i, dur));
            if (done) done();
            return;
          }
          draw(S.frame(i, tau));
          raf = requestAnimationFrame(tick);
        };
        draw(S.frame(i, 0));
        raf = requestAnimationFrame(tick);
      },
      stop() { cancelAnimationFrame(raf); },
    };
  }

  // ---------- 장 안 단계 ----------
  // 0: 첫 화면, 1~3: 장면 1~3 재생, 4: 끝 장면 재생 뒤 끝 문구
  function mount(slide) {
    const host = slide.querySelector(".bb-stage");
    const backend = makeLive(host);
    const endLine = slide.querySelector(".bb-endline");
    const LAST = S.SCENES.length;            // 4
    slide.dataset.steps = String(LAST);

    function setEnd(on) { endLine.classList.toggle("is-on", on); }

    function run(k) {
      setEnd(false);
      if (k === 0) { backend.showFrame(0, 0); return; }
      backend.play(k - 1, k === LAST ? () => setEnd(true) : null);
    }

    slide.deckStep = (k, how) => {
      if (how === "enter-back") {
        const i = LAST - 1;
        backend.showFrame(i, S.SCENES[i].duration);
        setEnd(true);
        return;
      }
      run(k);   // enter, forward, back(직전 장면 다시), replay 모두 같은 규칙
    };
    slide.deckLeave = () => backend.stop();
    backend.showFrame(0, 0);
  }

  document.querySelectorAll(".slide[data-baseball]").forEach(mount);

  // 점검용: 주소에 ?bbframe=장면,초 를 붙이면 그 순간을 멈춘 채 보여 준다 (예: index.html?bbframe=2,3.2#2)
  const q = new URLSearchParams(location.search).get("bbframe");
  if (q) {
    const [i, tau] = q.split(",").map(Number);
    window.addEventListener("load", () => {
      document.querySelectorAll(".slide[data-baseball]").forEach((slide) => {
        slide.deckStep = () => {};
        const host = slide.querySelector(".bb-stage");
        host.innerHTML = "";
        makeLive(host).showFrame(i, tau);
      });
    });
  }
})();

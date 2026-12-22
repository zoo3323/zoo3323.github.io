// World Models 본론 장들: 논문 웹판의 학습된 모델로 돌리는 데모와 차트.
// 모델·데이터는 vendor/worldmodels (worldmodels.github.io, CC BY 4.0).
// 장이 보일 때만 돌고(deckStep), 떠나면 멈춘다(deckLeave). deck.js 보다 먼저 불러온다.
(function () {
  "use strict";
  const NS = "http://www.w3.org/2000/svg";
  const VENDOR = "vendor/worldmodels/";

  // ---------- 장 연결 ----------
  // 한 장에 여러 요소가 붙어도 되도록 deckStep·deckLeave 를 이어 붙인다
  function onSlide(el, handlers) {
    const slide = el.closest(".slide");
    const prevStep = slide.deckStep;
    const prevLeave = slide.deckLeave;
    slide.deckStep = (k, how) => {
      if (prevStep) prevStep(k, how);
      if (handlers.step) handlers.step(k, how);
    };
    slide.deckLeave = () => {
      if (prevLeave) prevLeave();
      if (handlers.leave) handlers.leave();
    };
    return slide;
  }

  function h(tag, attrs, parent) {
    const svg = ["svg", "g", "line", "rect", "circle", "path", "text", "tspan", "polyline", "polygon", "image", "defs", "clipPath"].includes(tag);
    const n = svg ? document.createElementNS(NS, tag) : document.createElement(tag);
    for (const k in attrs || {}) {
      if (k === "text") n.textContent = attrs[k];
      else n.setAttribute(k, attrs[k]);
    }
    if (parent) parent.appendChild(n);
    return n;
  }

  // ---------- 모델 불러오기 (약 24MB, 덱을 연 뒤 뒤에서 차례로) ----------
  const FILES = ["b64tool.js", "deeplearn.0.3.10.js", "doomrnn.min.js", "doomvae.min.js",
    "carvae.min.js", "carrnn.min.js", "model.js", "brains.js", "shots.js"];
  let readyPromise = null;
  function loadModels() {
    if (readyPromise) return readyPromise;
    readyPromise = FILES.reduce((p, f) => p.then(() => new Promise((res, rej) => {
      const s = document.createElement("script");
      s.src = VENDOR + f;
      s.onload = res;
      s.onerror = () => rej(new Error(f));
      document.head.appendChild(s);
    })), Promise.resolve()).then(() => {
      document.documentElement.classList.add("wm-ready");
    });
    return readyPromise;
  }
  const early = setInterval(() => { if (document.querySelector(".slide.is-active:not(.cover)")) { clearInterval(early); loadModels(); } }, 400);

  // 64×64×3 (0~1) 그림을 64×64 캔버스에 그린다. 화면 크기는 CSS 가 키운다.
  function paint(canvas, pic) {
    const ctx = canvas.getContext("2d");
    const img = ctx.createImageData(64, 64);
    for (let i = 0, k = 0; i < 4096; i++, k += 3) {
      img.data[4 * i] = pic[k] * 255;
      img.data[4 * i + 1] = pic[k + 1] * 255;
      img.data[4 * i + 2] = pic[k + 2] * 255;
      img.data[4 * i + 3] = 255;
    }
    ctx.putImageData(img, 0, 0);
  }

  function waitText(host) {
    const w = h("p", { class: "wm-wait", text: "학습된 모델을 불러오는 중" }, host);
    return w;
  }

  // ---------- V 데모: z 슬라이더로 화면 복원 ----------
  const VAE_SET = {
    car: { model: () => window.CarRNN, dims: [2, 5, 6, 9, 10, 15, 17, 18, 20, 21, 23, 25, 26, 28, 29], size: 32 },
    doom: { model: () => window.DoomRNN, dims: [0, 2, 4, 7, 9, 13, 15, 22, 24, 25, 27, 33, 52, 55, 59], size: 64 },
  };

  function mountVae(host) {
    const ui = {
      orig: host.querySelector("[data-vae-orig]"),
      recon: host.querySelector("[data-vae-recon]"),
      sliders: host.querySelector("[data-vae-sliders]"),
      count: host.querySelector("[data-vae-count]"),
    };
    const wait = waitText(host.querySelector("[data-vae-wait]"));
    let kind = "car";
    let shotIndex = 0;
    let z = null;
    let ready = false;
    let pending = false;
    let target = null;      // 정답 z = 인코더가 낸 μ
    let raf = 0;
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    const inputs = [];
    for (let i = 0; i < 15; i++) {
      const r = h("input", { type: "range", min: "-2.5", max: "2.5", step: "0.01", value: "0", "aria-label": "z 숫자 " + (i + 1) }, ui.sliders);
      r.addEventListener("input", () => {
        if (!z) return;
        cancelAnimationFrame(raf);
        z[VAE_SET[kind].dims[i]] = parseFloat(r.value);
        redraw();
      });
      inputs.push(r);
    }

    function redraw() {
      if (pending) return;
      pending = true;
      requestAnimationFrame(() => {
        pending = false;
        paint(ui.recon, VAE_SET[kind].model().vae_decode(z));
      });
    }
    function syncSliders() {
      VAE_SET[kind].dims.forEach((d, i) => { inputs[i].value = Math.max(-2.5, Math.min(2.5, z[d])).toFixed(2); });
    }
    const randomZ = () => Array.from(VAE_SET[kind].model().random_normal_vector());
    // 지금 z 에서 정답 z 까지 손잡이마다 조금씩 다른 때에 출발해 미끄러진다
    function slide(wait) {
      cancelAnimationFrame(raf);
      if (still.matches) { z = target.slice(); syncSliders(); redraw(); return; }
      const from = z.slice(), t0 = performance.now() + wait, D = 5200, order = {};
      VAE_SET[kind].dims.forEach((d, i) => { order[d] = i; });
      const go = (now) => {
        const t = Math.max(0, now - t0);
        z = from.map((v, d) => {
          const p = Math.max(0, Math.min(1, (t - (order[d] || 0) * 90) / (D - 1300)));
          return v + (target[d] - v) * (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
        });
        syncSliders();
        redraw();
        if (t < D) raf = requestAnimationFrame(go);
      };
      raf = requestAnimationFrame(go);
    }
    function loadShot(play) {
      const shot = window.WM_SHOTS[kind][shotIndex];
      const src = VENDOR + "shots/" + kind + "_" + shot.id + ".png";
      cancelAnimationFrame(raf);
      ui.orig.src = src;
      target = shot.mu.slice();
      z = play && !still.matches ? randomZ() : target.slice();
      syncSliders();
      redraw();
      if (play) slide(1400);
    }
    function setKind(k, play) {
      kind = k;
      shotIndex = 0;
      if (ui.count) ui.count.textContent = String(VAE_SET[kind].size);
      if (ready) loadShot(play);
    }

    host.querySelector("[data-vae-next]").addEventListener("click", () => {
      if (!ready) return;
      shotIndex = (shotIndex + 1) % window.WM_SHOTS[kind].length;
      loadShot(true);
    });
    host.querySelector("[data-vae-random]").addEventListener("click", () => {
      if (!ready) return;
      cancelAnimationFrame(raf);
      z = randomZ();
      syncSliders();
      redraw();
    });
    host.querySelector("[data-vae-reset]").addEventListener("click", () => {
      if (ready) slide(0);
    });

    onSlide(host, {
      step(k, how) {
        const play = how !== "back" && how !== "enter-back";
        setKind(k >= 1 ? "doom" : "car", play);
        loadModels().then(() => {
          if (!ready) { ready = true; wait.remove(); loadShot(play); }
        });
      },
      leave() { cancelAnimationFrame(raf); },
    });
  }

  // ---------- 꿈 데모: M 이 예측한 다음 z 를 V 가 화면으로 복원하고, C 가 그 화면을 보고 행동한다 ----------
  let carRun = null;   // 14장에서 돌던 꿈을 15장이 이어받는다
  function mountDream(host) {
    const which = host.dataset.demo === "dream-doom" ? "doom" : "car";
    const canvas = host.querySelector("canvas");
    canvas.width = 64;
    canvas.height = 64;
    const tauInput = host.querySelector("[data-tau]");
    const tauOut = host.querySelector("[data-tau-out]");
    const stepOut = host.querySelector("[data-steps-out]");
    const lastOut = host.querySelector("[data-last-out]");
    const wait = waitText(host.querySelector("[data-dream-wait]"));
    let tau = parseFloat(tauInput ? tauInput.value : host.dataset.tauFixed);
    let timer = 0;
    let st = null;
    let human = 0;
    let brain = null;

    if (tauInput) {
      tauInput.addEventListener("input", () => {
        tau = parseFloat(tauInput.value);
        tauOut.textContent = tau.toFixed(2);
      });
      tauOut.textContent = tau.toFixed(2);
    }

    // 핸들·가속·브레이크 슬라이더: 평소엔 C 가 고른 값을 따라가고, 잡고 있는 동안은 그 값이 C 대신 들어간다
    const acts = [...host.querySelectorAll("[data-act]")], held = [null, null, null], shown = [0, 0, 0];
    acts.forEach((el, i) => {
      const hold = () => { held[i] = parseFloat(el.value); };
      const free = () => { if (held[i] !== null) shown[i] = held[i]; held[i] = null; el.blur(); };   // 초점이 남으면 넘김 키를 슬라이더가 먹는다
      el.addEventListener("pointerdown", () => { hold(); requestAnimationFrame(() => { if (held[i] !== null) hold(); }); });
      el.addEventListener("input", () => { if (held[i] !== null) hold(); });
      ["pointerup", "pointercancel", "lostpointercapture"].forEach((t) => el.addEventListener(t, free));
      window.addEventListener("pointerup", free);
    });
    // C 의 값은 1초에 30번 크게 튀므로 최근 값의 평균(약 0.3초)을 보인다. M 에는 원래 값이 들어간다
    const outs = [...host.querySelectorAll("[data-act-out]")], steer = host.querySelectorAll("[data-steer-halo], [data-steer]");
    function showActs() {
      if (!acts.length) return;
      acts.forEach((el, i) => {
        if (held[i] !== null) { shown[i] = held[i]; return; }
        shown[i] += (st.a[i] - shown[i]) * 0.12;
        el.value = shown[i];
      });
      if (st.n % 5 === 0) outs.forEach((o, i) => { o.textContent = shown[i].toFixed(2).replace(/^-0\.00$/, "0.00").replace("-", "\u2212"); });   // 1초에 6번만 바꿔야 읽힌다
      // 차 앞 화살표: 방향은 핸들(끝까지 꺾으면 75도), 길이는 가속
      const t = shown[0] * 75 * Math.PI / 180, L = 60 + 90 * shown[1], X = 220, Y = 346;
      const at = (r, d) => `${(X + r * Math.sin(t) + d * Math.cos(t)).toFixed(1)},${(Y - r * Math.cos(t) + d * Math.sin(t)).toFixed(1)}`;
      const d = `M${at(0, 0)} L${at(L, 0)} M${at(L - 24, -22)} L${at(L, 0)} L${at(L - 24, 22)}`;
      steer.forEach((p) => p.setAttribute("d", d));
    }

    // 둠: 화면 왼쪽·오른쪽을 누르고 있으면 사람이 대신 움직인다
    if (which === "doom") {
      const steer = (e) => {
        const r = canvas.getBoundingClientRect();
        human = (e.clientX - r.left) < r.width / 2 ? -1 : 1;
      };
      canvas.addEventListener("pointerdown", (e) => { canvas.setPointerCapture(e.pointerId); steer(e); });
      canvas.addEventListener("pointermove", (e) => { if (human) steer(e); });
      const release = () => { human = 0; };
      canvas.addEventListener("pointerup", release);
      canvas.addEventListener("pointercancel", release);
    }

    function restart() {
      if (which === "car") {
        const M = window.CarRNN;
        const z = M.init_random_z();
        const s = { z, c: M.init_rnn_state(), h: M.init_rnn_state(), n: 0 };
        s.a = M.get_action(s.z, s.h);
        st = s;
      } else {
        const M = window.DoomRNN;
        const s = { z: M.init_random_z(), c: M.init_rnn_state(), h: M.init_rnn_state(), restart: 1, n: 0 };
        s.a = M.get_action(s.z, s.c, s.h, brain);
        st = s;
      }
    }

    function tick() {
      if (which === "car") {
        const M = window.CarRNN;
        const a = st.a.map((v, i) => (held[i] === null ? v : held[i]));
        const out = M.rnn_forward(st.z, a, st.c, st.h, tau);
        st.z = out[0]; st.c = out[1]; st.h = out[2]; st.n += 1;
        paint(canvas, M.vae_decode(st.z));
        if (st.n > 1000) restart();
        else st.a = M.get_action(st.z, st.h);
        carRun = st;
        showActs();
      } else {
        const M = window.DoomRNN;
        if (human) st.a = human;
        const out = M.rnn_forward(st.z, st.a, st.restart, st.c, st.h, tau);
        st.z = out[0]; st.c = out[1]; st.h = out[2]; st.n += 1;
        paint(canvas, M.vae_decode(st.z));
        if (stepOut) stepOut.textContent = String(st.n);
        if (out[3][0] > 0) {
          if (lastOut) { lastOut.textContent = String(st.n); lastOut.parentNode.hidden = false; }
          restart();
        } else {
          st.restart = 0;
          st.a = M.get_action(st.z, st.c, st.h, brain);
        }
      }
    }

    function start() {
      stop();
      loadModels().then(() => {
        wait.remove();
        if (which === "doom" && !brain) brain = window.DoomRNN.dequantize(window.doombrain_t115, 100);
        if (which === "car") st = carRun;
        if (!st) restart();
        timer = setInterval(tick, 1000 / 30);
      });
    }
    function stop() { clearInterval(timer); timer = 0; }

    onSlide(host, {
      step(k, how) {
        const on = k >= +(host.dataset.from || 0);
        host.classList.toggle("is-drive", on);
        if (how === "replay") st = carRun = null;
        if (on) start(); else stop();
      },
      leave: stop,
    });
  }

  // ---------- 차트 ----------
  const fmt = (n) => n.toLocaleString("en-US");

  // 학습 단계별 파라미터 수와 학습에 쓰는 것. 가로 막대, C 는 너무 작아 점으로 표시
  function chartLearn(host) {
    const rows = [
      { name: "② V", sub: "VAE", v: 4348547, use: "화면", useSub: "점수 안 씀" },
      { name: "③ M", sub: "MDN-RNN", v: 422368, use: "화면 + 행동", useSub: "점수 안 씀" },
      { name: "④ C", sub: "컨트롤러", v: 867, use: "점수", useSub: "진화 전략 CMA-ES", focus: true },
    ];
    const W = 1632, rowH = 128, top = 56, L = 300, R = 960, U = 1290, max = 4348547;
    const H = top + rows.length * rowH;
    const svg = h("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: "wm-chart", role: "img", "aria-label": "파라미터 수: V 4,348,547개, M 422,368개, C 867개. V와 M은 점수 없이, C만 점수로 학습" }, host);
    h("text", { x: L, y: 31, class: "wm-ch-sub", text: "파라미터 수" }, svg);
    h("text", { x: U, y: 31, class: "wm-ch-sub", text: "학습에 쓰는 것" }, svg);
    rows.forEach((r, i) => {
      const y = top + i * rowH + 52;
      h("text", { x: 0, y: y + 4, class: "wm-ch-name", text: r.name }, svg);
      h("text", { x: 0, y: y + 44, class: "wm-ch-sub", text: r.sub }, svg);
      const w = (r.v / max) * (R - L);
      if (w >= 8) h("rect", { x: L, y: y - 18, width: w, height: 24, class: r.focus ? "wm-bar-focus" : "wm-bar" }, svg);
      else h("circle", { cx: L + 8, cy: y - 6, r: 8, class: "wm-bar-focus" }, svg);
      h("text", { x: L + Math.max(w, 16) + 20, y: y + 7, class: r.focus ? "wm-ch-val-focus" : "wm-ch-val", text: fmt(r.v) }, svg);
      h("text", { x: U, y: y + 4, class: "wm-ch-name", text: r.use }, svg);
      h("text", { x: U, y: y + 44, class: "wm-ch-sub", text: r.useSub }, svg);
    });
    h("line", { x1: L, x2: L, y1: top + 10, y2: H - 20, class: "wm-axis" }, svg);
  }

  // VizDoom 온도 τ 별 꿈 점수(회청) 대 실제 점수(파랑). τ 를 왼쪽에 크게 두고 위(낮음)에서 아래(높음)로 한 줄씩, 가로 막대
  function chartTau(host) {
    const rows = [
      { t: "0.10", dream: 2086, real: 193, note: "← 꿈에서만 고득점" },
      { t: "0.50", dream: 2060, real: 196, note: "← 실제는 무작위보다 낮음" },
      { t: "1.00", dream: 1145, real: 868 },
      { t: "1.15", dream: 918, real: 1092, focus: true },
      { t: "1.30", dream: 732, real: 753 },
    ];
    const W = 1120, TOP = 98, RH = 100, BH = 36, X0 = 262, SCALE = 0.36, H = TOP + RH * rows.length;
    const x = (v) => X0 + v * SCALE;
    const svg = h("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: "wm-chart", role: "img",
      "aria-label": "온도 τ 별 꿈 점수와 실제 게임 점수 가로 막대. τ 0.10 꿈 2,086 실제 193, 0.50 꿈 2,060 실제 196, 1.00 꿈 1,145 실제 868, 1.15 꿈 918 실제 1,092, 1.30 꿈 732 실제 753. 통과 기준 750, 무작위 행동 210" }, host);
    h("text", { x: 0, y: 30, class: "wm-ch-name-sm wm-strong", text: "온도 τ" }, svg);
    h("rect", { x: X0, y: 6, width: 26, height: 26, class: "wm-bar" }, svg);
    h("text", { x: X0 + 38, y: 30, class: "wm-ch-sub", text: "꿈 생존 스텝" }, svg);
    h("rect", { x: X0 + 310, y: 6, width: 26, height: 26, class: "wm-bar-focus" }, svg);
    h("text", { x: X0 + 348, y: 30, class: "wm-ch-sub", text: "실제 게임 생존 스텝 (100회 평균)" }, svg);
    rows.forEach((r, i) => {
      const y0 = TOP + i * RH;
      if (r.focus) h("rect", { x: -16, y: y0, width: W + 16, height: RH, class: "wm-row-hi" }, svg);
      h("line", { x1: 0, x2: W, y1: y0, y2: y0, class: "wm-row-line" }, svg);
      const yd = y0 + (RH - BH * 2 - 4) / 2, yr = yd + BH + 4;
      h("rect", { x: X0, y: yd, width: r.dream * SCALE, height: BH, class: "wm-bar" }, svg);
      h("rect", { x: X0, y: yr, width: r.real * SCALE, height: BH, class: "wm-bar-focus" }, svg);
    });
    [{ v: 210, lab: "무작위 210" }, { v: 750, lab: "통과 750", pass: true }].forEach((f) => {
      h("text", { x: x(f.v), y: TOP - 18, "text-anchor": "middle", class: f.pass ? "wm-ch-ref wm-strong" : "wm-ch-ref", text: f.lab }, svg);
      h("line", { x1: x(f.v), x2: x(f.v), y1: TOP - 8, y2: H, class: f.pass ? "wm-ref-pass" : "wm-ref" }, svg);
    });
    h("line", { x1: X0, x2: X0, y1: TOP, y2: H, class: "wm-axis" }, svg);
    // 막대 끝이 기준선 바로 앞이면 숫자는 기준선 뒤에 쓴다
    const after = (v) => [210, 750].reduce((a, f) => (v < f && a + 70 > x(f) ? x(f) + 12 : a), x(v) + 12);
    rows.forEach((r, i) => {
      const y0 = TOP + i * RH, yd = y0 + (RH - BH * 2 - 4) / 2, yr = yd + BH + 4;
      h("text", { x: 0, y: y0 + RH / 2 + 20, class: r.focus ? "wm-ch-tau wm-accent" : "wm-ch-tau", text: r.t }, svg);
      if (i === 0 || i === rows.length - 1) h("text", { x: 146, y: y0 + RH / 2 + 12, class: "wm-ch-sub", text: i === 0 ? "낮음" : "높음" }, svg);
      h("text", { x: after(r.dream), y: yd + 29, class: r.focus ? "wm-ch-val-sm wm-muted" : "wm-ch-val-sm wm-muted wm-halo", text: fmt(r.dream) }, svg);
      h("text", { x: after(r.real), y: yr + 29, class: r.focus ? "wm-ch-val-sm wm-accent" : "wm-ch-val-sm wm-halo", text: fmt(r.real) + (r.focus ? "  실제 점수 최고" : "") }, svg);
      if (r.note) {
        const g = h("g", { "data-step": "1", class: "wm-ch-note" }, svg);
        h("text", { x: x(750) + 16, y: yr + 29, class: "wm-ch-ref wm-accent", text: r.note }, g);
      }
    });
  }

  // ---------- 왼쪽 V·M·C 흐름도 (논문 그림을 세로로 펼친 모양, 시간 세 칸) ----------
  // data-vmc="v|m|c" 는 그 줄만 강조, "steps" 는 장 안 단계 1·2·3 에 V·M·C 를 차례로 강조
  // data-vae="단계별 강조" 가 있으면 V 를 확대한 VAE 구조를 보인다: enc, z, dec, out, tune(z 를 바꾸며 복원을 봄)
  // 7장에서 오면 큰 세 칸 → 왼쪽 흐름도 → V 확대, V 장에서 data-vmc-out 장으로 가면 다시 축소
  let left = { view: "", key: "", t: -1e9 };   // 방금 떠난 장의 왼쪽 그림
  const VAE_DX = 100;                           // VAE 구조를 오른쪽으로 민 거리. 왼쪽 빈자리에 작은 V·M·C 를 둔다
  function mountVmc(host) {
    const W = 580, H = 556, COLS = [240, 377, 514];
    const head = "vmc-head-" + (mountVmc.count = (mountVmc.count || 0) + 1);   // 숨은 장의 정의를 빌려 쓰면 화살촉이 사라진다
    const svg = h("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: "wm-vmc", role: "img", "aria-label": "V, M, C 흐름도" }, host);
    h("defs", {}, svg).innerHTML = '<marker id="' + head + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="v-head"/></marker>';
    // was = 7장 끝 장면에서의 자리. 속성마다 숫자를 이어 움직인다
    const moves = [], NUM = /-?[0-9]+(?:\.[0-9]+)?/g;
    const from = (el, was) => {
      Object.entries(was).forEach(([attr, v]) => {
        const to = el.getAttribute(attr);
        moves.push({ el, attr, to, a: String(v).match(NUM).map(Number), b: to.match(NUM).map(Number) });
      });
      return el;
    };
    const arrow = (g, d, was) => from(h("path", { d, class: "v-line", "marker-end": "url(#" + head + ")" }, g), { d: was });
    const BIG = [226, 486, 746];      // 7장 칸의 가운데 x (이 그림의 좌표로)
    const all = h("g", {}, svg), vmc = h("g", {}, all);
    const groups = { v: h("g", { class: "v-group" }, vmc), m: h("g", { class: "v-group" }, vmc), c: h("g", { class: "v-group" }, vmc) };
    const shots = ["car_81", "car_441", "car_661"];
    from(h("text", { x: 18, y: 62, class: "v-name-sub", text: "화면" }, groups.v), { x: 0, y: 61 });
    from(h("text", { x: 18, y: 162, class: "v-name", text: "VAE" }, groups.v), { x: 0, y: 179 });
    from(h("text", { x: 18, y: 302, class: "v-name", text: "MDN-RNN" }, groups.m), { x: 0, y: 324 });
    from(h("text", { x: 18, y: 440, class: "v-name", text: "컨트롤러" }, groups.c), { x: 0, y: 469 });
    from(h("text", { x: 18, y: 530, class: "v-name-sub", text: "행동" }, groups.c), { x: 0, y: 554 });
    COLS.forEach((cx, i) => {
      const gv = groups.v, gm = groups.m, gc = groups.c, b = BIG[i];
      from(h("image", { href: VENDOR + "shots/" + shots[i] + ".png", x: cx - 42, y: 8, width: 84, height: 84, class: "v-shot" }, gv), { x: b - 50, y: 0, width: 100, height: 100 });
      arrow(gv, `M${cx},94 V116`, `M${b},104 V129`);
      from(h("polygon", { points: `${cx - 50},120 ${cx + 50},120 ${cx + 28},180 ${cx - 28},180`, class: "v-box" }, gv), { points: `${b - 62},133 ${b + 62},133 ${b + 36},203 ${b - 36},203` });
      from(h("text", { x: cx, y: 162, "text-anchor": "middle", class: "v-letter", text: "V" }, gv), { x: b, y: 179 });
      arrow(gv, `M${cx},180 V258`, `M${b},203 V274`);
      from(h("text", { x: cx + 12, y: 236, class: "v-key", text: "z" }, gv), { x: b + 12, y: 250 });
      from(h("rect", { x: cx - 36, y: 262, width: 72, height: 60, class: "v-box" }, gm), { x: b - 45, y: 278, width: 90, height: 70 });
      from(h("text", { x: cx, y: 303, "text-anchor": "middle", class: "v-letter", text: "M" }, gm), { x: b, y: 324 });
      const end = i < COLS.length - 1 ? cx + 101 : W - 16;
      arrow(gm, `M${cx + 36},292 H${end}`, `M${b + 45},313 H${i < 2 ? BIG[i + 1] - 49 : 856}`);
      if (i < COLS.length - 1) from(h("text", { x: cx + 68, y: 282, "text-anchor": "middle", class: "v-key", text: "h" }, gm), { x: b + 116, y: 300 });
      arrow(gc, `M${cx},206 H${cx - 56} V430 H${cx - 37}`, `M${b},228 H${b - 66} V458 H${b - 49}`);
      arrow(gc, `M${cx},322 V396`, `M${b},348 V419`);
      from(h("rect", { x: cx - 36, y: 400, width: 72, height: 60, class: "v-box" }, gc), { x: b - 45, y: 423, width: 90, height: 70 });
      from(h("text", { x: cx, y: 441, "text-anchor": "middle", class: "v-letter", text: "C" }, gc), { x: b, y: 469 });
      arrow(gc, `M${cx},460 V514`, `M${b},493 V542`);
    });
    function focus(key) {
      ["v", "m", "c"].forEach((k) => {
        groups[k].classList.toggle("is-dim", !!key && key !== k);
        groups[k].classList.toggle("is-key", key === k);
      });
    }
    const mode = host.dataset.vmc;
    const keys = host.dataset.vae === undefined ? null : host.dataset.vae.split(",");
    focus(mode);
    if (!keys && !("vmcOut" in host.dataset)) return;

    // ----- V 안의 VAE 구조 (같은 자리, 위에서 아래로) -----
    const CX = 340 + VAE_DX, vae = h("g", {}, all), rows = {};
    const row = (key, y, label, sub) => {
      const g = rows[key] = h("g", { class: "v-group" }, vae);
      h("text", { x: 24 + VAE_DX, y, class: sub ? "v-name-sub" : "v-name", text: label }, g);
      return g;
    };
    const pic = (g, href, y) => {
      h("image", { href, x: CX - 42, y, width: 84, height: 84, class: "v-shot" }, g);
      h("rect", { x: CX - 42, y, width: 84, height: 84, class: "v-edge" }, g);
    };
    const word = (g, y, t) => h("text", { x: CX, y, "text-anchor": "middle", class: "v-letter", text: t }, g);
    const down = (g, y0, y1) => h("path", { d: `M${CX},${y0} V${y1}`, class: "v-line", "marker-end": "url(#" + head + ")" }, g);
    pic(row("in", 61, "실제 화면", true), VENDOR + "shots/car_81.png", 8);
    const ge = row("enc", 176, "인코더"), gz = row("z", 281, "숫자 32개"), gd = row("dec", 386, "디코더"), go = row("out", 509, "복원 화면", true);
    down(ge, 94, 119); h("polygon", { points: `${CX - 100},123 ${CX + 100},123 ${CX + 50},207 ${CX - 50},207`, class: "v-box" }, ge); word(ge, 173, "압축");
    down(gz, 209, 232); h("circle", { cx: CX, cy: 270, r: 34, class: "v-z" }, gz); h("text", { x: CX, y: 283, "text-anchor": "middle", class: "v-ztext", text: "z" }, gz);
    down(gd, 306, 329); h("polygon", { points: `${CX - 50},333 ${CX + 50},333 ${CX + 100},417 ${CX - 100},417`, class: "v-box" }, gd); word(gd, 389, "복원");
    down(go, 419, 452); pic(go, "media/wm/vae/recon.png", 456);
    const LIT = { enc: ["in", "enc"], z: ["z"], dec: ["z", "dec"], out: ["dec", "out"], tune: ["z", "dec", "out"] };
    let key = "";
    function focusVae(name) {          // "tune:64" 처럼 쓰면 z 개수 글자도 바뀐다 (VizDoom 은 64개)
      const [k, count] = name.split(":");
      key = name;
      gz.firstChild.textContent = `숫자 ${count || 32}개`;
      Object.entries(rows).forEach(([n, g]) => {
        g.classList.toggle("is-dim", !!k && !LIT[k].includes(n));
        g.classList.toggle("is-key", n === k);
      });
    }

    // 확대한 화면이라는 표시: 왼쪽 위 작은 V·M·C 에서 V 만 파랑, 그 V 에서 VAE 구조의 네 모서리 꺾쇠로 선 두 개
    // (줄을 감싸는 상자는 사용자가 뺐으므로 테두리 대신 모서리만 둔다)
    const mark = h("g", { class: "v-mark" }, svg), MX = 28;
    const L = 8 + VAE_DX, R = 456 + VAE_DX, T = -2, B = 552, K = 30;
    [[L, T, 1, 1], [R, T, -1, 1], [L, B, 1, -1], [R, B, -1, -1]].forEach(([x, y, sx, sy]) =>
      h("path", { d: `M${x + sx * K},${y} H${x} V${y + sy * K}`, class: "v-corner" }, mark));
    const fans = [`M${MX + 28},62 L${L},${T}`, `M${MX + 17},96 L${L},${B}`].map((d) => h("path", { d, class: "v-fan", pathLength: 1 }, mark));
    const mini = h("g", { class: "v-mini-dim" }, mark);
    h("image", { href: VENDOR + "shots/car_81.png", x: MX - 18, y: 14, width: 36, height: 36, class: "v-shot" }, mini);
    [[50, 62], [96, 110], [138, 150]].forEach(([a, b]) => h("path", { d: `M${MX},${a} V${b}`, class: "v-mini-line" }, mini));
    ["M", "C"].forEach((t, i) => {
      h("rect", { x: MX - 16, y: 110 + i * 40, width: 32, height: 28, class: "v-mini" }, mini);
      h("text", { x: MX, y: 131 + i * 40, "text-anchor": "middle", class: "v-mini-letter", text: t }, mini);
    });
    h("polygon", { points: `${MX - 28},62 ${MX + 28},62 ${MX + 17},96 ${MX - 17},96`, class: "v-mini v-mini-key" }, mark);
    h("text", { x: MX, y: 87, "text-anchor": "middle", class: "v-mini-letter v-mini-v", text: "V" }, mark);
    h("text", { x: 0, y: 0, class: "v-key", text: "V 확대" }, mark);

    // 확대: 첫 칸의 V 상자(240, 150)가 VAE 구조 한가운데로 오며 6배. VAE 구조는 그 상자 안에 작게 들어 있다
    const SM = 6, FX = (SM * 240 - (W / 2 + VAE_DX)) / (SM - 1), FY = (SM * 150 - H / 2) / (SM - 1);
    h("rect", { width: W, height: H }, h("clipPath", { id: head + "-clip" }, svg));
    const part = (v, a, d) => Math.max(0, Math.min(1, (v - a) / d));
    const ease = (q) => (q < 0.5 ? 4 * q * q * q : 1 - Math.pow(-2 * q + 2, 3) / 2);
    const scale = (g, k) => g.setAttribute("transform", `translate(${(FX * (1 - k)).toFixed(2)} ${(FY * (1 - k)).toFixed(2)}) scale(${k.toFixed(4)})`);
    function zoom(p) {                 // 0 = V·M·C 흐름도, 1 = V 안의 VAE 구조
      const k = Math.pow(SM, p);
      scale(vmc, k); scale(vae, k / SM);
      vmc.style.opacity = 1 - part(p, 0.5, 0.35); vae.style.opacity = part(p, 0.4, 0.45);
      vmc.style.display = p >= 1 ? "none" : ""; vae.style.display = p <= 0 ? "none" : "";
      mark.style.display = p <= 0 ? "none" : ""; mark.style.opacity = part(p, 0.7, 0.2);
      fans.forEach((f) => f.style.strokeDashoffset = 1 - part(p, 0.8, 0.2));
      if (p > 0 && p < 1) all.setAttribute("clip-path", `url(#${head}-clip)`); else all.removeAttribute("clip-path");
    }
    const tween = (p) => moves.forEach((m) => {
      let i = 0;
      m.el.setAttribute(m.attr, p >= 1 ? m.to : m.to.replace(NUM, () => { const v = m.a[i] + (m.b[i] - m.a[i]) * p; i += 1; return v.toFixed(2); }));
    });
    const slide = host.closest(".slide"), still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    const atOnce = (set) => { svg.classList.add("is-still"); set(); svg.getBoundingClientRect(); svg.classList.remove("is-still"); };
    function rest(k) {                 // 움직임이 끝난 모습
      cancelAnimationFrame(raf);
      tween(1); focus(mode); zoom(keys ? 1 : 0);
      focusVae(keys ? keys[k] || "" : "");
      slide.classList.remove("is-joining", "is-joined");
    }
    function play(total, draw, k) {    // 왼쪽이 움직이는 동안 오른쪽 내용은 기다린다
      slide.classList.add("is-joining");
      const t0 = performance.now();
      const step = (now) => {
        const t = Math.max(0, now - t0);
        draw(Math.min(t, total));
        if (t < total) { raf = requestAnimationFrame(step); return; }
        rest(k);
        slide.classList.add("is-joined");
      };
      raf = requestAnimationFrame(step);
    }
    onSlide(host, {
      step(k, how) {
        const was = performance.now() - left.t < 100 && how.startsWith("enter") && !still.matches ? left : { view: "" };
        if (keys && was.view === "vae") {            // 앞 장의 강조에서 이 장의 강조로 미끄러진다
          atOnce(() => { rest(k); focusVae(was.key); });
          focusVae(keys[k] || "");
          return;
        }
        rest(k);
        if (how !== "enter") return;
        if (keys && was.view === "big") {
          atOnce(() => { focus(null); tween(0); zoom(0); focusVae(""); });
          play(3000, (t) => { tween(ease(part(t, 250, 1000))); if (t > 1250) focus("v"); zoom(ease(part(t, 1800, 1200))); }, k);
        } else if (!keys && was.view === "vae") {
          atOnce(() => { focus("v"); zoom(1); focusVae(was.key); });
          play(2000, (t) => { if (t > 150) focusVae(""); zoom(1 - ease(part(t, 300, 1200))); if (t > 1600) focus(mode); }, k);
        }
      },
      leave() {
        left = { view: keys ? "vae" : "vmc", key, t: performance.now() };
        cancelAnimationFrame(raf);
        slide.classList.remove("is-joining", "is-joined");
      },
    });
    rest(0);
  }

  // ---------- V 구조: 실제 특징맵 더미 (원본 VAE 에 car_81 을 넣은 값, slides/wm/vae-maps.js) ----------
  // data-demo="vae-enc": 단계 1 층마다 특징맵 더미가 차례로, 2 마지막 특징맵을 펼친 값 1,024개, 3 완전연결층으로 z 숫자 32칸.
  // data-demo="vae-dec": 처음 z 32칸, 단계 1 디코더 특징맵 더미와 복원 화면, 2 실제 화면을 옆에.
  function mountFmaps(host) {
    const D = window.WM_VAE;
    const dec = host.dataset.demo === "vae-dec";
    const W = 976, H = dec ? 525 : 532;
    const slide = host.closest(".slide");
    const read = slide.querySelector("[data-va-read]");
    const READ = dec
      ? ["디코더가 받는 입력은 오직 숫자 <em>32개</em>",
         "층을 지날수록 특징맵이 커지며 화면 완성",
         "복원 화면이 실제 화면과 같아지도록 학습"]
      : ["",
         "층을 지날수록 특징맵은 작아지고 개수는 증가",
         "2×2 특징맵 256장을 모두 펼치면 숫자 <em>1,024개</em>",
         "z의 숫자 하나는 <em>1,024개 모두</em>에 가중치를 곱해 더한 결과"];
    const svg = h("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, class: "wm-fm", role: "img",
      "aria-label": dec ? "디코더: z 숫자 32개에서 특징맵 128장, 64장, 32장을 거쳐 64×64 화면을 복원한다" : "인코더: 64×64 화면이 합성곱 층을 지나 특징맵 32장, 64장, 128장, 256장이 되고, 펼친 숫자 1,024개가 완전연결층을 지나 z 숫자 32개로 줄어든다" }, host);
    h("defs", {}, svg).innerHTML = '<marker id="fm-head-' + (dec ? "d" : "e") + '" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="fm-head"/></marker>';
    const head = `url(#fm-head-${dec ? "d" : "e"})`;
    const lit = [];                       // [요소, 켜지는 단계, 앞으로 넘길 때 지연 ms]
    const light = (el, step, delay) => { lit.push([el, step, delay]); return el; };
    const OFF = 7, CARDS = 8, SEG = 380;
    const arrow = (g, d) => h("path", { d, class: "fm-arrow", "marker-end": head }, g);
    const label = (g, cx, y, a, b) => {
      h("text", { x: cx, y, class: "fm-lab", "text-anchor": "middle", text: a }, g);
      h("text", { x: cx, y: y + 36, class: "fm-lab2", "text-anchor": "middle", text: b }, g);
    };
    // 특징맵 더미: 앞 장(가장 뚜렷한 채널)이 왼쪽 아래, 뒤 장이 오른쪽 위로 겹친다
    function stack(g, cx, cy, files, px) {
      const wh = px + OFF * (files.length - 1);
      const fx = cx - wh / 2, fy = cy - wh / 2 + OFF * (files.length - 1);
      for (let k = files.length - 1; k >= 0; k--) {
        const x = fx + OFF * k, y = fy - OFF * k;
        h("rect", { x: x - 1.5, y: y - 1.5, width: px + 3, height: px + 3, class: "fm-gap" }, g);
        h("image", { href: files[k], x, y, width: px, height: px, class: "fm-px" }, g);
        h("rect", { x, y, width: px, height: px, class: "fm-card" }, g);
      }
      return { x0: fx, x1: fx + wh, y0: fy - OFF * (files.length - 1), y1: fy + px };
    }
    function picture(g, cx, cy, href, size) {
      h("image", { href, x: cx - size / 2, y: cy - size / 2, width: size, height: size, class: "fm-px" }, g);
      h("rect", { x: cx - size / 2, y: cy - size / 2, width: size, height: size, class: "fm-card" }, g);
      return { x0: cx - size / 2, x1: cx + size / 2, y0: cy - size / 2, y1: cy + size / 2 };
    }
    // z 숫자 32칸 (4×8). 칸 색은 값 크기, 글자는 값 그대로
    function zGrid(g, x0, y0, step, delay, CH = 44, at = (i) => i * 16) {
      const CW = 92;
      D.z.forEach((v, i) => {
        const c = h("g", { class: "fm-zc" }, g);
        const x = x0 + (i % 8) * CW, y = y0 + Math.floor(i / 8) * CH;
        const a = Math.min(1, Math.abs(v) / 1.4);
        h("rect", { x, y, width: CW, height: CH, class: "fm-zbox", style: `fill: rgba(47, 107, 235, ${(0.06 + 0.94 * a).toFixed(2)})` }, c);
        h("text", { x: x + CW / 2, y: y + CH / 2 + 11, "text-anchor": "middle", class: "fm-zv" + (a > 0.55 ? " is-on-dark" : ""),
          text: (v <= -0.05 ? "−" : "") + Math.abs(v).toFixed(1) }, c);
        light(c, step, delay + at(i));
      });
      light(h("rect", { x: x0, y: y0, width: CW * 8, height: CH * 4, class: "fm-zframe fm-zc" }, g), step, delay);
      return { x0, x1: x0 + CW * 8, y0, y1: y0 + CH * 4 };
    }
    const L = D.layers;
    let play = () => {};                  // 단계마다 따로 도는 움직임
    if (!dec) {
      const CY = 76, LY = 184;
      const items = [
        { cx: 72, pic: D.input, size: 144, a: "실제 화면", b: "64×64×3" },
        { cx: 262, files: L.e1.cards, px: 93, a: "32장", b: "31×31" },
        { cx: 446, files: L.e2.cards, px: 64, a: "64장", b: "14×14" },
        { cx: 612, files: L.e3.cards, px: 48, a: "128장", b: "6×6" },
        { cx: 766, files: L.e4.cards, px: 36, a: "256장", b: "2×2" },
      ];
      let prev = null;
      items.forEach((it, i) => {
        const g = h("g", i ? { class: "fm-item" } : {}, svg);
        const b = it.pic ? picture(g, it.cx, CY, it.pic, it.size) : stack(g, it.cx, CY, it.files, it.px);
        label(g, it.cx, LY, it.a, it.b);
        if (prev) arrow(g, `M${prev.x1 + 8},${CY} H${b.x0 - 8}`);
        if (i) light(g, 1, (i - 1) * SEG);
        prev = b;
      });
      // 마지막 특징맵을 펼친 값 1,024개 (128칸 × 8줄, 실제 값과 실제 순서)
      const BX = W - 736, BY = 260, PX = 736 / 128, BH = PX * 8, ZY = 362, ZH = 42;
      const band = h("g", { class: "fm-item" }, svg);
      h("image", { href: L.e5.cards[0], x: BX, y: BY, width: 736, height: BH, class: "fm-px", preserveAspectRatio: "none" }, band);
      h("rect", { x: BX, y: BY, width: 736, height: BH, class: "fm-card" }, band);
      light(band, 2, 900);
      const bl = h("g", { class: "fm-item" }, svg);
      arrow(bl, `M${prev.x1 + 8},${CY} H${W - 40} V${BY - 8}`);
      h("text", { x: 0, y: BY + 34, class: "fm-lab", text: "숫자 1,024개" }, bl);
      light(bl, 2, 0);
      // 완전연결층: 띠 전체가 z 한 칸으로 모인다
      const fc = h("g", { class: "fm-item" }, svg);
      const fan = h("path", { class: "fm-fan" }, fc);
      h("text", { x: 0, y: 345, class: "fm-lab", text: "완전연결층" }, fc);
      light(fc, 3, 0);
      const HOLD = 1300, EACH = 110;
      const zg = h("g", {}, svg);
      zGrid(zg, BX, ZY, 3, 0, ZH, (i) => (i ? HOLD + (i - 1) * EACH + 40 : 500));
      const now = h("rect", { width: 92, height: ZH, class: "fm-now" }, h("g", {}, svg));
      const zl = h("g", { class: "fm-item" }, svg);
      h("text", { x: 0, y: 424, class: "fm-zname", text: "z" }, zl);
      h("text", { x: 0, y: 470, class: "fm-lab", text: "숫자 32개" }, zl);
      light(zl, 3, 300);
      const point = (i) => {
        const x = BX + (i % 8) * 92, y = ZY + Math.floor(i / 8) * ZH;
        fan.setAttribute("d", `M${BX},${BY + BH} H${BX + 736} L${x + 92},${y} H${x} Z`);
        now.setAttribute("x", x); now.setAttribute("y", y);
      };
      // 앞에 보이는 특징맵 8장의 2×2 칸이 띠에서 자기 자리로 날아간다
      const fly = h("g", {}, svg), wh = 36 + OFF * (CARDS - 1), sx = 766 - wh / 2, sy = CY - wh / 2 + OFF * (CARDS - 1);
      const bits = L.e5.fly.flatMap(([c, cols, ends], k) => cols.map((fill, q) => {
        const r = h("rect", { width: 18, height: 18, style: `fill:${fill}; stroke: var(--ink-2); stroke-width: 1; opacity: 0;` }, fly);
        const from = `translate(${sx + OFF * k + (q % 2) * 18}px, ${sy - OFF * k + (q >> 1) * 18}px) scale(1)`;
        const to = `translate(${BX + (c % 128) * PX}px, ${BY + (q * 2 + (c >> 7)) * PX}px) scale(${PX / 18})`;
        return { r, from, to, fill, end: ends[q], delay: k * 70 + q * 25 };
      }));
      let raf = 0, anims = [];
      play = (k, animate) => {
        cancelAnimationFrame(raf); anims.forEach((a) => a.cancel()); anims = [];
        now.style.display = k >= 3 ? "" : "none";
        point(2);
        if (!animate) return;
        if (k === 2) anims = bits.map((b) => b.r.animate(
          [{ transform: b.from, fill: b.fill, opacity: 1 }, { transform: b.to, fill: b.end, opacity: 1, offset: 0.9 }, { transform: b.to, fill: b.end, opacity: 0 }],
          { duration: 1100, delay: b.delay, easing: "cubic-bezier(.5,0,.2,1)" }));
        if (k === 3) {
          const t0 = performance.now(), end = HOLD + 31 * EACH + 500;
          const go = (t) => {
            const p = t - t0;
            point(p < HOLD ? 0 : p < end ? Math.min(31, 1 + Math.floor((p - HOLD) / EACH)) : 2);
            if (p < end) raf = requestAnimationFrame(go);
          };
          point(0); raf = requestAnimationFrame(go);
        }
      };
    } else {
      const CY = 360, LY = 480;
      const zl = h("g", {}, svg);
      h("text", { x: 0, y: 30, class: "fm-lab", text: "z  숫자 32개" }, zl);
      const grid = zGrid(h("g", {}, svg), 0, 46, 0, 0);
      const items = [
        { cx: 68, strip: L.d0.cards[0], a: "숫자 1,024개", b: "1×1×1024" },
        { cx: 262, files: L.d1.cards, px: 50, a: "128장", b: "5×5" },
        { cx: 466, files: L.d2.cards, px: 72, a: "64장", b: "13×13" },
        { cx: 676, files: L.d3.cards, px: 90, a: "32장", b: "30×30" },
        { cx: 904, pic: D.recon, size: 144, a: "복원 화면", b: "64×64×3" },
      ];
      const za = h("g", {}, svg);
      let prev = null;
      items.forEach((it, i) => {
        const g = h("g", { class: "fm-item" }, svg);
        let b;
        if (it.strip) {
          h("image", { href: it.strip, x: it.cx - 16, y: CY - 64, width: 32, height: 128, class: "fm-px", preserveAspectRatio: "none" }, g);
          b = { x0: it.cx - 16, x1: it.cx + 16, y0: CY - 64, y1: CY + 64 };
          h("rect", { x: b.x0, y: b.y0, width: 32, height: 128, class: "fm-card" }, g);
          arrow(za, `M${it.cx},${grid.y1 + 8} V${b.y0 - 8}`);
          h("text", { x: it.cx + 18, y: 270, class: "fm-lab", text: "완전연결층" }, g);
        } else if (it.pic) b = picture(g, it.cx, CY, it.pic, it.size);
        else b = stack(g, it.cx, CY, it.files, it.px);
        label(g, it.cx, LY, it.a, it.b);
        if (prev) arrow(g, `M${prev.x1 + 8},${CY} H${b.x0 - 8}`);
        light(g, 1, i * SEG);
        prev = b;
      });
      const real = h("g", { class: "fm-item" }, svg);
      picture(real, 904, 46 + 88, D.input, 144);
      h("text", { x: 904, y: 30, class: "fm-lab", "text-anchor": "middle", text: "실제 화면" }, real);
      light(real, 2, 0);
    }

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    function setState(k, animate) {
      svg.classList.toggle("is-still", !animate);
      lit.forEach(([el, step, delay]) => {
        el.style.transitionDelay = animate && step === k ? delay + "ms" : "0ms";
        el.classList.toggle("is-lit", k >= step);
      });
      read.innerHTML = READ[k] || "";
      play(k, animate);
    }
    onSlide(host, { step(k, how) { setState(k, how === "forward" && !still.matches); }, leave() { play(0, false); } });
    setState(0, false);
  }

  // 슬라이더·버튼을 마우스로 쓴 뒤 포커스를 놓아, 클리커의 화살표 키가 다시 장을 넘기게 한다
  document.addEventListener("pointerup", (e) => {
    const t = e.target.closest(".slide input[type=range], .slide .wm-btn");
    if (t) setTimeout(() => t.blur(), 0);
  });

  const CHARTS = { learn: chartLearn, tau: chartTau };
  // ---------- V 구조 아래쪽: 실제 숫자로 보는 압축 (slides/wm/vae-num.js) ----------
  // 단계 1 = 픽셀 4×4×3 에 필터 가중치를 곱해 더해 숫자 하나, 단계 2 = 마지막 1,024개에서 μ·σ, 노이즈를 섞어 z 한 칸
  function mountVaeNum(host) {
    const D = window.WM_VAE_NUM, A = D.sample;
    const top = host.closest(".slide").querySelector("[data-vn-top]");
    const read = host.closest(".slide").querySelector("[data-vn-read]");
    const READ = ["복원이 잘 되면 z의 숫자 32개에 화면 정보가 담겼다는 의미",
      "인코더는 숫자 <em>48개</em>에 가중치를 곱하고 더해 <em>1개</em>로 축소",
      "화면 전체에서 <em>961번</em> 반복해 <em>특징맵</em> 한 장 완성"];
    const sg = (v, n) => (v < 0 ? "−" : "") + Math.abs(v).toFixed(n);
    const svg = h("svg", { viewBox: "0 0 976 545", width: 976, height: 545, class: "wm-vs", role: "img",
      "aria-label": "픽셀 4×4×3의 숫자 48개에 필터 가중치를 곱해 더하면 특징맵의 숫자 하나가 된다. 화면 전체에서 961번 반복하면 특징맵 한 장이 된다" }, host);
    h("defs", {}, svg).innerHTML = '<marker id="vs-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="s-head"/></marker>';
    const arrow = (g, d) => h("path", { d, class: "s-line", "marker-end": "url(#vs-head)" }, g);

    // 단계 1: 큰 화면 위에서 4×4 창이 움직이고, 창 안의 숫자 48개가 특징맵 한 칸이 된다
    const g1 = h("g", { class: "vn-part" }, svg);
    const PX = 7.5, SY = 40, SW = 64 * PX;                    // 화면: 픽셀 하나 = 7.5px
    const GX = 516, Y = 62, WY = 322, PW = 56, CH = 46;       // 픽셀 값 표(위)와 가중치 표(아래), 칸 크기는 같다
    const OX = 889, OY = 150, OW = 116, OH = 80;              // 결과 숫자
    const MC = 5.6, MW = 31 * MC, MX = 976 - MW, MY = 312;           // 특징맵
    const shot = h("image", { href: VENDOR + "shots/car_81.png", x: 0, y: SY, width: SW, height: SW }, g1);
    const onShot = h("g", {}, g1), right = h("g", {}, g1);
    let lines = "";
    for (let i = 1; i < 64; i++) lines += `M${i * PX},${SY} V${SY + SW} M0,${SY + i * PX} H${SW} `;
    h("path", { d: lines, class: "vn-lines" }, onShot);
    const done = h("path", { class: "vn-done" }, onShot);
    const frame = h("rect", { x: 0, y: SY, width: SW, height: SW, class: "s-frame" }, g1);
    h("text", { x: 0, y: 24, class: "s-lab", text: "실제 화면 (64×64 픽셀)" }, onShot);
    const zl = h("path", { class: "vn-zoom" }, right);
    const win = h("g", {}, onShot), Q = 4 * PX;
    h("path", { d: [1, 2, 3].map((i) => `M${i * PX},0 V${Q} M0,${i * PX} H${Q}`).join(" "), class: "vn-win-in" }, win);
    h("rect", { x: -2, y: -2, width: Q + 4, height: Q + 4, class: "vn-win" }, win);
    function cards(y) {
      [16, 8, 0].forEach((o) => h("rect", { x: GX + o, y: y - o, width: PW * 4, height: CH * 4, class: "vn-card" }, right));
      return Array.from({ length: 16 }, (_, i) => {
        const cx = GX + (i % 4) * PW, cy = y + Math.floor(i / 4) * CH;
        return { r: h("rect", { x: cx, y: cy, width: PW, height: CH, class: "vn-cell" }, right),
          t: h("text", { x: cx + PW / 2, y: cy + 34, "text-anchor": "middle", class: "vn-num" }, right) };
      });
    }
    const pix = cards(Y), wts = cards(WY);
    const wmax = Math.max(...D.w.map(Math.abs));
    wts.forEach((c, i) => {
      const v = D.w[i], o = 0.08 + 0.72 * Math.abs(v) / wmax;
      c.r.setAttribute("style", `fill:${v >= 0 ? `rgba(47,107,235,${o})` : `rgba(91,100,117,${o * 0.8})`}`);
      c.t.textContent = v >= 0 ? "+" : "−";
    });
    h("text", { x: GX, y: 297, class: "s-op", text: "×" }, right);
    h("text", { x: GX, y: 24, class: "s-sub", text: "픽셀 값 (RGB 3장)" }, right);
    h("text", { x: GX + 34, y: 296, class: "s-sub", text: "가중치 (필터)" }, right);
    h("path", { d: `M766,${Y} H776 V${WY + CH * 4} H766`, class: "s-line" }, right);
    arrow(right, `M776,${OY} H${OX - OW / 2 - 6}`);
    h("text", { x: 802, y: OY - 14, "text-anchor": "middle", class: "s-lab", text: "합" }, right);
    const tile = h("rect", { x: OX - OW / 2, y: OY - OH / 2, width: OW, height: OH, class: "s-z" }, right);
    const out = h("text", { x: OX, y: OY + 14, "text-anchor": "middle", class: "vn-out" }, right);
    const count = h("text", { x: OX, y: OY - OH / 2 - 16, "text-anchor": "middle", class: "s-sub vn-count" }, right);
    arrow(right, `M${OX},${OY + OH / 2 + 6} V${MY - 7}`);
    h("image", { href: D.map, x: MX, y: MY, width: MW, height: MW, preserveAspectRatio: "none" }, right);
    const veil = h("path", { class: "vn-veil" }, right);
    h("rect", { x: MX, y: MY, width: MW, height: MW, class: "s-frame" }, right);
    const cell = h("rect", { width: MC + 8, height: MC + 8, class: "vn-mark" }, right);
    h("text", { x: 976, y: 522, "text-anchor": "end", class: "s-sub", text: "특징맵 31×31" }, right);

    const dark = (r, g, b) => 0.3 * r + 0.59 * g + 0.11 * b < 130;
    const rgbOf = (t) => t.match(/\d+/g).map(Number);
    // 떨어져 나와 합쳐지는 픽셀 16개와, 특징맵으로 날아가는 숫자
    const fly = A.rgb.map((rgb, i) => {
      const g = h("g", { class: "vn-fly" }, g1);
      h("rect", { width: PW, height: CH, style: `fill:${rgb}`, class: "vn-cell" }, g);
      const t = h("text", { x: PW / 2, y: 34, "text-anchor": "middle", class: dark(...rgbOf(rgb)) ? "vn-num is-on-dark" : "vn-num", text: A.g[i].toFixed(1) }, g);
      return { g, t };
    });
    const chip = h("rect", { width: OW, height: OH, class: "s-z vn-fly" }, g1);

    // 실제 화면의 모든 픽셀 값. 창이 어디에 있든 그 자리의 진짜 숫자로 계산한다
    let real = null;
    const im = new Image();
    im.onload = () => {
      const c = document.createElement("canvas");
      c.width = c.height = 64;
      const ctx = c.getContext("2d");
      ctx.drawImage(im, 0, 0);
      real = ctx.getImageData(0, 0, 64, 64).data;
    };
    im.src = window.WM_SHOT_PX.car_81;
    function look(row, col) {          // 창 안의 픽셀 16개와 합
      if (!real || (row === D.row && col === A.col)) return { rgb: A.rgb.map(rgbOf), out: A.out };
      const rgb = [];
      let sum = D.bias;
      for (let i = 0; i < 16; i++) {
        const o = ((row * 2 + Math.floor(i / 4)) * 64 + col * 2 + (i % 4)) * 4;
        rgb.push([real[o], real[o + 1], real[o + 2]]);
        for (let k = 0; k < 3; k++) sum += real[o + k] / 255 * D.wAll[i * 3 + k];
      }
      return { rgb, out: Math.max(0, sum) };
    }
    function moveTo(row, col) {        // 창과 특징맵 표시를 옮긴다
      const x = col * 2 * PX, y = SY + row * 2 * PX;
      win.setAttribute("transform", `translate(${x} ${y})`);
      zl.setAttribute("d", `M${x + Q + 2},${y - 2} L${GX},${Y} M${x + Q + 2},${y + Q + 2} L${GX},${Y + CH * 4}`);
      cell.setAttribute("x", MX + col * MC - 4); cell.setAttribute("y", MY + row * MC - 4);
    }
    function fill(row, col) {          // 픽셀 값 표와 결과 숫자
      const s = look(row, col);
      pix.forEach((c, k) => {
        c.r.setAttribute("style", `fill:rgb(${s.rgb[k].join(",")})`);
        c.t.setAttribute("class", dark(...s.rgb[k]) ? "vn-num is-on-dark" : "vn-num");
        c.t.textContent = (s.rgb[k][1] / 255).toFixed(1);
      });
      out.textContent = s.out.toFixed(2);
    }
    function veilTo(n) {               // 앞에서부터 n 칸을 채운 특징맵, 지나온 화면
      const r = Math.floor(n / 31), q = n % 31, y = MY + r * MC, x = MX + q * MC;
      veil.setAttribute("d", n >= 961 ? "" : `M${x},${y} H${MX + MW} V${MY + MW} H${MX} V${y + MC} H${x} Z`);
      const py = SY + r * 2 * PX;
      done.setAttribute("d", n <= 0 || n >= 961 ? "" : `M0,${SY} H${SW} V${py} H${q * 2 * PX} V${py + 2 * PX} H0 Z`);
    }
    const ease = (p) => (p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2);
    const part = (t, a, d) => Math.max(0, Math.min(1, (t - a) / d));
    const mix = (a, b, p) => a.map((v, j) => v + (b[j] - v) * p);
    const place = (n, [x, y, sx, sy], o) => { n.setAttribute("transform", `translate(${x.toFixed(2)} ${y.toFixed(2)}) scale(${sx.toFixed(4)} ${sy.toFixed(4)})`); n.style.opacity = o; };
    const T = { go: 500, lift: 1400, read: 2100, sum: 3600, chip: 5300, chipEnd: 5900, scan: 6600, scanEnd: 17600, loop: 21500 };
    let say = -1, drawn = -1e9;
    const setRead = (k) => { if (say !== k) { say = k; read.innerHTML = READ[k] || ""; } };
    function film(t) {
      const scanning = t >= T.scan;
      pix.forEach((c) => { const on = t >= T.lift ? 1 : 0; c.r.style.opacity = on; c.t.style.opacity = on; });
      let sum = D.bias, came = 0;
      fly.forEach((f, i) => {
        const cx = i % 4, cy = Math.floor(i / 4);
        const a = [(A.col * 2 + cx) * PX, SY + (D.row * 2 + cy) * PX, PX / PW, PX / CH], b = [GX + cx * PW, Y + cy * CH, 1, 1];
        const c = [GX + cx * PW, WY + cy * CH, 1, 1], d = [OX - PW / 4, OY - CH / 4, 0.5, 0.5];
        const s0 = T.read + i * 30, s1 = T.sum + i * 70, p1 = part(t, T.go + i * 18, 620), p2 = part(t, s0, 520), p3 = part(t, s1, 340);
        let pos = mix(a, b, ease(p1));
        if (t >= s0) pos = mix(b, c, ease(p2));
        if (t >= s1) pos = mix(c, d, p3 * p3);
        f.t.style.opacity = t < T.lift ? ease(p1) : 1;
        place(f.g, pos, p1 <= 0 || p3 >= 1 ? 0 : 1);
        if (p3 >= 1) { sum += D.part[i]; came += 1; }
      });
      tile.style.opacity = came ? 1 : 0.15;
      tile.setAttribute("transform", `translate(${OX} ${OY}) scale(${came ? 0.88 + 0.12 * came / 16 : 1}) translate(${-OX} ${-OY})`);
      const pc = part(t, T.chip, T.chipEnd - T.chip);
      place(chip, mix([OX - OW / 2, OY - OH / 2, 1, 1], [MX + A.col * MC, MY + D.row * MC, MC / OW, MC / OH], ease(pc)), pc > 0 && !scanning ? 1 : 0);
      cell.style.opacity = t >= T.chipEnd ? 1 : 0;
      setRead(scanning ? 2 : 1);
      if (!scanning) {
        if (drawn > 0 || drawn === -1e9) { moveTo(D.row, A.col); fill(D.row, A.col); veilTo(0); count.textContent = ""; drawn = 0; }
        out.textContent = came === 16 ? A.out.toFixed(2) : came ? sg(sum, 2) : "";
        return;
      }
      // 왼쪽 위부터 961칸. 처음엔 한 칸씩 보이게 천천히, 갈수록 빠르게
      const p = part(t, T.scan, T.scanEnd - T.scan), n = Math.min(960, Math.floor(p * p * 961)), r = Math.floor(n / 31), q = n % 31;
      moveTo(r, q);
      veilTo(p >= 1 ? 961 : n + 1);
      count.textContent = `${n + 1} / 961`;
      if (t - drawn > 80 || p >= 1) { fill(r, q); drawn = t; }
    }
    function zoomTo(p) {               // 왼쪽 VAE 구조의 실제 화면(84px)이 커져 자리를 잡는다
      const w = 84 + (SW - 84) * p, y = 8 + (SY - 8) * p, x = -(358 - VAE_DX) * (1 - p);
      [shot, frame].forEach((n) => { n.setAttribute("x", x); n.setAttribute("y", y); n.setAttribute("width", w); n.setAttribute("height", w); });
      onShot.style.opacity = right.style.opacity = p >= 1 ? 1 : 0;
    }
    function filmOff() {               // 움직임 없이 보는 마지막 모습
      [...fly.map((f) => f.g), chip].forEach((n) => { n.style.opacity = 0; });
      pix.forEach((c) => { c.r.style.opacity = 1; c.t.style.opacity = 1; });
      tile.style.opacity = 1; tile.removeAttribute("transform"); cell.style.opacity = 1;
      zoomTo(1); moveTo(D.row, A.col); fill(D.row, A.col); veilTo(961); count.textContent = ""; drawn = -1e9;
    }

    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0;
    function filmPlay(zoom) {
      const t0 = performance.now() + (zoom ? 800 : 0);
      const go = (now) => {
        const t = now - t0;
        zoomTo(zoom ? ease(part(t, -800, 800)) : 1);
        film(Math.max(0, t) % T.loop);
        raf = requestAnimationFrame(go);
      };
      raf = requestAnimationFrame(go);
    }
    function setState(k, animate) {
      cancelAnimationFrame(raf);
      g1.classList.toggle("is-on", k === 1);
      top.classList.toggle("is-off", k === 1);
      setRead(k);
      filmOff();
      if (k === 1 && !still.matches) { if (animate) zoomTo(0); film(0); filmPlay(animate); }
    }
    onSlide(host, { step(k, how) { setState(k, how === "forward" && !still.matches); }, leave() { cancelAnimationFrame(raf); } });
    setState(0, false);
  }

  // ---------- LLM 의 예측: 문장 뒤 빈칸에 올 단어를 하나씩 고른다 ----------
  // 단계 0 은 빈칸만, 단계 1 부터 후보 막대가 자라고 가장 긴 단어가 빈칸으로 날아간다(두 번)
  function mountPredict(host) {
    const svg = h("svg", { viewBox: "0 0 1632 490", width: 1632, height: 490, class: "wm-vs", role: "img",
      "aria-label": "공이 책상 끝으로 굴러간다. 공은 곧, 다음 빈칸에 LLM이 바닥으로, 떨어진다를 차례로 골라 문장을 완성한다" }, host);
    const BH = 100, GAP = 14, BX = 270, ROW = 78, RY = 232;
    const wide = (w) => w.replace(".", "").length * 52 + 44 + (w.endsWith(".") ? 10 : 0);
    let x = 0;
    const box = (w) => {
      const cw = wide(w), g = h("g", {}, svg);
      const r = h("rect", { x: x + 1.5, y: 1.5, width: cw - 3, height: BH, class: "s-box" }, g);
      const t = h("text", { x: x + cw / 2, y: 72, "text-anchor": "middle", class: "pr-word", text: w }, g);
      const o = { g, r, t, x: x + 1.5, w: cw - 3, word: w };
      x += cw + GAP;
      return o;
    };
    ["공이", "책상", "끝으로", "굴러간다.", "공은", "곧"].forEach(box);
    const slots = ["바닥으로", "떨어진다."].map(box);
    const CAND = [[["바닥으로", 1100], ["멈춘다", 300], ["다시", 150]], [["떨어진다", 1240], ["구른다", 230], ["향한다", 110]]];
    const list = h("g", {}, svg);
    h("text", { x: 0, y: 196, class: "s-sub", text: "다음 단어 후보" }, list);
    const rows = [0, 1, 2].map((i) => ({
      t: h("text", { x: 0, y: RY + i * ROW + 42, class: "pr-cand" }, list),
      r: h("rect", { x: BX, y: RY + i * ROW, width: 1, height: 56, class: "bg-bar" }, list),
    }));
    const fly = h("g", {}, svg);                  // 고른 단어는 상자째 옮겨 가 빈칸에 끼워진다
    const fr = h("rect", { class: "s-box pr-new" }, fly), ft = h("text", { "text-anchor": "middle", class: "pr-word s-accent" }, fly);

    const ROUND = 2.6, END = ROUND * 2 + 3.2;     // 단어 하나에 2.6초, 완성된 문장으로 3.2초
    const clamp = (v) => Math.max(0, Math.min(1, v));
    const ease = (p) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
    function draw(t) {                            // t < 0 이면 빈칸만
      const now = t < 0 ? 0 : Math.min(1, Math.floor(t / ROUND)), u = t - now * ROUND;
      slots.forEach((s, i) => {
        const filled = i < now || (i === now && u >= 2.1);
        s.g.style.opacity = i <= now ? 1 : 0;
        s.r.setAttribute("class", filled ? "s-box pr-new" : "pr-slot");
        s.t.setAttribute("class", "pr-word s-accent");
        s.t.textContent = filled ? s.word : i === now && t >= 0 && u >= 1.5 ? "" : "?";
      });
      list.style.opacity = t < 0 ? 0 : 1;
      const grow = 1 - Math.pow(1 - clamp((u - 0.1) / 0.8), 3), picked = u >= 1.2;
      rows.forEach((r, i) => {
        const [w, len] = CAND[now][i];
        r.t.textContent = w;
        r.r.setAttribute("width", Math.max(1, len * grow));
        r.r.setAttribute("class", picked && i === 0 ? "s-z" : "bg-bar");
        r.t.setAttribute("class", picked && i === 0 ? "pr-cand s-accent" : "pr-cand");
      });
      const p = ease(clamp((u - 1.5) / 0.6)), to = slots[now], word = CAND[now][0][0];
      const mix = (from, end) => from + (end - from) * p, w = mix(word.length * 36 + 32, to.w), bh = mix(60, BH), bx = mix(-16, to.x), by = mix(RY - 2, 1.5);
      fly.style.opacity = t >= 0 && u >= 1.5 && u < 2.1 ? 1 : 0;
      fr.setAttribute("x", bx); fr.setAttribute("y", by); fr.setAttribute("width", w); fr.setAttribute("height", bh);
      ft.textContent = word;
      ft.setAttribute("x", bx + w / 2); ft.setAttribute("y", by + bh / 2 + mix(14, 20.5));
      ft.style.fontSize = mix(40, 58) + "px";
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let raf = 0, t0 = 0;
    const loop = (now) => { draw(Math.max(0, (now - t0) / 1000) % END); raf = requestAnimationFrame(loop); };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    onSlide(host, {
      step(k, how) {
        if (raf && how === "forward" && k === 2) return;   // 설명만 바뀌는 단계에서는 이어서 돈다
        stop();
        if (k === 0) { draw(-1); return; }
        if (still.matches) { draw(END - 0.01); return; }
        t0 = performance.now(); draw(0); raf = requestAnimationFrame(loop);
      },
      leave: stop,
    });
    draw(-1);
  }

  // ---------- 구조 하나(논문 그림 8)에서 V·M·C 를 차례로 보이고, 단계 4 에 세 칸(그림 4)으로 이어 붙인다 ----------
  function mountBuild(host) {
    const svg = h("svg", { viewBox: "0 0 1920 1080", width: 1920, height: 1080, class: "wm-vmc wm-build", role: "img",
      "aria-label": "환경에서 온 화면을 V가 z로 압축하고, M이 h를 만들고, C가 z와 h로 행동을 골라 환경에 돌려준다. 이어서 같은 구조 세 개가 h로 이어진다" }, host);
    h("defs", {}, svg).innerHTML = '<marker id="bd-head" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" class="v-head"/></marker>';
    const line = (g, d, head) => h("path", head === false ? { d, class: "v-line" } : { d, class: "v-line", "marker-end": "url(#bd-head)" }, g);
    const text = (g, x, y, cls, t, anchor) => h("text", { x, y, class: cls, text: t, "text-anchor": anchor || "start" }, g);

    // 그림 8 모양의 선과 글자 (단계 0~3)
    // 묶음 이름 = 함께 켜지는 설명(예: "vm" 은 V 와 M 을 설명할 때 모두 켜짐)
    const one = {};
    ["v", "vm", "mc", "c", "w"].forEach((n) => { one[n] = h("g", { class: "bd-one" }, svg); });
    h("rect", { x: 410, y: 357, width: 334, height: 446, class: "bd-world" }, one.w);
    text(one.w, 396, 716, "bd-wname", "World Model", "end");
    line(one.v, "M444,293 H239 V382"); line(one.v, "M340,484 H438");
    text(one.v, 239, 616, "v-name-sub", "화면", "middle");
    line(one.vm, "M577,518 V638"); text(one.vm, 560, 566, "v-key", "z", "end");
    line(one.mc, "M710,707 H839"); text(one.mc, 790, 748, "v-key", "h", "middle");
    line(one.c, "M577,611 H839"); text(one.c, 790, 598, "v-key", "z", "middle");
    line(one.c, "M927,659 H960 V293 H716"); text(one.c, 946, 338, "v-name-sub", "행동", "end");
    line(one.mc, "M960,659 V834 H577 V777"); text(one.mc, 946, 822, "v-name-sub", "행동", "end");
    h("rect", { x: 444, y: 262, width: 266, height: 62, class: "v-box" }, one.c);
    text(one.c, 577, 304, "v-name", "게임 환경", "middle");

    // 세 칸 모양
    const COL = [370, 630, 890], YB = { i: 312, v: 430, m: 575, c: 720 }, A = { i: [239, 484], v: [577, 484], m: [577, 707], c: [880, 659] };
    const names = h("g", { class: "bd-late" }, svg);
    [["화면", 323, "v-name-sub"], ["VAE", 441, "v-name"], ["MDN-RNN", 586, "v-name"], ["컨트롤러", 731, "v-name"], ["행동", 816, "v-name-sub"]].forEach(([t, y, c]) => text(names, 144, y, c, t));
    const edges = COL.map((x, i) => {
      const g = h("g", { class: "bd-late" }, svg);
      line(g, `M${x},366 V391`); line(g, `M${x},465 V536`); text(g, x + 12, 512, "v-key", "z");
      line(g, `M${x},490 H${x - 66} V720 H${x - 49}`); line(g, `M${x},610 V681`); text(g, x + 12, 656, "v-key", "h");
      line(g, `M${x},755 V804`);
      if (i === 2) { line(g, `M${x + 45},575 H1000`); text(g, 968, 562, "v-key", "h", "middle"); }
      return g;
    });
    const links = [0, 1].map((i) => {
      const g = h("g", { class: "bd-late" }, svg);
      line(g, `M${COL[i] + 45},575 H${COL[i + 1] - 49}`); text(g, (COL[i] + COL[i + 1]) / 2 - 14, 562, "v-key", "h", "middle");
      return g;
    });
    const shots = ["car_81", "car_441", "car_661"];
    const nodes = COL.map((_, i) => {
      const o = {};
      ["i", "v", "m", "c"].forEach((k) => {
        const g = h("g", { class: "bd-node" }, svg);
        if (k === "i") h("image", { href: VENDOR + "shots/" + shots[i] + ".png", x: -50, y: -50, width: 100, height: 100, class: "v-shot" }, g);
        else {
          if (i === 0) {
            const a = h("g", { class: "bd-a" }, g);
            if (k === "v") h("polygon", { points: "-133,-95 -37,-32 37,-32 133,-95 133,95 37,32 -37,32 -133,95", class: "v-box" }, a);
            if (k === "m") h("rect", { x: -133, y: -63, width: 266, height: 126, class: "v-box" }, a);
            if (k === "c") h("polygon", { points: "-35,-79 -35,79 47,0", class: "v-box" }, a);
            text(a, k === "c" ? -8 : 0, 11, "v-letter", { v: "VAE (V)", m: "MDN-RNN (M)", c: "C" }[k], "middle");
          }
          const b = h("g", { class: "bd-b" }, g);
          if (k === "v") h("polygon", { points: "-62,-35 62,-35 36,35 -36,35", class: "v-box" }, b);
          else h("rect", { x: -45, y: -35, width: 90, height: 70, class: "v-box" }, b);
          text(b, 0, 11, "v-letter", k.toUpperCase(), "middle");
        }
        o[k] = g;
      });
      return o;
    });
    const at = (g, x, y, s) => { g.style.transform = `translate(${x}px, ${y}px) scale(${s})`; };
    const toCol = (i, c) => ["i", "v", "m", "c"].forEach((k) => at(nodes[i][k], COL[c], YB[k], 1));
    const show = (i, on) => ["i", "v", "m", "c"].forEach((k) => nodes[i][k].classList.toggle("is-on", on));
    let timers = [];
    const clear = () => { timers.forEach(clearTimeout); timers = []; };
    const after = (ms, f) => timers.push(setTimeout(f, ms));
    function single(k) {
      svg.classList.remove("is-three");
      ["i", "v", "m", "c"].forEach((n) => at(nodes[0][n], A[n][0], A[n][1], n === "i" ? 1.9 : 1));
      show(0, true); show(1, false); show(2, false); toCol(1, 0); toCol(2, 1);
      [names, ...edges, ...links].forEach((g) => g.classList.remove("is-on"));
      const key = [null, "v", "m", "c"][k];
      ["v", "m", "c"].forEach((n) => {
        nodes[0][n].classList.toggle("is-dim", !!key && n !== key);
        nodes[0][n].classList.toggle("is-key", n === key);
      });
      ["v", "vm", "mc", "c"].forEach((n) => one[n].classList.toggle("is-dim", !!key && !n.includes(key)));
      nodes[0].i.classList.toggle("is-dim", !!key && key !== "v");
    }
    function three(animate) {
      ["i", "v", "m", "c"].forEach((n) => nodes[0][n].classList.remove("is-dim", "is-key"));
      svg.classList.add("is-three");
      toCol(0, 0);
      const t = animate ? [700, 1300, 2000, 2500, 3200] : [0, 0, 0, 0, 0];
      const run = [
        () => { names.classList.add("is-on"); edges[0].classList.add("is-on"); },
        () => { show(1, true); toCol(1, 1); },
        () => { edges[1].classList.add("is-on"); links[0].classList.add("is-on"); },
        () => { show(2, true); toCol(2, 2); },
        () => { edges[2].classList.add("is-on"); links[1].classList.add("is-on"); },
      ];
      run.forEach((f, i) => (animate ? after(t[i], f) : f()));
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    onSlide(host, {
      step(k, how) {
        clear();
        const animate = how === "forward" && !still.matches;
        svg.classList.toggle("is-still", !animate && how !== "back");
        if (k < 4) single(k);
        else { if (animate) single(0); svg.getBoundingClientRect(); three(animate); }
      },
      leave() { clear(); left = { view: "big", key: "", t: performance.now() }; },
    });
    single(0);
  }

  // ---------- 같은 화면에서 핸들만 다르게 했을 때 M 의 예측 (미리 뽑은 media/wm/branch.png, 22칸 × 왼쪽·직진·오른쪽) ----------
  function mountBranch(host) {
    const N = 16, cs = Array.from(host.querySelectorAll("canvas"));
    cs.forEach((c) => { c.width = 64; c.height = 64; });
    const img = new Image();
    const put = (c, k, r) => c.getContext("2d").drawImage(img, k * 64, r * 64, 64, 64, 0, 0, 64, 64);
    function frame(k) {
      cs.forEach((c) => (c.dataset.branch === "now" ? put(c, 0, 1) : put(c, k, +c.dataset.branch)));
    }
    const still = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer = 0, k = 0, on = false;
    function stop() { clearInterval(timer); timer = 0; }
    function play() {
      stop();
      if (!on || !img.complete) return;
      if (still.matches) { frame(N - 1); return; }
      k = 0; frame(0);
      timer = setInterval(() => { k = (k + 1) % (N + 14); frame(Math.min(k, N - 1)); }, 110);   // 끝에서 1.5초 멈췄다 다시. 그림은 22칸이지만 길이 사라지는 데까지만 쓴다
    }
    img.onload = () => { frame(0); play(); };
    img.src = "media/wm/branch.png";
    onSlide(host, { step(n, how) { on = n >= 1; if (n === 2 && how === "forward" && timer) return; play(); if (!on && img.complete) frame(0); }, leave() { on = false; stop(); } });
  }

  // ---------- 단계마다 바뀌는 설명 한 줄: <p data-notes='["0","1","2"]'> ----------
  function mountNotes(el) {
    const N = JSON.parse(el.dataset.notes);
    onSlide(el, { step(k) { el.innerHTML = N[Math.min(k, N.length - 1)]; } });
    el.innerHTML = N[0];
  }

  // 시간선: 넘길 때마다 새로 나오는 영상은 처음부터 튼다
  function mountTimeline(host) {
    const items = [...host.querySelectorAll(".wm-tl-item")];
    onSlide(host, { step(k, how) {
      // 처음엔 모두 또렷하게, 넘기기 시작하면 지금 것은 파랑, 아직 안 나온 것은 흐리게
      items.forEach((el, i) => { el.classList.toggle("is-now", k === i + 1); el.classList.toggle("is-next", k > 0 && i + 1 > k); });
      const v = how === "forward" && host.querySelector(`video[data-step="${k}"]`);
      if (v) v.currentTime = 0;
    } });
  }
  const DEMOS = { timeline: mountTimeline, build: mountBuild, branch: mountBranch, predict: mountPredict, "vae-num": mountVaeNum, vae: mountVae, "vae-enc": mountFmaps, "vae-dec": mountFmaps, "dream-car": mountDream, "dream-doom": mountDream };
  document.querySelectorAll("[data-chart]").forEach((el) => CHARTS[el.dataset.chart](el));
  document.querySelectorAll("[data-demo]").forEach((el) => DEMOS[el.dataset.demo](el));
  document.querySelectorAll("[data-vmc]").forEach(mountVmc);
  document.querySelectorAll("[data-notes]").forEach(mountNotes);
})();

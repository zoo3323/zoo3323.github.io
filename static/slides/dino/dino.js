// DINO 덱의 그림과 체험. 장마다 data-demo 이름으로 붙는다.
(() => {
  const still = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const css = (n) => getComputedStyle(document.documentElement).getPropertyValue(n).trim();
  const INK = css("--ink"), INK2 = css("--ink-2"), ACC = css("--accent"), LINE = css("--line");

  // 한 장에 여러 요소가 단계 신호를 받을 수 있게 묶는다
  function onSlide(el, { step, leave }) {
    const s = el.closest(".slide");
    if (!s.kd) {
      s.kd = [];
      s.deckStep = (k, how) => s.kd.forEach((h) => h.step && h.step(k, how));
      s.deckLeave = () => s.kd.forEach((h) => h.leave && h.leave());
    }
    s.kd.push({ step, leave });
  }
  // 그 장이 보일 때만 도는 애니메이션. draw(지난 ms)
  function loop(host, draw) {
    let id = 0, t0 = 0;
    const tick = (t) => { if (!t0) t0 = t; draw(t - t0); id = requestAnimationFrame(tick); };
    const stop = () => { cancelAnimationFrame(id); id = 0; };
    onSlide(host, { step(k, how) { if (still) { draw(6000); return; } if (!id || how === "replay") { stop(); t0 = 0; id = requestAnimationFrame(tick); } }, leave: stop });
  }
  const svg = (host, label, inner) => {
    host.insertAdjacentHTML("beforeend", `<svg class="kd" width="1920" height="1080" viewBox="0 0 1920 1080" role="img" aria-label="${label}"><defs><marker id="h-${host.dataset.demo}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto"><path d="M0,0 L10,5 L0,10 z" fill="${INK2}"/></marker></defs>${inner}</svg>`);
    return host.lastElementChild;
  };
  const arrow = (host, d, extra = "") => `<path class="line" d="${d}" marker-end="url(#h-${host.dataset.demo})" ${extra}/>`;
  const T = (x, y, cls, s, extra = "") => `<text x="${x}" y="${y}" class="${cls}" ${extra}>${s}</text>`;
  // 사람 그림. 교사는 학사모를 쓴다. (x, y) 는 발밑 가운데
  const person = (x, y, k, who, extra = "") => `<g transform="translate(${x} ${y}) scale(${k})" ${extra}><path class="pl ${who}" d="M-40,0 V-26 a28,28 0 0 1 28,-28 H12 a28,28 0 0 1 28,28 V0 Z"/><path class="pf ${who}" d="M-13,-54 a13,13 0 0 0 26,0"/><circle class="pl ${who}" cx="0" cy="-100" r="29"/><path class="pf ${who}" d="M-10,-104 v3 M10,-104 v3 M-9,-88 q9,8 18,0"/>${who === "t" ? '<path class="t" d="M-50,-128 L0,-152 L50,-128 L0,-104 Z" stroke="#000" stroke-width="3"/><path class="pf" d="M42,-128 V-98"/>' : ""}</g>`;
  function rng(a) { return () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }
  const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));

  const soft = (z, t = 1) => { const m = Math.max(...z), e = z.map((v) => Math.exp((v - m) / t)), s = e.reduce((a, b) => a + b); return e.map((v) => v / s); };
  const wa = (n) => "013678".includes(n) ? "과" : "와";   // 숫자 읽는 소리의 받침에 맞춘 조사
  const D = {};

  // 신경망 그림과 그 위를 흐르는 신호
  const net = (x0, y0, w, H, layers, n, r, cls) => {
    const P = Array.from({ length: layers }, (_, i) => Array.from({ length: n }, (_, j) => [x0 + w * i / (layers - 1), y0 + H * (j + .5) / n])); let s = "";
    for (let i = 1; i < layers; i++) P[i - 1].forEach((a) => P[i].forEach((b) => { s += `<path class="edge" d="M${a} L${b}"/>`; }));
    return [`<g class="kd-net" data-net>${s}${P.flat().map((p) => `<circle class="${cls}" cx="${p[0]}" cy="${p[1]}" r="${r}"/>`).join("")}<g></g></g>`, P];
  };
  const flow = (g, P, seed, dur, n, r = 8) => {
    const R = rng(seed), way = Array.from({ length: n }, () => P.map((l) => l[Math.floor(R() * l.length)])); g.innerHTML = way.map(() => `<circle r="${r}" fill="#fff" stroke="${ACC}" stroke-width="5"/>`).join("");
    return (t) => { const u = (t % dur) / dur * (P.length - 1), i = Math.min(P.length - 2, Math.floor(u)), f = u - i; [...g.children].forEach((c, k) => { const p = way[k][i], q = way[k][i + 1]; c.setAttribute("cx", p[0] + (q[0] - p[0]) * f); c.setAttribute("cy", p[1] + (q[1] - p[1]) * f); }); };
  };

  const DIST = [.55, .2, .85, .4, .12], FIRST = [.2, .75, .3, .15, .6];
  const distBars = (x, cls) => DIST.map((v, i) => `<rect class="bar ${cls}" x="${x}" y="${418 + i * 40}" width="250" height="26" style="transform:scaleX(${v})"/>`).join("");
  const signals = (h, el, L) => { const G = [...el.querySelectorAll("[data-net] > g")], F = L.map(([P, dur, n], i) => flow(G[i], P, 5 + i * 4, dur, n)); loop(h, (t) => F.forEach((f) => f(t))); };

  // 교사와 학생의 개념: 큰 모델의 실력을 작은 모델로 옮긴다
  D.teach = (h) => {
    const [a, A] = net(160, 320, 440, 380, 6, 7, 15, "t"), [b, B] = net(1200, 410, 220, 200, 3, 3, 15, "s");
    const el = svg(h, "큰 모델이 교사, 작은 모델이 학생이 되어 학생이 교사의 답을 따라 배운다", `
      <g data-step="1">${a}</g><g data-step="1" data-until="3">${T(144, 290, "body", "큰 모델")}</g>
      <g data-step="2">${b}</g><g data-step="2" data-until="3">${T(1184, 290, "body acc", "작은 모델")}</g>
      <g data-step="3">${person(176, 298, .56, "t")}${T(226, 290, "body", "교사 (큰 모델)")}${person(1210, 298, .56, "s")}${T(1256, 290, "body acc", "학생 (작은 모델)")}</g>
      <g data-step="4">${distBars(670, "t")}${T(790, 390, "body mid", "교사의 답")}</g>
      <g data-step="4" class="kd-copy">${distBars(1490, "s")}${T(1610, 390, "body acc mid", "학생의 답")}</g>
      <g data-step="4">${arrow(h, "M960,510 H1130")}${T(1045, 480, "body acc mid", "따라 하기")}</g>`);
    const S = [...el.querySelectorAll(".kd-copy rect")], put = (Q) => S.forEach((r, i) => { r.style.transform = `scaleX(${Q[i]})`; }); let id = 0;
    onSlide(h, { step(k) { clearTimeout(id); put(FIRST); if (k >= 4) id = setTimeout(() => put(DIST), still ? 0 : 1200); }, leave() { clearTimeout(id); } });
    signals(h, el, [[A, 4200, 5], [B, 1100, 2]]);
  };

  // 라벨은 정답 하나, 교사의 답은 닮은 정도까지 알려 준다
  D.hint = (h) => {
    const N = ["개", "늑대", "고양이", "의자"], L = [1, 0, 0, 0], Q = [.78, .16, .05, .01], y = (i) => 330 + i * 92;
    const col = (x, V, cls) => V.map((v, i) => `<rect class="track" x="${x}" y="${y(i)}" width="330" height="60"/><rect class="${cls}" x="${x}" y="${y(i)}" width="${v * 330}" height="60"/>${T(x + 350, y(i) + 44, "body", Math.round(v * 100) + "%", cls === "s" ? `style="fill:${ACC}"` : "")}`).join("");
    svg(h, "라벨은 개 100%라고만 알려 주지만, 교사의 답은 늑대와도 조금 닮았다는 것까지 알려 준다", `<image href="media/dog.jpg" x="144" y="262" width="440" height="440"/>
      <g data-step="1">${N.map((n, i) => T(770, y(i) + 44, "body end", n)).join("")}<g class="kd-off">${T(800, 290, "body", "라벨")}${col(800, L, "t")}</g></g>
      <g data-step="2">${T(1330, 290, "body acc", "교사의 답")}${col(1330, Q, "s")}</g>`);
    onSlide(h, { step(k) { h.classList.toggle("is-lost", k >= 3); } });
  };

  // 큰 교사도 사람의 라벨로 배웠다. 라벨을 쓰지 않는 DINO는 이런 교사를 쓸 수 없다
  D.origin = (h) => {
    const [a, A] = net(1180, 320, 440, 380, 6, 7, 15, "t"), P = [["dog", "개"], ["boat", "배"], ["bike", "자전거"], ["giraffe", "기린"]];
    const el = svg(h, "사람이 라벨을 붙인 사진으로 큰 교사를 가르친다. 라벨이 없으면 큰 교사도 만들 수 없다", `
      <g data-step="1">${P.map(([f], i) => `<image href="media/${f}.jpg" x="${430 + i % 2 * 230}" y="${270 + (i > 1) * 230}" width="215" height="215" preserveAspectRatio="xMidYMid slice"/>`).join("")}</g>
      <g data-step="1"><g class="kd-off gone">${person(260, 690, 1.7, "w")}${P.map(([, n], i) => { const w = 64 + n.length * 36; return `<g><rect x="${442 + i % 2 * 230}" y="${282 + (i > 1) * 230}" width="${w}" height="60" rx="30" fill="${ACC}"/>${T(442 + i % 2 * 230 + w / 2, 325 + (i > 1) * 230, "body mid", n, 'style="font-size:38px;fill:#000"')}</g>`; }).join("")}${arrow(h, "M920,510 H1120")}${T(1015, 480, "body mid", "학습")}</g></g>
      <g data-step="1">${T(1164, 290, "body", "교사 (큰 모델)")}<g class="kd-off">${a}</g></g>
      <g data-step="2">${T(1400, 580, "big mid", "?", `style="font-size:200px;fill:${ACC}"`)}</g>`);
    onSlide(h, { step(k) { h.classList.toggle("is-lost", k >= 2); } });
    signals(h, el, [[A, 4200, 5]]);
  };

  // DINO의 학습 한 바퀴: 학생을 복사해 교사로 세우고, 학생은 교사의 답을 따라 하며, 교사에는 학생을 조금씩 섞는다
  D.learn = (h) => {
    const bars = (y, cls, id) => [0, 1, 2, 3].map((i) => `<rect class="track" x="1210" y="${y + i * 40}" width="260" height="30"/><rect class="bar ${cls}" data-b="${id}${i}" x="1210" y="${y + i * 40}" width="260" height="30"/>`).join("");
    const part = (x, y, w, v) => `<svg x="${x}" y="${y}" width="${w}" height="${w}" viewBox="${v}" style="overflow:hidden"><image href="media/boat.jpg" width="440" height="440"/></svg>`;
    const el = svg(h, "학생을 복사해 교사로 세운다. 교사는 큰 조각, 학생은 작은 조각을 보고 답을 낸 뒤, 학생은 교사의 답을 따라 배우고 교사에는 학생이 조금씩 섞인다", `<g data-step="1"><image href="media/boat.jpg" x="144" y="352" width="340" height="340"/>
        ${arrow(h, "M500,580 L590,660")}${part(640, 588, 150, "130 230 120 120")}<rect class="sbox" style="stroke-width:3" x="640" y="588" width="150" height="150"/>${person(1000, 735, 1, "s")}${T(1000, 775, "lab mid acc", "학생")}</g>
      <g data-step="1" data-until="2"><rect x="910" y="315" width="180" height="170" rx="20" fill="none" stroke="${INK2}" stroke-width="4" stroke-dasharray="12 12"/>${T(1000, 432, "big mid", "?", `style="font-size:96px;fill:${INK}"`)}${T(1000, 525, "lab mid", "교사")}</g>
      <g data-step="2"><g class="kd-self-net"><g class="me">${person(1000, 465, 1, "s")}</g><g class="you">${person(1000, 465, 1, "t")}</g></g></g><g data-step="2" class="kd-late">${T(1000, 525, "lab mid", "교사")}</g>
      <g data-step="3">${arrow(h, "M500,470 L590,390")}${part(610, 282, 210, "60 60 330 330")}<rect class="frame" x="610" y="282" width="210" height="210"/>${arrow(h, "M1090,400 H1190")}${arrow(h, "M1090,670 H1190")}${bars(318, "t", "t")}${bars(590, "s", "s")}</g>
      <g data-step="4"><path data-f="0" class="line" style="stroke:${ACC};stroke-width:6" d="M1490,395 C1580,430 1580,620 1490,665"/><circle data-c="0" r="12" class="s"/>${T(1580, 520, "body acc", "① 따라")}${T(1580, 570, "body acc", "배우기")}</g>
      <g data-step="5"><path data-f="1" class="line" style="stroke:${INK};stroke-width:6" d="M905,665 C850,620 850,450 905,405"/><circle data-c="1" r="12" class="t"/>${T(846, 556, "body end", "② 조금씩 섞기")}</g>`);
    const t = [.08, .92, .3, .12], s0 = [.55, .3, .6, .4];
    onSlide(h, { step(k) { h.classList.toggle("is-self", k >= 2); t.forEach((v, i) => { el.querySelector(`[data-b="t${i}"]`).style.transform = `scaleX(${v})`; el.querySelector(`[data-b="s${i}"]`).style.transform = `scaleX(${k >= 4 ? v : s0[i]})`; }); } });
    const F = [0, 1].map((i) => el.querySelector(`[data-f="${i}"]`)), C = [0, 1].map((i) => el.querySelector(`[data-c="${i}"]`));
    loop(h, (q) => F.forEach((f, i) => { const p = f.getPointAtLength(f.getTotalLength() * ((q / 1500 + i * .5) % 1)); C[i].setAttribute("cx", p.x); C[i].setAttribute("cy", p.y); }));
  };

  D.collapse = (h) => {
    const im = ["dog", "boat", "bike", "giraffe"], common = [0, 6, .2, 0], own = [[2, .2, .1, .4], [.1, 1.8, .5, 0], [.3, .2, 2, .1], [.5, 0, .1, 2]];
    const raw = own.map((o) => o.map((v, j) => v + common[j])), mean = common.map((_, j) => raw.reduce((a, q) => a + q[j], 0) / 4);
    const el = svg(h, "사진 네 장에 대한 답. 두 장치를 켜고 끄면 답이 한쪽으로 몰리거나, 모두 흐려지거나, 사진마다 달라진다", im.map((n, i) => { const x = 144 + i * 424; return `<image href="media/${n}.jpg" x="${x}" y="256" width="360" height="236" preserveAspectRatio="xMidYMid slice"/>` + common.map((_, j) => `<rect class="track" x="${x}" y="${512 + j * 42}" width="360" height="30"/><rect class="bar s" data-b="${i}${j}" x="${x}" y="${512 + j * 42}" width="360" height="30"/>`).join(""); }).join(""));
    h.insertAdjacentHTML("beforeend", `<div data-no-advance class="kd-controls" style="left:144px;top:706px;gap:16px"><button type="button" class="kd-btn">한쪽 쏠림 막기 (centering)</button><button type="button" class="kd-btn">답을 뚜렷하게 (sharpening)</button></div><p class="kd-note"></p>`);
    const B = [...h.querySelectorAll(".kd-btn")], note = h.querySelector(".kd-note"); let on = [0, 0];
    const SAY = { "01": "뚜렷하게만 하면 모든 사진에 <b>같은 답</b>. 배운 것이 없음", "10": "먼저 centering으로 쏠림을 막음. 하지만 모든 답이 <b>비슷비슷</b>함", "11": "이어서 sharpening으로 뚜렷하게 하면 <em>사진마다 다른 답</em>이 나옴", "00": "둘 다 없으면 <b>한쪽으로 치우치고 흐릿한 답</b>" };
    const draw = () => { raw.forEach((q, i) => soft(q.map((v, j) => v - (on[0] ? mean[j] : 0)), on[1] ? .85 : 9).forEach((v, j) => { el.querySelector(`[data-b="${i}${j}"]`).style.transform = `scaleX(${v})`; })); B.forEach((b, i) => { b.classList.toggle("is-on", !!on[i]); b.setAttribute("aria-pressed", !!on[i]); }); note.innerHTML = SAY[on.join("")]; };
    B.forEach((b, i) => b.addEventListener("click", () => { on[i] = on[i] ? 0 : 1; draw(); b.blur(); }));
    onSlide(h, { step(k) { on = [[0, 0], [1, 0], [1, 1]][k].slice(); draw(); } });
  };

  D.crops = (h) => {
    // 교사는 전체, 학생은 무늬 한 조각만 본다. 사진 속 조각의 자리를 그대로 두고 나머지를 어둡게 한다
    const [cx, cy, cw] = [50, 145, 150], S = 230, k = S / 440, V = [.06, .92, .16, .1], W = [.4, .35, .5, .3];
    const pic = (y, extra = "") => `<image href="media/giraffe.jpg" x="320" y="${y}" width="${S}" height="${S}" ${extra}/>`;
    const bars = (y, cls) => V.map((v, i) => `<rect class="track" x="670" y="${y + i * 42}" width="280" height="30"/><rect class="bar ${cls}" x="670" y="${y + i * 42}" width="280" height="30" style="transform:scaleX(${v})"/>`).join("");
    const el = svg(h, "교사는 기린 사진 전체를, 학생은 무늬 한 조각만 보고 같은 답을 내야 한다", `
      <g data-step="1">${person(210, 440, 1.2, "t")}${T(210, 488, "body mid", "교사")}${pic(262)}<rect class="frame" x="320" y="262" width="${S}" height="${S}"/>${arrow(h, "M570,377 H650")}${bars(299, "t")}</g>
      <g data-step="1">${person(210, 700, 1.2, "s")}${T(210, 748, "body mid acc", "학생")}<g class="kd-off">${pic(522)}</g>${arrow(h, "M570,637 H650")}<g class="kd-try">${bars(559, "s")}</g></g>
      <g data-step="2"><svg x="${320 + cx * k}" y="${522 + cy * k}" width="${cw * k}" height="${cw * k}" viewBox="${cx} ${cy} ${cw} ${cw}" style="overflow:hidden"><image href="media/giraffe.jpg" width="440" height="440"/></svg><rect class="sbox" x="${320 + cx * k}" y="${522 + cy * k}" width="${cw * k}" height="${cw * k}"/></g>
      <g data-step="1" data-until="2">${T(1040, 480, "big", "너무 쉬움", 'style="font-size:64px"')}${T(1040, 556, "body", "똑같은 사진이라 배울 것이 적음")}</g>
      <g data-step="3" data-until="4"><path d="M1010,650 l34,-22 v44 z" fill="${ACC}"/><rect x="1040" y="582" width="600" height="116" rx="34" fill="${ACC}"/>${T(1340, 658, "big mid", "“교사와 같은 답!”", 'style="font-size:50px;fill:#000"')}</g>
      <g data-step="4">${T(1100, 300, "body", "100장 중 맞힌 수")}${T(1100, 420, "body", "넓은 사진만")}${T(1776, 426, "big end", "68장", 'style="font-size:72px"')}${T(1100, 560, "body acc", "작은 조각도 함께")}${T(1776, 566, "big end", "73장", `style="font-size:72px;fill:${ACC}"`)}</g>`);
    const B = [...el.querySelectorAll(".kd-try .bar")];
    onSlide(h, { step(q) { h.classList.toggle("is-lost", q >= 2); B.forEach((b, i) => { b.style.transform = `scaleX(${q === 2 ? W[i] : V[i]})`; }); } });
  };

  D.ema = (h) => {
    // 12장의 학생과 교사가 그 자리에서 이동해 온다 → 교사가 학생을 가르침 → 나아진 학생을 교사에 섞음 → 반복. 배운 만큼 몸이 채워진다
    const X = [420, 800, 1180, 1560], KS = [0, .6, .85], KT = [0, .4, .7, 1], TY = 440, SY = 720;
    const go = (x1, y1, x2, y2, c) => { const a = Math.atan2(y2 - y1, x2 - x1), p = (d, w) => `${x2 - d * Math.cos(a) - w * Math.sin(a)},${y2 - d * Math.sin(a) + w * Math.cos(a)}`; return `<path d="M${x1},${y1} L${p(16, 0)}" stroke="${c}" stroke-width="6" fill="none"/><path d="M${x2},${y2} L${p(24, 13)} L${p(24, -13)} Z" fill="${c}"/>`; };
    const st = (i) => `<g style="--know:${KS[i]}">${person(X[i], SY, 1.1, "s")}</g>`, tc = (i) => `<g style="--know:${KT[i]}">${person(X[i], TY, 1.1, "t")}</g>`;
    const teach = (i) => `<g class="kd-off gone">${go(X[i], 458, X[i], 564, INK)}</g>`, mix = (i) => `<g class="kd-off gone">${go(X[i] + 66, 380, X[i + 1] - 66, 380, INK2)}${go(X[i] + 66, 610, X[i + 1] - 66, 430, ACC)}</g>`;
    const at = (k, d, inner) => `<g data-step="${k}" class="kd-grow" style="--i:${d}">${inner}</g>`;
    svg(h, "학생을 복사해 첫 교사로 세운다. 교사가 바로 아래의 학생을 가르치면 학생이 나아지고, 나아진 학생을 오른쪽 위의 다음 교사에 조금 섞으면 교사도 나아진다. 이것을 반복하면 교사는 지금까지의 학생을 평균 낸 모델이 된다", `<g class="kd-turn">
      <g class="kd-from" style="transform-origin:${X[0]}px ${SY}px;--fx:${1000 - X[0]}px;--fy:${735 - SY}px"><g class="kd-first">${person(X[0], SY, 1.1, "s")}</g></g>
      <g class="kd-off"><g class="kd-from" style="transform-origin:${X[0]}px ${TY}px;--fx:${1000 - X[0]}px;--fy:${465 - TY}px">${tc(0)}</g></g>
      <g class="kd-named">${T(144, 400, "body", "교사")}${T(144, 680, "body acc", "학생")}</g>
      ${at(1, 0, teach(0) + `<g class="kd-off gone">${T(X[0] - 26, 524, "body end", "가르치기")}</g>`)}
      ${at(2, 0, mix(0) + `<g class="kd-off gone">${T(610, 358, "body mid", "99.6%")}${T(596, 596, "body acc", "0.4%")}</g>`)}${at(2, 1, `<g class="kd-off">${tc(1)}</g>`)}
      ${at(3, 0, teach(1) + st(1))}${at(3, 1, mix(1) + `<g class="kd-off">${tc(2)}</g>`)}${at(3, 2, teach(2) + st(2))}${at(3, 3, mix(2) + tc(3))}
      <g data-step="4" fill="none" stroke="${ACC}" stroke-width="6">${X.slice(0, 3).map((x) => `<path d="M${x},562 C${x},470 ${X[3] - 230},530 ${X[3] - 80},428"/>`).join("")}<path d="M${X[3] - 62},415 l-29,3 l17,23 z" fill="${ACC}" stroke="none"/></g></g>`);
    let here = false;
    onSlide(h, { step(k) { h.querySelector(".kd-first").style.setProperty("--know", k >= 1 ? .35 : 0); if (!here && k === 0) h.classList.add("is-from"); here = true; h.classList.toggle("is-lost", k >= 4); }, leave() { here = false; h.classList.remove("is-from"); } });
  };




  // 표지: DINO가 기린 사진에서 실제로 주목한 정도(55×55칸)를 점의 크기로 그린다. 흩어진 점이 모여 형태가 된다
  const LOOK = "00000000000000000000000004403700000000000000000000000000000000000000000000000001bc26a100021000000000000000000000000000000000000003763007725a006896000000000000000000000000000000000000006fgc514444728fhf7000000000000000000000000000000000000003cgf83446675aege20000000000000000000000000000000000000005baa966667d8ea40000000000000000000000000000000000000000036dhea97gcda20000000000000000000000000000000000000000019gccbccdi871000000000000000000000000000000000000000004ejhcddcffgc1000000000000000000000000000000000000000004imiclkgmlih8000000000000000000000000000000000000000007cjjgkmjpoqpn411000000000000000000000000000000000000002ejjjiehlnnzzt51001000000000000000000000000000000000003cklgikieehdnr92100000000020000300000000000000000000005ehljhhimjhf8gf310000000000c7007h1000000000000000000002gkiklmgejmia532110000000001gd22eg300000000000000000004biliknmighje5210000000275000ab43a702896100000000000006dilikhjjjiie83100000002hsrjc56a897539hia10000000000001chikgigghikib52100000001fuxrj9699d679egg50000000000004chjkjghfggkle7310000000003cmlga899999afe81000001111112ejhoiikfmifhh93100000000000258eihddagb9520000001111113clihmkkgmhihfa520000000000000126cgc9fd9300000002001117hihggcghecggha211101002221111101fklegbcc10000000201014diggdcccadaehd522122221221122221lqkojjod60000000000018iihjd68hdeedgf9111111222222232327vyplloq93100000011039hiecdfdbgkoiinf311111112232234223lrjnljlh200000000114bhkhcdeimigkhfhhb10001111122222222alkpqonf101000000111dhefc8cedeedbdegi301111011123212226gkqqzxl9221010001109ffcc9beb99db9dfme11111111113321122cmkpzyuh432201000000hcaadcdfgccfihhfl311011111123211116klmrzwqd222311000000b768ccbimlihjkkm811101110122221112cnjmpztk8345531000000a868c99deiiffeme210111111111111029ijknqvqf5467511000000a8ddba78ehghekk210001001110100117pojjhjji8332311100000068aadcbfggghgf711000000011100011dplhlngid4211222000000068dedeigedchd510210000000000001kmoikhrpnf521111100000009c79affdbbce842222110001100112jnqpjhddcga212000130000009968aecabbcb3a342112221111001nzlnouigefg7001001010000006fc9cdbcdc821b422122111221219omnoghjhida5100300020000018998b9cccb412632211011122153klreghebgifb401131012111011a9d9beeaa7222531321111111136mmzkjgdbcee611112311222001299edceda7423334232343223334gpjxmifccffa422223121111111198bccgb8322233343234223544bkjipeeddfhf93222220110111111dca9cgb622222323222222336dkkkglnhffigg82111110120011001aca9ded94322422222222259eonkgfincgfffc511100101110000008bbabddb5232323222237befhklnmdhkddffed71111101121000000bc9cbcge7232222334aeilomgedmzllqidhbbd71111000011010000a68daacfe52232122ejlnnigfb9gpommkggeeea6100510012000000757fbbcac6122111cikuqiggg9555hfghcdhffi7111110010000000a68ababhfb42111ihgpmmonkf5632422hfakceqq900120001000000bfhec9adgh6122hgjijmqmic86544b5a212587c8111102101100000578b97ab972129jgddnqjhd7668663cd433226d610110110000000066adb69a83111bhcgajge98ab6445aa5b2541110011001200000000b79b997981114ej5b9b565349941171174b83121112101000000000ab8a997950129ff4553474228c943322345972331111110000000009b9ba8751112d883311553226983332413385221121221000000011e966862111116322213854423323224357377011211211010010111";
  D.cover = (h) => {
    h.insertAdjacentHTML("beforeend", '<canvas width="1920" height="1080" role="img" aria-label="점이 모여 기린 두 마리의 모습이 드러나는 그림"></canvas>');
    const c = h.lastElementChild.getContext("2d"), R = rng(3), N = 55, P = 20.4, X = 1920 - N * P + 6, Y = -22;
    const dots = [...LOOK].map((ch, i) => { const v = parseInt(ch, 36) / 35, a = R() * 6.283, r = 160 + R() * 620; return { x: X + (i % N + .5) * P, y: Y + (Math.floor(i / N) + .5) * P, dx: Math.cos(a) * r, dy: Math.sin(a) * r, v: Math.pow(v, .62), w: R() * .35, f: R() * 6.283 }; });
    const paint = (t) => { c.clearRect(0, 0, 1920, 1080); for (const d of dots) { const u = clamp((t / 2600 - d.w) / .65), e = 1 - (1 - u) ** 4, s = d.v * (1 + .1 * Math.sin(t / 900 + d.f)) * e + (1 - e) * .22, r = 1.7 + s * 8.6; c.globalAlpha = (.2 + .8 * Math.min(1, s * 1.5)) * clamp((d.x + d.dx * (1 - e) - 900) / 260); c.fillStyle = ACC; c.beginPath(); c.arc(d.x + d.dx * (1 - e), d.y + d.dy * (1 - e), r, 0, 6.283); c.fill(); } };
    loop(h, paint);
  };

  // 2장과 3장에 흐르는 글. 모두 직접 씀. [ 부터 { 까지가 문제 문장
  const TEXT = [
      "막차가 떠난 역에는 녹슨 시계만 남아 있었다. 대합실 유리창에 성에가 끼고, 매표구 안쪽에서는 늙은 역무원이 장부를 덮으며 낮게 기침했다. [그는 젖은 외투를 벗어 의자에 걸고, 불이 꺼진 난로 앞에 앉아 오래도록 답장을 쓰지 못한 편지를 {0} 첫 줄에는 여전히 그해 겨울의 날짜가 적혀 있었다.",
      "중앙은행은 이날 회의에서 기준금리를 현 수준으로 유지하기로 했다. 물가 상승세가 둔화하고 있으나 가계부채와 환율의 변동성을 함께 고려해야 한다는 판단이다. 시장에서는 하반기 이후의 통화정책 방향을 두고 전망이 엇갈렸다.",
      "주계열성은 중력에 의한 수축과 내부 압력이 평형을 이룬 상태에 있다. [별의 중심에서 수소가 헬륨으로 바뀌는 동안 줄어든 질량은 막대한 {1} 이 과정은 질량이 큰 별일수록 빠르게 진행되며, 그만큼 수명은 짧아진다.",
      "for epoch in range(num_epochs): for batch in loader: loss = criterion(model(batch.x), batch.y); optimizer.zero_grad(); loss.backward(); optimizer.step()  # 학습률은 warm-up 이후 cosine 형태로 감소",
      "제12조(계약의 해제) ① [당사자 일방이 정당한 사유 없이 의무를 이행하지 아니하는 때에는 상대방은 상당한 기간을 정하여 그 이행을 {2} ② 전항의 기간 내에 이행이 없는 경우 상대방은 서면으로 계약을 해제할 수 있으며, 이는 손해배상의 청구에 영향을 미치지 아니한다.",
      "The harbor lay under a thin fog, and the fishermen spoke in low voices, as if the sea itself were asleep. No one mentioned the boat that had not returned.",
      "15세기 중엽 유럽의 필경사는 한 권을 베끼는 데 몇 달을 보냈다. [금속활자 인쇄가 퍼지면서 책값이 내려가자, 지식은 더 이상 소수만의 {3} 대학과 상인, 종교 개혁가들은 저마다 이 새로운 기술을 서둘러 받아들였다.",
      "임상시험에 참여한 환자 412명을 무작위로 두 군에 배정하였다. 12주 후 1차 평가변수에서 시험군은 위약군에 비해 통계적으로 유의한 개선을 보였으나, 장기 안전성에 관해서는 추가 연구가 필요하다.",
      "통화정책은 여러 경로를 거쳐 실물경제에 전달된다. [금리가 오르면 돈을 빌리는 비용이 커지므로, 수익이 불확실한 기업은 새로운 투자를 {4} 다만 그 효과가 나타나기까지는 통상 1년 이상의 시차가 존재한다.",
      "버터를 갈색이 될 때까지 천천히 녹인 뒤 체에 내린 박력분을 세 번에 나누어 섞는다. 반죽은 냉장고에서 하룻밤 숙성해야 결이 살아난다. 오븐은 반드시 190도로 예열할 것.",
      "질문: 3년 쓴 노트북인데 어제부터 팬 소리가 커지고 게임만 켜면 화면이 꺼집니다. 답변: 과열로 보입니다. [내부 먼지를 먼저 청소하고, 그래도 증상이 같으면 프로세서와 방열판 사이에 서멀 구리스를 {5} 작업 전에 배터리 분리는 필수입니다.",
      "존재한다는 것은 언제나 무엇과의 관계 속에 놓인다는 뜻이다. 우리는 사물을 있는 그대로 만나는 것이 아니라, 이미 주어진 언어와 관습의 빛 아래에서 비로소 그것을 알아본다."];

  // 두 단계 소개 → 사전학습(한 열의 글이 천천히 흐르다 멈추고 다음 말을 가린다) → 미세조정(대화)
  D.nextword = (h) => {
    // 직접 쓴 여러 갈래의 글. [ 부터 { 까지가 문제 문장, { } 안은 ASK 의 번호
    const ASK = [[["다시 펼쳤다.", 58], ["불 속에 던졌다.", 21], ["냉장고에 심었다.", 1]], [["에너지로 방출된다.", 88], ["중력으로 붕괴한다.", 6], ["월세로 계산된다.", 1]], [["요구할 수 있다.", 83], ["포기하여야 한다.", 5], ["노래할 수 있다.", 1]], [["것이 아니게 되었다.", 79], ["비밀로 남았다.", 8], ["점심이 되었다.", 1]], [["미루게 된다.", 74], ["늘리게 된다.", 11], ["끓이게 된다.", 1]], [["다시 발라 보세요.", 86], ["교체해 주세요.", 9], ["빵에 발라 드세요.", 1]]];
    const LINE_H = 52, SLOT = 5 * LINE_H;
    const part = (t) => { const m = t.match(/^(.*?)\[(.*?)\{(\d)\}(.*)$/); return m ? `<span>${m[1]}</span><span class="line">${m[2]}</span><u data-a="${m[3]}">${ASK[m[3]][0][0]}</u><span>${m[4]}</span>` : `<span>${t}</span>`; };
    const chat = [["q", "고양이가 온종일 자는데 괜찮나요?"], ["a", "네, 고양이는 하루에 12시간 넘게 자기도 해요. 😺"], ["q", "언제 놀아 주면 좋을까요?"], ["a", "해 질 무렵이 좋아요.<br>그때 가장 활발하거든요!"]];
    h.insertAdjacentHTML("beforeend", `<div class="kd-pair" data-step="1" data-until="2"><div><b>1</b><strong>Pre-train</strong><span>사전학습</span></div><svg width="150" height="60" viewBox="0 0 150 60" aria-hidden="true"><path d="M4,30 H136 M112,8 L138,30 L112,52" fill="none" stroke="${ACC}" stroke-width="8" stroke-linecap="round" stroke-linejoin="round"/></svg><div><b>2</b><strong>Fine-tuning</strong><span>미세조정</span></div></div>
      <div class="kd-two" data-step="2"><div data-w="1"><strong>Pre-train</strong><span>사전학습</span></div><div data-w="2"><strong>Fine-tuning</strong><span>미세조정</span></div></div>
      <div class="kd-read" data-step="2" data-until="5"><div>${[...TEXT, ...TEXT, ...TEXT].map((t) => `<p>${part(t)}</p>`).join("")}</div></div>
      <div class="kd-pickword" data-step="3" data-until="4" data-no-advance></div>
      <div class="kd-chat" data-step="5"><header>AI와의 대화</header>${chat.map(([w, t], i) => `<div class="row ${w}" data-m="${i}">${w === "a" ? `<i><svg viewBox="-52 -156 104 158" aria-hidden="true"><circle cx="0" cy="-76" r="46" fill="none" stroke="#000" stroke-width="8"/><path d="M-16,-86 v8 M16,-86 v8 M-16,-62 q16,14 32,0" fill="none" stroke="#000" stroke-width="8" stroke-linecap="round"/></svg></i>` : ""}<p>${w === "a" ? '<span class="dots"><u></u><u></u><u></u></span>' : ""}<span class="say">${t}</span></p></div>`).join("")}</div>`);
    const read = h.querySelector(".kd-read"), col = read.firstElementChild, P = [...col.querySelectorAll("span, u")], box = h.querySelector(".kd-pickword"), M = [...h.querySelectorAll("[data-m]")], W = [...h.querySelectorAll("[data-w]")];
    let y = 0, last = 0, now = 0, at = 0, go = null, cur = -1, timers = [];
    const put = () => { col.style.transform = `translateY(${-y}px)`; };
    const clear = () => { go = null; if (cur >= 0) P[cur].textContent = ASK[+P[cur].dataset.a][0][0]; cur = -1; read.classList.remove("is-asking"); P.forEach((p) => p.classList.remove("ask", "after", "done")); };
    const fill = (i) => { const u = P[cur]; u.textContent = ASK[+u.dataset.a][i][0]; u.classList.add("done"); box.querySelectorAll("button").forEach((b, j) => b.classList.toggle("is-on", i === j)); };
    const total = () => col.scrollHeight / 3;
    const ask = () => { // 흐름을 멈추고, 가까이 온 문장의 뒷부분을 가린다
      clear(); cur = P.findIndex((p) => p.tagName === "U" && p.offsetTop - y >= SLOT); const u = P[cur], a = ASK[+u.dataset.a], to = Math.floor(u.offsetTop / LINE_H) * LINE_H - SLOT;
      P.forEach((p, i) => p.classList.toggle("after", i > cur)); u.classList.add("ask"); P[cur - 1].classList.add("ask"); read.classList.add("is-asking");
      go = { from: y, to, t: now, d: 500 + (to - y) * 2 }; if (still) { y = to; put(); }
      box.innerHTML = a.map(([w, p]) => `<button type="button"><span>${w}</span><i><s style="width:${p}%"></s></i><small>${p}%</small></button>`).join("");
      box.querySelectorAll("button").forEach((b, i) => b.addEventListener("click", () => { fill(i); b.blur(); }));
    };
    const stop = () => { timers.forEach(clearTimeout); timers = []; }, state = (i, on, wait) => { M[i].classList.toggle("on", on); M[i].classList.toggle("wait", wait); };
    const play = () => { stop(); M.forEach((_, i) => state(i, false, false)); [[300, 0], [1100, 1, 1], [2500, 1], [3700, 2], [4500, 3, 1], [5900, 3]].forEach(([t, i, w]) => timers.push(setTimeout(() => state(i, true, !!w), t))); };
    loop(h, (t) => {
      const dt = Math.min(60, Math.max(0, t - last)); last = now = t; if (still || at < 2 || at > 4) return;
      if (go) { const u = clamp((t - go.t) / go.d), e = u < .5 ? 2 * u * u : 1 - 2 * (1 - u) ** 2; y = go.from + (go.to - go.from) * e; } else y += dt * .034;
      if (!go && y > (at === 2 ? total() : 1.8 * total())) y -= total(); put();
    });
    onSlide(h, { step(k, how) {
      at = k; W.forEach((w, i) => w.classList.toggle("on", i === (k >= 5 ? 1 : 0)));
      if (k <= 2) { clear(); put(); } else if (k === 3) ask(); else if (k === 4) { if (cur < 0) ask(); if (!P[cur].classList.contains("done")) fill(0); go = null; read.classList.remove("is-asking"); P.forEach((p) => p.classList.remove("after")); }
      if (k === 5 && !still && how !== "back") play(); else { stop(); M.forEach((_, i) => state(i, k >= 5, false)); }
    }, leave: stop });
  };

  // 지도학습은 사람이 붙인 이름, 자기지도학습은 데이터 자신이 정답
  D.ssl = (h) => {
    const pic = [["dog", "개"], ["boat", "배"], ["bike", "자전거"], ["giraffe", "기린"]], hide = ["시계만", "기침했다", "다시 펼쳤다", "날짜가", "평형을", "헬륨으로", "에너지로 방출된다"];
    const story = [TEXT[0], TEXT[2]].map((t) => `<p>${hide.reduce((a, w) => a.replace(w, `<u>${w}</u>`), t.replace(/[[]/g, "").replace("{0}", "다시 펼쳤다.").replace("{1}", "에너지로 방출된다."))}</p>`).join("");
    h.insertAdjacentHTML("beforeend", `<div class="kd-src" style="left:144px" data-step="1"><h3>지도학습</h3>
        <svg class="kd kd-who" width="230" height="470" viewBox="0 0 230 470" aria-hidden="true">${person(88, 440, 1.75, "w")}<path d="M150,392 Q196,372 188,306" fill="none" stroke="${INK}" stroke-width="9" stroke-linecap="round"/></svg>
        <div class="kd-tags">${pic.map(([f, n], i) => `<div style="background-image:url(media/${f}.jpg)"><b style="--x:${(i % 2 ? -392 : -120) + i * 5}px;--y:${(i > 1 ? -52 : 193) - i * 9}px;z-index:${9 - i};transition-delay:${500 + i * 650}ms">${n}</b></div>`).join("")}</div></div>
      <div class="kd-src" style="left:996px" data-step="2"><h3><em>자기</em>지도학습</h3><div class="kd-self">${story}</div></div>`);
    onSlide(h, { step(k) { h.classList.toggle("is-tagged", k >= 1); h.classList.toggle("is-masked", k === 3); h.classList.toggle("is-self", k >= 4); } });
    h.querySelectorAll(".kd-self u").forEach((u, i) => { u.style.setProperty("--i", i); });
  };

  // 자기지도학습을 이미지에도: 글의 성공(GPT, BERT)과 메타의 시도(SEER, arXiv 2103.01988)
  D.meta = (h) => {
    const R = rng(11), im = ["dog", "boat", "bike", "giraffe"], tile = () => { const n = im[Math.floor(R() * 4)], z = 260 + R() * 420; return `<i style="background-image:url(media/${n}.jpg);background-size:${z}px ${z}px;background-position:${-R() * (z - 126)}px ${-R() * (z - 126)}px"></i>`; };
    const wall = Array.from({ length: 48 }, tile).join(""), book = TEXT.map((t) => `<p>${t.replace(/[[]/g, "").replace(/\{(\d)\}/, (_, n) => ["다시 펼쳤다.", "에너지로 방출된다.", "요구할 수 있다.", "것이 아니게 되었다.", "미루게 된다.", "다시 발라 보세요."][n])}</p>`).join("");
    h.insertAdjacentHTML("beforeend", `<div class="kd-src" style="left:144px" data-step="1"><h3>글</h3><div class="win"><div class="move">${book}${book}</div></div></div>
      <div class="kd-src" style="left:996px" data-step="2"><h3>사진</h3><div class="win"><div class="move wall">${wall}${wall}</div></div></div>`);
  };

  // 글은 다음 자리가 하나, 사진은 여러 곳
  D.order = (h) => {
    const N = 5, S = 112, START = 3 * N + 1;
    h.insertAdjacentHTML("beforeend", `<div class="kd-half" style="left:144px" data-step="1"><h3>글</h3><div class="kd-words"><b>고양이가</b><b>창가에서</b><b class="q">?</b></div></div>
      <div class="kd-half" style="left:1040px" data-step="2"><h3>사진</h3></div>
      <div class="kd-tiles" data-step="2" role="img" aria-label="조각 하나만 보이는 사진. 둘레의 모든 칸이 물음표">${Array.from({ length: N * N }, (_, i) => `<i style="background-position:${-(i % N) * S}px ${-Math.floor(i / N) * S}px"></i>`).join("")}</div>`);
    const B = [...h.querySelectorAll(".kd-tiles i")]; let open = new Set(), timers = [];
    const draw = () => B.forEach((b, i) => { const x = i % N, y = Math.floor(i / N), near = [...open].some((o) => Math.abs(o % N - x) < 2 && Math.abs(Math.floor(o / N) - y) < 2), on = open.has(i); b.className = on ? "open" : near ? "q" : ""; b.textContent = !on && near ? "?" : ""; });
    const stop = () => { timers.forEach(clearTimeout); timers = []; };
    onSlide(h, { step(k) {
      stop(); if (k < 3) { open = new Set([START]); draw(); return; }
      const rest = B.map((_, i) => i).filter((i) => !open.has(i)), R = rng(7); rest.sort(() => R() - .5);
      rest.forEach((i, n) => { if (still) open.add(i); else timers.push(setTimeout(() => { open.add(i); draw(); }, 90 * n)); }); draw();
    }, leave: stop });
  };

  // 사진으로 내는 문제: 한 사진에서 자른 작은 조각을 보고 큰 조각의 답을 맞힌다. 글과 견주어 본다
  D.bridge = (h) => {
    const SA = [0.9, 0.15, 0.3, 0.1, 0.25], SB = [0.55, 0.2, 0.8, 0.4, 0.12], A = [0.1, 0.05, 0.8], B = [0.2, 0.42, 0.42];
    const black = 'style="font-size:50px;fill:#000"', t = (x, y, v, z = 44) => T(x, y, "big", v, `style="font-size:${z}px"`), pill = (x, y, w) => `<rect class="s" x="${x}" y="${y}" width="${w}" height="100" rx="50"/>`;
    // 조각은 사진 속 제 자리에 겹쳐 있다가 옆으로 미끄러져 나온다
    const piece = ([x, y, w], left, n) => { const z = w * 500, top = 462 - z / 2, k = z / w; return `<div class="kd-piece ${n}" style="left:${left}px;top:${top}px;width:${z}px;height:${z}px;--dx:${144 + x * 400 - left}px;--dy:${262 + y * 400 - top}px;--z:0.8;background-size:${k}px;background-position:${-x * k}px ${-y * k}px"></div>`; };
    const mark = ([x, y, w], n) => `<i class="${n}" style="left:${x * 100}%;top:${y * 100}%;width:${w * 100}%;height:${w * 100}%"></i>`;
    const score = (v, left, n) => `<div class="kd-score ${n}" data-step="3" style="left:${left}px">${v.map((x, i) => `<i style="--v:${x};--w:${SB[i]}"></i>`).join("")}<b>답</b></div>`;
    h.insertAdjacentHTML("beforeend", `<div data-step="1"><div class="kd-whole">${mark(A, "big")}${mark(B, "small")}</div>${piece(A, 1376, "big")}${piece(B, 855, "small")}<b class="kd-name" style="left:144px">사진 한 장</b><b class="kd-name small" style="left:760px">작은 조각</b><b class="kd-name big" style="left:1376px">큰 조각</b>${score(SA, 400, "from")}${score(SB, 1480, "to")}</div>`);
    onSlide(h, { step(k) { h.classList.toggle("is-cut", k >= 2); h.classList.toggle("is-fast", k >= 3 || still); h.classList.toggle("is-score", k >= 3); h.classList.toggle("is-match", k >= 4); h.classList.toggle("is-comp", k >= 5); h.classList.toggle("is-ask", k >= 6); } });
    svg(h, "사진 한 장에서 큰 조각과 작은 조각을 잘라, 작은 조각을 보고 큰 조각의 답을 맞힌다", `
      <g data-step="4" data-until="5"><path d="M740,462 H930 M900,432 L932,462 L900,492" fill="none" stroke="${ACC}" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"/></g>
      <g class="kd-late" data-step="5">${t(400, 285, "문제")}${t(1150, 285, "정답")}${t(144, 402, "글", 60)}${t(144, 632, "사진", 60)}
        ${t(400, 400, "고양이가 창가에서", 50)}<rect x="806" y="352" width="150" height="66" rx="12" fill="#6A6A6A"/>${pill(1150, 335, 300)}${T(1300, 402, "big mid", "낮잠을", black)}
        ${arrow(h, "M1000,385 H1100")}${arrow(h, "M545,615 H1100")}</g>
      <g data-step="6">${pill(1376, 565, 400)}${T(1576, 645, "big mid", "?", 'style="font-size:84px;fill:#000"')}</g>`);
  };

  // 사진과 모델이 본 곳을 가운데 선으로 비교
  D.peek = (h) => {
    const W = 530, Y = 262; const N = [["dog", "개"], ["boat", "배"], ["bike", "자전거"], ["giraffe", "기린"]];
    svg(h, "디노라는 이름의 뜻", `<text x="780" y="396" class="big" style="font-size:66px">self-<tspan class="acc">di</tspan>stillation</text><text x="780" y="474" class="big" style="font-size:66px">with <tspan class="acc">no</tspan> labels</text>${T(780, 556, "body", "라벨 없이, 나 자신에게 배운다")}`);
    h.insertAdjacentHTML("beforeend", `<div class="kd-wipe" data-no-advance style="position:absolute;left:144px;top:${Y}px;width:${W}px;height:${W}px;overflow:hidden;cursor:ew-resize;touch-action:none"><img alt="원래 사진" width="${W}" height="${W}"><img alt="DINO가 주목한 곳" width="${W}" height="${W}" style="position:absolute;left:0;top:0;image-rendering:pixelated;filter:grayscale(1) contrast(1.5)"><div style="position:absolute;top:0;bottom:0;width:8px;margin-left:-4px;background:${ACC}"></div></div><div data-no-advance class="kd-controls" style="left:780px;top:712px;gap:14px">${N.map((n) => `<button type="button" class="kd-btn">${n[1]}</button>`).join("")}</div>`);
    const box = h.querySelector(".kd-wipe"), [a, b] = box.querySelectorAll("img"), bar = box.lastElementChild, B = [...h.querySelectorAll(".kd-btn")]; let held = false;
    const set = (f) => { bar.style.left = f * 100 + "%"; b.style.clipPath = `inset(0 0 0 ${f * 100}%)`; }, pick = (i) => { a.src = `media/${N[i][0]}.jpg`; b.src = `media/${N[i][0]}_attn.jpg`; B.forEach((q, j) => q.classList.toggle("is-on", i === j)); };
    const at = (e) => { held = true; const r = box.getBoundingClientRect(); set(clamp((e.clientX - r.left) / r.width)); };
    box.addEventListener("dragstart", (e) => e.preventDefault()); box.addEventListener("pointerdown", (e) => { box.setPointerCapture(e.pointerId); at(e); }); box.addEventListener("pointermove", (e) => { if (e.buttons) at(e); });
    B.forEach((q, i) => q.addEventListener("click", () => { pick(i); q.blur(); }));
    onSlide(h, { step(k, how) { if (how !== "forward" && how !== "back") { held = false; pick(0); } } }); loop(h, (t) => { if (!held) set(still ? .5 : .5 + .42 * Math.sin(t / 5200 * Math.PI * 2)); });
  };

  // 답안지의 칸: 라벨이 있으면 칸마다 이름이 있고, 없으면 약속이 없다
  // 라벨이 있으면 틀린 답을 고치지만, 없으면 기준이 없어 답이 헤매기만 한다
  D.slots = (h) => {
    const N = ["개", "배", "자전거", "기린"], WRONG = [.25, .8, .15, .3], RIGHT = [.94, .06, .04, .08], X = 850, W = 420, y = (i) => 330 + i * 88;
    const card = (l, v, cls) => `<rect x="1400" y="330" width="376" height="180" rx="28" fill="${cls ? ACC : "#2A2A2A"}"/>${T(1588, 388, "big mid", l, `style="font-size:38px;fill:${cls ? "#000" : INK}"`)}${T(1588, 474, "big mid", v, `style="font-size:72px;fill:${cls ? "#000" : INK}"`)}`;
    const say = (t, c) => T(1588, 600, "big mid", t, `style="font-size:52px;fill:${c}"`);
    const el = svg(h, "라벨이 있으면 틀린 답을 고칠 수 있지만, 라벨이 없으면 맞았는지 알 수 없어 답이 헤맨다", `<image href="media/dog.jpg" x="144" y="262" width="440" height="440"/>
      <g data-step="1">${T(X, 290, "body", "모델의 답")}${N.map((n, i) => `<rect class="track" x="${X}" y="${y(i)}" width="${W}" height="60"/><rect class="bar" data-b="${i}" x="${X}" y="${y(i)}" width="${W}" height="60" fill="${INK}"/>`).join("")}</g>
      <g data-step="1" data-until="3">${N.map((n, i) => T(X - 24, y(i) + 45, "body end", n)).join("")}</g>
      <g data-step="2" data-until="3">${card("라벨", "개", 1)}</g><g class="kd-no">${say("틀림", "#fff")}</g><g class="kd-yes">${say("고쳐서 맞힘", ACC)}</g>
      <g data-step="3">${N.map((n, i) => T(X - 24, y(i) + 45, "body end", "?")).join("")}</g>
      <g data-step="3" data-until="5">${card("라벨", "없음")}</g><g data-step="3" data-until="4">${say("맞았나? 틀렸나?", INK)}</g>
      <g data-step="4" data-until="5">${say("고칠 수 없음", INK)}</g>
      <g data-step="5">${card("라벨 대신", "교사", 1)}${person(1588, 752, 1.4, "t")}</g>`);
    const B = N.map((_, i) => el.querySelector(`[data-b="${i}"]`)); let id = [], at = 0;
    const put = (v, fix) => B.forEach((b, i) => { b.style.transform = `scaleX(${v[i]})`; b.style.fill = fix && i === 0 ? ACC : INK; });
    const later = (f, ms) => id.push(setTimeout(f, still ? 0 : ms));
    onSlide(h, { step(k) { id.forEach(clearTimeout); id = []; at = k; h.classList.remove("no", "yes"); put(WRONG); if (k === 2) { later(() => h.classList.add("no"), 600); later(() => { h.classList.remove("no"); h.classList.add("yes"); put(RIGHT, 1); }, 1900); } }, leave() { id.forEach(clearTimeout); } });
    let tick = -1; loop(h, (t) => { const q = Math.floor(t / 900); if (at !== 4 || q === tick) return; tick = q; const R = rng(q * 97 + 5); R(); put(N.map(() => .1 + R() * .8)); });
  };

  // 붕괴: 틀려도 같기만 하면 만점이라, 늘 같은 답만 내게 된다
  D.cheat = (h) => {
    const im = ["dog", "boat", "bike", "giraffe"], X = (i) => 420 + i * 350, NO = "고양이";
    const pic = (n) => `<image href="media/${n}.jpg" width="340" height="340"/>`, move = (id, inner) => `<g class="kd-glide" data-g="${id}">${inner}</g>`;
    const say = (cls, v) => `<rect class="${cls}" width="260" height="84" rx="28"/>${v}`, word = (v, extra = "") => `<text class="body mid on" x="130" y="59" ${extra}>${v}</text>`;
    const both = word("개", 'data-until="2"') + `<g data-step="2">${word(NO)}</g>`;
    const NAME = ["개", "고양이", "배", "기린"], shape = (x, V) => V.map((v, i) => `<rect class="track" x="${x + i * 150}" y="370" width="110" height="300"/><rect class="s" x="${x + i * 150}" y="${670 - v * 300}" width="110" height="${v * 300}"/>${T(x + i * 150 + 55, 722, "lab mid", NAME[i])}`).join("");
    const el = svg(h, "개 사진에 둘 다 개라고 해도, 둘 다 고양이라고 해도 두 답이 같으면 만점이다. 그래서 모든 사진에 고양이라고만 답하게 되고, 만점이지만 배운 것은 없다", `
      <g data-step="1" data-until="5"><g class="kd-off gone">${move("p", pic("dog"))}${move("bt", say("t", both))}${move("bs", say("s", both))}</g>${move("t", person(0, 0, 1, "t"))}${move("s", person(0, 0, 1, "s"))}</g>
      <g data-step="1" data-until="3"><path d="M1070,382 H1120 V662 H1070 M1120,522 H1170" fill="none" stroke="${INK2}" stroke-width="5"/>${T(1200, 490, "body", "두 답이 같음")}${T(1200, 610, "big", "100점", `style="font-size:110px;fill:${ACC}"`)}</g>
      <g data-until="5"><g class="kd-off gone">${im.slice(1).map((n, i) => `<g data-step="3" class="kd-grow" style="--i:${i + 1.2}"><g transform="translate(${X(i + 1)} 262) scale(.676)">${pic(n)}</g><g transform="translate(${X(i + 1) - 15} 522)">${say("t", word(NO))}</g><g transform="translate(${X(i + 1) - 15} 648)">${say("s", word(NO))}</g></g>`).join("")}</g></g>
      <g data-step="4" data-until="5">${T(800, 400, "body", "점수")}${T(800, 560, "big", "100점", `style="font-size:150px;fill:${INK}"`)}${T(1400, 400, "body acc", "배운 것")}${T(1400, 560, "big", "0", `style="font-size:150px;fill:${ACC}"`)}</g>
      <g data-step="5">${T(144, 320, "body", "한쪽으로 몰림: 늘 “고양이”")}${shape(144, [.02, .97, .02, .02])}${T(1006, 320, "body", "모두 똑같음: 아무 답도 못 고름")}${shape(1006, [.25, .25, .25, .25])}</g>`);
    const A = { p: [144, 300, 1], t: [640, 460, 1.15], s: [640, 740, 1.15], bt: [780, 340, 1], bs: [780, 620, 1] }, B = { p: [X(0), 262, .676], t: [240, 606, .75], s: [240, 732, .72], bt: [X(0) - 15, 522, 1], bs: [X(0) - 15, 648, 1] }, C = { ...B, t: [260, 590, 1.6], s: [500, 590, 1.6] };
    const put = (Q) => el.querySelectorAll("[data-g]").forEach((g) => { const [x, y, z] = Q[g.dataset.g]; g.style.transform = `translate(${x}px, ${y}px) scale(${z})`; }); put(A);
    onSlide(h, { step(k) { h.classList.toggle("is-lost", k === 4); put(k >= 4 ? C : k === 3 ? B : A); } });
  };

  // centering: 네 사진의 점수에서 평균을 뺀다
  const RAW = [[2, 3.2, .3, .4], [.1, 4.8, .7, 0], [.3, 3.2, 2.2, .1], [.5, 3, .3, 2]], MEAN = [0, 1, 2, 3].map((j) => RAW.reduce((a, q) => a + q[j], 0) / 4);
  D.center = (h) => {
    const Y = 700, U = 44, bar = (x, id, j) => `<rect class="kd-up" data-b="${id}${j}" x="${x + j * 66}" y="${Y - 100}" width="52" height="100"/>`;
    const el = svg(h, "사진마다 2번 칸 점수가 높다. 모든 사진의 평균을 빼면 사진마다 다른 칸이 가장 커진다", ["dog", "boat", "bike", "giraffe"].map((n, i) => { const x = 144 + i * 310; return `<image href="media/${n}.jpg" x="${x}" y="262" width="250" height="190" preserveAspectRatio="xMidYMid slice"/>${[0, 1, 2, 3].map((j) => bar(x, i, j)).join("")}<path d="M${x - 8},${Y} h266" stroke="${INK}" stroke-width="3"/><text data-w="${i}" x="${x + 125}" y="790" class="lab mid acc"></text>`; }).join("") + `<g data-step="1"><rect class="frame dash" x="1410" y="262" width="366" height="540" rx="24"/>${T(1593, 330, "body mid", "네 사진의 평균")}${[0, 1, 2, 3].map((j) => bar(1468, "m", j)).join("")}<path d="M1460,${Y} h266" stroke="${INK}" stroke-width="3"/>${T(1593, 772, "lab mid", "모든 답에서 빼기")}</g>`);
    MEAN.forEach((v, j) => { const b = el.querySelector(`[data-b="m${j}"]`); b.style.transform = `scaleY(${v * U / 100})`; b.setAttribute("fill", INK); });
    onSlide(h, { step(k) { RAW.forEach((q, i) => { const z = q.map((v, j) => v - (k >= 2 ? MEAN[j] : 0)), m = z.indexOf(Math.max(...z)); z.forEach((v, j) => { const b = el.querySelector(`[data-b="${i}${j}"]`); b.style.transform = `scaleY(${v * (k >= 2 ? 62 : U) / 100})`; b.setAttribute("fill", j === m ? ACC : INK2); }); el.querySelector(`[data-w="${i}"]`).textContent = `가장 큰 칸: ${m + 1}번`; }); } });
  };

  // sharpening: 교사의 온도와 실제 정확도 (DINO 부록 D)
  D.sharp = (h) => {
    // 점수를 온도로 나눈 뒤 답을 낸다. 온도 1(흐릿함)에서 0.2(뚜렷함)로 내려가고, 그래프 아래 조절 막대로 직접 바꿀 수 있다
    const Z = [1, 1.6, 1.3, .8], y = (i) => 334 + i * 76, R = [["온도가 너무 높음", "0장"], ["알맞은 온도", "70장"], ["온도가 너무 낮음", "44장"]];
    const el = svg(h, "비슷한 점수를 낮은 온도로 나누면 답에서 1등이 뚜렷해진다", `
      ${T(300, 300, "body mid", "점수")}${T(560, 300, "body", "답")}${Z.map((_, i) => `${T(144, y(i) + 41, "body", `${i + 1}번`)}<text class="big mid" data-z="${i}" x="300" y="${y(i) + 45}" style="font-size:54px"></text><rect class="track" x="560" y="${y(i)}" width="440" height="54"/><rect class="bar" data-b="${i}" x="560" y="${y(i)}" width="440" height="54"/><text class="body" data-v="${i}" x="1020" y="${y(i) + 41}"></text>`).join("")}
      <g data-step="1">${T(144, 709, "body acc", "온도")}<text class="big mid acc" data-t x="300" y="712" style="font-size:54px"></text>${T(560, 764, "lab", "낮게")}${T(1000, 764, "lab end", "높게")}<text class="body acc" data-say x="1020" y="709"></text></g>
      <g data-step="2">${T(1300, 300, "body", "100장 중 맞힌 수")}${R.map(([n, v], i) => `${T(1300, 400 + i * 110, i === 1 ? "body acc" : "body", n)}${T(1776, 404 + i * 110, "big end", v, `style="font-size:64px;fill:${i === 1 ? ACC : INK}"`)}`).join("")}</g>`);
    h.insertAdjacentHTML("beforeend", `<div data-step="1" data-no-advance style="position:absolute;left:560px;top:670px;width:440px"><input class="kd-range" type="range" min="0" max="100" step="any" aria-label="온도" style="width:100%;margin:0"></div>`);
    const R0 = h.querySelector(".kd-range"), at = (t) => Math.log(t / .05) / Math.log(100) * 100; let id = 0;
    const heat = () => {
      const t = .05 * 100 ** (R0.value / 100), p = soft(Z, t), v = t.toFixed(t < .995 ? 2 : 1);
      Z.forEach((z, i) => { const q = (a) => el.querySelector(`[data-${a}="${i}"]`); q("z").textContent = (z / t).toFixed(1); q("b").style.transform = `scaleX(${p[i]})`; q("b").setAttribute("fill", i === 1 ? ACC : INK); q("v").textContent = Math.round(p[i] * 100) + "%"; });
      el.querySelector("[data-t]").textContent = v; R0.setAttribute("aria-valuetext", v); el.querySelector("[data-say]").textContent = p[1] > .97 ? "1등만 남음" : p[1] < .45 ? "모두 비슷함" : "1등이 뚜렷함";
    };
    const glide = (to) => { cancelAnimationFrame(id); const a = +R0.value, t0 = performance.now() + 500; if (still) { R0.value = to; return heat(); } const f = (q) => { const u = clamp((q - t0) / 1100, 0, 1), e = u * u * (3 - 2 * u); R0.value = a + (to - a) * e; heat(); if (u < 1) id = requestAnimationFrame(f); }; id = requestAnimationFrame(f); };
    h.classList.add("is-live"); R0.addEventListener("input", () => { cancelAnimationFrame(id); heat(); }); ["change", "pointerup"].forEach((n) => R0.addEventListener(n, () => R0.blur()));
    let here = false;
    onSlide(h, { step(k) { if (here) glide(at(k ? .2 : 1)); else { cancelAnimationFrame(id); R0.value = at(k ? .2 : 1); heat(); } here = true; }, leave() { here = false; cancelAnimationFrame(id); } });
  };


  D.vit = (h) => {
    // 18장의 교사와 학생이 이어져 온다. 둘 다 같은 ViT: 사진을 조각으로 나누고, 한 줄로 세우고, 중요한 조각을 더 많이 반영해 하나로 모은 뒤 답을 낸다
    // W 는 dog_attn.jpg 를 4×4로 평균 낸 밝기에서 가장 어두운 값을 빼고 가장 밝은 값으로 나눈 값
    const W = [0.0, 0.09, 0.19, 0.0, 0.04, 0.19, 0.19, 0.0, 0.02, 0.62, 1.0, 0.04, 0.0, 0.11, 0.15, 0.0], V = [.06, .92, .16, .1], N = [944, 640], c = 110, k = 88 / c;
    const who = (x, y0, w, n) => `<g class="kd-from" style="transform-origin:${x}px 600px;--fx:${210 - x}px;--fy:${y0 - 600}px;--fs:.6">${person(x, 600, 2, w)}</g><g class="kd-named">${T(x, 680, "body mid" + (w === "s" ? " acc" : ""), n)}</g>`;
    const el = svg(h, "교사와 학생은 속이 똑같은 ViT다. 사진을 조각으로 나눠 한 줄로 세우고, 중요한 조각을 더 많이 반영해 하나로 모은 뒤 답을 낸다", `
      <g data-until="1">${who(740, 440, "t", "교사")}${who(1180, 700, "s", "학생")}</g>
      <g data-step="2">${W.map((v, i) => `<path d="M${188 + i * 101},376 C${188 + i * 101},500 ${N[0]},480 ${N[0]},${N[1] - 70}" fill="none" stroke="${v > .3 ? ACC : INK2}" stroke-width="${2 + v * 20}" opacity="${v > .3 ? 1 : .55}"/>`).join("")}<circle cx="${N[0]}" cy="${N[1]}" r="72" fill="${ACC}"/>${T(N[0], N[1] + 14, "body mid", "요약", 'style="fill:#000"')}</g>
      <g data-step="1">${W.map((_, i) => `<g class="kd-glide kd-tile"><svg width="${c}" height="${c}" viewBox="${i % 4 * 110} ${(i >> 2) * 110} 110 110" style="overflow:hidden"><image href="media/dog.jpg" width="440" height="440"/></svg></g>`).join("")}</g>
      <g data-step="3">${arrow(h, "M1036,640 H1180")}${V.map((v, i) => `<rect class="track" x="1210" y="${559 + i * 42}" width="320" height="30"/><rect class="s" x="1210" y="${559 + i * 42}" width="${320 * v}" height="30"/>`).join("")}${T(1570, 654, "body", "답")}</g>`);
    const P = [...el.querySelectorAll(".kd-tile")]; let here = false;
    const put = (q) => P.forEach((g, i) => { const d = q ? 16 : 0, x = 960 - 2 * c - 1.5 * d + i % 4 * (c + d), y = 510 - 2 * c - 1.5 * d + (i >> 2) * (c + d); g.style.transform = q > 1 ? `translate(${144 + i * 101}px,288px) scale(${k})` : `translate(${x}px,${y}px)`; });
    put(0);
    onSlide(h, { step(q) { if (!here && q === 0) h.classList.add("is-from"); here = true; put(q); }, leave() { here = false; h.classList.remove("is-from"); } });
  };
  D.whole = (h) => {
    // 논문 그림 2(전체 구조)를 이 발표의 그림으로 다시 그림. 위는 교사, 아래는 학생
    const [cx, cy, cw] = [50, 145, 150], P = 760, V = [.06, .92, .16, .1], W = [.12, .8, .24, .16];
    const pill = (x, w, t) => `<rect x="${x}" y="306" width="${w}" height="78" rx="39" fill="none" stroke="${INK}" stroke-width="4"/>${T(x + w / 2, 357, "body mid", t, 'style="font-size:33px"')}`;
    const bars = (y, Q, cls) => Q.map((v, i) => `<rect class="track" x="1536" y="${y + i * 32}" width="240" height="22"/><rect class="${cls}" x="1536" y="${y + i * 32}" width="${240 * v}" height="22"/>`).join("");
    svg(h, "한 사진에서 큰 조각은 교사에게, 작은 조각은 학생에게 간다. 교사의 답은 centering과 sharpening을 거치고 학생은 그 답과 같아지게 배운다. 학생은 EMA로 교사에 조금씩 섞인다", `
      <image href="media/giraffe.jpg" x="144" y="400" width="220" height="220"/>
      <g data-step="1">${arrow(h, "M380,470 L450,390")}${arrow(h, "M380,550 L480,640")}<image href="media/giraffe.jpg" x="470" y="260" width="170" height="170"/><rect class="frame" x="470" y="260" width="170" height="170"/><svg x="510" y="627" width="90" height="90" viewBox="${cx} ${cy} ${cw} ${cw}" style="overflow:hidden"><image href="media/giraffe.jpg" width="440" height="440"/></svg><rect class="sbox" x="510" y="627" width="90" height="90"/>
        ${arrow(h, "M656,345 H694")}${arrow(h, "M616,672 H694")}${person(P, 420, 1.05, "t")}${T(P, 466, "body mid", "교사 (ViT)")}${person(P, 740, 1.05, "s")}${T(P, 786, "body mid acc", "학생 (ViT)")}</g>
      <g data-step="2">${arrow(h, "M826,345 H896")}${pill(910, 230, "Centering")}${arrow(h, "M1154,345 H1206")}${pill(1220, 250, "Sharpening")}${arrow(h, "M1484,345 H1524")}${bars(286, V, "t")}${arrow(h, "M826,672 H1524")}${bars(613, W, "s")}${arrow(h, "M1656,596 V430")}${T(1630, 526, "body end", "교사의 답과 같아지게")}</g>
      <g data-step="3"><path class="line" d="M${P},592 V486" marker-end="url(#h-${h.dataset.demo})" style="stroke:${ACC}"/>${T(P + 26, 552, "body acc", "EMA")}</g>`);
  };
  D.found = (h) => {
    // 마지막 교사가 완성된 DINO다. 사진 조각마다 중요하게 볼 정도를 정하고, 그만큼 밝게 칠하면 물체가 드러난다
    // W: [줄, 칸, 정도]. 정도는 dog_attn.jpg 를 11×11로 평균 낸 밝기에서 바탕 밝기를 뺀 값(가장 큰 값 = 1)
    const S = 360, X = 690, Y = 590, c = S / 11, W = [[6, 7, 1, "개 머리"], [7, 4, .83, "개 몸"], [1, 5, .15, "그림"], [1, 1, .01, "배경"]], R = [["배우기 전", 22, INK], ["라벨로 배움", 27, INK], ["DINO", 46, ACC]];
    svg(h, "배움을 마친 교사가 완성된 DINO다. 사진을 조각으로 나누고 조각마다 중요하게 볼 정도를 정한다. 개 조각은 높고 벽 조각은 낮다. 그 정도를 밝기로 칠하면 개의 모습이 드러난다. 물체와 겹친 정도는 배우기 전 22점, 라벨로 배움 27점, DINO 46점", `
      <g class="kd-turn" style="--know:1">${person(X, Y, 1.5, "t")}</g>${T(X, 660, "body mid", "완성된 DINO")}
      <g data-step="1"><image href="media/dog.jpg" x="144" y="310" width="${S}" height="${S}"/><path d="${Array.from({ length: 12 }, (_, i) => `M144,${310 + i * c} h${S} M${144 + i * c},310 v${S}`).join(" ")}" stroke="#000" stroke-width="2.5"/>${arrow(h, "M520,490 H596")}${arrow(h, "M784,490 H860")}</g>
      <g data-step="1" data-until="2">${T(880, 290, "body", "중요하게 보는 정도 (attention)")}${W.map(([q, p, v, n], i) => { const y = 322 + i * 92; return `<rect class="sbox" style="stroke-width:4" x="${144 + p * c}" y="${310 + q * c}" width="${c}" height="${c}"/><svg x="880" y="${y}" width="76" height="76" viewBox="${p * 40} ${q * 40} 40 40" style="overflow:hidden"><image href="media/dog.jpg" width="440" height="440"/></svg><rect class="track" x="980" y="${y + 14}" width="600" height="48"/><rect class="s" x="980" y="${y + 14}" width="${600 * v}" height="48"/>${T(1604, y + 52, "body", n)}`; }).join("")}</g>
      <g data-step="2"><rect x="880" y="310" width="${S}" height="${S}" fill="#000" stroke="${LINE}" stroke-width="2"/><image href="media/dog_attn.jpg" x="880" y="310" width="${S}" height="${S}" style="image-rendering:pixelated;filter:grayscale(1) brightness(1.7)"/>${T(1060, 722, "lab mid", "밝을수록 중요하게 봄")}</g>
      <g data-step="3">${T(1310, 340, "body", "물체와 겹친 정도")}${R.map(([n, v, c], i) => `${T(1310, 450 + i * 105, "body", n, `style="fill:${c}"`)}${T(1776, 454 + i * 105, "big end", v + "점", `style="font-size:64px;fill:${c}"`)}`).join("")}</g>`);
  };

  // 미세조정 결과 (DINO 표 6, ViT-S/16)
  D.transfer = (h) => {
    const R = [["사물 1,000종류", "ImageNet", 79.9, 81.5], ["동식물 8,000여 종", "iNaturalist 2018", 70.7, 72.0], ["동식물 1,000여 종", "iNaturalist 2019", 76.6, 78.2], ["자동차 196종", "Cars", 92.1, 93.0]], px = (v) => 760 + (v - 68) * 34;
    svg(h, "정답으로 사전학습한 모델과 DINO로 사전학습한 모델의 정확도 비교", `<circle cx="780" cy="280" r="16" fill="${INK}"/>${T(812, 291, "lab", "라벨로 사전학습")}<g data-step="1"><circle class="s" cx="1190" cy="280" r="16"/>${T(1222, 291, "lab acc", "DINO로 사전학습")}</g>` + R.map(([a, b, s, d], i) => { const y = 384 + i * 112; return `${T(144, y + 18, "body", a)}<path d="M760,${y + 4} H1776" stroke="${LINE}" stroke-width="2"/><g data-step="1"><path d="M${px(s)},${y + 4} H${px(d)}" stroke="${ACC}" stroke-width="12"/><circle class="s" cx="${px(d)}" cy="${y + 4}" r="18"/>${T(px(d) + 34, y - 14, "body acc", d.toFixed(1) + "%")}</g><circle cx="${px(s)}" cy="${y + 4}" r="18" fill="${INK}"/>${T(px(s) - 30, y - 14, "body end", s.toFixed(1) + "%")}`; }).join(""));
  };

  D.use = (h) => {
    // 이름 대신 특징이 나온다 → 비슷한 사진을 찾는다 → 그 사진의 라벨을 빌려 이름을 안다 → 실제로 쓰는 곳
    const Q = [225, 160, 190, 190], L = [["giraffe", "0 20 230 230", .93, "기린"], ["dog", "120 170 230 230", .34, "개"], ["bike", "60 150 290 290", .2, "자전거"], ["boat", "100 200 240 240", .12, "배"]];
    const X = [144, 654, 1164], S = 370, trio = (k, until, head, P, extra = "") => `<g data-step="${k}" ${until ? `data-until="${until}"` : ""}>${T(144, 286, "body acc", head)}${P.map(([f, n], i) => `<image href="media/${f}.jpg" x="${X[i]}" y="318" width="${S}" height="${S}"/>${T(X[i] + S / 2, 740, "body mid", n)}`).join("")}${arrow(h, "M534,503 H634")}${extra}</g>`;
    svg(h, "DINO는 사진의 이름 대신 특징을 내놓는다. 특징이 비슷한 사진을 찾고, 그 사진에 붙은 이름을 빌려 올 수 있다. 숲 사진에서 나무 높이를 예측한 결과와, 현미경 조직 사진의 특징을 색으로 칠한 결과", `
      <g data-until="3"><svg x="144" y="330" width="300" height="300" viewBox="${Q.join(" ")}" style="overflow:hidden"><image href="media/giraffe.jpg" width="440" height="440"/></svg><rect class="frame" x="144" y="330" width="300" height="300"/>${arrow(h, "M464,480 H540")}
        <g class="kd-turn" style="--know:1">${person(640, 580, 1.4, "t")}</g>${T(640, 650, "body mid", "DINO")}${arrow(h, "M740,480 H816")}</g>
      <g data-until="1">${T(850, 330, "body", "사진의 특징")}${[.55, .2, .85, .4, .12, .66].map((v, i) => `<rect class="track" x="850" y="${360 + i * 48}" width="480" height="32"/><rect class="s" x="850" y="${360 + i * 48}" width="${480 * v}" height="32"/>`).join("")}</g>
      <g data-step="1" data-until="3">${T(850, 290, "body", "특징이 비슷한 정도")}${L.map(([n, b, v], i) => { const y = 318 + i * 98; return `<svg x="850" y="${y}" width="82" height="82" viewBox="${b}" style="overflow:hidden"><image href="media/${n}.jpg" width="440" height="440"/></svg><rect class="track" x="956" y="${y + 17}" width="500" height="48"/><rect class="${i ? "" : "s"}" x="956" y="${y + 17}" width="${500 * v}" height="48" ${i ? `fill="${INK}"` : ""}/>`; }).join("")}</g>
      <g data-step="2" data-until="3">${T(1500, 290, "body", "라벨")}${L.map(([, , , n], i) => T(1500, 318 + i * 98 + 56, i ? "body" : "body acc", n)).join("")}<rect x="184" y="652" width="220" height="80" rx="28" fill="${ACC}"/><text class="big mid" x="294" y="709" style="font-size:46px;fill:#000">기린</text></g>
      ${trio(3, 4, "나무 높이 재기", [["forest", "숲 사진"], ["forest_pred", "예측한 높이"], ["forest_true", "레이저로 잰 높이"]], `<image href="media/forest_scale.jpg" x="1580" y="318" width="48" height="${S}"/>${T(1648, 350, "body", "30m")}${T(1648, 686, "body", "0m")}`)}
      ${trio(4, 0, "암 조직 연구", [["tissue", "현미경 조직 사진"], ["tissue_feat", "특징을 색으로"], ["tissue_over", "겹쳐 보기"]], arrow(h, "M1044,503 H1144"))}`);
  };
  D.touch = (h) => {
    // 실제 DINO(ViT-S/8)가 낸 조각별 특징(dino-feat.js). 왼쪽 사진의 한 곳을 누르면 특징이 비슷한 조각이 오른쪽에서 노랗게 칠해진다
    const G = 56, K = 64, S = 500, START = { giraffe: [8, 30], dog: [37, 33], boat: [37, 20], bike: [34, 23] }, F = {};
    h.insertAdjacentHTML("beforeend", `<div class="kd-touch" data-no-advance>
      <div class="kd-pick" role="img" aria-label="누를 수 있는 사진"><img alt="" draggable="false"><i></i></div>
      <svg width="70" height="30" viewBox="0 0 70 30" aria-hidden="true"><path d="M0,15 H62 M50,4 L64,15 L50,26" fill="none" stroke="${INK2}" stroke-width="4"/></svg>
      <div class="kd-same" role="img" aria-label="누른 곳과 특징이 비슷한 조각을 노랗게 칠한 사진"><img alt="" draggable="false"><canvas width="${G}" height="${G}"></canvas></div>
      <div class="kd-set">${Object.keys(START).map((n, i) => `<button type="button" data-n="${n}" aria-label="${["기린", "개", "배", "자전거"][i]} 사진"><img src="media/${n}.jpg" alt="" draggable="false"></button>`).join("")}</div></div>`);
    const box = h.querySelector(".kd-pick"), mark = box.querySelector("i"), ctx = h.querySelector(".kd-same canvas").getContext("2d"), im = ctx.createImageData(G, G);
    let now = "giraffe", at = START.giraffe, cur = new Float32Array(G * G), id = 0;
    const feat = (n) => {
      if (F[n]) return F[n]; if (!window.DINO_FEAT) return null;
      const b = atob(window.DINO_FEAT[n]), f = new Float32Array(b.length);
      for (let i = 0; i < G * G; i++) { let q = 0; for (let j = 0; j < K; j++) { const v = b.charCodeAt(i * K + j) << 24 >> 24; f[i * K + j] = v; q += v * v; } q = Math.sqrt(q); for (let j = 0; j < K; j++) f[i * K + j] /= q; }
      return F[n] = f;
    };
    const draw = () => { cur.forEach((v, i) => { im.data.set([254, 229, 0, 215 * v], i * 4); }); ctx.putImageData(im, 0, 0); };
    const show = (jump) => {
      mark.style.transform = `translate(${(at[1] + .5) * S / G - 17}px, ${(at[0] + .5) * S / G - 17}px)`;
      const f = feat(now); if (!f) return;
      const p = at[0] * G + at[1], z = Float32Array.from({ length: G * G }, (_, i) => { let d = 0; for (let j = 0; j < K; j++) d += f[i * K + j] * f[p * K + j]; return d; });
      const lo = z.slice().sort()[Math.floor(G * G * .2)], to = z.map((v) => { const u = clamp(((v - lo) / (1 - lo) - .2) / .35); return u * u * (3 - 2 * u); });
      cancelAnimationFrame(id); if (jump || still) { cur = to; draw(); return; }
      const from = cur.slice(), t0 = performance.now(), run = (t) => { const e = clamp((t - t0) / 350); cur = to.map((v, i) => from[i] + (v - from[i]) * e); draw(); if (e < 1) id = requestAnimationFrame(run); }; id = requestAnimationFrame(run);
    };
    const pick = (n) => { now = n; at = START[n]; h.querySelectorAll(".kd-pick img, .kd-same img").forEach((g) => { g.src = `media/${n}.jpg`; }); h.querySelectorAll(".kd-set button").forEach((b) => b.classList.toggle("is-on", b.dataset.n === n)); show(true); };
    const hit = (e) => { const r = box.getBoundingClientRect(), g = (v) => clamp(Math.floor(v * G), 0, G - 1); at = [g((e.clientY - r.top) / r.height), g((e.clientX - r.left) / r.width)]; show(); };
    box.addEventListener("pointerdown", (e) => { e.preventDefault(); box.setPointerCapture(e.pointerId); hit(e); });
    box.addEventListener("pointermove", (e) => { if (box.hasPointerCapture(e.pointerId)) hit(e); });
    h.querySelectorAll(".kd-set button").forEach((b) => b.addEventListener("click", () => { pick(b.dataset.n); b.blur(); }));
    pick(now);
    const js = document.createElement("script"); js.src = "dino-feat.js"; js.onload = () => show(true); document.head.append(js);
  };
  // 우리 프로젝트에 쓴다면: 주차장 영상으로 배우고 → 주차유도의 빈 칸 → 한칸주차의 같은 차. 장면은 ParkGen 합성, 숫자는 실제 DINO 특징의 코사인 유사도(×100)
  D.ours = (h) => {
    const pill = (x, y, t, on) => `<rect x="${x}" y="${y}" width="${t.length > 3 ? 296 : 96}" height="60" rx="30" fill="${on ? ACC : "#fff"}"/><text class="body mid" x="${x + (t.length > 3 ? 148 : 48)}" y="${y + 42}" style="fill:#000">${t}</text>`;
    const lot = (x, n, inner) => `<svg x="${x}" y="322" width="790" height="450" viewBox="0 150 1280 730" style="overflow:hidden"><image href="media/pg_lot${n}.jpg" width="1280" height="960"/>${inner}</svg>`;
    const slot = (p, on, extra = "") => `<polygon points="${p}" fill="${ACC}" fill-opacity="${on ? .55 : 0}" stroke="${on ? ACC : "#fff"}" stroke-width="7" stroke-linejoin="round" ${extra}/>`;
    const X = [144, 710, 1276], car = (i, f, head, vb = "0 0 1000 747") => `${T(X[i], 372, "body", head)}<svg x="${X[i]}" y="396" width="500" height="374" viewBox="${vb}" style="overflow:hidden"><image href="media/${f}.jpg" width="1000" height="747"/></svg>`;
    h.insertAdjacentHTML("beforeend", `<video class="kd-cctv" data-until="1" src="media/pg_enter.mp4" poster="media/pg_enter.jpg" muted loop playsinline preload="metadata"></video>`);
    svg(h, "라벨 없는 주차장 영상으로 먼저 배우고, 빈 칸 하나와 비슷한 칸을 찾거나, 번호판이 안 보여도 같은 차인지 확인하는 장면", `
      <g data-until="1">${T(144, 330, "body", "라벨 없는 주차장 영상")}${arrow(h, "M750,550 H840")}${person(950, 620, 1.4, "t")}${person(1110, 620, 1.4, "s")}${T(1030, 690, "body mid", "DINO 방식으로 배움")}${arrow(h, "M1220,550 H1310")}
        ${T(1360, 330, "body", "주차장 사진의 특징")}${[.55, .2, .85, .4, .12, .66].map((v, i) => `<rect class="track" x="1360" y="${372 + i * 62}" width="400" height="40"/><rect class="s" x="1360" y="${372 + i * 62}" width="${400 * v}" height="40"/>`).join("")}</g>
      <g data-step="1" data-until="2">${T(144, 290, "body acc", "주차유도")}${T(330, 290, "body", "빈 칸 하나를 알려 줌")}${T(986, 290, "body", "다른 카메라에서 비슷한 정도")}
        ${lot(144, 1, slot("429,778 872,789 778,517 534,502", 1) + `<text class="mid" x="654" y="672" style="fill:#000;font-size:62px;font-weight:700">빈 칸</text>`)}
        ${lot(986, 2, slot("54,633 402,662 503,350 257,335", 0) + slot("416,662 866,676 786,357 503,357", 0))}
        <g class="kd-grow" data-step="1" style="--i:1">${lot(986, 2, slot("54,633 402,662 503,350 257,335", 0) + slot("416,662 866,676 786,357 503,357", 0) + slot("874,676 1200,633 1004,400 786,386", 1))}${pill(1096, 500, "21")}${pill(1330, 520, "25")}${pill(1530, 556, "55", 1)}</g></g>
      <g data-step="2">${T(144, 290, "body acc", "한칸주차")}${T(330, 290, "body", "번호판이 안 보이면?")}
        ${car(0, "pg_in", "들어올 때")}${car(1, "pg_same", "지금: 같은 차")}${car(2, "pg_other", "지금: 다른 차", "100 160 770 576")}
        <g class="kd-grow" data-step="2" style="--i:1">${pill(X[1] + 102, 690, "비슷한 정도 85", 1)}${pill(X[2] + 102, 690, "비슷한 정도 71")}</g></g>`);
    const v = h.querySelector("video");
    onSlide(h, { step(k) { if (k || still) v.pause(); else v.play().catch(() => {}); }, leave() { v.pause(); } });
  };
  D.sum = (h) => {
    const g = (i, a) => `<g data-step="${i + 1}">${a}</g>`, x = (i) => [144, 540, 924, 1456][i], bar = (a, b, V, cls) => V.map((v, j) => `<rect class="track" x="${a}" y="${b + j * 44}" width="220" height="32"/><rect class="${cls}" x="${a}" y="${b + j * 44}" width="${v * 220}" height="32"/>`).join("");
    const it = [[person(x(0) + 80, 500, 1.6, "t") + person(x(0) + 230, 500, 1.15, "s"), "Self-distillation", "나를 교사로 세우기", "없으면: 배울 목표가 없음"],
      [[0, 1, 2].map((j) => person(x(1) + 34 + j * 52, 500, .75, "s", `opacity="${.35 + j * .3}"`)).join("") + arrow(h, `M${x(1) + 184},460 h40`) + person(x(1) + 286, 500, 1.2, "t"), "EMA", "과거의 나를 평균 내기", "없으면: 73장 → 0장"],
      [bar(x(2), 330, [.3, .5, .32, .26], "t").replace(/width="220"/g, 'width="180"') + arrow(h, `M${x(2) + 192},410 h48`) + bar(x(2) + 252, 330, [.12, .92, .2, .1], "s"), "Centering, Sharpening", "쏠림과 흐릿함 막기", "하나라도 없으면: 붕괴"],
      [`<svg x="${x(3)}" y="310" width="190" height="190" viewBox="20 40 380 380" style="overflow:hidden"><image href="media/giraffe.jpg" width="440" height="440"/></svg><rect class="frame" x="${x(3)}" y="310" width="190" height="190"/><svg x="${x(3) + 226}" y="410" width="90" height="90" viewBox="44 150 110 110" style="overflow:hidden"><image href="media/giraffe.jpg" width="440" height="440"/></svg><rect class="sbox" style="stroke-width:3" x="${x(3) + 226}" y="410" width="90" height="90"/>`, "Multi-crop", "작은 조각 보여 주기", "없으면: 73장 → 68장"]];
    svg(h, "DINO의 네 가지 부품과 각각을 뺐을 때의 결과", it.map((t, i) => g(i, t[0] + T(x(i), 580, "body", t[1], 'style="font-size:40px;font-weight:800"') + T(x(i), 636, "body", t[2], 'style="font-size:34px"') + T(x(i), 708, "lab acc", t[3]))).join(""));
  };

  document.querySelectorAll("[data-demo]").forEach((el) => D[el.dataset.demo](el));
  document.querySelectorAll("[data-notes]").forEach((el) => { const N = JSON.parse(el.dataset.notes); onSlide(el, { step(k) { el.innerHTML = N[Math.min(k, N.length - 1)]; } }); });
})();

// 2장 야구 타자 장면 계산. baseball.js 가 이 값으로 SVG 를 그린다.
// 좌표는 미터(x: 투수가 공을 놓는 점이 0, 타자 쪽이 +, y: 땅이 0, 위가 +), 시간은 초.
// 브라우저에서는 window.BaseballScene, node 에서는 require 로 쓴다.
(function (root) {
  "use strict";

  // ---- 물리 값 (진행기록.md 「만드는 방법」) ----
  const CONTACT_T = 0.38;          // 직구가 맞는 점에 닿는 시각
  const CONTACT = { x: 16.2, y: 0.76 };
  const EYE_TO_BRAIN = 0.1;        // 눈에서 뇌까지
  const SWING_START = 0.18;        // 스윙 결정 마감 = 0.38 - 0.2
  const SWING_TIME = 0.2;

  // 직구: 44.7 m/s 에서 40.7 m/s 로 느려짐, 백스핀 때문에 덜 떨어짐
  function fastball(t) {
    return { x: 44.7 * t - 5.25 * t * t, y: 1.8 - 1.6 * t - 3.0 * t * t };
  }
  // 맞은 공: 맞는 점에서 왼쪽 위로
  function hitBall(dt) {
    return { x: CONTACT.x - 32 * dt, y: CONTACT.y + 14 * dt - 4.9 * dt * dt };
  }

  // ---- 사람 (그림문자식: 둥근 끝 굵은 선과 원) ----
  const FIG = {
    ballR: 0.14,
    pitcher: {
      head: { x: -0.40, y: 1.70, r: 0.13 },
      torso: [[-0.50, 1.47], [-0.78, 0.95]],
      legs: [
        [[-0.78, 0.95], [-0.45, 0.50], [-0.20, 0.04]],
        [[-0.78, 0.95], [-1.15, 0.45], [-1.55, 0.08]],
      ],
      gloveArm: [[-0.50, 1.40], [-0.60, 1.12], [-0.38, 1.04]],
      shoulder: { x: -0.48, y: 1.40 },
      armLen: 0.62,
    },
    batter: {
      head: { x: 17.30, y: 1.70, r: 0.13 },
      torso: [[17.33, 1.47], [17.40, 0.95]],
      legs: [
        [[17.40, 0.95], [17.15, 0.50], [16.95, 0.04]],
        [[17.40, 0.95], [17.62, 0.50], [17.70, 0.04]],
      ],
      shoulder: { x: 17.34, y: 1.40 },
      batLen: 0.85,
    },
    width: { torso: 0.30, leg: 0.20, arm: 0.15, bat: 0.08 },
    // 화면 칸(1632×600 px)에 놓는 법: 가로는 1 m = 76 px, 세로는 1 m = 117 px.
    // 18 m 를 한 칸에 담으면 사람이 너무 작아서 높이와 사람 크기를 1.5배 키웠다.
    // 사람은 찌그러지지 않게 자기 기준점(투수 x=0, 타자 x=16.2) 둘레로 가로세로 117 px/m 로 그린다.
    canvas: { w: 1632, h: 600, ox: 200, oy: 400, sx: 76, sy: 117 },
    anchor: { pitcher: 0, batter: 16.2 },
    bar: { y: 470, h: 14 },
  };

  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, u) => a + (b - a) * u;
  const easeIn = (u) => u * u;
  const easeOut = (u) => 1 - (1 - u) * (1 - u);
  const easeInOut = (u) => (u < 0.5 ? 2 * u * u : 1 - 2 * (1 - u) * (1 - u));
  const fade = (t, t0, dur) => clamp((t - t0) / dur, 0, 1);

  // 투수 팔 각도(도, +x 기준 반시계): 뒤로 내렸다가 위로 넘겨 0초에 놓고 아래로 따라감
  function pitcherArm(t) {
    if (t <= -0.35) return 200;
    if (t <= 0) return lerp(200, 40, easeIn((t + 0.35) / 0.35));
    if (t <= 0.25) return lerp(40, -70, easeOut(t / 0.25));
    return -70;
  }

  // 타자: 0.18초에 시작해 0.38초에 맞는 점, 0.55초까지 따라감
  const STANCE = { hands: [17.55, 1.50], bat: 70 };
  const HIT = { hands: [17.0, 0.98], bat: 194 };
  const FOLLOW = { hands: [16.92, 1.22], bat: 160 };   // 맞은 뒤 방망이는 위로 끝난다
  function batter(t) {
    if (t <= SWING_START) return { hands: STANCE.hands.slice(), bat: STANCE.bat };
    if (t <= CONTACT_T) {
      const u = easeIn((t - SWING_START) / SWING_TIME);
      return {
        hands: [lerp(STANCE.hands[0], HIT.hands[0], u), lerp(STANCE.hands[1], HIT.hands[1], u)],
        bat: lerp(STANCE.bat, HIT.bat, u),
      };
    }
    const u = easeOut(clamp((t - CONTACT_T) / 0.17, 0, 1));
    return {
      hands: [lerp(HIT.hands[0], FOLLOW.hands[0], u), lerp(HIT.hands[1], FOLLOW.hands[1], u)],
      bat: lerp(HIT.bat, FOLLOW.bat, u),
    };
  }

  // ---- 장면 ----
  // 각 장면은 화면 시간 τ(초)를 공 시간 t 로 바꾼다. 길이는 모두 1/60초의 배수.
  const SLOW = 10;
  const SCENES = [
    { id: "real", label: "직구, 실제 속도", duration: 3.8, pitch: "fast", bar: false, predict: false },
    { id: "slow", label: "직구, 10배 느리게", duration: 7.3, pitch: "fast", bar: true, predict: false },
    { id: "predict", label: "직구, 10배 느리게", duration: 7.3, pitch: "fast", bar: true, predict: true },
    { id: "end", label: "직구, 10배 느리게", duration: 0.6, pitch: "fast", bar: true, predict: true },
  ];

  function pitchTime(scene, tau) {
    if (scene.id === "real") {
      // 멈춤 0.5 → 던짐 1.25 → 되돌림 0.4 → 던짐 1.25 → 멈춤 0.4
      if (tau < 0.5) return -0.35;
      if (tau < 1.75) return -0.35 + (tau - 0.5);
      if (tau < 2.15) return -0.35;
      if (tau < 3.4) return -0.35 + (tau - 2.15);
      return 0.9;
    }
    const tEnd = 0.55;
    if (scene.id === "end") return tEnd;
    if (tau < 0.6) return 0;
    return Math.min(tEnd, (tau - 0.6) / SLOW);
  }

  // 한 장면의 한 순간 상태. 그리는 쪽은 이 값만 보고 그린다.
  function state(sceneIndex, tau) {
    const scene = SCENES[sceneIndex];
    const t = pitchTime(scene, tau);
    const s = { scene: scene.id, t: t, slow: scene.id !== "real" };

    s.pitcherArm = pitcherArm(t);
    const a = (s.pitcherArm * Math.PI) / 180;
    const sh = FIG.pitcher.shoulder;
    s.pitcherHand = [sh.x + FIG.pitcher.armLen * Math.cos(a), sh.y + FIG.pitcher.armLen * Math.sin(a)];

    // 공
    let ball;
    if (t < 0) ball = { x: s.pitcherHand[0], y: s.pitcherHand[1] };
    else if (t > CONTACT_T) ball = hitBall(t - CONTACT_T);
    else ball = fastball(t);
    s.ball = { x: ball.x, y: ball.y, visible: ball.x < 21.5 && ball.y < 7.6 };

    // 타자
    const b = batter(t);
    s.batterHands = b.hands;
    s.bat = b.bat;

    // 맞는 순간 고리
    const dtHit = t - CONTACT_T;
    s.flash = dtHit >= 0 && dtHit < 0.05
      ? { r: lerp(0.18, 0.55, dtHit / 0.05), alpha: 1 - dtHit / 0.05 }
      : null;

    // 머릿속 예측 공: 0.1초(뇌에 닿음)에 나타나 0.18초까지 맞는 점에 먼저 간다
    s.predict = null;
    if (scene.predict && t >= EYE_TO_BRAIN) {
      const tp = Math.min(CONTACT_T, EYE_TO_BRAIN + (t - EYE_TO_BRAIN) * ((CONTACT_T - EYE_TO_BRAIN) / (SWING_START - EYE_TO_BRAIN)));
      const trail = [];
      for (let k = 0; k <= 24; k++) {
        const tk = lerp(EYE_TO_BRAIN, tp, k / 24);
        const p = fastball(tk);
        trail.push([p.x, p.y]);
      }
      const p = fastball(tp);
      let alpha = fade(t, EYE_TO_BRAIN, 0.01);
      alpha *= 1 - fade(t, CONTACT_T, 0.03);   // 맞으면 실제 공과 겹치며 사라짐
      s.predict = {
        x: p.x, y: p.y, trail: trail, alpha: alpha,
        target: t >= SWING_START ? fade(t, SWING_START, 0.015) * alpha : 0,
        label: fade(t, SWING_START, 0.02) * alpha,
      };
    }

    // 시간 막대 (공 위치를 따라가는 눈금, 직구 기준)
    s.bar = null;
    if (scene.bar) {
      const tb = Math.min(t, CONTACT_T);
      s.bar = {
        playhead: fastball(Math.max(0, tb)).x,
        eye: { x0: 0, x1: fastball(Math.min(tb, EYE_TO_BRAIN)).x, label: fade(t, EYE_TO_BRAIN, 0.01) },
        deadline: { x: fastball(SWING_START).x, alpha: fade(t, SWING_START, 0.01) },
        swing: { x0: fastball(SWING_START).x, x1: t > SWING_START ? fastball(tb).x : fastball(SWING_START).x, label: fade(t, SWING_START, 0.01) },
        arrive: { x: CONTACT.x, label: fade(t, CONTACT_T, 0.01) },
        labels: {
          eye: "눈에서 뇌까지 약 0.1초",
          deadline: "스윙 결정 마감",
          swing: "스윙 약 0.2초",
          arrive: "공 도착 약 0.4초",
        },
      };
    }

    // 글
    s.sceneLabel = scene.label;
    // 끝 장면: 0.4초 안에 장면 글과 날아간 공을 걷어 낸다(위쪽에 끝 문구가 들어온다)
    const endFade = scene.id === "end" ? 1 - clamp(tau / 0.4, 0, 1) : 1;
    s.sceneLabelAlpha = endFade;
    s.predictLabel = "머릿속 예측";
    return s;
  }

  // ---- 화면 칸 좌표로 바꾼 그리기 목록 ----
  // 모든 그리는 쪽(D·A·B)이 이 목록을 그대로 그린다. 각 요소는 id 로 이어진다.
  // style: ink(남색), ink2(회청), line(선 색), accent(파랑), pred(예측 공), target(예측 지점)
  const C = FIG.canvas;
  const px = (x) => C.ox + C.sx * x;
  const py = (y) => C.oy - C.sy * y;
  const figX = (anchor) => (x) => px(anchor) + C.sy * (x - anchor);
  const W = (m) => m * C.sy;

  function frame(sceneIndex, tau) {
    const st = state(sceneIndex, tau);
    const out = [];
    const add = (o) => { out.push(o); return o; };
    const P = FIG.pitcher, B = FIG.batter, w = FIG.width;
    const fp = figX(FIG.anchor.pitcher), fb = figX(FIG.anchor.batter);
    const mapPts = (f, list) => list.map(([x, y]) => [f(x), py(y)]);

    add({ id: "ground", kind: "line", layer: "fig", style: "line", width: 2, pts: [[0, py(0)], [C.w, py(0)]] });

    // 스윙 결정 마감 세로선(땅 위)
    if (st.bar) {
      const x = px(st.bar.deadline.x);
      // 끝 장면에선 위쪽에 끝 문구가 들어오므로 함께 걷어 낸다
      add({ id: "dead.field", kind: "line", layer: "hud", style: "accent", width: 2, dash: [6, 8], alpha: st.bar.deadline.alpha * st.sceneLabelAlpha, pts: [[x, py(2.3)], [x, FIG.bar.y - 18]] });
    }

    // 투수
    P.legs.forEach((leg, i) => add({ id: "p.leg" + i, kind: "poly", layer: "fig", style: "ink", width: W(w.leg), pts: mapPts(fp, leg) }));
    add({ id: "p.torso", kind: "poly", layer: "fig", style: "ink", width: W(w.torso), pts: mapPts(fp, P.torso) });
    add({ id: "p.glove", kind: "poly", layer: "fig", style: "ink", width: W(w.arm), pts: mapPts(fp, P.gloveArm) });
    add({ id: "p.arm", kind: "line", layer: "fig", style: "ink", width: W(w.arm), pts: [[fp(P.shoulder.x), py(P.shoulder.y)], [fp(st.pitcherHand[0]), py(st.pitcherHand[1])]] });
    add({ id: "p.head", kind: "circle", layer: "fig", style: "ink", cx: fp(P.head.x), cy: py(P.head.y), r: W(P.head.r) });

    // 타자
    B.legs.forEach((leg, i) => add({ id: "b.leg" + i, kind: "poly", layer: "fig", style: "ink", width: W(w.leg), pts: mapPts(fb, leg) }));
    add({ id: "b.torso", kind: "poly", layer: "fig", style: "ink", width: W(w.torso), pts: mapPts(fb, B.torso) });
    const [hx, hy] = st.batterHands;
    add({ id: "b.arm", kind: "line", layer: "fig", style: "ink", width: W(w.arm), pts: [[fb(B.shoulder.x), py(B.shoulder.y)], [fb(hx), py(hy)]] });
    const ba = (st.bat * Math.PI) / 180;
    add({ id: "b.bat", kind: "line", layer: "fig", style: "ink", width: W(w.bat), pts: [[fb(hx), py(hy)], [fb(hx) + W(B.batLen) * Math.cos(ba), py(hy) - W(B.batLen) * Math.sin(ba)]] });
    add({ id: "b.head", kind: "circle", layer: "fig", style: "ink", cx: fb(B.head.x), cy: py(B.head.y), r: W(B.head.r) });

    // 머릿속 예측
    const pr = st.predict;
    add({ id: "pred.trail", kind: "poly", layer: "fig", style: "accent", width: 3, dash: [10, 8], alpha: pr ? pr.alpha : 0, pts: pr ? pr.trail.map(([x, y]) => [px(x), py(y)]) : [[0, 0], [0, 0]] });
    add({ id: "pred.target", kind: "circle", layer: "fig", style: "target", width: 3, dash: [8, 6], alpha: pr ? pr.target : 0, cx: px(CONTACT.x), cy: py(CONTACT.y), r: W(0.3) });
    add({ id: "pred.ball", kind: "circle", layer: "fig", style: "pred", width: 3, dash: [5, 4], alpha: pr ? pr.alpha : 0, cx: pr ? px(pr.x) : 0, cy: pr ? py(pr.y) : 0, r: W(FIG.ballR) });

    // 실제 공, 맞는 순간
    // 던지기 전에는 공이 손에 있으므로 투수 그림 좌표로, 그 뒤는 공 좌표로 놓는다.
    // 타자 다리와 겹쳐도 보이게 흰 테두리를 두른다(style ball).
    const inHand = st.t < 0;
    add({ id: "ball", kind: "circle", layer: "fig", style: "ball", width: 4, alpha: st.ball.visible ? st.sceneLabelAlpha : 0,
      cx: inHand ? fp(st.ball.x) : px(st.ball.x), cy: py(st.ball.y), r: W(FIG.ballR) });
    add({ id: "flash", kind: "circle", layer: "fig", style: "ring", width: 4, alpha: st.flash ? st.flash.alpha : 0, cx: px(CONTACT.x), cy: py(CONTACT.y), r: st.flash ? W(st.flash.r) : 1 });

    // 시간 막대
    const by = FIG.bar.y, bh = FIG.bar.h;
    const b = st.bar;
    const on = b ? 1 : 0;
    add({ id: "bar.track", kind: "line", layer: "hud", style: "line", width: 2, alpha: on, pts: [[px(0), by], [px(CONTACT.x), by]] });
    add({ id: "bar.eye", kind: "rect", layer: "hud", style: "ink2", alpha: on, x: px(0), y: by - bh / 2, w: b ? Math.max(0, px(b.eye.x1) - px(0)) : 0, h: bh });
    add({ id: "bar.swing", kind: "rect", layer: "hud", style: "ink", alpha: on, x: b ? px(b.swing.x0) : 0, y: by - bh / 2, w: b ? Math.max(0, px(b.swing.x1) - px(b.swing.x0)) : 0, h: bh });
    add({ id: "bar.dead", kind: "line", layer: "hud", style: "accent", width: 4, alpha: b ? b.deadline.alpha : 0, pts: b ? [[px(b.deadline.x), by - 18], [px(b.deadline.x), by + 18]] : [[0, 0], [0, 0]] });
    add({ id: "bar.head", kind: "line", layer: "hud", style: "ink", width: 3, alpha: on, pts: b ? [[px(b.playhead), by - 18], [px(b.playhead), by + 18]] : [[0, 0], [0, 0]] });

    // 글 (size·weight 는 무대 px)
    const T = (id, text, x, y, size, weight, style, alpha, anchor) =>
      add({ id: id, kind: "text", layer: "hud", text: text, x: x, y: y, size: size, weight: weight, style: style, alpha: alpha, anchor: anchor || "start" });
    T("t.scene", st.sceneLabel, 0, 44, 40, 700, "ink2", st.sceneLabelAlpha);
    T("t.eye", b ? b.labels.eye : "", px(0), by - 22, 31, 500, "ink2", b ? b.eye.label : 0);
    T("t.swing", b ? b.labels.swing : "", b ? px(b.swing.x0) + 14 : 0, by - 22, 31, 500, "ink2", b ? b.swing.label : 0);
    T("t.dead", b ? b.labels.deadline : "", b ? px(b.deadline.x) + 14 : 0, by + 50, 31, 700, "accent", b ? b.deadline.alpha : 0);
    T("t.arrive", b ? b.labels.arrive : "", px(CONTACT.x), by + 50, 31, 700, "ink", b ? b.arrive.label : 0, "end");
    T("t.predict", st.predictLabel, px(11.5), py(fastball(0.27).y) - 40, 31, 700, "accent", pr ? pr.label : 0, "middle");
    return out;
  }

  const api = {
    SCENES: SCENES, FIG: FIG, CONTACT: CONTACT, CONTACT_T: CONTACT_T,
    SWING_START: SWING_START, EYE_TO_BRAIN: EYE_TO_BRAIN,
    state: state, frame: frame, fastball: fastball,
  };
  if (typeof module !== "undefined" && module.exports) module.exports = api;
  else root.BaseballScene = api;
})(this);

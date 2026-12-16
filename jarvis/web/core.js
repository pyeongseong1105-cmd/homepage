// sung 의 코어: 밤하늘에 떠 있는 하얀 빛 구슬과, 그 둘레를 천천히 도는 작은 나선 은하.
// 바깥의 가는 원 두 개가 Claude 사용량이다(바깥: 5시간 한도, 안쪽: 주간 한도. 선이 길수록 많이 쓴 것).
// sung 이 일하는 중이면(thinking) 은하가 빨리 돌고, 구슬에서 빛의 물결이 퍼진다.
// API: Core.update(five, week), Core.setState("idle" | "thinking"), Core.relayout()
(() => {
  const stage = document.getElementById("stage");
  const cv = document.getElementById("core");
  const ctx = cv.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const TAU = Math.PI * 2;

  const S = {
    w: 0, h: 0, cx: 0, cy: 0, R: 100,
    five: 0, week: 0, fiveShown: 0, weekShown: 0,
    heat: 0, heatTarget: 0, spin: 0, last: 0, born: performance.now(),
    stars: [], ripples: [], lastRipple: 0,
  };

  // 나선 은하의 별: 두 갈래 팔을 따라 놓고, 안쪽일수록 빨리 돈다(실제 은하처럼).
  function makeGalaxy() {
    let seed = 7;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
    const gauss = () => { let u = rnd() || 1e-9, v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(TAU * v); };
    const out = [];
    for (let i = 0; i < 1400; i++) {
      const r = 0.1 + Math.pow(rnd(), 0.75) * 0.95;          // 0.1R ~ 1.05R
      const arm = (i % 2) * Math.PI;
      const a = arm + Math.log(r / 0.1) * 1.55 + gauss() * (0.18 + r * 0.22);
      const m = Math.pow(rnd(), 2.4);
      out.push({ r, a, s: 0.5 + m * 1.6, b: 0.25 + 0.75 * (1 - r) * (0.6 + rnd() * 0.4), tw: rnd() * TAU, dust: rnd() < 0.14 });
    }
    return out;
  }

  function resize() {
    const r = stage.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
    if (!r.width) return;
    S.w = r.width; S.h = r.height;
    cv.width = r.width * dpr; cv.height = r.height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    S.R = Math.max(80, Math.min(r.width * 0.27, r.height * 0.3));
    S.cx = r.width / 2; S.cy = r.height * 0.4;
    if (!S.stars.length) S.stars = makeGalaxy();
  }

  const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
  const TILT = 0.34, DISC = -0.32;                             // 은하 원반의 기울기
  const cosD = Math.cos(DISC), sinD = Math.sin(DISC);

  function usageRing(r, width, pct, alpha, born) {
    const { cx, cy } = S;
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU);
    ctx.strokeStyle = `rgba(255,255,255,${0.07 * born})`; ctx.lineWidth = width; ctx.stroke();
    if (pct <= 0.2) return;
    const start = -Math.PI / 2, end = start + TAU * (pct / 100) * born;
    ctx.save();
    ctx.lineCap = "round"; ctx.shadowColor = "rgba(255,255,255,.9)"; ctx.shadowBlur = 12;
    ctx.beginPath(); ctx.arc(cx, cy, r, start, end);
    ctx.strokeStyle = `rgba(255,255,255,${alpha})`; ctx.lineWidth = width; ctx.stroke();
    ctx.beginPath(); ctx.arc(cx + Math.cos(end) * r, cy + Math.sin(end) * r, width * 1.4, 0, TAU);
    ctx.fillStyle = "#fff"; ctx.fill();
    ctx.restore();
  }

  function drawStars(now, front) {
    const { cx, cy, R } = S;
    for (const p of S.stars) {
      const a = p.a + S.spin * 0.35 / Math.sqrt(p.r);        // 안쪽이 더 빨리 돈다
      const x0 = Math.cos(a) * p.r * R, y0 = Math.sin(a) * p.r * R * TILT;
      if ((y0 > 0) !== front) continue;                      // 구슬 뒤쪽 절반 → 구슬 → 앞쪽 절반 순서로 그린다
      const x = cx + x0 * cosD - y0 * sinD, y = cy + x0 * sinD + y0 * cosD;
      const tw = reduce ? 1 : 0.75 + 0.25 * Math.sin(now / 700 + p.tw);
      const depth = front ? 1 : 0.7;
      if (p.dust) {
        ctx.fillStyle = `rgba(255,255,255,${0.08 * depth})`;
        ctx.beginPath(); ctx.arc(x, y, 3 + p.s * 3, 0, TAU); ctx.fill();
      } else {
        ctx.fillStyle = `rgba(255,255,255,${Math.min(1, p.b * tw * depth * (1 + S.heat * 0.4))})`;
        ctx.fillRect(x - p.s / 2, y - p.s / 2, p.s, p.s);
      }
    }
  }

  function draw(now) {
    const dt = Math.min(0.05, (now - (S.last || now)) / 1000);
    S.last = now;
    const born = reduce ? 1 : ease((now - S.born) / 2200);
    S.heat += (S.heatTarget - S.heat) * Math.min(1, dt * 1.8);
    S.spin += dt * (0.22 + S.heat * 1.1);
    S.fiveShown += (S.five - S.fiveShown) * Math.min(1, dt * 1.6);
    S.weekShown += (S.week - S.weekShown) * Math.min(1, dt * 1.6);
    const { cx, cy, R } = S;
    ctx.clearRect(0, 0, S.w, S.h);
    ctx.save();
    ctx.globalAlpha = born;

    // 은하 전체를 감싸는 아주 옅은 빛
    const haze = ctx.createRadialGradient(cx, cy, 0, cx, cy, R * 1.4);
    haze.addColorStop(0, `rgba(255,255,255,${0.1 + S.heat * 0.06})`); haze.addColorStop(0.5, "rgba(255,255,255,.025)"); haze.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = haze; ctx.beginPath(); ctx.arc(cx, cy, R * 1.4, 0, TAU); ctx.fill();

    // 사용량 원
    usageRing(R * 1.22, 2, S.fiveShown, 0.92, born);
    usageRing(R * 1.3, 1, S.weekShown, 0.5, born);

    drawStars(now, false);

    // 빛 구슬: 숨 쉬듯 천천히 커졌다 작아진다. 일할 때는 더 밝고 빠르게.
    const breath = reduce ? 0.5 : 0.5 + 0.5 * Math.sin(now / (S.heat > 0.5 ? 260 : 1400));
    const orb = R * (0.15 + 0.015 * breath + S.heat * 0.02);
    const bloom = ctx.createRadialGradient(cx, cy, 0, cx, cy, orb * 4.2);
    bloom.addColorStop(0, `rgba(255,255,255,${0.5 + 0.15 * breath + S.heat * 0.2})`);
    bloom.addColorStop(0.25, "rgba(255,255,255,.16)");
    bloom.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = bloom; ctx.beginPath(); ctx.arc(cx, cy, orb * 4.2, 0, TAU); ctx.fill();
    const body = ctx.createRadialGradient(cx - orb * 0.3, cy - orb * 0.35, orb * 0.1, cx, cy, orb);
    body.addColorStop(0, "#ffffff"); body.addColorStop(0.6, "rgba(246,246,250,.96)"); body.addColorStop(1, "rgba(220,224,235,.75)");
    ctx.save(); ctx.shadowColor = "#fff"; ctx.shadowBlur = 30 + breath * 20;
    ctx.fillStyle = body; ctx.beginPath(); ctx.arc(cx, cy, orb, 0, TAU); ctx.fill(); ctx.restore();

    drawStars(now, true);

    // 일할 때: 구슬에서 퍼지는 빛의 물결
    if (!reduce && S.heat > 0.3 && now - S.lastRipple > 900) { S.ripples.push(now); S.lastRipple = now; }
    S.ripples = S.ripples.filter((t0) => now - t0 < 2600);
    for (const t0 of S.ripples) {
      const k = (now - t0) / 2600;
      ctx.beginPath(); ctx.arc(cx, cy, orb + k * R * 1.05, 0, TAU);
      ctx.strokeStyle = `rgba(255,255,255,${0.45 * (1 - k) * S.heat})`; ctx.lineWidth = 1.2; ctx.stroke();
    }
    ctx.restore();
    if (!reduce) requestAnimationFrame(draw);
  }

  window.Core = {
    update(five, week) {
      S.five = Number(five) || 0; S.week = Number(week) || 0;
      if (reduce) { S.fiveShown = S.five; S.weekShown = S.week; requestAnimationFrame(draw); }
    },
    setState(s) {
      S.heatTarget = s === "thinking" ? 1 : 0;
      document.body.dataset.sung = s;
      if (reduce) requestAnimationFrame(draw);
    },
    relayout() { resize(); if (reduce) requestAnimationFrame(draw); },
  };
  new ResizeObserver(() => Core.relayout()).observe(stage);
  resize();
  requestAnimationFrame(draw);
})();

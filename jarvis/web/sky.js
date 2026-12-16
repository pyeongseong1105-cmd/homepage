// 배경 밤하늘: 화면을 비스듬히 가로지르는 은하수 띠, 천천히 깜빡이는 별, 아주 가끔 떨어지는 별똥별.
// 별 지도는 한 번만 그려 두고(정적 레이어), 매 프레임에는 반짝이는 별 일부와 별똥별만 다시 그린다.
(() => {
  const cv = document.getElementById("sky");
  const ctx = cv.getContext("2d");
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const base = document.createElement("canvas"), bctx = base.getContext("2d");
  let W = 0, H = 0, twinklers = [], shooting = null, nextShoot = performance.now() + 9000;

  // 시드가 있는 난수: 새로고침해도 같은 하늘
  let seed = 20261216;
  const rnd = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
  const gauss = () => { let u = 0, v = 0; while (!u) u = rnd(); while (!v) v = rnd(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); };

  function build() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    for (const c of [cv, base]) { c.width = W * dpr; c.height = H * dpr; }
    cv.style.width = W + "px"; cv.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); bctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    seed = 20261216;
    const g = bctx;
    g.fillStyle = "#000"; g.fillRect(0, 0, W, H);

    // 은하수 띠: 왼쪽 아래에서 오른쪽 위로 비스듬히. 띠를 따라 흐릿한 빛 구름을 여러 겹 쌓는다.
    const ang = -0.42, cx = W * 0.5, cy = H * 0.52, len = Math.hypot(W, H);
    const along = (t, off) => [cx + Math.cos(ang) * t - Math.sin(ang) * off, cy + Math.sin(ang) * t + Math.cos(ang) * off];
    g.globalCompositeOperation = "lighter";
    for (let i = 0; i < 70; i++) {
      const t = (rnd() - 0.5) * len, off = gauss() * H * 0.07, [x, y] = along(t, off);
      const r = H * (0.08 + rnd() * 0.16), a = 0.018 + rnd() * 0.02;
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, `rgba(235,235,245,${a})`); grd.addColorStop(1, "rgba(235,235,245,0)");
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    // 띠 가운데의 어두운 먼지 줄기: 은하수처럼 보이게 하는 핵심
    g.globalCompositeOperation = "source-over";
    for (let i = 0; i < 40; i++) {
      const t = (rnd() - 0.5) * len, off = gauss() * H * 0.018 + H * 0.01, [x, y] = along(t, off);
      const r = H * (0.03 + rnd() * 0.06);
      const grd = g.createRadialGradient(x, y, 0, x, y, r);
      grd.addColorStop(0, "rgba(0,0,0,.28)"); grd.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grd; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
    }
    // 별: 대부분은 띠 주변에 몰려 있고, 일부는 하늘 전체에 흩어져 있다.
    g.globalCompositeOperation = "lighter";
    const n = Math.round((W * H) / 900);
    twinklers = [];
    for (let i = 0; i < n; i++) {
      let x, y;
      if (rnd() < 0.62) { const t = (rnd() - 0.5) * len, off = gauss() * H * 0.1; [x, y] = along(t, off); }
      else { x = rnd() * W; y = rnd() * H; }
      if (x < 0 || y < 0 || x > W || y > H) continue;
      const m = Math.pow(rnd(), 3.2);                 // 밝은 별은 드물게
      const r = 0.25 + m * 1.25, a = 0.18 + m * 0.8;
      const warm = rnd();                            // 흰색 안에서 아주 살짝 다른 온도
      const col = warm < 0.15 ? "255,236,214" : warm > 0.85 ? "214,228,255" : "255,255,255";
      g.fillStyle = `rgba(${col},${a})`;
      g.beginPath(); g.arc(x, y, r, 0, 7); g.fill();
      if (m > 0.55) {                                 // 밝은 별에는 작은 빛번짐
        const grd = g.createRadialGradient(x, y, 0, x, y, r * 6);
        grd.addColorStop(0, `rgba(${col},.22)`); grd.addColorStop(1, `rgba(${col},0)`);
        g.fillStyle = grd; g.beginPath(); g.arc(x, y, r * 6, 0, 7); g.fill();
      }
      if (m > 0.25 && twinklers.length < 140) twinklers.push({ x, y, r: r + 0.3, col, ph: rnd() * 6.28, sp: 0.4 + rnd() * 1.2 });
    }
    g.globalCompositeOperation = "source-over";
    // 가장자리를 살짝 어둡게
    const v = g.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.75);
    v.addColorStop(0, "rgba(0,0,0,0)"); v.addColorStop(1, "rgba(0,0,0,.55)");
    g.fillStyle = v; g.fillRect(0, 0, W, H);
    paint(performance.now());
  }

  function paint(now) {
    ctx.drawImage(base, 0, 0, W, H);
    if (reduce) return;
    const s = now / 1000;
    for (const t of twinklers) {                        // 반짝임: 기본 별 위에 빛을 더했다 뺐다
      const k = Math.max(0, Math.sin(s * t.sp + t.ph));
      if (k < 0.05) continue;
      ctx.fillStyle = `rgba(${t.col},${0.55 * k})`;
      ctx.beginPath(); ctx.arc(t.x, t.y, t.r, 0, 7); ctx.fill();
    }
    if (!shooting && now > nextShoot) {
      const x = W * (0.25 + Math.random() * 0.6), y = H * (0.05 + Math.random() * 0.3);
      shooting = { x, y, t0: now, dx: -(220 + Math.random() * 160), dy: 120 + Math.random() * 80 };
      nextShoot = now + 18000 + Math.random() * 22000;
    }
    if (shooting) {
      const k = (now - shooting.t0) / 900;
      if (k > 1) shooting = null;
      else {
        const hx = shooting.x + shooting.dx * k, hy = shooting.y + shooting.dy * k;
        const tx = hx - shooting.dx * 0.35, ty = hy - shooting.dy * 0.35;
        const grd = ctx.createLinearGradient(hx, hy, tx, ty);
        const a = Math.sin(k * Math.PI);
        grd.addColorStop(0, `rgba(255,255,255,${0.9 * a})`); grd.addColorStop(1, "rgba(255,255,255,0)");
        ctx.strokeStyle = grd; ctx.lineWidth = 1.2; ctx.lineCap = "round";
        ctx.beginPath(); ctx.moveTo(hx, hy); ctx.lineTo(tx, ty); ctx.stroke();
      }
    }
  }

  let last = 0;
  function loop(now) {
    if (now - last > 50) { paint(now); last = now; }   // 20fps 면 충분하다
    requestAnimationFrame(loop);
  }
  let rt;
  addEventListener("resize", () => { clearTimeout(rt); rt = setTimeout(build, 150); });
  build();
  if (!reduce) requestAnimationFrame(loop);
})();

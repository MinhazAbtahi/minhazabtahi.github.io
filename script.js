// A planar quadrotor. Position error -> desired acceleration -> desired tilt ->
// angular acceleration -> two motors with lag. Integrated at a fixed 500 Hz.
(() => {
  const canvas = document.getElementById('sim');
  const ctx = canvas.getContext('2d');
  const out = { tilt: document.getElementById('tilt'), l: document.getElementById('ml'), r: document.getElementById('mr') };
  const gustButton = document.getElementById('gust');
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const DT = 1 / 500, G = 9.81, VIEW = 6;      // seconds, m/s^2, metres of height on screen
  const MOTOR_MAX = 14, LAG = 0.03, ARM = 0.05; // per-motor accel limit, time constant, mixer gain
  const INK = '#16120f';
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  const q = { x: 0, y: 3, vx: 0, vy: 0, a: 0, w: 0, l: G / 2, r: G / 2 };
  const target = { x: 0, y: 3 };
  let width = 0, height = 0, scale = 1;
  let wind = 0, clock = 0, pointer = false, trail = [];
  let visible = false, frame = 0, last = 0, acc = 0, ticks = 0;

  function step() {
    clock += DT;
    wind *= 1 - DT / 0.35;
    if (!pointer) {
      const reach = Math.min(width / scale / 2 - 1.2, 4.5);
      target.x = reach * Math.sin(clock * 0.55);
      target.y = 3.1 + 0.9 * Math.sin(clock * 1.1);
    }
    const ax = clamp(5 * (target.x - q.x) - 3.8 * q.vx, -9, 9);
    const ay = clamp(7 * (target.y - q.y) - 4.6 * q.vy, -6, 8);
    const tilt = -Math.atan2(ax, G + ay);
    const thrust = clamp((G + ay) / Math.max(0.5, Math.cos(q.a)), 2, 24);
    const turn = 140 * (tilt - q.a) - 18 * q.w;

    q.l += (clamp(thrust / 2 - turn * ARM, 0, MOTOR_MAX) - q.l) * DT / LAG;
    q.r += (clamp(thrust / 2 + turn * ARM, 0, MOTOR_MAX) - q.r) * DT / LAG;

    const lift = q.l + q.r;
    q.w += (q.r - q.l) / (2 * ARM) * DT;
    q.a += q.w * DT;
    q.vx += (-Math.sin(q.a) * lift + wind - 0.25 * q.vx) * DT;
    q.vy += (Math.cos(q.a) * lift - G - 0.25 * q.vy) * DT;
    q.x += q.vx * DT;
    q.y += q.vy * DT;
    if (q.y < 0.45) { q.y = 0.45; q.vy = Math.max(0, q.vy); }
  }

  const px = x => width / 2 + x * scale;
  const py = y => height - y * scale;

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = ctx.fillStyle = INK;
    ctx.lineCap = 'round';

    // ground and shadow
    const ground = py(0.25), spread = clamp(1.1 - q.y * 0.1, 0.4, 1.1);
    ctx.fillRect(0, ground, width, 1.5);
    ctx.globalAlpha = 0.25;
    ctx.beginPath();
    ctx.ellipse(px(q.x), ground + 7, spread * scale, 4, 0, 0, 7);
    ctx.fill();

    // flight path
    ctx.lineWidth = 2;
    ctx.globalAlpha = 0.35;
    ctx.beginPath();
    trail.forEach((p, i) => i ? ctx.lineTo(px(p[0]), py(p[1])) : ctx.moveTo(px(p[0]), py(p[1])));
    ctx.stroke();
    ctx.globalAlpha = 1;

    // target
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.arc(px(target.x), py(target.y), 9, 0, 7);
    ctx.stroke();

    // airframe
    ctx.save();
    ctx.translate(px(q.x), py(q.y));
    ctx.rotate(-q.a);
    const u = scale * 0.8;
    ctx.lineWidth = u * 0.09;
    ctx.beginPath();
    ctx.moveTo(-u, 0); ctx.lineTo(u, 0);
    ctx.moveTo(-u, 0); ctx.lineTo(-u, -u * 0.2);
    ctx.moveTo(u, 0); ctx.lineTo(u, -u * 0.2);
    ctx.moveTo(-u * 0.3, u * 0.12); ctx.lineTo(-u * 0.42, u * 0.38);
    ctx.moveTo(u * 0.3, u * 0.12); ctx.lineTo(u * 0.42, u * 0.38);
    ctx.stroke();
    ctx.beginPath();
    ctx.roundRect(-u * 0.38, -u * 0.17, u * 0.76, u * 0.34, u * 0.1);
    ctx.fill();
    ctx.fillStyle = '#fff';
    ctx.beginPath();
    ctx.arc(u * 0.2, 0, u * 0.07, 0, 7);
    ctx.fill();
    ctx.lineWidth = u * 0.045;
    for (const [side, m] of [[-1, q.l], [1, q.r]]) {
      const blade = u * (0.5 + 0.05 * Math.sin(clock * (60 + m * 6)));
      ctx.beginPath();
      ctx.moveTo(side * u - blade, -u * 0.24);
      ctx.lineTo(side * u + blade, -u * 0.24);
      ctx.stroke();
    }
    ctx.restore();
  }

  function readout() {
    const pct = m => Math.round(m / MOTOR_MAX * 100) + '%';
    out.tilt.textContent = Math.abs(Math.round(q.a * 180 / Math.PI)) + '°';
    out.l.textContent = pct(q.l);
    out.r.textContent = pct(q.r);
  }

  function loop(now) {
    acc += Math.min(0.05, (now - last) / 1000);
    last = now;
    while (acc >= DT) { step(); acc -= DT; }
    trail.push([q.x, q.y]);
    if (trail.length > 90) trail.shift();
    draw();
    if (++ticks % 6 === 0) readout();
    frame = requestAnimationFrame(loop);
  }

  function run() {
    cancelAnimationFrame(frame);
    gustButton.hidden = still.matches;
    if (still.matches) { readout(); draw(); return; }
    if (visible) { last = performance.now(); frame = requestAnimationFrame(loop); }
  }

  const sizes = new ResizeObserver(() => {
    const dpr = Math.min(2, devicePixelRatio || 1);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    scale = height / VIEW;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    draw();
  });
  sizes.observe(canvas);

  const sight = new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); });
  sight.observe(canvas);
  still.addEventListener('change', run);

  canvas.addEventListener('pointermove', e => {
    pointer = true;
    target.x = (e.offsetX - width / 2) / scale;
    target.y = clamp((height - e.offsetY) / scale, 0.9, VIEW - 0.5);
  });
  canvas.addEventListener('pointerleave', () => { pointer = false; });
  gustButton.addEventListener('click', () => { wind = (Math.random() < 0.5 ? -1 : 1) * 28; });
})();

// Teaser links open YouTube without JS; with it, the video plays in place of the picture.
for (const link of document.querySelectorAll('[data-video]')) {
  link.addEventListener('click', e => {
    if (e.ctrlKey || e.metaKey || e.shiftKey) return;
    e.preventDefault();
    const frame = document.createElement('iframe');
    frame.src = `https://www.youtube-nocookie.com/embed/${link.dataset.video}?autoplay=1`;
    frame.title = 'RUSHCORE gameplay teaser';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.referrerPolicy = 'strict-origin-when-cross-origin';
    const box = document.getElementById(link.dataset.into);
    box.replaceChildren(frame);
    box.scrollIntoView({ block: 'nearest' });
  });
}

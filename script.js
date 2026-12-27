// A planar quadrotor. Position error -> wanted acceleration -> wanted tilt ->
// angular acceleration -> two motors with lag. Integrated at a fixed 500 Hz.
(() => {
  const $ = id => document.getElementById(id);
  const canvas = $('sim'), ctx = canvas.getContext('2d');
  const trace = $('trace'), tctx = trace.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion: reduce)');

  const DT = 1 / 500, G = 9.81, VIEW = 6;       // seconds, m/s^2, metres of height on screen
  const MOTOR_MAX = 14, LAG = 0.03, ARM = 0.05; // per-motor accel limit, time constant, mixer gain
  const ROPE = 1.1, LOAD = 0.35;                // metres, mass relative to the drone
  const GATE = 0.95, TURN = 2 * Math.PI;        // gate radius in metres
  const INK = '#16120f';
  const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

  const q = { x: 0, y: 3, vx: 0, vy: 0, a: 0, w: 0, l: G / 2, r: G / 2 };
  const target = { x: 0, y: 3 };
  const gate = { x: 3, y: 3, side: 1, flash: 0 };
  const load = { on: false, x: 0, y: 0, vx: 0, vy: 0 };
  const tune = { p: 140, d: 18 };
  let width = 0, height = 0, scale = 1;
  let wind = 0, drift = 0, clock = 0, pointer = false, gates = 0;
  let flip = null, down = 0, wanted = 0, trail = [], history = [];
  let visible = false, frame = 0, last = 0, acc = 0, ticks = 0;

  const half = () => width / scale / 2;

  function nextGate() {
    gate.side = -gate.side;
    gate.x = gate.side * clamp(half() - 2, 1, 6) * (0.5 + 0.5 * Math.random());
    gate.y = 1.8 + 2.6 * Math.random();
  }

  function hang() {
    load.x = q.x; load.y = q.y - ROPE; load.vx = q.vx; load.vy = q.vy;
  }

  function respawn() {
    Object.assign(q, { x: 0, y: 3, vx: 0, vy: 0, a: 0, w: 0, l: G / 2, r: G / 2 });
    flip = null; down = wind = 0; trail = [];
    hang();
  }

  // With nobody steering, line up with the gate first, then go through it.
  function autopilot() {
    const lined = Math.abs(q.y - gate.y) < 0.35;
    const through = Math.abs(q.x - gate.x) < 1.2;
    if (!through) gate.from = Math.sign(gate.x - q.x);
    const edge = half() - 1.2;
    const goal = clamp(gate.x + (gate.from || 1) * (lined || through ? 1.3 : -1.5), -edge, edge);
    const pace = 3 * DT;
    target.x += clamp(goal - target.x, -pace, pace);
    target.y += clamp(gate.y - target.y, -pace, pace);
  }

  function control() {
    const weight = G * (load.on ? 1 + LOAD : 1);
    const ax = clamp(5 * (target.x - q.x) - 3.8 * q.vx, -9, 9);
    const ay = clamp(7 * (target.y - q.y) - 4.6 * q.vy, -6, 8);
    wanted = -Math.atan2(ax, G + ay);
    if (flip) {
      flip.t += DT;
      if (flip.t < 0.28) return { thrust: 22, turn: tune.p * -q.a - tune.d * q.w };
      flip.turned += q.w * DT;
      if (Math.abs(flip.turned) < TURN - 1.1 && flip.t < 1.5) return { thrust: 4, turn: 30 * (flip.dir * 13 - q.w) };
      flip = null;
    }
    return {
      thrust: clamp((weight + ay) / Math.max(0.5, Math.cos(q.a)), 2, 26),
      turn: tune.p * (wanted - q.a) - tune.d * q.w,
    };
  }

  // The rope is a stiff spring that can only pull.
  function rope() {
    const dx = q.x - load.x, dy = q.y - load.y, len = Math.hypot(dx, dy) || 1;
    const nx = dx / len, ny = dy / len;
    const speed = (q.vx - load.vx) * nx + (q.vy - load.vy) * ny;
    const pull = len > ROPE ? Math.max(0, 400 * (len - ROPE) + 8 * speed) : 0;
    q.vx -= nx * pull * DT;
    q.vy -= ny * pull * DT;
    load.vx += (nx * pull / LOAD + wind * 0.5 - 0.3 * load.vx) * DT;
    load.vy += (ny * pull / LOAD - G - 0.3 * load.vy) * DT;
    load.x += load.vx * DT;
    load.y += load.vy * DT;
    if (load.y < 0.4) { load.y = 0.4; load.vy = Math.max(0, load.vy); load.vx *= 0.98; }
  }

  function step() {
    clock += DT;
    wind *= 1 - DT / 0.35;
    drift += wind * DT;
    gate.flash = Math.max(0, gate.flash - DT * 2);
    if (down) { if ((down -= DT) <= 0) respawn(); return; }
    if (!pointer) autopilot();

    const { thrust, turn } = control();
    q.l += (clamp(thrust / 2 - turn * ARM, 0, MOTOR_MAX) - q.l) * DT / LAG;
    q.r += (clamp(thrust / 2 + turn * ARM, 0, MOTOR_MAX) - q.r) * DT / LAG;

    const lift = q.l + q.r, before = q.x;
    q.w += (q.r - q.l) / (2 * ARM) * DT;
    q.a += q.w * DT;
    if (q.a > Math.PI) q.a -= TURN; else if (q.a < -Math.PI) q.a += TURN;
    q.vx += (-Math.sin(q.a) * lift + wind - 0.25 * q.vx) * DT;
    q.vy += (Math.cos(q.a) * lift - G - 0.25 * q.vy) * DT;
    if (load.on) rope();
    q.x += q.vx * DT;
    q.y += q.vy * DT;

    if ((before < gate.x) !== (q.x < gate.x) && Math.abs(q.y - gate.y) < GATE - 0.15) {
      gates++;
      gate.flash = 1; gate.ox = gate.x; gate.oy = gate.y;
      nextGate();
    }
    if (q.y < 0.45) {
      q.y = 0.45;
      if (Math.abs(q.a) > 1.1) { down = 1.2; q.l = q.r = q.vx = q.vy = q.w = 0; }
      q.vy = Math.max(0, q.vy);
    }
    if (Math.abs(q.x) > half() + 8 || q.y > VIEW + 5) respawn();
  }

  const px = x => width / 2 + x * scale;
  const py = y => height - y * scale;

  function ring(x, y, r, from, to) {
    ctx.beginPath();
    ctx.ellipse(px(x), py(y), r * scale * 0.24, r * scale, 0, from, to);
    ctx.stroke();
  }

  function draw() {
    ctx.clearRect(0, 0, width, height);
    ctx.strokeStyle = ctx.fillStyle = INK;
    ctx.lineCap = 'round';

    // wind
    const blow = Math.min(0.35, Math.abs(wind) / 40);
    if (blow > 0.02) {
      ctx.globalAlpha = blow;
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < 16; i++) {
        const span = width + 200, len = 50 + (i * 37) % 70;
        const x = (((i * 0.618 % 1) * span + drift * scale * 1.5) % span + span) % span - 100;
        const y = height * (0.06 + 0.84 * (i * 0.414 % 1));
        ctx.moveTo(x, y); ctx.lineTo(x + len, y);
      }
      ctx.stroke();
    }

    // ground and shadow
    const ground = py(0.25), spread = clamp(1.1 - q.y * 0.1, 0.4, 1.1);
    ctx.globalAlpha = 1;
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

    // the gate just flown opens up and fades; the far half of the next one goes behind the drone
    if (gate.flash) {
      ctx.globalAlpha = gate.flash * 0.6;
      ctx.lineWidth = scale * 0.08;
      ring(gate.ox, gate.oy, GATE * (1.5 - gate.flash * 0.5), 0, 7);
    }
    ctx.globalAlpha = 1;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(px(gate.x), py(gate.y - GATE)); ctx.lineTo(px(gate.x), ground);
    ctx.stroke();
    ctx.lineWidth = scale * 0.09;
    ring(gate.x, gate.y, GATE, Math.PI / 2, Math.PI * 1.5);

    // target
    if (pointer) {
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(px(target.x), py(target.y), 9, 0, 7);
      ctx.stroke();
    }

    if (load.on) {
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(px(q.x), py(q.y)); ctx.lineTo(px(load.x), py(load.y));
      ctx.stroke();
      const s = scale * 0.34;
      ctx.beginPath();
      ctx.roundRect(px(load.x) - s / 2, py(load.y) - s * 0.2, s, s, s * 0.15);
      ctx.fill();
    }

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
      const blade = u * (0.5 + (down ? 0 : 0.05 * Math.sin(clock * (60 + m * 6))));
      ctx.beginPath();
      ctx.moveTo(side * u - blade, -u * 0.24);
      ctx.lineTo(side * u + blade, -u * 0.24);
      ctx.stroke();
    }
    ctx.restore();

    ctx.lineWidth = scale * 0.09;
    ring(gate.x, gate.y, GATE, -Math.PI / 2, Math.PI / 2);
  }

  // Wanted tilt (dashed) against flown tilt (solid), about four seconds of it.
  function plot() {
    if ($('controls').hidden) return;
    const w = trace.clientWidth, h = trace.clientHeight, n = 240;
    tctx.clearRect(0, 0, w, h);
    tctx.strokeStyle = tctx.fillStyle = INK;
    tctx.globalAlpha = 0.3;
    tctx.fillRect(0, h / 2, w, 1);
    for (const k of [0, 1]) {
      tctx.globalAlpha = k ? 1 : 0.65;
      tctx.lineWidth = k ? 2 : 1.5;
      tctx.setLineDash(k ? [] : [4, 4]);
      tctx.lineDashOffset = -ticks * w / n;
      tctx.beginPath();
      history.forEach((s, i) => {
        const x = w - (history.length - 1 - i) * w / n, y = h / 2 - clamp(s[k] / 1.2, -1, 1) * (h / 2 - 2);
        i ? tctx.lineTo(x, y) : tctx.moveTo(x, y);
      });
      tctx.stroke();
    }
  }

  function readout() {
    const pct = m => Math.round(m / MOTOR_MAX * 100) + '%';
    $('tilt').textContent = Math.abs(Math.round(q.a * 180 / Math.PI)) + '°';
    $('ml').textContent = pct(q.l);
    $('mr').textContent = pct(q.r);
    $('gates').textContent = gates;
  }

  function loop(now) {
    acc += clamp((now - last) / 1000, 0, 0.05);
    last = now;
    while (acc >= DT) { step(); acc -= DT; }
    trail.push([q.x, q.y]);
    if (trail.length > 90) trail.shift();
    history.push([wanted, q.a]);
    if (history.length > 240) history.shift();
    ticks++;
    draw();
    plot();
    if (ticks % 6 === 0) readout();
    frame = requestAnimationFrame(loop);
  }

  function expand(open) {
    $('controls').hidden = !open;
    $('more').setAttribute('aria-expanded', open);
  }

  function run() {
    cancelAnimationFrame(frame);
    $('buttons').hidden = still.matches;
    if (still.matches) expand(false);
    if (still.matches) { readout(); draw(); return; }
    if (visible) { last = performance.now(); frame = requestAnimationFrame(loop); }
  }

  function fit(c, context) {
    const dpr = Math.min(2, devicePixelRatio || 1);
    c.width = c.clientWidth * dpr;
    c.height = c.clientHeight * dpr;
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  const sizes = new ResizeObserver(() => {
    fit(canvas, ctx);
    fit(trace, tctx);
    width = canvas.clientWidth;
    height = canvas.clientHeight;
    scale = height / VIEW;
    const reach = Math.max(1, half() - 2);
    gate.x = clamp(gate.x, -reach, reach);
    draw();
    plot();
  });
  sizes.observe(canvas);
  sizes.observe(trace);

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; run(); }).observe(canvas);
  still.addEventListener('change', run);

  const steer = e => {
    pointer = true;
    target.x = (e.offsetX - width / 2) / scale;
    target.y = clamp((height - e.offsetY) / scale, 0.9, VIEW - 0.5);
  };
  canvas.addEventListener('pointerdown', steer);
  canvas.addEventListener('pointermove', steer);
  for (const end of ['pointerleave', 'pointercancel']) canvas.addEventListener(end, () => { pointer = false; });

  function setTune(p, d) {
    tune.p = p; tune.d = d;
    $('p').value = $('p-out').value = p;
    $('d').value = $('d-out').value = d;
  }
  for (const id of ['p', 'd']) $(id).addEventListener('input', () => setTune(+$('p').value, +$('d').value));

  $('gust').addEventListener('click', () => { wind = (q.x > 0 ? -1 : 1) * 28 * clamp(half() / 9, 0.5, 1); });
  $('more').addEventListener('click', () => expand($('controls').hidden));
  $('flip').addEventListener('click', () => {
    if (!flip && !down) flip = { t: 0, turned: 0, dir: q.vx > 0 ? -1 : 1 };
  });
  $('load').addEventListener('click', e => {
    load.on = !load.on;
    hang();
    e.currentTarget.setAttribute('aria-pressed', load.on);
  });
  $('retune').addEventListener('click', () => setTune(140, 18));
  setTune(140, 18);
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

// Theme switch: the choice is remembered for the next visit.
{
  const button = document.getElementById('theme');
  const isLight = () => document.documentElement.dataset.theme === 'light';
  const show = () => button.setAttribute('aria-pressed', isLight());
  button.addEventListener('click', () => {
    setTheme(isLight() ? 'dark' : 'light');
    try { localStorage.setItem('theme', document.documentElement.dataset.theme); } catch {}
    show();
  });
  show();
}

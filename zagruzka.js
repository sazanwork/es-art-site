// Загрузка картины. Одна для всех мест: главная, залы и страницы картин. Загрузка только прикрывает ожидание файла: пока он идёт,
// на месте картины её размытое превью и мазки (или плитки); как только файл пришёл, картина проступает за полсекунды.
// По умолчанию «Тонкие мазки»; для сравнения: ?z=mazki или ?z=mozaika (с этим параметром виден и переключатель внизу).
(() => {
const root = document.documentElement, js = root.classList.contains('js'), calm = root.classList.contains('calm'), moving = js && !calm;
const $$ = (s, r = document) => [...r.querySelectorAll(s)], $ = (s, r = document) => r.querySelector(s);
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seen = (el, fn, rootMargin = '0px') => new IntersectionObserver(es => fn(es.at(-1).isIntersecting), { rootMargin }).observe(el);
if (js && !/nold/.test(location.search)) { // в режиме «уменьшить движение» мазки ложатся сразу и мягко гаснут, без волны
  const PAL = {
    fire: { c: ['#3a0a12', '#7a1210', '#b3200f', '#e8531f', '#ff9a3c', '#ffd08a'], slope: -.2, amp: .012, f: 1.3, wipe: 'up' },
    air: { c: ['#6b5a8a', '#9fb8dc', '#cfe0f2', '#f6e3e8', '#f3c98a', '#d9b3c8'], slope: -.06, amp: .02, f: 1, wipe: '' },
    water: { c: ['#0a3a45', '#0f5f6e', '#1f8a96', '#5fc3c4', '#bfe9e4', '#145a78'], slope: 0, amp: .03, f: 1.6, wipe: 'dn' },
    earth: { c: ['#6b4223', '#a8743a', '#c79a5a', '#8a6a3a', '#5b6b3a', '#dcc08c'], slope: .015, amp: .006, f: .8, wipe: '' },
    plan: { c: ['#ffb45e', '#e3e8ff', '#a5dccb', '#cfe27c', '#ff9f4d', '#cdeedd'], slope: -.1, amp: .03, f: 1.2, wipe: '' },
    who: { c: ['#5c1245', '#7c1f5e', '#9a2f76', '#b0406a', '#ffd45c', '#6a2a86'], slope: -.08, amp: .025, f: 1.2, wipe: '' }
  };
  const hexrgb = c => [1, 3, 5].map(k => parseInt(c.slice(k, k + 2), 16)), mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k), rnd = (a, b) => a + Math.random() * (b - a), ease = x => x * x * (3 - 2 * x), rgb = c => `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`;
  const jobs = new Set(); let raf = 0, nap = 0;
  // Пока все картины с загрузкой вне экрана, кадры не крутятся: раз в четверть секунды проверяем, не вернулась ли какая-то
  const wake = () => { clearTimeout(nap); nap = 0; if (!raf) raf = requestAnimationFrame(tick); };
  const act = () => { let n = 0; for (const j of jobs) if (!j.idleWait && !j.paused) n++; return n; }; // картина, которая ждёт файл или стоит вне экрана, не занимает место в очереди
  const LIM = navigator.hardwareConcurrency > 6 ? 8 : 5, waitq = [], pump = () => { while (act() < LIM && waitq.length) waitq.shift()(); };
  const near = el => { const r = el.getBoundingClientRect(); return r.bottom > -innerHeight * .6 && r.top < innerHeight * 1.6; };
  // Видна ли картина на самом деле. Пока её нет на экране, загрузка стоит на месте: пролистнув мимо, человек увидит её потом целиком
  const onScreen = el => { const r = el.getBoundingClientRect(), x = Math.min(r.right, innerWidth) - Math.max(r.left, 0), y = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0); return x > Math.min(r.width, innerWidth) * .1 && y > Math.min(r.height, innerHeight) * .15; };
  let fr = 0, prev = 0;
  const tick = now => { if (++fr % 20 === 0) for (const j of [...jobs]) if (!j.gate && !j.ok && !j.dead && !near(j.h)) j.abort(); // пролистали, а файл не пришёл: мазки снимаем, вернёмся к картине, когда она снова будет рядом
    const gone = prev ? now - prev : 16, dt = Math.min(gone, 100), dl = performance.now() + (calm ? 8 : 3); prev = now; for (const j of [...jobs]) { j.paused = !j.gate && !onScreen(j.h); if (j.paused || j.slept) j.delay(gone); else j.step(now, dl, dt); j.slept = j.paused; } raf = 0; if (!jobs.size) prev = 0; else if ([...jobs].every(j => j.paused)) nap = setTimeout(wake, 250); else wake(); pump(); }; // за кадр на мазки уходит не больше 5 мс: на слабом компьютере картина проявляется чуть дольше, но прокрутка не рвётся
  const B = matchMedia('(max-width:760px)').matches || navigator.hardwareConcurrency <= 4 ? 8 : 12;
  // Основа под мазками: холст, уже закрашенный красками зала. Пока картина ждёт своей очереди или файла, пустого однотонного пятна не видно
  const ground = P => {
    const c = document.createElement('canvas'), g = c.getContext('2d'), w = c.width = 320, h = c.height = 240, N = 15, T = h / (N - 1) * 2, C = P.c.map(hexrgb), n = C.length; g.fillStyle = rgb(C[1]); g.fillRect(0, 0, w, h);
    for (let r = 0; r < N; r++) for (let k = 0; k < 2; k++) {
      const yc = h * r / (N - 1) + rnd(-.3, .3) * T, x0 = k ? rnd(.38, .5) : -.04, x1 = k ? 1.04 : rnd(.56, .7), sl = P.slope + rnd(-.05, .05), am = P.amp * rnd(.4, 1.5) * h, ph = rnd(0, 6.28), c1 = C[(r * 2 + k) % n];
      for (let b = 0; b < 9; b++) { const v = (b / 8 - .5) * T, a = x0 + (x1 - x0) * Math.random() ** 2 * .25, z = x1 - (x1 - x0) * Math.random() ** 2 * .3; g.strokeStyle = rgb(mix(c1, C[(r * 2 + k + 1 + (rnd(0, 3) | 0)) % n], rnd(0, .6))); g.lineWidth = T / 9 * 1.7; g.beginPath(); for (let q = 0; q <= 14; q++) { const u = a + (z - a) * q / 14; g[q ? 'lineTo' : 'moveTo'](u * w, yc + v + sl * h * (u - .5) + am * Math.sin(6.283 * P.f * u + ph)); } g.stroke(); }
    }
    return c.toDataURL('image/jpeg', .7);
  };
  const hall = (sec, k) => sec.style.setProperty('--hb', pick === 'detal' ? PAL[k].c[1] : sec._hb);
  for (const sec of $$('#plan,#fire,#air,#water,#earth,#who,[data-pal]')) { const k = sec.dataset.pal || sec.id; let ok = 0; seen(sec, v => { if (v && !ok) { ok = 1; sec._hb = `url(${ground(PAL[k])}) center/cover ${PAL[k].c[1]}`; hall(sec, k); } }, '120% 0px'); }
  const palette = h => PAL[h.matches('.map') ? 'plan' : h.closest('[data-pal]')?.dataset.pal || h.closest('section')?.id] || PAL.earth;
  class Job {
    constructor(i, h, gate) {
      this.i = i; this.h = h; this.gate = gate; const r = h.getBoundingClientRect();
      let P, a;
      if (gate) { P = PAL[h.dataset.b]; a = r.width / r.height; this.pa = PAL[h.dataset.a].c.map(hexrgb); this.top = hexrgb(h.dataset.top); this.bot = hexrgb(h.dataset.bot); this.tm = 2.2; this.cw = clamp(Math.round(r.width * Math.min(devicePixelRatio || 1, 2)), 380, 1100); } // мазок растянутого холста виден квадратами
      else {
        P = palette(h);
        if (h.matches('.pic')) { const p = h.closest('.panel'), g = hexrgb(p.dataset.g || '#f5a524'), k = hexrgb(p.dataset.ink || '#3b0f2b'); P = { ...PAL.plan, c: [mix(g, k, .55), mix(g, k, .25), g, mix(g, [255, 255, 255], .3), mix(g, k, .8), mix(g, [255, 255, 255], .6)].map(q => '#' + q.map(v => (v | 0).toString(16).padStart(2, '0')).join('')) }; }
        const ir = this.box(i, h).getBoundingClientRect(); a = ir.width / ir.height || 1.3; this.tm = calm ? .001 : 1; this.cw = clamp(Math.round(ir.width * .45), 140, h.matches('.mv') ? 480 : 320);
      }
      this.P = P; this.cols = P.c.map(hexrgb); this.ch = Math.round(this.cw / a); this.a = a;
      const c = this.c = document.createElement('canvas'); c.width = this.cw; c.height = this.ch; c.className = 'ldc'; c.setAttribute('aria-hidden', 'true'); const el = i && this.box(i, h); if (el) c.style.cssText = `left:${el.offsetLeft}px;top:${el.offsetTop}px;width:${el.offsetWidth}px;height:${el.offsetHeight}px`; const ph = i && getComputedStyle(i).getPropertyValue('--ph'); if (ph) c.style.background = `${ph} center/cover`; h.append(c); this.g = c.getContext('2d');
      const S = Math.min(this.cw, this.ch); this.N = gate ? 9 : clamp(Math.round(this.ch / (S * .056)) + 1, 8, 22); this.T = this.ch / (this.N - 1) * (gate ? 2.2 : 1.9);
      this.S = []; this.st = 'p1'; this.idle = 0; this.idle2 = 0; this.ok = false; if (i && typeof GRID !== 'undefined') { const m = /img\/p\/(.+?)-\d+\.webp/.exec(i.dataset.src || i.getAttribute('src') || ''); this.G = m && GRID[m[1]]; } if (!gate) this.pass('pal', 0, 1, 0);
      jobs.add(this); wake();
    }
    // В «Воздухе» первый слой (.base) прячется, когда все файлы пришли, поэтому размер берём у верхнего: он всегда на месте
    box(i, h) { return h.matches('.mv') ? h.lastElementChild : i; }
    gcol(t) { const k = clamp((t - .2) / .6), base = mix(this.top, this.bot, k * k * (3 - 2 * k)); if (Math.random() < .16 && t > .08 && t < .92) { const src = Math.random() < k ? this.cols : this.pa; return mix(base, src[Math.random() * src.length | 0], rnd(.3, .55)); } return mix(base, Math.random() < .5 ? [255, 255, 255] : [0, 0, 0], rnd(.02, .16)); }
    pass(kind, delay, alpha, shift) {
      const fine = kind === 'img' && this.G ? 1.7 : 1, { cw, ch } = this, N = Math.round(this.N * fine), TT = this.T / fine, now = performance.now(), gap = 20 * this.tm, n = this.cols.length;
      for (let r = 0; r < N; r++) for (let k = 0; k < 2; k++) {
        const T = TT * rnd(.85, 1.2), yc = ch * r / (N - 1) + rnd(-.3, .3) * T, s0 = k ? rnd(.38, .52) : 0, s1 = k ? 1 : rnd(.55, .7), flip = (r + k + shift) % 2, len = s1 - s0;
        const br = Array.from({ length: B }, (_, b) => { const kk = rnd(0, .6), c1 = this.cols[(r * 2 + k + shift) % n], c2 = this.cols[(r * 2 + k + shift + 1 + (rnd(0, 3) | 0)) % n]; return { v: (b / (B - 1) - .5) * T * 1.1 + rnd(-.8, .8), a: Math.pow(Math.random(), 1.8) * .3, z: 1 - Math.pow(Math.random(), 1.8) * .36, col: mix(c1, c2, kk), j: rnd(-14, 14) }; });
        this.S.push({ kind, r, T, yc, flip, s0, len, sl: rnd(-.05, .05), am: rnd(.4, 1.5), ph: rnd(0, 6.28), at: now + delay + (r + k * N * .5) * gap, dur: (430 + cw * .25) * this.tm * Math.pow(len, .6) * rnd(.9, 1.15), p: 0, br, alpha, done: 0 });
      }
    }
    sample() { // сетка цветов картины: каждый мазок берёт из неё краску под собой
      if (this.G) { this.gw = this.G[0]; this.gh = this.G[1]; const b = atob(this.G[2]), d = this.grid = new Uint8ClampedArray(this.gw * this.gh * 4); for (let k = 0; k < this.gw * this.gh; k++) { d[k * 4] = b.charCodeAt(k * 3); d[k * 4 + 1] = b.charCodeAt(k * 3 + 1); d[k * 4 + 2] = b.charCodeAt(k * 3 + 2); d[k * 4 + 3] = 255; } return; } // готовая крошечная карта: ждать файл не нужно
      const gw = 64, gh = Math.max(4, Math.round(gw / this.a)), c = document.createElement('canvas'); c.width = gw; c.height = gh; const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high'; x.drawImage(this.i, 0, 0, gw, gh);
      this.gw = gw; this.gh = gh; this.grid = x.getImageData(0, 0, gw, gh).data;
    }
    cell(x, y, j) { // цвет под мазком с плавным переходом между клетками
      const { gw, gh, grid: d } = this, fx = clamp(x / this.cw * gw - .5, 0, gw - 1.001), fy = clamp(y / this.ch * gh - .5, 0, gh - 1.001), ix = fx | 0, iy = fy | 0, u = fx - ix, v = fy - iy, o = [0, 1, 2].map(q => { const at = (X, Y) => d[(Y * gw + X) * 4 + q]; return (at(ix, iy) * (1 - u) + at(ix + 1, iy) * u) * (1 - v) + (at(ix, iy + 1) * (1 - u) + at(ix + 1, iy + 1) * u) * v; }), m = (o[0] + o[1] + o[2]) / 3, K = this.G ? 1.3 : 1.1;
      return `rgb(${clamp(m + (o[0] - m) * K + j, 0, 255) | 0},${clamp(m + (o[1] - m) * K + j, 0, 255) | 0},${clamp(m + (o[2] - m) * K + j, 0, 255) | 0})`;
    }
    draw(s, e, dl) {
      const g = this.g, { cw, ch, P } = this, T = s.T; g.globalAlpha = s.alpha; g.lineCap = 'butt';
      const wp = u => Math.pow(.5 + .5 * Math.sin(Math.PI * clamp(u)), .7) * .86 + .14, pt = (u, v) => { const xr = s.s0 + s.len * (s.flip ? 1 - u : u); return [(-.04 + 1.08 * xr) * cw, s.yc + (P.slope + s.sl) * ch * (xr - .5) + P.amp * s.am * ch * Math.sin(6.283 * P.f * xr + s.ph) + v * wp(u), xr]; };
      for (let a = s.p; a < e;) {
        if (performance.now() > dl) { s.p = a; g.globalAlpha = 1; return false; }
        const b = Math.min(e, a + (s.kind === 'img' ? .022 : .035)), A = pt(Math.max(0, a - .004), 0), Bp = pt(b, 0);
        g.lineWidth = T * .55 * wp((a + b) / 2); g.strokeStyle = s.kind === 'pal' ? rgb(s.br[B >> 1].col) : this.cell((A[0] + Bp[0]) / 2, (A[1] + Bp[1]) / 2, 0); g.beginPath(); g.moveTo(A[0], A[1]); g.lineTo(Bp[0], Bp[1]); g.stroke();
        for (const q of s.br) { const lo = Math.max(a, q.a), hi = Math.min(b, q.z); if (hi <= lo) continue; const p0 = pt(Math.max(q.a, lo - .004), q.v), p1 = pt(hi, q.v); g.lineWidth = T / B * 1.6 * wp((lo + hi) / 2); g.strokeStyle = s.kind === 'pal' ? rgb(q.col) : this.cell((p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2, this.G ? q.j * 1.6 : q.j); g.beginPath(); g.moveTo(p0[0], p0[1]); g.lineTo(p1[0], p1[1]); g.stroke(); }
        a = b;
      }
      s.p = e; g.globalAlpha = 1; return true;
    }
    // Переход рисуется сразу. Каждый мазок это кисть из отдельных щетинок: свой нажим и тон, рваные концы, просветы
    // там, где краска кончается, светлый гребень сверху и тень снизу. Мазки короткие, изогнутые, под разными углами
    comb() {
      const g = this.g, { cw, ch } = this, k = cw / Math.max(1, this.h.clientWidth); g.lineCap = g.lineJoin = 'round';
      const step = 17 * k, long = clamp(cw * .42, 150 * k, 520 * k), rows = Math.ceil(ch / step);
      const strokes = [];
      for (let r = 0; r <= rows; r++) for (let x = -long * rnd(.2, .8); x < cw; x += long * rnd(.45, .7)) strokes.push({ x, y: r * step + rnd(-.7, .7) * step, t: r / rows });
      strokes.sort((a, b) => a.y - b.y + rnd(-2, 2) * step);
      for (const s of strokes) {
        const L = long * rnd(.55, 1.15), T = rnd(20, 40) * k, ang = rnd(-.13, .13), bend = rnd(-.22, .22) * L, flip = Math.random() < .5 ? -1 : 1, col = this.gcol(clamp(s.t + rnd(-.05, .05))), n = 17;
        const x0 = s.x, y0 = s.y, x1 = x0 + Math.cos(ang) * L, y1 = y0 + Math.sin(ang) * L, mx = (x0 + x1) / 2 - Math.sin(ang) * bend, my = (y0 + y1) / 2 + Math.cos(ang) * bend;
        const at = (u, v) => { const q = 1 - u, press = .35 + .65 * Math.pow(Math.sin(Math.PI * (.08 + .84 * u)), .6); return [q * q * x0 + 2 * q * u * mx + u * u * x1, q * q * y0 + 2 * q * u * my + u * u * y1 + v * press]; };
        for (let i = 0; i < n; i++) {
          const e = i / (n - 1) - .5, dry = Math.random(), tone = rnd(-.09, .09) + (e < -.36 ? .16 : e > .36 ? -.13 : 0), v = e * T + rnd(-1.4, 1.4) * k;
          let a = Math.pow(Math.random(), 2) * .22 + Math.abs(e) * .12, z = 1 - Math.pow(Math.random(), 1.6) * .4 - Math.abs(e) * .16; if (flip < 0) [a, z] = [1 - z, 1 - a];
          g.strokeStyle = rgb(mix(col, tone > 0 ? [255, 255, 255] : [0, 0, 0], Math.abs(tone))); g.globalAlpha = dry < .15 ? .45 : .92; g.lineWidth = T / n * rnd(.8, 1.9);
          g.setLineDash(dry < .3 ? [rnd(14, 60) * k, rnd(2, 9) * k] : []);
          g.beginPath(); g.moveTo(...at(a, v)); for (let u = a + .06; u < z; u += .06) g.lineTo(...at(u, v + rnd(-.5, .5) * k)); g.lineTo(...at(z, v)); g.stroke();
        }
      }
      g.setLineDash([]); g.globalAlpha = 1;
      this.c.classList.add('ldg'); this.dead = 1; jobs.delete(this);
    }
    delay(dt) { for (const s of this.S) s.at += dt; }
    step(now, dl) {
      if (this.dead) return; if (this.gate) return this.comb(); let live = 0;
      for (const s of this.S) { if (s.done) continue; live++; if (now < s.at) continue; const u = clamp((now - s.at) / s.dur); if (!this.draw(s, ease(u), dl)) return; if (u >= 1) s.done = 1; }
      if (this.st === 'p1' && !live) {
        if (this.ok || this.G) { this.sample(); this.pass('img', 0, 1, 0); this.st = 'p2'; }
        else if (!calm && this.idle++ < 3) this.pass('pal', 250, .5, this.idle * 2); // файл ещё идёт: мазки ложатся поверх, картина не шелохнётся
        else if (!this.idleWait) { this.idleWait = 1; pump(); } // ждём файл, не занимая очередь
      } else if (this.st === 'p2' && !live) {
        if (!calm && this.idle2++ < 3) this.pass('img', 250, .45, this.idle2 * 2); // файл ещё идёт: краска картины продолжает жить
        else if (!this.idleWait) { this.idleWait = 1; pump(); }
      }
    }
    ready() { this.ok = true; this.idleWait = 0; this.show(); }
    abort() { this.stop(); arm(this.i, this.h); pump(); }
    stop() { this.dead = 1; jobs.delete(this); this.c.width = 0; this.c.remove(); }
    // файл пришёл: картина сразу проступает из-под холста
    show() {
      if (this.st === 'p3' || this.dead) return; this.st = 'p3'; this.h.classList.remove('wait'); this.c.classList.add('ldf');
      const end = () => { if (this.dead) return; this.stop(); this.h.classList.add('done'); pump(); };
      this.c.addEventListener('animationend', end); setTimeout(end, 900);
    }
    finish() { if (this.ok) this.show(); }
  }
  // «Мозаика»: те же очередь, пауза вне экрана и ожидание файла, что у мазков, отличается только рисунок
  class Mosaic extends Job {
    constructor(i, h) {
      super(i, h);
      const { cw, ch } = this, cols = cw < 260 ? 16 : 22, side = cw / cols, rows = Math.ceil(ch / side); this.side = side; this.t = 0; this.tiles = []; this.sample();
      for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) { const x = q * side, y = r * side; this.tiles.push({ x, y, j: Array.from({ length: 8 }, () => rnd(-.11, .11) * side), tp: rnd(0, 1.9), ph: rnd(0, 6.28), col: this.cell(x + side / 2, y + side / 2, rnd(-13, 13)) }); }
    }
    pass() {}
    delay() {}
    step(now, dl, dt) {
      if (this.dead || this.st === 'p3') return;
      const g = this.g, { cw, ch, side } = this; this.t += dt / 1000; const t = this.t;
      if (t > 2.5 && !this.idleWait) { this.idleWait = 1; pump(); } // ждём файл: плитки мерцают и не занимают очередь
      g.clearRect(0, 0, cw, ch);
      for (const q of this.tiles) {
        const a1 = ease(clamp((t - q.tp) / .6)); if (a1 <= 0) continue;
        const s = .35 + .65 * a1, hw = side * .5 * s - .5, cx = q.x + side / 2, cy = q.y + side / 2, j = q.j;
        g.globalAlpha = a1 * (t > 2.5 ? .92 + .08 * Math.sin(t * 3 + q.ph) : 1); g.fillStyle = q.col; g.beginPath();
        g.moveTo(cx - hw + j[0] * s, cy - hw + j[1] * s); g.lineTo(cx + hw + j[2] * s, cy - hw + j[3] * s); g.lineTo(cx + hw + j[4] * s, cy + hw + j[5] * s); g.lineTo(cx - hw + j[6] * s, cy + hw + j[7] * s); g.fill();
      }
      g.globalAlpha = 1;
    }
  }
  // «Тонкие мазки»: картину пишут тонкой кистью в три уровня. Уже первые мазки маленькие; уровни заходят друг на друга
  // по времени и пересекаются направлением. Каждый мазок проступает в два касания, а не возникает разом
  class Detail extends Job {
    constructor(i, h) {
      super(i, h);
      const max = matchMedia('(max-width:760px)').matches ? 520 : 760, w = this.box(i, h).getBoundingClientRect().width || 400;
      this.cw = this.c.width = Math.round(clamp(w * Math.min(devicePixelRatio || 1, 2), 280, max)); this.ch = this.c.height = Math.round(this.cw / this.a);
      this.t = 0; this.queue = null; this.n = 0;
      // под мазками ровный спокойный тон самой картины: никаких крупных пятен
      let tone = this.cols[2]; if (this.G) { const s = atob(this.G[2]); tone = [0, 0, 0]; for (let k = 0; k < s.length; k++) tone[k % 3] += s.charCodeAt(k) * 3 / s.length; }
      if (!this.c.style.background) this.c.style.background = rgb(mix(tone, [255, 255, 255], .12));
    }
    pass() {}
    delay() {}
    plan() {
      const { cw, ch } = this, c = document.createElement('canvas'); c.width = cw; c.height = ch;
      const x = c.getContext('2d', { willReadFrequently: true }); x.imageSmoothingQuality = 'high';
      const [gw, gh, bytes] = this.G, small = document.createElement('canvas'), raw = atob(bytes), px = new ImageData(gw, gh); small.width = gw; small.height = gh;
      for (let k = 0; k < gw * gh; k++) px.data.set([raw.charCodeAt(k * 3), raw.charCodeAt(k * 3 + 1), raw.charCodeAt(k * 3 + 2), 255], k * 4);
      small.getContext('2d').putImageData(px, 0, 0); x.drawImage(small, 0, 0, cw, ch); // файла ещё нет: мазки берут краски из карты цветов
      const d = x.getImageData(0, 0, cw, ch).data, L = (X, Y) => { const k = (clamp(Y | 0, 0, ch - 1) * cw + clamp(X | 0, 0, cw - 1)) * 4; return d[k] * .3 + d[k + 1] * .6 + d[k + 2] * .1; };
      const side = Math.sqrt(cw * ch), out = [], layer = (count, len, wd, from, span, turn, keep) => {
        const cols = Math.ceil(Math.sqrt(count * cw / ch)), rows = Math.ceil(count / cols), sx = cw / cols, sy = ch / rows;
        for (let r = 0; r < rows; r++) for (let q = 0; q < cols; q++) {
          const X = (q + rnd(.05, .95)) * sx, Y = (r + rnd(.05, .95)) * sy, o = Math.max(2, sx * .5);
          const gx = L(X + o, Y) - L(X - o, Y), gy = L(X, Y + o) - L(X, Y - o), g = Math.hypot(gx, gy);
          if (Math.random() > keep + g / 40) continue;
          const k = (clamp(Y | 0, 0, ch - 1) * cw + clamp(X | 0, 0, cw - 1)) * 4, j = rnd(-7, 7), an = (g > 14 ? Math.atan2(gy, gx) + Math.PI / 2 : this.P.slope) + turn + rnd(-.3, .3);
          const m = { x: X, y: Y, dx: Math.cos(an) * side * len * rnd(.35, .65), dy: Math.sin(an) * side * len * rnd(.35, .65), bend: rnd(-.22, .22) * side * len, wd: Math.max(1, side * wd * rnd(.75, 1.25)), col: rgb([d[k] + j, d[k + 1] + j, d[k + 2] + j].map(v => clamp(v, 0, 255))) };
          const at = from + span * Math.random();
          out.push({ at, a: .38, m }, { at: at + .45, a: .55, m });
        }
      };
      layer(1500, .04, .0075, 0, 1.6, .35, 1); layer(2600, .034, .007, .7, 1.8, -.35, .85); layer(4200, .026, .006, 1.5, 1.8, 0, .3);
      this.queue = out.sort((a, b) => a.at - b.at);
    }
    dab({ m, a }) {
      const g = this.g, { x, y, dx, dy, bend } = m, l = Math.hypot(dx, dy) || 1, nx = -dy / l * bend, ny = dx / l * bend;
      g.globalAlpha = a; g.lineCap = 'round'; g.lineWidth = m.wd; g.strokeStyle = m.col; g.beginPath(); g.moveTo(x - dx, y - dy); g.quadraticCurveTo(x + nx, y + ny, x + dx, y + dy); g.stroke(); g.globalAlpha = 1;
    }
    step(now, dl, dt) {
      if (this.dead || this.st === 'p3') return;
      this.t += dt / 1000; if (this.t > 2 && !this.idleWait) { this.idleWait = 1; pump(); }
      if (!this.queue) { if (this.G && this.t > .15) { this.plan(); this.u = 0; } return; } // быстрый файл обходится без мазков
      const stop = Math.max(dl, performance.now() + .5); this.u += dt / 1000;
      while (this.n < this.queue.length && this.queue[this.n].at <= this.u) { if (performance.now() > stop) { this.u = this.queue[this.n].at; break; } this.dab(this.queue[this.n++]); } // не успеваем: время мазков ждёт, а не копится в рывок
    }
  }
  const NAMES = { mazki: 'Мазки зала', detal: 'Тонкие мазки', mozaika: 'Мозаика' };
  let pick = 'detal'; try { const s = new URLSearchParams(location.search).get('z') || localStorage.getItem('zagruzka'); if (NAMES[s]) pick = s; } catch {}
  const make = (i, h) => calm ? new Job(i, h) : pick === 'detal' ? new Detail(i, h) : pick === 'mozaika' && typeof GRID !== 'undefined' && GRID[slug(i)] ? new Mosaic(i, h) : new Job(i, h);
  const slug = i => /img\/p\/(.+?)-\d+\.webp/.exec(i.dataset.src || i.getAttribute('src') || '')?.[1];
  // Начать загрузку картины. imgs: все файлы, из которых она сложена (в «Воздухе» их три), открывать можно, когда пришли все
  const start = (i, h, imgs = [i]) => {
    if (h.classList.contains('done') || (h._j && !h._j.dead)) return;
    h._imgs = imgs; h._i = i; const j = h._j = make(i, h);
    const real = m => !m.dataset.src && m.complete && m.naturalWidth > 1; // пустышка 1×1 на месте будущего файла не считается
    // Обрыв связи: файл просим ещё дважды. Не пришёл и тогда: мазки снимаем, чтобы они не висели вечно вместо картины
    Promise.all(imgs.map(m => new Promise((res, rej) => {
      let tries = 0;
      const on = () => { if (!real(m)) return; off(); res(); }, bad = () => { if (tries++ >= 2) { off(); return rej(); } setTimeout(() => { const set = m.getAttribute('srcset'), src = m.getAttribute('src'); if (set) m.setAttribute('srcset', set); m.setAttribute('src', src); }, tries * 800); };
      const off = () => { m.removeEventListener('load', on); m.removeEventListener('error', bad); };
      m.addEventListener('load', on); m.addEventListener('error', bad);
      if (!m.dataset.src && m.complete && !m.naturalWidth) bad(); else on();
    }).then(() => m.decode().catch(() => {})))).then(() => j.ready(), () => { j.stop(); h.classList.remove('wait'); h.classList.add('done'); pump(); });
  };
  const arm = (i, h) => { if (h.classList.contains('mv')) return; i._h = h; io.observe(i); };
  // без очереди и чуть заранее: готовая картина не должна ждать своей очереди на анимацию
  const io = new IntersectionObserver(es => es.forEach(e => { if (!e.isIntersecting) return; const i = e.target; io.unobserve(i); start(i, i._h); }), { rootMargin: '50% 0px' });
  const hosts = new Set();
  $$('a[data-work]:not(.fr)>img,.map>img,main figure>img,nav li a>img').forEach(i => { if (i.closest('#room')) return; const h = i.parentElement; h.classList.add('wait'); hosts.add(h); arm(i, h); });
  window.LD = {
    prepare: h => { h.classList.add('wait'); hosts.add(h); },
    start,
    // Пролетели мимо, а загрузка не начиналась (вошли снизу, перескочили) или снята: ждать нечего, иначе слой навсегда закроет зал пустым цветом
    finish: h => { if (h._j && !h._j.dead) h._j.finish(); else { h.classList.remove('wait'); h.classList.add('done'); } }
  };
  // Переключатель: выбор запоминается в браузере, картины на экране проигрываются заново, чтобы сравнить
  if (hosts.size && !calm && new URLSearchParams(location.search).has('z')) {
    const box = document.createElement('div'); box.id = 'zg'; box.setAttribute('role', 'group'); box.setAttribute('aria-label', 'Как появляются картины');
    box.innerHTML = Object.entries(NAMES).map(([k, n]) => `<button type="button" data-l="${k}" aria-pressed="${k === pick}">${n}</button>`).join('');
    box.onclick = e => {
      const b = e.target.closest('button'); if (!b) return; e.stopPropagation(); pick = b.dataset.l; try { localStorage.setItem('zagruzka', pick); } catch {}
      for (const sec of $$('#plan,#fire,#air,#water,#earth,#who,[data-pal]')) if (sec._hb) hall(sec, sec.dataset.pal || sec.id);
      $$('button', box).forEach(x => x.setAttribute('aria-pressed', x === b));
      for (const h of hosts) if (h._i && onScreen(h) && !h.closest('.layer.open')) { if (h._j && !h._j.dead) h._j.stop(); h.classList.remove('done'); h.classList.add('wait'); start(h._i, h, h._imgs); }
    };
    document.body.append(box);
  }
  const gio = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { gio.unobserve(e.target); const run = () => new Job(null, e.target, 1); act() < LIM ? run() : waitq.unshift(run); } }), { rootMargin: '0px 0px -8% 0px' }); if (moving) $$('.gate').forEach(g => gio.observe(g));
}
root.classList.remove('ld'); // картины спрятаны до этой строки, чтобы резкий кадр не мелькнул раньше мазков
})();

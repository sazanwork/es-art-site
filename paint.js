// Живая краска вокруг картин. Кисть кладёт узкие отпечатки щетины вдоль пути: 10–60 мелких копирований за кадр,
// и только пока мазок идёт. Холст лежит под картиной, поэтому на картину краска попасть не может.
const hover = matchMedia('(hover:hover)').matches;
const Paint = (() => {
  const tall = () => matchMedia('(max-width:760px),(max-width:1100px) and (orientation:portrait)').matches;
  const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a), any = a => a[Math.random() * a.length | 0];
  const hex = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
  const smooth = (a, b, x) => { x = clamp((x - a) / (b - a)); return x * x * (3 - 2 * x); };
  const LEVELS = 28;
  const lum = c => { const f = v => (v /= 255) <= .04 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; return .2126 * f(c[0]) + .7152 * f(c[1]) + .0722 * f(c[2]); };
  const mixc = (a, b, k) => [a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k];
  // Щетина: рельеф, запас краски и свой сдвиг цвета у каждой щетинки
  function hair(shift, ROWS = 96) { const h = []; let v = .5; for (let y = 0; y < ROWS + 2; y++) { v += rnd(-1, 1) * .55 - (v - .5) * .5; h.push(clamp(v)); } return { h, load: Array.from({ length: ROWS }, () => rnd()), own: Array.from({ length: ROWS }, () => rnd(-shift, shift)) }; }
  // Отпечаток щетины. Все уровни, от полной кисти к сухой, лежат на одной полоске. Края полупрозрачные, поэтому соседние мазки смешиваются
  // К концам отпечаток тоньше, поэтому соседние сливаются без рубчиков
  function tip(row, levels = LEVELS, dry = l => l < 10 ? .85 * (1 - l / 10) ** 1.4 : (l - 10) / 17 * 1.1, tone = c => c, calmer = 0, soft = .2, { h, load, own } = hair(5)) {
    const COLS = 4, ROWS = load.length, c = document.createElement('canvas'), wide = COLS * levels; c.width = wide; c.height = ROWS; c.levels = levels; const x = c.getContext('2d'), d = x.createImageData(wide, ROWS);
    for (let y = 0; y < ROWS; y++) {
      const e = Math.min(y, ROWS - 1 - y) / ROWS, lit = (h[y + 1] - h[y]) * 58 + (h[y] - .5) * 16, paint = row(y / ROWS), wet = load[y] * .8 + e * .55, side = smooth(0, soft, e + (load[y] - .5) * soft * .7);
      for (let l = 0; l < levels; l++) { const D = dry(l), al = D > 0 ? side * clamp((wet - D) * 7) : side; if (al < .02) continue; const k0 = tone(paint, clamp(l + own[y], 0, levels - 1)), li = lit * (1 - calmer * l / levels);
        for (let i = 0; i < COLS; i++) { const k = (y * wide + l * COLS + i) * 4; for (let j = 0; j < 3; j++) d.data[k + j] = k0[j] + li; d.data[k + 3] = al * (i % 3 ? 225 : 50); }
      }
    }
    x.putImageData(d, 0, 0); return c;
  }
  function two(c1, c2) { // две не до конца размешанные краски
    const A = hex(c1), B = hex(c2), N = 48, m = []; let v = 0; for (let y = 0; y <= N; y++) { v += rnd(-1, 1) * .4 - v * .1; m.push(clamp(v * .9 + .2)); }
    return y => { const u = Math.min(y, .999) * N, i = u | 0; return mixc(A, B, m[i] + (m[i + 1] - m[i]) * (u - i)); };
  }
  // Краска с края картины: отрезок [a, b] стороны; дальше от рамы она светлеет к фону и не спорит с текстом
  const FL = 72;
  function palette(o, side, a, b, hand) {
    const c = o.edge[side], flip = side === 'l' || side === 'b', G = hex(o.ground), I = lum(hex(o.ink)), dark = I < .3, memo = new Map(), phone = tall();
    const ratio = q => { const l = lum(q); return (Math.max(l, I) + .05) / (Math.min(l, I) + .05); }, free = !hand && !phone && (side === 'r' || side === 'b'), want = Math.min(hand ? 2.8 : side === 'l' ? 5.4 : 4.8, ratio(G) * .86);
    const ramp = side === 'l' && !phone ? .30 : phone && side !== 'r' ? .05 : .12;
    // тот же цвет, но звонкий: светлее под тёмный текст, глубже под светлый
    const clear = q => { if (free) return q; const m = Math.max(...q, 40), V = dark ? q.map(v => Math.min(255, (v + (v - (q[0] + q[1] + q[2]) / 3) * .35) * Math.min(3.2, 250 / m))) : [q[0] * .74, q[1] * .27, q[2] * .42]; /* жёлтый свет уходит в ржавый и винный, а не в болотный */ let z = q, k = 0; while (ratio(z) < want && k < 1) z = mixc(q, V, k += .1); k = 0; const y = z; while (ratio(z) < want && k < .95) z = mixc(y, G, k += .08); return z; };
    const at = q => { const id = q.join(); let z = memo.get(id); if (!z) memo.set(id, z = clear(q)); return z; };
    const n = c.length / 6, cut = i => hex('#' + c.substr(clamp(i, 0, n - 1) * 6, 6));
    const row = y => { const u = (a + (b - a) * (flip ? 1 - y : y)) * n - .5, i = Math.floor(u), q = mixc(cut(i), cut(i + 1), u - i), m = (q[0] + q[1] + q[2]) / 3; return q.map(v => clamp(m + (v - m) * (o.sat || 1.15), 0, 255)); };
    return { row, at, G, ramp };
  }
  function edge(o, side, a, b) {
    const { row, at, G, ramp } = palette(o, side, a, b);
    return tip(y => { const q = row(y); q.to = at(q.map(Math.round)); return q; }, FL, l => l / FL < .3 ? 0 : (l / FL - .3) * (side === 'l' ? 1.55 : 1.3), (q, l) => { const t = l / (FL - 1); return mixc(mixc(q, q.to, smooth(0, ramp, t)), G, t ** 1.3 * .72); }, .55);
  }
  // Полоска для руки: один набор красок незаметно перетекает в другой, щетина та же самая
  const blend = (A, B, hr) => tip(y => { const q = [...A(y)]; q.to = B(y); return q; }, FL, () => 0, (q, l) => mixc(q, q.to, smooth(0, FL - 1, l)), .3, .14, hr);
  const dab = (g, t, lv, x, y, a, w, q, len = 13) => { const c = Math.cos(a) * q, s = Math.sin(a) * q; g.setTransform(c, s, -s, c, x * q, y * q); const n = t.width / t.levels; g.drawImage(t, lv * n, 0, n, t.height, -len / 2, -w / 2, len, w); };

  // Пути мазков. r — прямоугольник картины, W×H — раздел. Каждый путь: t∈[0,1] → [x, y]
  const kinds = {
    swirl(i, n, r, W, H, o) { // вихрь вокруг картины
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2, k = 1.12 + (i % 4) * .27 + (i / n) * .35, a0 = i * 2.4 + .4, len = (o.len || 1.9) * (1 - .1 * (i % 3)), tw = (o.tilt || .16);
      return t => { const a = a0 + len * t, q = k * (1 + tw * (t - .5)); return [cx + Math.cos(a) * r.w * .66 * q, cy + Math.sin(a) * r.h * .60 * q]; };
    },
    wave(i, n, r, W, H, o) { // длинные валы
      const y = H * ((o.from || .05) + ((o.to || 1) - (o.from || .05)) * ((i * .618 + .13) % 1)), L = W * (.5 + .3 * (i % 3) / 2), x = -W * .08 + (W * 1.16 - L) * ((i * .382 + .21) % 1), A = H * (o.amp || .05), f = i * 1.7, d = i % 2 ? 1 : -1;
      return t => { const u = d > 0 ? t : 1 - t; return [x + L * u, y + Math.sin(u * 5.2 + f) * A + Math.sin(u * 2.1 + f) * A * .6]; };
    },
    petal(i, n, r) { // короткие лепестки от картины наружу
      const cx = r.x + r.w / 2, cy = r.y + r.h / 2, a = i / n * 6.283 + (i % 2) * .16, k = 1.0 + (i % 3) * .34, b = i % 2 ? .5 : -.5;
      return t => { const q = k + t * .62, s = a + Math.sin(t * 2.6) * b * .5; return [cx + Math.cos(s) * r.w * .62 * q, cy + Math.sin(s) * r.h * .58 * q]; };
    },
    flow(i, n, r, W, H, o) { // картина продолжается за раму: мазок выходит из своего места на краю и подхватывает её движение
      const per = [['l', o.seg[0]], ['t', o.seg[1]], ['r', o.seg[2]], ['b', o.seg[3]]]; let k = i, d = 0; while (k >= per[d][1]) k -= per[d++][1];
      const [side, m] = per[d], a = k / m, b = (k + 1) / m, mid = (a + b) / 2, [tilt, turn, wob, reach] = o.go[side], base = { l: Math.PI, t: -Math.PI / 2, r: 0, b: Math.PI / 2 }[side], hor = side === 'l' || side === 'r';
      const seg = (hor ? r.h : r.w) / m, tl = (typeof tilt === 'function' ? tilt(mid) : tilt) + rnd(-.05, .05), tn = (typeof turn === 'function' ? turn(mid) : turn) + rnd(-.07, .07), L = reach * (hor ? Math.max(W * .55, r.w) : Math.max(H * .6, r.h * .7)) * (.82 + .3 * ((i * .618) % 1));
      let x = side === 'l' ? r.x + r.w * .06 : side === 'r' ? r.x + r.w * .94 : r.x + r.w * mid, y = side === 't' ? r.y + r.h * .06 : side === 'b' ? r.y + r.h * .94 : r.y + r.h * mid; const P = [[x, y]], S = 48;
      for (let j = 0; j < S; j++) { const t = j / S, g = base + tl * smooth(0, .25, t) + tn * t + Math.sin(t * 6 + mid * 3) * wob; x += Math.cos(g) * L / S; y += Math.sin(g) * L / S; P.push([x, y]); }
      const f = t => { const q = clamp(t, 0, .9999) * S, j = q | 0, u = q - j; return [P[j][0] + (P[j + 1][0] - P[j][0]) * u, P[j][1] + (P[j + 1][1] - P[j][1]) * u]; };
      f.w = t => seg * (1.44 + .4 * t); f.tip = () => edge(o, side, a - .22 / m, b + .22 / m); f.again = () => kinds.flow(i, n, r, W, H, o); return f;
    },
    flame(i, n, r, W, H) { // языки пламени: широкие у основания, сходят на нет
      const x = W * ((i * .618 + .04) % 1), y = H * 1.05, h = H * (.09 + .15 * ((i * .37) % 1)), A = W * .014 * (1 + (i * .29) % 1) * (i % 2 ? 1 : -1), p = i * 1.3; // все языки растут от нижнего края, как из очага
      const f = t => [x + Math.sin(t * 4.6 + p) * A * (.4 + t) + W * .025 * t * t, y - h * t]; f.taper = true; return f;
    },
  };

  // Нарисованная кисть. Кончик тонкий, след такой же ширины. Это обычный системный указатель, поэтому от руки она не отстаёт
  const BRUSH = 6, HOT = 5, RUN = 12, BOX = 60, STEP = 2, draw = (a, b, c, k) => `<svg xmlns="http://www.w3.org/2000/svg" width="${BOX * k}" height="${BOX * k}" viewBox="0 0 60 60"><defs><linearGradient id="h" gradientUnits="userSpaceOnUse" x1="-3" x2="3" y1="0" y2="0"><stop offset="0" stop-color="#1d060f"/><stop offset=".32" stop-color="#9a3352"/><stop offset=".55" stop-color="#4a1024"/><stop offset="1" stop-color="#16040b"/></linearGradient><linearGradient id="f" gradientUnits="userSpaceOnUse" x1="-2.5" x2="2.5" y1="0" y2="0"><stop offset="0" stop-color="#7c5a2a"/><stop offset=".3" stop-color="#fff3cf"/><stop offset=".6" stop-color="#c39a50"/><stop offset="1" stop-color="#5a3d17"/></linearGradient><linearGradient id="b" gradientUnits="userSpaceOnUse" x1="-3.3" x2="3.3" y1="0" y2="0"><stop offset="0" stop-color="#7a4a24"/><stop offset=".4" stop-color="#d9a266"/><stop offset="1" stop-color="#5c3416"/></linearGradient></defs><g transform="translate(5 5) rotate(-45)"><path d="M0-1.500C.900 1 3.100 5 3.300 9.500C3.400 12.500 2.700 15 2.300 17H-2.300C-2.700 15-3.400 12.500-3.300 9.500C-3.100 5-.900 1 0-1.500ZM-2.500 16.500H2.500L2.100 27H-2.100ZM-2.100 27C-2.900 33-2.900 37-2.300 42C-1.700 52-1.100 62-.700 72Q0 74 .700 72C1.100 62 1.700 52 2.300 42C2.900 37 2.900 33 2.100 27Z" fill="#fff" stroke="#fff" stroke-width="1.500" stroke-linejoin="round" opacity=".62"/><path d="M-2.100 27C-2.900 33-2.900 37-2.300 42C-1.700 52-1.100 62-.700 72Q0 74 .700 72C1.100 62 1.700 52 2.300 42C2.900 37 2.900 33 2.100 27Z" fill="url(#h)"/><path d="M-.900 31C-1.100 42-.500 56-.200 66" stroke="#ffd3da" stroke-width=".600" opacity=".7" fill="none" stroke-linecap="round"/><path d="M0-1.500C.900 1 3.100 5 3.300 9.500C3.400 12.500 2.700 15 2.300 17H-2.300C-2.700 15-3.400 12.500-3.300 9.500C-3.100 5-.900 1 0-1.500Z" fill="url(#b)"/><path d="M-1.200 16.500L-1.500 9M.200 16.500V9M1.300 16.500L1.600 9" stroke="#3d1f0b" stroke-width=".350" opacity=".6" fill="none"/><path d="M0-1.500C.900 1 3.100 5 3.300 9C2.300 8.200 1.700 10.600.800 9.200C.200 8.400-.600 11-1.400 9.400C-2 8.500-2.800 10-3.300 9C-3.100 5-.900 1 0-1.500Z" fill="${b}"/><path d="M0-1.500C-.900 1-3.100 5-3.300 9C-2.800 10-2.300 8.800-1.900 9C-1.900 5-.900 2 0-1.500Z" fill="${a}"/><path d="M0-1.500C.900 1 3.100 5 3.300 9C2.600 8.500 2.200 9.500 1.800 9.800C2 5 .900 2 0-1.500Z" fill="${c}"/><path d="M-.700 3.500L-1 7" stroke="#fff" stroke-width=".600" opacity=".55" stroke-linecap="round"/><path d="M-2.500 16.500H2.500L2.100 27H-2.100Z" fill="url(#f)"/><path d="M-2.450 18.600H2.450M-2.400 20H2.400M-2.200 25H2.200" stroke="#4d3312" stroke-width=".450" opacity=".7"/></g></svg>`;
  const css = c => `rgb(${c.map(v => clamp(v | 0, 0, 255))})`;
  const art = ([a, b, c], k = 1) => 'data:image/svg+xml,' + encodeURIComponent(draw(a, b, c, k));
  function dress(sec, cs) { // краска на кончике: та же, которой сейчас пишет рука
    const P = sec.paint, k = Math.min(3, Math.ceil(devicePixelRatio || 1)), im = new Image(); P.tint = cs.map(css); if (!hover) return;
    im.onload = () => { const c = document.createElement('canvas'); c.width = c.height = BOX * k; c.getContext('2d').drawImage(im, 0, 0); const u = c.toDataURL(), pic = P.cursor = new Image(); pic.src = u; pic.decode().then(() => { if (P.cursor === pic) /* прежний кончик запасной, чтобы указатель не мигнул */ { const v = `image-set(url(${u}) ${k}x) ${HOT} ${HOT}`; sec.style.setProperty('--tip', P.was ? v + ',' + P.was : v); P.was = v; } }, () => {}); };
    im.src = art(P.tint, k);
  }

  let pace = 1, scrolled = -1e4, touched = performance.now();
  addEventListener('scroll', () => { scrolled = touched = performance.now(); }, { passive: true }); addEventListener('pointermove', () => { touched = performance.now(); }, { passive: true });

  return class {
    constructor(sec, o) { this.sec = sec; sec.paint = this; this.o = o; this.cur = o.evt ? $(o.evt) : sec; this.cur.paint = this; this.pic = o.pic && $(o.pic, sec); this.on = false; this.run = []; this.pts = []; this.old = []; }
    size() { const o = this.o; this.W = this.sec.clientWidth; this.H = Math.min(this.sec.clientHeight, o.tall || innerHeight * 1.05); this.q = Math.min(devicePixelRatio || 1, 1.5, 1500 / this.W); }
    layer() { const c = document.createElement('canvas'); c.className = 'paint'; c.setAttribute('aria-hidden', 'true'); c.width = Math.round(this.W * this.q); c.height = Math.round(this.H * this.q); c.style.height = this.H + 'px'; (this.host || this.sec).prepend(c); if (calm) c.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 900, easing: 'ease-out' }); const g = c.getContext('2d'); g.imageSmoothingQuality = 'low'; return { c, g }; }
    show() {
      if (this.on) return; this.on = true; this.size(); this.base = this.layer();
      const a = this.sec.getBoundingClientRect(), b = this.pic?.getBoundingClientRect(), W = this.W, H = this.H;
      const r = this.rect = b ? { x: b.left - a.left, y: b.top - a.top, w: b.width, h: b.height } : { x: W * .3, y: H * .3, w: W * .4, h: H * .4 }; if (!b) this.rect = null;
      const n = this.o.seg ? this.o.seg.reduce((a, b) => a + b) : tall() ? Math.ceil(this.o.n * .7) : this.o.n, u = Math.min(W, H);
      this.slots = Array.from({ length: n }, (_, i) => ({ f: kinds[this.o.kind](i, n, r, W, H, this.o), w: u * (this.o.w || .13) * (1 + .5 * ((i * .37) % 1)), i }));
      const order = this.slots.map((s, i) => [s, (i * .618) % 1]).sort((a, b) => a[1] - b[1]); order.forEach(([s], i) => this.stroke(s, moving ? i * (this.o.gap ?? 150) : 0, s.i)); this.wake();
    }
    hide() { this.on = false; this.run = []; this.pts = []; clearTimeout(this.timer); clearTimeout(this.rest); for (const l of [this.base, this.hand, this.tail, ...this.old]) if (l) { l.c.width = 0; l.c.remove(); } this.auto?.el.remove(); this.auto = this.base = this.hand = this.tail = null; this.old = []; }
    colors(i) { if (i?.f) { const [x, y] = i.f(.5), q = this.o.quad[(y > this.H * .54 ? 2 : 0) + (x > this.W / 2 ? 1 : 0)]; return Math.random() < .5 ? q : [q[1], q[0]]; } if (this.o.quad) return any(this.o.quad); const p = this.o.colors, a = i === undefined ? Math.random() * p.length | 0 : i % p.length; return [p[a], p[(a + 1 + (Math.random() * (p.length - 1) | 0)) % p.length]]; }
    stroke(s, delay, i, live) { let L = 0, p = s.f(0); for (let k = 1; k <= 24; k++) { const b = s.f(k / 24); L += Math.hypot(b[0] - p[0], b[1] - p[1]); p = b; } this.run.push({ s, L, live, at: performance.now() + delay, d: moving ? (live ? 2400 + L * 2.4 : 1400 + L * 1.6) : 0, mk: () => s.f.tip ? s.f.tip() : tip(two(...this.colors(s.i !== undefined && this.o.quad ? s : i))), done: 0 }); }
    wake() { if (!this.raf && this.on && !this.under) this.raf = requestAnimationFrame(n => { this.raf = 0; this.frame(n); }); }
    frame(now) {
      if (!this.on) return; const g = this.base.g, q = this.q, dt = now - (this.last || now); this.last = now;
      // Бережём компьютер: на прокрутке рисуем через два кадра на третий, а если кадры запаздывают, кладём меньше краски за раз
      pace = dt > 24 && dt < 400 ? Math.max(.15, pace * .75) : Math.min(1, pace + .02);
      if (moving && now - scrolled < 160 && (this.tick = (this.tick || 0) + 1) % (hover ? 5 : pace > .55 ? 1 : 3)) { this.wake(); return; } // на телефоне прокрутка длится долго: краска идёт каждый кадр, пока тянет
      let left = moving ? (now - scrolled < 160 ? (hover ? 90 : 170) : 260) * pace : 1e6, fresh = 0;
      for (const r of this.run) {
        if (r.d && now < r.at || left <= 0) continue; if (!r.t) { if (moving && fresh++) continue; r.t = r.mk(); } g.globalAlpha = r.live ? .38 : 1; const x = r.d ? clamp((now - r.at) / r.d) : 1, e = x * x * (3 - 2 * x), end = e * r.L, F = r.s.f, w = r.s.w; let k = 0;
        while (r.done < end && k++ < (r.d ? 40 : 1e4)) { left--; const t = r.done / r.L, a = r.s.f(t), b = r.s.f(t + .004), lv = F.tip ? Math.min(FL - 1, t * FL | 0) : t < .16 ? t / .016 | 0 : t > .5 ? Math.min(LEVELS - 1, 10 + (t - .5) * 36 | 0) : 10; dab(g, r.t, lv, a[0], a[1], Math.atan2(b[1] - a[1], b[0] - a[0]), F.w ? F.w(t) : F.taper ? w * (1.1 - t) ** .8 : w, q); r.done += 4.5; }
        r.end = r.done >= r.L;
      }
      this.run = this.run.filter(r => !r.end); g.globalAlpha = 1; this.play(now); this.smear(now);
      if (this.run.length || this.pts.length || this.auto) this.wake();
      else if (moving && this.o.live !== false && !this.timer) this.timer = setTimeout(() => { this.timer = 0; if (!this.on || document.hidden || performance.now() - touched > 45000 || $('#view').open) { this.on && this.wake(); return; } const s = any(this.slots); if (s.f.again) s.f = s.f.again(); this.stroke(s, 0, undefined, true); this.wake(); }, rnd(2800, 5400));
    }
    // Рука: мышь ведёт нарисованную кисть, мазок ровно по ширине её щетины. Краска перетекает из цвета в цвет, старый след целиком и мягко тает
    move(e) {
      if (!this.on) return; const b = this.sec.getBoundingClientRect();
      for (const c of e.getCoalescedEvents?.() || [e]) this.lead(c.clientX - b.left, c.clientY - b.top);
    }
    lead(x, y) {
      const r = this.rect;
      if (r && this.pic.tagName !== 'FORM' && x > r.x && x < r.x + r.w && y > r.y && y < r.y + r.h) { if (!this.dip) { this.dip = true; this.dry(); } this.pts = []; return; }
      if (this.dip) { this.dip = false; if (this.o.edge) { const u = (x - r.x) / r.w, v = (y - r.y) / r.h, side = u < 0 ? 'l' : u > 1 ? 'r' : v < 0 ? 't' : 'b', m = clamp(side === 'l' || side === 'r' ? v : u, .1, .9); this.load([side, m - .08, m + .08]); } }
      this.pts.push([x, y]); this.wake();
      clearTimeout(this.rest); this.rest = setTimeout(() => this.dry(), 450);
    }
    smear(now) {
      if (!this.pts.length) return;
      if (!this.hand) { this.hand = this.layer(); (this.old.at(-1) || this.base).c.after(this.hand.c); this.hand.at = now; this.hand.far = 0; if (!this.next) this.load(); this.far = this.len = 0; this.now = this.next; this.next = this.paint(); this.hair = hair(5, Math.round(BRUSH * this.q * 1.5)); this.hand.ramp = 46; this.brush = blend(this.now, this.next, this.hair); this.p = this.pts[0]; this.ang = null; }
      let k = 0;
      while (this.pts.length && k < 360) {
        const to = this.pts[0], dx = to[0] - this.p[0], dy = to[1] - this.p[1], d = Math.hypot(dx, dy); if (d < STEP) { this.pts.shift(); continue; }
        const a = Math.atan2(dy, dx); if (this.ang === null) this.ang = a; let t = a - this.ang; t = Math.atan2(Math.sin(t), Math.cos(t)); this.ang += t * .4;
        this.p = [this.p[0] + dx / d * STEP, this.p[1] + dy / d * STEP]; this.far += STEP; this.hand.far += STEP; k++;
        if (this.far >= FL * RUN) { this.far = 0; this.now = this.next; this.next = this.paint(); this.brush = blend(this.now, this.next, this.hair); } 
        if (this.far > FL * RUN * .55 && this.shown !== this.next && now - (this.shownAt || 0) > 900) { this.shown = this.next; this.shownAt = now; dress(this.cur, [.2, .5, .8].map(this.next)); }
        // длинный след делится на листы внахлёст: прежний тает, пока новый набирает плотность, стыка не видно
        if (!this.tail && this.hand.far > 900 && now - this.hand.at > 1500) { this.tail = this.hand; this.hand = this.layer(); this.tail.c.after(this.hand.c); this.hand.at = now; this.hand.far = 0; }
        const f = this.hand.far, put = (g, al) => { g.globalAlpha = al; dab(g, this.brush, this.far / RUN | 0, this.p[0], this.p[1], this.ang, BRUSH * smooth(-20, 50, this.len += STEP), this.q, 6); };
        if (this.tail) { put(this.tail.g, 1); if (f > 240) { this.fade(this.tail); this.tail = null; } }
        put(this.hand.g, smooth(0, this.hand.ramp || 240, f));
      }
    }
    // следующая краска: ряд цветов с края картины или из красок раздела
    paint(f) { const o = this.o; if (!o.edge) return two(...this.colors()); const pick = () => { const a = rnd(.03, .8), p = palette(o, ...(f || [any(['l', 't', 'r', 'b']), a, a + .14]), true), c = p.at(p.row(.5).map(Math.round)); return [Math.max(...c) - Math.min(...c), y => { const q = p.row(y), m = (q[0] + q[1] + q[2]) / 3; return p.at(q.map(v => clamp(m + (v - m) * 1.35, 0, 255) | 0)); }]; };
      let best = pick(); if (!f) for (let i = 0; i < 4; i++) { const x = pick(); if (x[0] > best[0]) best = x; } return best[1]; } // из пяти проб берём самую звонкую
    load(f) { this.next = this.paint(f); dress(this.cur, [.2, .5, .8].map(this.next)); }
    fade(l) { this.old.push(l); l.c.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1500, easing: 'cubic-bezier(.45,0,.4,1)', fill: 'forwards' }).finished.then(() => { l.c.width = 0; l.c.remove(); this.old = this.old.filter(x => x !== l); }, () => {}); }
    dry() { if (this.tail) this.fade(this.tail); if (this.hand) { this.fade(this.hand); if (!this.dip) this.load(); } this.tail = this.hand = null; }
    // Телефон: касание фона кладёт один короткий мазок той же кистью
    tap(x, y) {
      if (!this.on || this.auto || !moving) return; const W = this.W, d = x < W / 2 ? 1 : -1, L = Math.min(W * .62, 300), dy = rnd(-24, 24); if (!this.next) this.load();
      const el = new Image(); el.className = 'brush'; el.alt = ''; el.src = art(this.tint, 2); (this.host || this.sec).append(el);
      this.auto = { el, f: t => [clamp(x + d * L * t, 20, W - 20), y + dy * t + Math.sin(t * 5.6) * -22], t0: performance.now() + 120 }; this.wake();
    }
    play(now) {
      const a = this.auto; if (!a) return; const t = clamp((now - a.t0) / 900), e = t * t * (3 - 2 * t), [x, y] = a.f(e); this.pts.push([x, y]); a.el.style.transform = `translate(${x - HOT}px,${y - HOT}px)`; a.el.style.opacity = 1;
      if (t === 1) { this.auto = null; a.el.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, fill: 'forwards' }).finished.then(() => a.el.remove(), () => {}); this.rest = setTimeout(() => this.dry(), 900); }
    }
  };
})();

// Краски каждого раздела: взяты из его картины и всегда контрастны к тексту, который лежит поверх
{
  // go: [наклон, поворот, волнение, длина] для каждой стороны картины; seg: мазков слева, сверху, справа, снизу
  const SET = [
    // Дюна: ветер гонит небо и песок влево, накидка летит вправо
    ['.panel:nth-child(1)', { seg: [7, 5, 6, 5], go: { l: [v => .10 - .34 * v, .16, .16, 1.0], t: [-.95, -.55, .1, 1], r: [.25, .5, .16, .9], b: [.55, .6, .12, .9] } }],
    // Волна: гребень закручивается дальше рамы, от солнца расходится свет
    ['.panel:nth-child(2)', { seg: [6, 6, 5, 6], go: { l: [v => .5 - 1.0 * v, v => .5 - v, .07, 1.05], t: [.75, 1.5, .05, 1.1], r: [.5, 1.5, .06, .8], b: [.7, 1.1, .08, 1.1] } }],
    // Цветок Азии: лист лотоса раскрывается куполом и опадает по краям
    ['.panel:nth-child(3)', { seg: [7, 6, 6, 5], go: { l: [.55, -1.5, .04, 1.0], t: [v => (v - .5) * 1.7, v => (v - .5) * 3, .03, .9], r: [-.55, 1.5, .04, .8], b: [v => (.5 - v) * .8, 0, .06, .8] } }],
    // Пионы: лепестки, каждый отгибается в свою сторону
    ['.panel:nth-child(4)', { sat: 2.1, seg: [6, 7, 5, 7], go: { l: [v => (v - .5) * -1.2, v => v < .5 ? 1.5 : -1.5, .02, .8], t: [v => (v - .5) * 1.3, v => v < .5 ? -1.7 : 1.7, .02, .85], r: [v => (v - .5) * 1.2, v => v < .5 ? -1.5 : 1.5, .02, .6], b: [v => (.5 - v) * 1.3, v => v < .5 ? 1.7 : -1.7, .02, .85] } }],
    // Мелодия Грации: юбка в повороте танца
    ['.panel:nth-child(5)', { sat: 1.6, seg: [7, 5, 6, 6], go: { l: [-.35, -1.7, .05, 1.15], t: [-.5, -1.9, .05, 1.2], r: [-.4, -1.8, .05, 1], b: [-.5, -1.8, .05, 1.2] } }],
    // План: у каждой двери краски её стихии
    ['#plan', { kind: 'swirl', n: 18, w: .13, len: 1.25, pic: '.map', gap: 110, quad: [['#ffb45e', '#ff9f4d'], ['#e3e8ff', '#fff8dc'], ['#a5dccb', '#cdeedd'], ['#cfe27c', '#b7d565']] }],
    ['#fire', { kind: 'flame', n: 34, w: .15, gap: 60, host: '.pin', colors: ['#ffb43c', '#ff6f2e', '#ffd070', '#f4481f', '#ffa06a'] }],
    // Земля: ничего не рисуется само, кисть кладёт земляные краски на глиняную стену под картинами
    ['#earth', { kind: 'swirl', n: 0, live: false, host: '.ride', evt: '#earth', colors: ['#6b4223', '#a8743a', '#5b6b3a', '#e0c590', '#8a3b22'] }],
    ['#who', { kind: 'swirl', n: 13, w: .14, pic: '#sig', colors: ['#9a2f76', '#5c1245', '#b0406a', '#6a2a86'] }],
    // Комната: стена выкрашена кистью. Холст почти прозрачный, поэтому подходит к любому цвету стены
    ['#room', { kind: 'swirl', n: 15, w: .15, len: 1.9, tall: 1.05 * innerHeight, gap: 90, colors: ['#e4d6bf', '#d2b98f', '#f3e8d6', '#c9ad84'] }],
    ['#end', { kind: 'swirl', n: 14, w: .16, len: 2.3, colors: ['#ffd6e6', '#e893b8', '#fff0d2', '#d2b6ea', '#f9a8bd'] }],
  ];
  $$('.panel').forEach((e, i) => Object.assign(SET[i][1], { kind: 'flow', gap: 110, pic: '.pic', edge: EDGE[e.dataset.id], ground: e.dataset.g, ink: e.dataset.ink }));
  addEventListener('load', () => { for (const [s, o] of SET) { const e = $(s); if (!e) continue; const h = o.host ? $(o.host, e) : e, ev = o.evt ? $(o.evt) : h, p = new Paint(h, o);
    new IntersectionObserver(x => x.at(-1).isIntersecting ? p.show() : p.hide()).observe(h);
    // лист, который уже накрыт следующим, хранит свои мазки, но больше не рисует
    const next = h.matches('.panel') && h.nextElementSibling; if (next) new IntersectionObserver(() => { p.under = next.getBoundingClientRect().top <= 2; p.wake(); }, { threshold: [0, .02, .5, .98, 1] }).observe(next);
    if (moving && hover) { ev.addEventListener('pointerenter', () => p.on && !p.next && p.load()); ev.addEventListener('pointermove', x => p.move(x), { passive: true }); }
    // Телефон: палец, ведомый в сторону, пишет мазок кистью, а движение вверх и вниз остаётся прокруткой (touch-action: pan-y)
    if (moving && !hover) { ev.addEventListener('pointerdown', x => { if (x.pointerType === 'touch' && p.on && !p.next) p.load(); }, { passive: true }); ev.addEventListener('pointermove', x => { if (x.pointerType === 'touch') p.move(x); }, { passive: true }); }
    if (moving && !hover) ev.addEventListener('click', x => { if (x.target.closest('a,button,input,label,form,[data-work]')) return; const b = h.getBoundingClientRect(); p.tap(x.clientX - b.left, x.clientY - b.top); });
    let w = innerWidth; addEventListener('resize', () => { if (innerWidth === w) return; w = innerWidth; if (p.on) { p.hide(); p.show(); } }); } });
}

// «Стихии». Прокрутка сама ведёт готовые слои (ViewTimeline), рисования по кадрам здесь нет.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, js = root.classList.contains('js'), calm = root.classList.contains('calm'), moving = js && !calm, W = Object.fromEntries(WORKS.map(w => [w.id, w]));
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seen = (el, fn, rootMargin = '0px') => new IntersectionObserver(es => fn(es.at(-1).isIntersecting), { rootMargin }).observe(el);
// Картина, которая ещё едет, стоит на своём подмалёвке (цвета самой картины); когда пришла, проявляется из мягкого фокуса, один раз
if (moving) addEventListener('load', e => { const i = e.target; if (i.tagName !== 'IMG' || !i.matches('a[data-work]>img,.map>img,.cloth')) return; const r = i.getBoundingClientRect(); if (r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth) { i.classList.add('lqin'); setTimeout(() => i.classList.remove('lqin'), 760); } }, true);

// Раздел, пока он закреплён, проигрывает анимации своих слоёв от 0 до 1.
// Слои создаются рядом с экраном и убираются вдали, чтобы не держать память.
const native = 'ViewTimeline' in window && CSS.supports('animation-timeline: view()') && CSS.supports('animation-range: contain 0% contain 100%');
function drive(sec, make) {
  let on = false, list = [];
  const at = () => clamp((scrollY - sec.offsetTop) / Math.max(1, sec.offsetHeight - innerHeight));
  const seek = () => { if (on && !native) for (const a of list) a.currentTime = at() * 1000; };
  const build = () => {
    list.forEach(a => a.cancel());
    list = !on ? [] : make().map(([el, frames]) => {
      if (native) return el.animate(frames, { fill: 'both', timeline: new ViewTimeline({ subject: sec, axis: 'block' }), rangeStart: 'contain 0%', rangeEnd: 'contain 100%' });
      const a = el.animate(frames, { fill: 'both', duration: 1000 }); a.pause(); return a;
    }); seek();
  };
  let w = 0; addEventListener('resize', () => { if (innerWidth === w && matchMedia('(pointer:coarse)').matches) return; w = innerWidth; build(); });
  seen(sec, v => { if (v !== on) { on = v; build(); } }, '80% 0px');
  if (!native) addEventListener('scroll', () => requestAnimationFrame(seek), { passive: true });
  return at;
}

// Плавный перелёт к месту на странице. Любое движение человека сразу его прерывает
let flight = 0;
function glide(to, ms) {
  if (calm) return scrollTo({ top: to, behavior: 'instant' });
  const from = scrollY, t0 = performance.now(), id = ++flight, stop = () => { flight++; };
  for (const e of ['wheel', 'touchstart', 'keydown', 'pointerdown']) addEventListener(e, stop, { once: true, passive: true });
  const f = n => { if (id !== flight) return; const t = clamp((n - t0) / ms); scrollTo({ top: from + (to - from) * (t < .5 ? 2 * t * t : 1 - 2 * (1 - t) ** 2), behavior: 'instant' }); if (t < 1) requestAnimationFrame(f); }; requestAnimationFrame(f);
}

// Главная: дальние полотна грузятся по одному, когда первое уже на экране
{
  const rest = $$('.panel img[data-src]'), next = async () => { const m = rest.shift(); if (!m) return; m.srcset = m.dataset.srcset; m.src = m.dataset.src; delete m.dataset.src; try { await m.decode(); } catch {} next(); };
  addEventListener('load', () => setTimeout(next, 200)); addEventListener('scroll', () => { next(); next(); }, { once: true, passive: true });
}

if (js) {
  // Главная: пока следующий лист накрывает картину, она сама уходит вверх, но медленнее. Без ViewTimeline (часть телефонов) то же делает прокрутка
  if (moving && native) $$('.panel').forEach((p, i, a) => { if (a[i + 1]) p.animate({ transform: ['none', 'translateY(-18%)'] }, { fill: 'both', timeline: new ViewTimeline({ subject: a[i + 1], axis: 'block' }), rangeStart: 'entry 0%', rangeEnd: 'entry 100%' }); });
  else if (moving) { const ps = $$('.panel'); let busy = 0, was = ps.map(() => 0);
    const lift = () => { busy = 0; ps.forEach((p, i) => { const n = ps[i + 1]; if (!n) return; const t = +clamp(1 - n.getBoundingClientRect().top / innerHeight).toFixed(3); if (t !== was[i]) { was[i] = t; p.style.transform = t ? `translate3d(0,${-18 * t}%,0)` : ''; } }); };
    addEventListener('scroll', () => { if (!busy) { busy = 1; requestAnimationFrame(lift); } }, { passive: true }); addEventListener('resize', lift); lift(); }
  seen($('#fire'), v => $('#fire').classList.toggle('fire-on', v), '10% 0px');
  drive($('#fire'), () => [[$('.track'), [{ transform: 'translateX(0)' }, { transform: `translateX(${$('.pin').clientWidth - $('.track').offsetWidth}px)` }]], [$('.cloth.back'), [{ transform: 'translateX(0)' }, { transform: `translateX(${$('.pin').clientWidth - $('.cloth.back').offsetWidth}px)` }]]]);

  // Воздух: пролетаем сквозь картину. В ней раскрывается проём (арка моста, небо, ладони), за ним уже стоит следующая.
  // Ближняя картина растёт и проходит мимо, дальняя едва приближается. Проёмы вырезаны заранее, работает только сдвиг, масштаб и прозрачность
  const PAN = { utro: [.82, null] }; // куда смотрит камера в начале и в конце картины (доли высоты)
  const air = $('#air'), sky = $('.sky'), layers = $$('.layer'), signs = $$('.sign'), N = layers.length, U = N - 1 + .3, REST = 1.06;
  const key = (pts, prop) => { const o = pts.map(([t, v]) => ({ offset: clamp(t / U), [prop]: v })); if (o[0].offset > 0) o.unshift({ ...o[0], offset: 0 }); if (o.at(-1).offset < 1) o.push({ ...o.at(-1), offset: 1 }); return o; };
  const place = l => { // как картина лежит на экране и где в ней проём
    const pin = $('.pin', air), bw = pin.clientWidth, bh = pin.clientHeight, a = +l.dataset.a, [cx, cy] = l.dataset.c.split(',').map(Number), [px, py] = l.dataset.p.split(',').map(Number);
    const iw = Math.max(bw, bh * a), ih = iw / a, ox = clamp(cx * iw - bw / 2, 0, iw - bw), oy = clamp(cy * ih - bh / 2, 0, ih - bh);
    return { bw, bh, iw, ih, ox, oy, x: clamp(px * iw - ox, bw * .16, bw * .84) - bw / 2, y: clamp(py * ih - oy, bh * .16, bh * .8) - bh / 2, hole: l.dataset.h ? l.dataset.h.split(' ').map(q => { const [u, v] = q.split(','); return [u * iw - ox - bw / 2, v * ih - oy - bh / 2]; }) : [] };
  };
  const inside = (P, x, y) => { let r = false; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > y) !== (P[j][1] > y) && x < (P[j][0] - P[i][0]) * (y - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) r = !r; return r; };
  const at = drive(air, () => {
    const out = [];
    // картины, до которых ещё не долетели или которые уже прошли, стоят за краем экрана и не рисуются
    layers.forEach((l, i) => {
      const g = place(l), s0 = i ? REST : 1, T = [], far = 'translate(-101%,0px) scale(1)';
      if (!l.mv) { const mv = document.createElement('div'); mv.className = 'mv'; mv.append(...l.childNodes); l.append(mv); l.mv = mv; } // внутри слоя картина может плыть вверх и вниз, слой остаётся на месте
      $$('img', l).forEach(m => {
        if (!m.dataset.b) { m.style.cssText = `position:absolute;left:${-g.ox}px;top:${-g.oy}px;width:${g.iw}px;height:${g.ih}px`; return; }
        const [x, y, w, h] = m.dataset.b.split(',').map(Number); m.style.cssText = `left:${x * g.iw - g.ox}px;top:${y * g.ih - g.oy}px;width:${w * g.iw}px;height:${h * g.ih}px`;
      });
      // Картины, вытянутые вверх, не влезают в широкий экран целиком: камера скользит по ним, пока мы подлетаем, и видна вся картина, не только середина
      const pan = PAN[HALLS.air[i]], oyAt = cy => clamp(cy * g.ih - g.bh / 2, 0, g.ih - g.bh);
      if (pan && !calm) { const [from, to] = pan; if (from != null) { const d = oyAt(from) - g.oy; out.push([l.mv, key([[i - .9, `translate(0px,${-d}px)`], [i + .08, 'translate(0px,0px)']], 'transform')]); }
        else { const d = oyAt(to) - g.oy; out.push([l.mv, key([[i - .55, 'translate(0px,0px)'], [i + .3, `translate(0px,${-d}px)`]], 'transform')]); } }
      if (calm) { out.push([l, key(i < N - 1 ? [[i + .55, 1], [i + .95, 0]] : [[0, 1]], 'opacity')]); return; } // без движения: верхняя картина плавно растворяется, открывая следующую
      if (i) { T.push([i - .931, far], [i - .93, 'translate(0px,0px) scale(1)'], [i - .9, 'translate(0px,0px) scale(1)'], [i + .02, `translate(0px,0px) scale(${REST})`]); }
      if (i < N - 1) {
        // проём едет к середине экрана ровно с такой скоростью, чтобы у картины не показался край
        const m = Math.min(.55, .9 * (g.bw / 2 / Math.max(1, Math.abs(g.x)) - 1), .9 * (g.bh / 2 / Math.max(1, Math.abs(g.y)) - 1)), pull = s => Math.exp(-(s / s0 - 1) * m), move = s => [g.x * s0 * pull(s) - s * g.x, g.y * s0 * pull(s) - s * g.y];
        let end = 2; const open = s => { const [tx, ty] = move(s); return [[-1, -1], [1, -1], [1, 1], [-1, 1], [0, -1], [0, 1], [-1, 0], [1, 0]].every(([u, v]) => inside(g.hole, (u * g.bw * .54 - tx) / s, (v * g.bh * .54 - ty) / s)); };
        while (end < 24 && !open(end)) end *= 1.05;
        for (let k = 0; k <= 28; k++) { const t = k / 28, s = s0 * (end / s0) ** (t ** 1.35), [x, y] = move(s); T.push([i + .1 + .84 * t, `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) scale(${s.toFixed(4)})`]); }
        T.push([i + .945, far]); out.push([$('.plug', l), key([[i + .08, 1], [i + .27, 0]], 'opacity')]);
      }
      out.push([l, key(T, 'transform')]);
    });
    signs.forEach((s, i) => { const O = []; if (i) O.push([i - .1, 0], [i - .02, 1]); O.push([i + .08, 1]); if (i < N - 1) O.push([i + .2, 0]); out.push([s, key(O, 'opacity')]); });
    return out;
  });
  let cur = -1, close = false;
  const mark = () => { const t = at() * U, i = clamp(Math.round(t), 0, N - 1); layers.forEach((l, k) => { const off = !calm && (t > k + .3 || t < k - .9); if (l.off !== off) { l.off = off; l.classList.toggle('open', off); } }); if (i === cur) return; cur = i; signs.forEach((s, k) => s.classList.toggle('cur', k === i)); $('#fly span').textContent = i === N - 1 ? 'Дальше, к воде' : 'Лететь дальше'; if (close) load(i + 2); };
  const load = n => layers.slice(0, n + 1).forEach(l => {
    const ms = $$('img[data-src]', l); if (!ms.length) return; ms.forEach(m => { if (m.dataset.srcset) m.srcset = m.dataset.srcset; m.src = m.dataset.src; delete m.dataset.src; });
    if ($('.base', l)) Promise.all($$('.shell,.plug', l).map(m => m.decode())).then(() => l.classList.add('whole'), () => {});
  });
  seen(air, v => { if (v) { addEventListener('scroll', mark, { passive: true }); mark(); } else removeEventListener('scroll', mark); }); mark();
  seen(air, v => { close = v; if (v) { load(clamp(Math.round(at() * U), 0, N - 1) + 1); } }, '100% 0px'); // картины этого зала грузим, когда он уже рядом
  sky.onclick = () => openWork(HALLS.air[cur], HALLS.air);
  $('#fly').onclick = () => glide(cur === N - 1 ? $('#water').offsetTop : air.offsetTop + (cur + 1) / U * (air.offsetHeight - innerHeight), cur === N - 1 ? 900 : 2100);

  // Земля: картины прорастают снизу по очереди, листья падают, пока зал на экране
  { const earth = $('#earth'); seen(earth, v => earth.classList.toggle('earth-on', v), '10% 0px');
    if (moving) { let n = 0; const io = new IntersectionObserver(es => { n = 0; es.filter(e => e.isIntersecting).sort((a, b) => a.boundingClientRect.left - b.boundingClientRect.left).forEach(e => { const a = e.target; io.unobserve(a); a.classList.add('in'); a.animate([{ opacity: 0, transform: 'translateY(7svh) scale(.94) rotate(-.8deg)' }, { opacity: 1, transform: 'none' }], { duration: 900, delay: n++ * 110, easing: 'cubic-bezier(.16,1,.3,1)', fill: 'backwards' }); }); }, { rootMargin: '0px 0px -7% 0px' }); $$('.wall a').forEach(a => io.observe(a)); } }

  // Подпись пишется один раз, когда до неё дошли
  const ps = $$('#sig path'), ls = ps.map(p => p.getTotalLength()), sum = ls.reduce((a, b) => a + b); if (moving) ps.forEach((p, i) => { p.style.strokeDasharray = ls[i]; p.style.strokeDashoffset = ls[i]; });
  const io = new IntersectionObserver(e => { if (!e.at(-1).isIntersecting) return; io.disconnect(); if (!moving) return; let t = 0;
    ps.forEach((p, i) => { const d = ls[i] / sum * 1700; p.animate([{ strokeDashoffset: ls[i] }, { strokeDashoffset: 0 }], { duration: d, delay: t, fill: 'both', easing: 'ease-in-out' }); t += d; }); }, { threshold: .45 }); io.observe($('#sig'));
} else $$('.layer img[data-src]').forEach(im => { const s = im.dataset.full || im.dataset.srcset; if (s) im.srcset = s; im.src = im.dataset.src; });

// ---------- Переходы ----------
const go = (t, smooth) => t.scrollIntoView({ behavior: moving && smooth ? 'smooth' : 'instant' });
let entering = false;
async function enter(k) { // влетаем в выбранную часть картины: она закрывает экран, а за ней уже открыт зал
  const to = $('#' + k); if (entering) return; if (!moving) return go(to);
  entering = true; const m = $('.map img'), [x, y] = { fire: [19, 30], air: [70, 19], water: [30, 81], earth: [81, 70] }[k], r = m.getBoundingClientRect(), f = m.cloneNode();
  f.id = 'dive'; f.alt = ''; f.style.cssText = `left:${r.left}px;top:${r.top}px;width:${r.width}px;height:${r.height}px;transform-origin:${x}% ${y}%`; try { await f.decode(); } catch {} document.body.append(f); root.classList.add('enter');
  const dx = innerWidth / 2 - r.left - r.width * x / 100, dy = innerHeight / 2 - r.top - r.height * y / 100, z = Math.max(innerWidth / r.width / .36, innerHeight / r.height / .36), at = (k, s) => `translate(${dx * k}px,${dy * k}px) scale(${s})`;
  await f.animate([{ transform: 'none' }, { transform: at(1, z) }], { duration: 850, easing: 'cubic-bezier(.5,0,.8,.6)', fill: 'forwards' }).finished;
  go(to); root.classList.remove('enter'); await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
  await f.animate([{ transform: at(1, z), opacity: 1 }, { transform: at(1, z * 1.7), opacity: 0 }], { duration: 520, easing: 'cubic-bezier(.2,.6,.4,1)', fill: 'forwards' }).finished; f.remove(); entering = false;
}
document.addEventListener('click', e => {
  const a = e.target.closest('a[href]'); if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.shiftKey || !a) return;
  if (a.dataset.work) { e.preventDefault(); return openWork(a.dataset.work, a.dataset.list === 'hero' ? HERO : HALLS[a.dataset.list], $('img', a)); }
  if (a.dataset.hall) { e.preventDefault(); return enter(a.dataset.hall); }
  const t = a.hash && a.getAttribute('href')[0] === '#' && $(a.hash); if (t) { e.preventDefault(); go(t, Math.abs(t.offsetTop - scrollY) < innerHeight * 1.6); }
});
if (location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView();

// Верхняя строка берёт цвета того, что под ней
{
  const bar = $('#bar'), marks = $$('[data-ink]'), GROUND = { plan: '#ffd45c', fire: '#ff8f45', air: '#2b1826', water: '#14616c' }; let was = '', under = null, shade = 0;
  // Пока раздел стоит на месте, строка прозрачна. Когда его содержимое проезжает под ней, она получает цвет раздела
  const veil = () => { if (!under) return; const r = under.getBoundingClientRect(), H = innerHeight, gone = under.id === 'fire' || under.id === 'air' ? H - r.bottom : -r.top, v = under.dataset.bg ? 1 : +clamp((gone / H - .02) / .06).toFixed(2); if (v !== shade) bar.style.setProperty('--v', shade = v); if (innerWidth === wide) spot = [under, -r.top / Math.max(1, r.height - innerHeight)]; };
  // повернули телефон: остаёмся у той же картины
  let spot = null, wide = innerWidth;
  matchMedia('(orientation:portrait)').addEventListener('change', () => { const to = spot; setTimeout(() => { wide = innerWidth; if (!to) return; const [e, k] = to, i = $$('.panel').indexOf(e); scrollTo({ top: i < 0 ? e.offsetTop + k * Math.max(1, e.offsetHeight - innerHeight) : i * innerHeight, behavior: 'instant' }); }, 160); });
  addEventListener('resize', () => setTimeout(() => { wide = innerWidth; }, 400));
  addEventListener('scroll', () => requestAnimationFrame(veil), { passive: true });
  const paint = () => { const y = innerHeight * .0425, s = marks.findLast(m => { const r = m.getBoundingClientRect(); return r.top <= y && r.bottom > y; }); if (!s) return;
    const id = s.closest('section').id, now = id + s.dataset.ink + s.dataset.bg + s.dataset.g; if (now === was) return; was = now;
    bar.style.color = s.dataset.ink; bar.style.setProperty('--g', s.dataset.bg || s.dataset.g || GROUND[id]); under = s; veil(); $$('#halls a').forEach(a => a.toggleAttribute('aria-current', a.hash === '#' + id)); };
  // считаем только в миг, когда под строкой сменился раздел, и когда изменился размер окна
  const io = new IntersectionObserver(paint, { rootMargin: '-4% 0px -95.5% 0px' });
  new ResizeObserver(paint).observe($('.panel')); addEventListener('resize', paint); addEventListener('load', paint); addEventListener('scrollend', paint);
  marks.forEach(m => io.observe(m)); window.repaintBar = paint;
}

// Вода: стоим на берегу. Прокрутка вниз поднимает картины из воды, отражение рисуется полосками и дышит рябью.
// Холст 2D (не WebGL): фон воды и неба — обычный CSS, на холсте только тонкие линии, блики и отражения; рисует, пока зал на экране, и сам упрощается на слабой машине.
{
  const sec = $('#water'), cv = $('#sea'), pin = $('.pin', sec), stand = $('.stand', sec), caps = $('.caps', sec), lede = $('.w-lede', sec), wc = $('.w-word-c', sec), lis = $$('.w-it', sec), N = lis.length;
  if (moving && cv.getContext) {
    const ctx = cv.getContext('2d');
    const ease = t => { t = clamp(t); return t * t * (3 - 2 * t); }, TAU = Math.PI * 2;
    // слой 0 — слово «Вода», дальше картины по порядку
    const it = [{ word: true, el: wc, cap: lede }, ...lis.map(el => ({ el, img: $('img', el), cap: $('.cap', el) }))];
    it.forEach(q => { if (q.cap) { q.cap.classList.add('on-sea'); caps.append(q.cap); } });
    const S = { W: 1, H: 1, wl: 1, r: 1, phone: false, SP: 1, q: 0 }, rings = [], glints = Array.from({ length: 64 }, (_, i) => ({ x: (i * 0.6180339) % 1, y: ((i * 0.7548776) % 1) ** 1.8, p: i * 1.7, l: 8 + (i * 7) % 22 }));
    let t0 = performance.now(), lastDraw = 0, lastP = -9, on = false, raf = 0, cost = 0, fd = 16, lastNow = 0, fontOk = false, nextDrop = 2, lastRing = 0, loaded = 0, tint = null;
    const loadTo = k => { for (; loaded <= Math.min(N, k + 2); loaded++) { const m = it[loaded].img; if (m && m.loading === 'lazy') m.loading = 'eager'; } };
    function drawWord() {
      const q = it[0]; if (!fontOk || !q.size) return; const dpr = Math.min(devicePixelRatio || 1, 2), x = wc.getContext('2d'), f = `italic 300 ${q.size}px "Cormorant Garamond", Georgia, serif`;
      x.font = f; const asc = q.size * .72, desc = q.size * .2; q.w = Math.ceil(x.measureText('Вода').width + q.size * .1); q.h = Math.ceil(asc + desc);
      wc.width = Math.round(q.w * dpr); wc.height = Math.round(q.h * dpr); wc.style.width = q.w + 'px'; wc.style.height = q.h + 'px'; q.cx = q.x + q.w / 2; wc.style.left = q.x + 'px';
      x.setTransform(dpr, 0, 0, dpr, 0, 0); x.font = f; x.fillStyle = '#ffe9c4'; x.textBaseline = 'alphabetic'; x.fillText('Вода', q.size * .03, asc); q.img = wc;
    }
    function measure() {
      S.W = pin.clientWidth; S.H = pin.clientHeight; S.wl = stand.clientHeight; S.r = Math.min(1, Math.sqrt(1.1e6 / (S.W * (S.H - S.wl))), devicePixelRatio || 1); S.phone = matchMedia('(max-width:760px),(max-width:1100px) and (orientation:portrait)').matches;
      cv.width = Math.round(S.W * S.r); cv.height = Math.round((S.H - S.wl) * S.r); S.SP = Math.max(1, (sec.offsetHeight - S.H) / (N + .5));
      tint = ctx.createLinearGradient(0, S.wl, 0, S.H); tint.addColorStop(0, '#8fd0c2'); tint.addColorStop(.1, '#4aa0a2'); tint.addColorStop(.42, '#1c6a78'); tint.addColorStop(1, '#06303c');
      it.forEach((q, j) => { if (q.word) return; q.w = q.el.offsetWidth; q.h = q.el.offsetHeight; q.cx = S.phone ? S.W / 2 : (j % 2 ? .69 : .31) * S.W; q.el.style.left = (q.cx - q.w / 2) + 'px'; q.right = q.cx < S.W / 2; if (q.cap) q.cap.classList.toggle('r', !S.phone && q.right); });
      const w0 = it[0], pad = Math.max(18, Math.min(.034 * S.W, 56)); w0.cap.classList.toggle('r', !S.phone); w0.size = Math.min(S.phone ? .33 * S.W : .23 * S.W, .44 * S.H); w0.x = pad;
      drawWord(); lastP = -9;
    }
    // положение каждого слоя: 0 — стоит на воде, 1 — целиком под водой
    const rise = x => x < -.75 ? 1 : x < -.2 ? 1 - ease((x + .75) / .55) : x < .25 ? 0 : x < .8 ? ease((x - .25) / .55) : 1;
    function lines(t) {
      const { W, H, wl } = S, LN = S.q ? 8 : 14; ctx.lineCap = 'round';
      for (let i = 0; i < LN; i++) { const f = i / (LN - 1), y = wl + (H - wl) * (f * f * .96 + .015), amp = .5 + 3.4 * f; ctx.beginPath();
        for (let x = 0; x <= W + 32; x += 32) { const yy = y + Math.sin(x * .013 + t * (.5 + f * .6) + i * 1.7) * amp + Math.sin(x * .031 - t * .9 + i) * amp * .4; x ? ctx.lineTo(x, yy) : ctx.moveTo(x, yy); }
        ctx.strokeStyle = `rgba(${i % 2 ? '255,255,255' : '4,40,52'},${(.04 + .07 * f).toFixed(3)})`; ctx.lineWidth = 1 + f * 1.8; ctx.stroke(); }
    }
    function reflect(q, sink, t, ph, alpha) {
      const { wl } = S, src = q.img, h = q.h, w = q.w, x0 = q.cx - w / 2, sw = src.naturalWidth || src.width, sh = src.naturalHeight || src.height, v = h - sink; if (v < 6 || alpha <= .01) return;
      const D = Math.min(v, h * .66), step = S.q > 1 ? 4 : S.q ? 3 : 2, k = sh / h, near = rings.filter(r => t - r.t < 4);
      for (let d = 0; d < D; d += step) {
        const f = d / D, a = alpha * .82 * (1 - f ** 1.25), sm = Math.min(1, d / (h * .5)), y = wl + d;
        let dx = (1.1 + 8 * sm) * Math.sin(d * .085 + t * 1.5 + ph) + (.5 + 3.2 * sm) * Math.sin(d * .23 - t * 2.1 + ph * 1.7);
        for (const r of near) { const e = Math.exp(-(t - r.t) * .8), rr = (t - r.t) * 80, yy = Math.abs(y - r.y) / .3, ww = Math.exp(-(((yy - rr) / 16) ** 2)); if (ww > .02) dx += ww * e * 5 * Math.sign(x0 + w / 2 - r.x || 1); }
        ctx.globalAlpha = a; ctx.drawImage(src, 0, Math.max(0, (v - d - step) * k), sw, Math.max(1, step * k), x0 + dx, y, w, step + .7);
      }
      // цвет воды ложится поверх отражения, чем глубже, тем гуще
      ctx.globalAlpha = .32; ctx.fillStyle = tint; ctx.fillRect(x0 - 30, wl, w + 60, D + 2); ctx.globalAlpha = 1;
    }
    function frame(P, t) {
      const { W, H, wl } = S; ctx.clearRect(0, wl - 2, W, H - wl + 4); if (S.q < 2) lines(t);
      const live = it.map((q, j) => rise(P - j));
      for (let j = 0; j <= N; j++) { const q = it[j], s = live[j]; if (s >= .995 || !q.img) continue; if (j && (!q.img.complete || !q.img.naturalWidth)) continue; reflect(q, s * (q.h + 24), t, j * 1.9, 1 - s * (j ? .6 : 0)); }
      // блики
      ctx.fillStyle = '#fffbe6'; for (const g of glints) { const a = Math.max(0, Math.sin(t * 1.3 + g.p)) ** 3 * (.1 + .4 * (1 - g.y)); if (a < .03) continue; ctx.globalAlpha = a; ctx.fillRect(g.x * W + Math.sin(t * .3 + g.p) * 10, wl + 3 + g.y * (H - wl) * .8, g.l * (.6 + g.y), 1.3); } ctx.globalAlpha = 1;
      // круги от капель
      for (let i = rings.length - 1; i >= 0; i--) { const r = rings[i], age = t - r.t; if (age > 4.2) { rings.splice(i, 1); continue; } const R = age * 80, al = Math.max(0, 1 - age / 4.2) * .5;
        for (let k = 0; k < 2; k++) { const RR = R - k * 14; if (RR <= 1) continue; ctx.beginPath(); ctx.ellipse(r.x, r.y, RR, RR * .3, 0, 0, TAU); ctx.strokeStyle = `rgba(235,255,250,${(al * (k ? .55 : 1)).toFixed(3)})`; ctx.lineWidth = 1.4 - k * .5; ctx.stroke(); } }
    }
    // картины и подписи двигает тот же расчёт, что и отражение: они не расходятся
    function place(P) {
      for (let j = 0; j <= N; j++) { const q = it[j], s = rise(P - j), hide = s >= .995; if (q.s === s && q.hid === hide) continue; q.s = s; q.hid = hide;
        if (q.cap) { const o = clamp(1 - s * 2.4); q.cap.style.opacity = o.toFixed(2); q.cap.style.visibility = o > .01 ? 'visible' : 'hidden'; q.cap.style.transform = `translateY(${(s * 26).toFixed(1)}px)`; }
        if (!q.el || !q.h) continue; q.el.style.visibility = hide ? 'hidden' : 'visible'; q.el.style.transform = hide ? '' : `translate3d(0,${(s * (q.h + 24)).toFixed(1)}px,0)`; }
    }
    function loop(now) {
      raf = 0; if (!on) return; const t = (now - t0) / 1000, P = clamp((scrollY - sec.offsetTop) / S.SP, 0, N + .5), moved = Math.abs(P - lastP) > 1e-4, due = now - lastDraw > (S.q > 1 ? 50 : 33);
      if (lastNow) { const d = Math.min(200, now - lastNow); fd = fd * .94 + d * .06; } lastNow = now;
      if (moved) { lastP = P; place(P); }
      if (moved || due) { const a = performance.now(); lastDraw = now; ctx.setTransform(S.r, 0, 0, S.r, 0, -S.wl * S.r);
        if (t > nextDrop) { nextDrop = t + 1.8 + Math.random() * 3; rings.push({ x: S.W * (.1 + Math.random() * .8), y: S.wl + (S.H - S.wl) * (.1 + Math.random() * .6), t }); if (rings.length > 8) rings.shift(); }
        loadTo(Math.round(P)); frame(P, t); const dt = performance.now() - a; cost = cost ? cost * .9 + dt * .1 : dt; }
      // слабая машина: кадры идут реже обычного, значит надо рисовать проще
      S.q = fd > 42 ? 2 : fd > 26 ? Math.max(S.q, 1) : fd < 19 && cost < 5 ? 0 : S.q;
      raf = requestAnimationFrame(loop);
    }
    const start = () => { if (on) return; on = true; lastNow = 0; measure(); raf || (raf = requestAnimationFrame(loop)); }, stop = () => { on = false; };
    seen(sec, v => v ? start() : stop(), '25% 0px'); document.addEventListener('visibilitychange', () => document.hidden ? stop() : (sec.getBoundingClientRect().bottom > 0 && sec.getBoundingClientRect().top < innerHeight * 1.25 && start()));
    addEventListener('resize', () => { if (on) measure(); });
    const drop = e => { const r = cv.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, now = (performance.now() - t0) / 1000; if (y < S.wl + 8 || now - lastRing < .16) return; lastRing = now; rings.push({ x, y, t: now }); if (rings.length > 8) rings.shift(); };
    pin.addEventListener('pointermove', drop); pin.addEventListener('pointerdown', drop);
    const fonts = () => { fontOk = true; if (on) measure(); }; document.fonts.load('italic 300 80px "Cormorant Garamond"', 'Вода').then(fonts, () => {}); document.fonts.ready.then(fonts);
    sec.classList.add('sea-on');
  }
}

// Комната: широкий мазок слева направо перекрашивает сразу всё: стену, кресло, подписи и картину
{
  const room = $('#room'), R = JSON.parse(room.dataset.room), bs = $$('#room-pick button'), fr = $$('.frame'); let ri = 0;
  const dress = i => { const r = R[i]; for (const k of ['wall', 'sofa', 'leg', 'ink']) room.style.setProperty('--' + k, r[k]); $('#room-say').textContent = r.say; fr.forEach((f, k) => f.classList.toggle('on', k === i)); room.dataset.ink = r.ink; room.dataset.bg = r.wall; bs.forEach((x, k) => x.setAttribute('aria-pressed', k === i)); repaintBar(); };
  $('#room-pick').onclick = async e => { const b = e.target.closest('button'), i = b ? +b.dataset.i : ri; if (i === ri) return; ri = i; const im = $('img', fr[i]); im.loading = 'eager'; try { await im.decode(); } catch {} if (i !== ri) return;
    if (!moving || !document.startViewTransition) return dress(i);
    const v = document.startViewTransition(() => dress(i)); v.ready.then(() => root.animate({ clipPath: ['polygon(0 0,0 0,-14% 100%,-14% 100%)', 'polygon(0 0,114% 0,100% 100%,0 100%)'] }, { duration: 620, easing: 'cubic-bezier(.5,0,.2,1)', pseudoElement: '::view-transition-new(root)' }), () => {}); };
}

// ---------- Окно картины ----------
const view = $('#view'), vi = $('#v-img'), vz = $('#v-zoom'); let list = [], vat = 0, zoomed = false, turn = 0;
const file = (w, px) => `img/p/${w.s}-${w.v.find(v => v >= px * .95) || w.w}.webp`;
// Резкий файл подменяет мягкий тихо: старый кадр остаётся поверх и растворяется, пустого места и скачка нет
async function sharpen(w, px, soft = true) {
  const u = file(w, px), t = turn; if (vi.getAttribute('src') === u) return; const i = new Image(); i.src = u; try { await i.decode(); } catch { return; } if (t !== turn) return;
  if (soft && moving && vi.complete && vi.getAttribute('src')) { const g = vi.cloneNode(); g.removeAttribute('id'); g.className = 'ghost'; g.style.cssText = `position:absolute;left:${vi.offsetLeft}px;top:${vi.offsetTop}px;width:${vi.offsetWidth}px;height:${vi.offsetHeight}px;transform:${vi.style.transform || 'none'};transform-origin:0 0;pointer-events:none;box-shadow:none`; vi.after(g); g.animate({ opacity: [1, 0] }, { duration: 320, easing: 'ease-out', fill: 'forwards' }).finished.then(() => g.remove(), () => g.remove()); }
  vi.src = u; vi.style.opacity = '';
}
// Приближение: картина плывёт к цели с лёгкой инерцией, а не прыгает за указателем
const Z = 2.6; let zs = 1, zx = 0, zy = 0, ts = 1, tx = 0, ty = 0, raf = 0, last = 0;
const paintZ = () => { vi.style.transform = zs === 1 && !zx && !zy ? '' : `translate(${zx.toFixed(2)}px,${zy.toFixed(2)}px) scale(${zs.toFixed(4)})`; };
function glide1(now) {
  raf = 0; const k = moving ? 1 - Math.exp(-Math.min(64, now - last) / 85) : 1; last = now;
  zs += (ts - zs) * k; zx += (tx - zx) * k; zy += (ty - zy) * k;
  if (Math.abs(ts - zs) < .002 && Math.abs(tx - zx) < .25 && Math.abs(ty - zy) < .25) { zs = ts; zx = tx; zy = ty; return paintZ(); }
  paintZ(); raf = requestAnimationFrame(glide1);
}
const kick = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(glide1); } };
function aim(e) { const r = $('.v-pic').getBoundingClientRect(), w = vi.offsetWidth, h = vi.offsetHeight, f = (v, a, b) => clamp((v - a) / b * 1.3 - .15); tx = -(Z - 1) * f(e.clientX, r.left, r.width) * w; ty = -(Z - 1) * f(e.clientY, r.top, r.height) * h; }
function near(z, e, now) {
  zoomed = z; view.classList.toggle('near', z); $('#v-zt').textContent = z ? 'Отойти' : 'Подойти ближе'; vz.setAttribute('aria-pressed', z);
  if (z) { ts = Z; if (e) aim(e); sharpen(W[list[vat]], 9999, false); } else { ts = 1; tx = ty = 0; }
  if (now) { zs = ts; zx = tx; zy = ty; cancelAnimationFrame(raf); raf = 0; paintZ(); } else kick();
}
// Цвета картины растекаются по фону окна: три мягких пятна, взятых прямо с неё
function tint() {
  if (!moving) return; const go = () => { try {
    const c = tint.c || (tint.c = document.createElement('canvas')), x = c.getContext('2d', { willReadFrequently: true }); c.width = c.height = 8; x.drawImage(vi, 0, 0, 8, 8); const d = x.getImageData(0, 0, 8, 8).data, px = [];
    for (let i = 0; i < d.length; i += 4) { const r = d[i], g = d[i + 1], b = d[i + 2], hi = Math.max(r, g, b), lo = Math.min(r, g, b); px.push({ c: [r, g, b], s: (hi - lo) / (hi + 1), l: (r + g + b) / 765 }); }
    const best = f => px.reduce((m, p) => f(p) > f(m) ? p : m), a = best(p => p.s * (.4 + p.l)), b = best(p => p.s * (1.2 - p.l) * (p.l < .5 ? 1 : .3)), l = best(p => p.l - .3 * p.s);
    [a, b, l].forEach((p, i) => view.style.setProperty('--p' + (i + 1), `rgb(${p.c.map(v => Math.round(v)).join()})`));
  } catch {} };
  vi.complete && vi.naturalWidth ? go() : vi.addEventListener('load', go, { once: true });
}
function show(i, thumb) {
  vat = (i + list.length) % list.length; turn++; const w = W[list[vat]]; near(false, 0, true); vi.style.transformOrigin = '0 0';
  view.style.setProperty('--k', w.k); view.style.setProperty('--a', w.a); vi.alt = w.d; vi.removeAttribute('src'); vi.decoding = 'sync'; if (thumb?.complete && thumb.currentSrc) vi.src = thumb.currentSrc; vi.style.opacity = vi.hasAttribute('src') ? '' : 0;
  $$('.ghost', view).forEach(g => g.remove());
  $('#v-t').textContent = w.t; $('#v-d').textContent = w.d; $('#v-h').textContent = w.h ? `Висит в зале «${w.h}»` : 'План всей галереи'; $('#v-z').textContent = w.z || ''; view.scrollTop = 0; tint();
}
const fit = () => sharpen(W[list[vat]], vi.clientWidth * Math.min(devicePixelRatio || 1, 2));
const away = (o, b) => ({ x: o.left + o.width / 2 - b.left - b.width / 2, y: o.top + o.height / 2 - b.top - b.height / 2, s: o.width / b.width });
// Открытие: цвет картины разливается из того места, где она висела, сама картина прилетает и садится, текст поднимается следом
function bloom(open, cx, cy) {
  const R = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy)) + 6, c = r => `circle(${r}px at ${cx}px ${cy}px)`, f = open ? [c(0), c(R)] : [c(R), c(0)];
  const mk = (el, o) => el.animate({ clipPath: f }, { fill: 'both', ...o });
  return open ? [mk($('#v-bloom2'), { duration: 560, easing: 'cubic-bezier(.3,.7,.2,1)' }), mk($('#v-bloom'), { duration: 620, delay: 90, easing: 'cubic-bezier(.3,.7,.2,1)' })]
    : [mk($('#v-bloom'), { duration: 360, easing: 'cubic-bezier(.55,0,.8,.5)' }), mk($('#v-bloom2'), { duration: 360, delay: 50, easing: 'cubic-bezier(.55,0,.8,.5)' })];
}
const lift = open => $$('.v-txt > *,.v-nav,#v-zoom').map((e, i) => e.animate(open ? [{ opacity: 0, transform: 'translateY(24px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 1 }, { opacity: 0 }], { duration: open ? 560 : 200, delay: open ? 300 + i * 60 : 0, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' }));
let from_ = null, shutting = false, want = 0;
function openWork(id, ids, thumb) {
  list = ids?.includes(id) ? ids : WORKS.map(w => w.id); const from = thumb?.getBoundingClientRect(); show(list.indexOf(id), thumb); from_ = thumb; view.showModal(); $('#v-t').focus({ preventScroll: true });
  const r = vi.getBoundingClientRect(), cx = from?.width ? from.left + from.width / 2 : innerWidth / 2, cy = from?.width ? from.top + from.height / 2 : innerHeight / 2;
  if (moving) {
    view.classList.add('fly'); const a = [...bloom(true, cx, cy), ...lift(true)];
    Promise.allSettled(a.map(x => x.finished)).then(() => a.forEach(x => x.cancel()));
    if (from?.width) { const o = away(from, r); vi.animate([{ transform: `translate(${o.x}px,${o.y}px) scale(${o.s}) rotate(-2.4deg)` }, { transform: 'none' }], { duration: 640, easing: 'cubic-bezier(.16,1,.3,1)' }).finished.then(fit, () => {}).then(() => view.classList.remove('fly')); }
    else { vi.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }); fit(); view.classList.remove('fly'); }
  } else fit();
}
const early = i => { const w = W[list[(i + list.length) % list.length]], im = new Image(); im.src = file(w, vi.clientWidth * Math.min(devicePixelRatio || 1, 2)); return im.decode().then(() => im, () => null); };
async function turnTo(d) {
  const i = vat + d, my = ++want, im = await early(i); if (my !== want || !view.open) return; show(i, im && { complete: true, currentSrc: im.src });
  from_ = $$(`section [data-work="${list[vat]}"] img`).find(e => { const r = e.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && !e.closest('.layer'); }) || null; fit(); early(vat + d);
  if (moving) vi.animate([{ opacity: 0, transform: `translateX(${d * 48}px) scale(.97)` }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
// закрываем тем же путём: картина возвращается на своё место в зале, цвет стягивается обратно
async function shut() {
  if (shutting) return; shutting = true; want++;
  if (zoomed) { near(false); if (moving) await new Promise(r => setTimeout(r, 240)); }
  const b = from_?.isConnected && from_.getBoundingClientRect(), r = vi.getBoundingClientRect(), on = b && b.width && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth;
  let a = []; if (moving) { view.classList.add('fly');
    a = [...bloom(false, on ? b.left + b.width / 2 : innerWidth / 2, on ? b.top + b.height / 2 : innerHeight / 2), ...lift(false)];
    if (on) { const o = away(b, r); a.push(vi.animate([{ transform: 'none' }, { transform: `translate(${o.x}px,${o.y}px) scale(${o.s}) rotate(1.4deg)` }], { duration: 380, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' })); }
    else a.push(vi.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94)' }], { duration: 240, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' })); }
  await Promise.allSettled(a.map(x => x.finished)); view.close(); a.forEach(x => x.cancel()); view.classList.remove('fly'); shutting = false;
}
view.addEventListener('cancel', e => { e.preventDefault(); shut(); });
$('#v-prev').onclick = () => turnTo(-1); $('#v-next').onclick = () => turnTo(1); $('#v-close').onclick = shut; vz.onclick = () => near(!zoomed);
vi.onclick = e => near(!zoomed, e); vi.addEventListener('pointermove', e => { if (zoomed) { aim(e); kick(); } });
view.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && e.target.tagName !== 'INPUT') turnTo(d); });

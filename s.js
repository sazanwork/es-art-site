// «Стихии». Прокрутка сама ведёт готовые слои (ViewTimeline), рисования по кадрам здесь нет.
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const root = document.documentElement, js = root.classList.contains('js'), calm = root.classList.contains('calm'), moving = js && !calm, W = Object.fromEntries(WORKS.map(w => [w.id, w]));
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const seen = (el, fn, rootMargin = '0px') => new IntersectionObserver(es => fn(es.at(-1).isIntersecting), { rootMargin }).observe(el);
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
  drive($('#fire'), () => [[$('.track'), [{ transform: 'translateX(0)' }, { transform: `translateX(${$('.pin', $('#fire')).clientWidth - $('.track').offsetWidth}px)` }]], [$('.cloth.back'), [{ transform: 'translateX(0)' }, { transform: `translateX(${$('.pin', $('#fire')).clientWidth - $('.cloth.back').offsetWidth}px)` }]]]);
  // на телефоне «Огонь» листается и пальцем вбок: движение по горизонтали прокручивает страницу
  { let x0, y0, side; const pin = $('.pin', $('#fire'));
    pin.addEventListener('touchstart', e => { x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; side = null; }, { passive: true });
    pin.addEventListener('touchmove', e => { const x = e.touches[0].clientX, y = e.touches[0].clientY; side ??= Math.abs(x - x0) > Math.abs(y - y0); if (side) { scrollBy({ top: (x0 - x) / 1.5, behavior: 'instant' }); x0 = x; } }, { passive: true }); }

  // Воздух: пролетаем сквозь картину. В ней раскрывается проём (арка моста, небо, ладони), за ним уже стоит следующая.
  // Ближняя картина растёт и проходит мимо, дальняя едва приближается. Проёмы вырезаны заранее, работает только сдвиг, масштаб и прозрачность
  if ($('#air .layer')) {
  const PAN = {}; // куда смотрит камера в начале и в конце картины (доли высоты)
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
      if (!l.mv) { const mv = document.createElement('div'); mv.className = 'mv'; mv.append(...l.childNodes); l.append(mv); l.mv = mv; window.LD?.prepare(mv); } // внутри слоя картина может плыть вверх и вниз, слой остаётся на месте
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
      if (T.length) out.push([l, key(T, 'transform')]); // в зале одна картина: ей некуда лететь
    });
    // подпись стоит в полную силу почти всё время, пока картина на экране: где бы ни остановился палец, текст не бледный
    signs.forEach((s, i) => { const O = []; if (i) O.push([i - .4, 0], [i - .3, 1]); O.push([i + .4, 1]); if (i < N - 1) O.push([i + .52, 0]); out.push([s, key(O, 'opacity')]); });
    requestAnimationFrame(reveal);
    return out;
  });
  // Картина зала «Воздух» загружается, когда впервые становится видна: первая вместе с залом, следующие, когда в предыдущей открывается проём.
  // Если человек уже полетел дальше, загрузка мягко заканчивается, чтобы не закрывать проём
  const reveal = () => {
    const r = air.getBoundingClientRect(); if (!window.LD || r.top > innerHeight * .96 || r.bottom < 0) return;
    const t = clamp((scrollY - air.offsetTop) / Math.max(1, air.offsetHeight - innerHeight)) * U; // не at(): он появляется только после этой функции
    layers.forEach((l, i) => {
      if (!l.mv) return;
      const from = i ? i - 1 + (calm ? .55 : .1) : -1, last = i === N - 1, gone = last ? Infinity : i + (calm ? .9 : .15);
      if (t >= from && t <= gone) LD.start($('img', l.mv), l.mv, $$('img', l.mv)); else if (t > gone) LD.finish(l.mv);
    });
  };
  let cur = -1, close = false;
  const mark = () => { const t = at() * U, i = clamp(Math.round(t), 0, N - 1); layers.forEach((l, k) => { const off = !calm && (t > k + .3 || t < k - .9); if (l.off !== off) { l.off = off; l.classList.toggle('open', off); } }); reveal(); if (i === cur) return; cur = i; signs.forEach((s, k) => s.classList.toggle('cur', k === i)); $('#fly span').textContent = i === N - 1 ? 'Дальше, к воде' : 'Лететь дальше'; if (close) load(i + 2); };
  const load = n => layers.slice(0, n + 1).forEach(l => {
    const ms = $$('img[data-src]', l); if (!ms.length) return; ms.forEach(m => { if (m.dataset.srcset) m.srcset = m.dataset.srcset; m.src = m.dataset.src; delete m.dataset.src; });
    if ($('.base', l)) Promise.all($$('.shell,.plug', l).map(m => m.decode())).then(() => l.classList.add('whole'), () => {});
  });
  seen(air, v => { if (v) { addEventListener('scroll', mark, { passive: true }); mark(); } else removeEventListener('scroll', mark); }); mark();
  seen(air, v => { close = v; if (v) { load(clamp(Math.round(at() * U), 0, N - 1) + 1); } }, '100% 0px'); // картины этого зала грузим, когда он уже рядом
  sky.onclick = () => openWork(HALLS.air[cur], HALLS.air);
  $('#fly').onclick = () => glide(cur === N - 1 ? $('#water').offsetTop : air.offsetTop + (cur + 1) / U * (air.offsetHeight - innerHeight), cur === N - 1 ? 900 : 2100);
  }

  // Стена «Земли» и блики «Воды» тяжёлые: просим их, когда до зала остаётся пара экранов
  for (const k of ['water', 'earth']) { const sec = $('#' + k), io = new IntersectionObserver(es => { if (es.at(-1).isIntersecting) { io.disconnect(); sec.classList.add('soon'); } }, { rootMargin: '250% 0px' }); io.observe(sec); }
  // Вода и Земля: свет на стене движется, только пока зал на экране
  for (const k of ['water', 'earth']) { const sec = $('#' + k); seen(sec, v => sec.classList.toggle(k + '-on', v), '10% 0px'); }
// Вода отзывается на движение: за курсором (пальцем) остаётся светлый след, который расходится и гаснет, а блики на стене на миг бегут быстрее, как будто воду повели рукой
if (moving) {
  const sec = $('#water'), lit = $('.lit', sec), c = document.createElement('canvas'), g = c.getContext('2d'), K = 3; c.className = 'wake'; c.setAttribute('aria-hidden', 'true'); lit.append(c);
  let pts = [], raf = 0, rate = 1, want = 1, last = null, W0 = 0, H0 = 0;
  const fit = () => { W0 = Math.ceil(lit.clientWidth / K); H0 = Math.ceil(lit.clientHeight / K); c.width = W0; c.height = H0; };
  const drift = () => lit.getAnimations({ subtree: true }).filter(a => a.animationName === 'lw-a');
  const frame = now => {
    raf = 0; g.clearRect(0, 0, W0, H0); pts = pts.filter(p => now - p.t < 2200);
    for (let i = 1; i < pts.length; i++) {
      const a = pts[i - 1], b = pts[i], age = (now - b.t) / 2200, e = 1 - age, w = 8 + 30 * age, ox = (b.y - a.y), oy = -(b.x - a.x), d = Math.hypot(ox, oy) || 1, nx = ox / d * w * .5, ny = oy / d * w * .5, ax = a.x / K, ay = a.y / K, bx = b.x / K, by = b.y / K;
      g.lineCap = 'round';
      for (const s of [-1, 1]) { g.lineWidth = w * .55; g.strokeStyle = `rgba(3,38,48,${.13 * e * e})`; g.beginPath(); g.moveTo(ax + nx * s, ay + ny * s); g.lineTo(bx + nx * s, by + ny * s); g.stroke(); }
      for (const [k, al] of [[1, .06], [.62, .09], [.3, .14]]) { g.lineWidth = w * k; g.strokeStyle = `rgba(214,248,242,${al * e * e})`; g.beginPath(); g.moveTo(ax, ay); g.lineTo(bx, by); g.stroke(); }
      g.lineWidth = Math.max(1, w * .08); g.strokeStyle = `rgba(255,255,255,${.5 * e * e * e})`; for (const s of [-.8, .8]) { g.beginPath(); g.moveTo(ax + nx * s, ay + ny * s); g.lineTo(bx + nx * s, by + ny * s); g.stroke(); }
    }
    rate += (want - rate) * .08; want += (1 - want) * .04; const an = drift(); if (an.length && Math.abs(rate - an[0].playbackRate) > .02) an.forEach(x => x.updatePlaybackRate(rate));
    if (pts.length || Math.abs(rate - 1) > .03) raf = requestAnimationFrame(frame); else { an.forEach(x => x.updatePlaybackRate(1)); rate = want = 1; }
  };
  const move = e => {
    if (!sec.classList.contains('water-on')) return; if (!W0) fit(); const r = lit.getBoundingClientRect(), now = performance.now();
    for (const q of e.getCoalescedEvents?.() || [e]) { const x = q.clientX - r.left, y = q.clientY - r.top; if (last) want = Math.min(7, want + Math.hypot(x - last.x, y - last.y) * .02); const p = { x, y, t: now }; if (!last || Math.hypot(x - last.x, y - last.y) > 7) { pts.push(p); last = p; } }
    if (pts.length > 160) pts.splice(0, pts.length - 160); if (!raf) raf = requestAnimationFrame(frame);
  };
  sec.addEventListener('pointermove', move, { passive: true }); sec.addEventListener('pointerleave', () => { last = null; }); addEventListener('resize', () => { W0 = 0; });
}

  // Подпись пишется один раз, когда до неё дошли
  const ps = $$('#sig path'), ls = ps.map(p => p.getTotalLength()), sum = ls.reduce((a, b) => a + b); if (moving) ps.forEach((p, i) => { p.style.strokeDasharray = ls[i]; p.style.strokeDashoffset = ls[i]; });
  const io = new IntersectionObserver(e => { if (!e.at(-1).isIntersecting) return; io.disconnect(); if (!moving) return; let t = 0;
    ps.forEach((p, i) => { const d = ls[i] / sum * 1700; p.animate([{ strokeDashoffset: ls[i] }, { strokeDashoffset: 0 }], { duration: d, delay: t, fill: 'both', easing: 'ease-in-out' }); t += d; }); }, { threshold: .45 }); io.observe($('#sig'));
} else $$('.layer img[data-src]').forEach(im => { const s = im.dataset.full || im.dataset.srcset; if (s) im.srcset = s; im.src = im.dataset.src; delete im.dataset.src; });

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

// Меню «Ещё» на телефоне закрывается после выбора, касания мимо и клавишей Escape
{
  const more = $('#more'); document.addEventListener('click', e => { if (more.open && !e.target.closest('#more summary')) more.open = false; });
  addEventListener('keydown', e => { if (e.key === 'Escape' && more.open) { more.open = false; $('summary', more).focus(); } });
}

// Панели браузера идут за залом. Safari берёт их цвет с фиксированных полосок у краёв экрана (смену фона страницы после загрузки он не замечает), остальные браузеры с theme-color
const edges = ['top', 'bot'].map(k => { const i = document.createElement('i'); i.className = 'edge ' + k; i.setAttribute('aria-hidden', 'true'); document.body.append(i); return i; });
const ground = c => {
  for (const e of [root, document.body, ...edges]) e.style.backgroundColor = c; $('meta[name=theme-color]').content = c;
  // Safari перечитывает цвет, только когда полоска появляется заново: прячем её на два кадра
  edges.forEach(e => e.hidden = true); requestAnimationFrame(() => requestAnimationFrame(() => edges.forEach(e => e.hidden = false)));
};

// Верхняя строка берёт цвета того, что под ней
{
  const bar = $('#bar'), marks = $$('[data-ink]'), GROUND = { plan: '#ffd45c', fire: '#ffa152', air: '#2b1826', water: '#0a3a45' }; let was = '', under = null, shade = 0;
  // Пока раздел стоит на месте, строка прозрачна. Когда его содержимое проезжает под ней, она получает цвет раздела
  const veil = () => { if (!under) return; const r = under.getBoundingClientRect(), H = innerHeight, gone = under.id === 'fire' || under.id === 'air' ? H - r.bottom : -r.top, v = under.classList.contains('panel') ? +clamp((scrollY - 4) / 40).toFixed(2) : under.dataset.bg ? 1 : +clamp((gone / H - .02) / .06).toFixed(2); if (v !== shade) bar.style.setProperty('--v', shade = v); if (innerWidth === wide) spot = [under, -r.top / Math.max(1, r.height - innerHeight)]; };
  // повернули телефон: остаёмся у той же картины
  let spot = null, wide = innerWidth;
  matchMedia('(orientation:portrait)').addEventListener('change', () => { const to = spot; setTimeout(() => { wide = innerWidth; if (!to) return; const [e, k] = to, i = $$('.panel').indexOf(e); scrollTo({ top: i < 0 ? e.offsetTop + k * Math.max(1, e.offsetHeight - innerHeight) : i * innerHeight, behavior: 'instant' }); }, 160); });
  addEventListener('resize', () => setTimeout(() => { wide = innerWidth; }, 400));
  addEventListener('scroll', () => requestAnimationFrame(veil), { passive: true });
  const paint = () => { const y = innerHeight * .0425, s = marks.findLast(m => { const r = m.getBoundingClientRect(); return r.top <= y && r.bottom > y; }); if (!s) return;
    const id = s.closest('section').id, now = id + s.dataset.ink + s.dataset.bg + s.dataset.g; if (now === was) return; was = now;
    bar.style.color = s.dataset.ink; const g = s.dataset.bg || s.dataset.g || GROUND[id]; bar.style.setProperty('--g', g); ground(g); under = s; veil(); $$('#halls a').forEach(a => a.hash === '#' + id ? a.setAttribute('aria-current', 'true') : a.removeAttribute('aria-current')); };
  // считаем только в миг, когда под строкой сменился раздел, и когда изменился размер окна
  const io = new IntersectionObserver(paint, { rootMargin: '-4% 0px -95.5% 0px' });
  new ResizeObserver(paint).observe($('.panel')); addEventListener('resize', paint); addEventListener('load', paint); addEventListener('scrollend', paint);
  marks.forEach(m => io.observe(m)); window.repaintBar = () => { was = ''; paint(); };
}

// Примерка: любая картина в одной из комнат, размеры настоящие (сантиметры). Если размер картины неизвестен, он выбирается вручную и подписан как условный.
{
  const room = $('#room'), RS = JSON.parse(room.dataset.rooms), fr = $('.fr', room), dim = $('.rm-dim', room), say = $('#rm-say'), pick = $('#rm-pick'), stage = $('.rm-room', room), CM = { none: 0, black: 2.2, wood: 3 };
  const st = { w: fr.dataset.work, room: 'living', size: 60, frame: 'none' }, known = w => { const m = /(\d+(?:\.\d)?)\s*[×x]\s*(\d+(?:\.\d)?)\s*см/.exec(w.z || ''); if (!m) return null; const [s, l] = [+m[1], +m[2]].sort((a, b) => a - b); return w.a >= 1 ? { h: s, w: l } : { h: l, w: s }; };
  const esc = t => String(t).replace(/[&<>"]/g, c => `&#${c.charCodeAt(0)};`);
  pick.innerHTML = WORKS.map(w => `<li><button type="button" data-w="${w.id}" aria-pressed="${w.id === st.w}" title="${esc(w.t)}"><img src="img/p/${w.s}-480.webp" alt="${esc(w.t)}" loading="lazy" decoding="async" style="aspect-ratio:${w.a}" width="${Math.round(64 * w.a)}" height="64"></button></li>`).join('');
  const put = () => {
    const w = W[st.w], r = RS.find(x => x.id === st.room), k = known(w); let pw, ph, est = false;
    if (k) { pw = k.w; ph = k.h; } else { est = true; if (w.a >= 1) { pw = st.size; ph = st.size / w.a; } else { ph = st.size; pw = st.size * w.a; } }
    const bd = CM[st.frame], [mode, gap, ref, cx] = r.hang, FLOOR = 270; let bottom = mode === 'centre' ? ref - ph / 2 : ref + gap; if (bottom + ph > 244) bottom = Math.max(ref + 6, 244 - ph);
    const fx = cx - pw / 2, fy = FLOOR - bottom - ph, S = (n, v) => room.style.setProperty(n, v);
    S('--fw', pw.toFixed(1)); S('--fh', ph.toFixed(1)); S('--fx', fx.toFixed(1)); S('--fy', fy.toFixed(1)); S('--bd', bd); fr.dataset.frame = st.frame;
    const px = Math.round(pw * stage.getBoundingClientRect().width / 400 * (devicePixelRatio || 1) * 1.2);
    fr.href = `kartina-${w.s}.html`; fr.dataset.work = w.id; fr.style.setProperty('--a', w.a); fr.style.setProperty('--k', w.k);
    const im = $('img', fr); im.alt = `Картина «${w.t}», Елена Сазанчук`; im.removeAttribute('sizes'); im.srcset = w.v.map(v => `img/p/${w.s}-${v}.webp ${v}w`).join(', '); im.sizes = `${px}px`; im.width = w.w; im.height = Math.round(w.w / w.a);
    const cmt = n => String(+n.toFixed(0));
    dim.textContent = (est ? '≈ ' : '') + `${cmt(ph)} × ${cmt(pw)} см`; 
    const centre = Math.round(bottom + ph / 2);
    say.innerHTML = `<b>«${esc(w.t)}»</b>. ${est ? `Размер условный: настоящий размер этой картины пока не указан, его можно выбрать выше.` : `Размер оригинала: ${cmt(ph)} × ${cmt(pw)} см.`} Центр картины на высоте ${centre} см от пола. ${esc(r.note)}`;
    $('#rm-sz').hidden = !est;
  };
  room.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !room.contains(b)) return;
    if (b.dataset.w) { st.w = b.dataset.w; $$('#rm-pick button').forEach(x => x.setAttribute('aria-pressed', x === b)); }
    else if (b.dataset.k) { const k = b.dataset.k; st[k] = k === 'size' ? +b.dataset.v : b.dataset.v; $$(`[data-k="${k}"]`, room).forEach(x => x.setAttribute('aria-pressed', x === b)); if (k === 'room') $$('.rm-s', room).forEach(s => s.classList.toggle('on', s.dataset.r === st.room)); }
    else return; e.preventDefault(); put();
  });
  put(); addEventListener('resize', () => put());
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
  view.style.setProperty('--k', w.k); view.style.setProperty('--a', w.a); ground(`color-mix(in srgb, ${w.k} 46%, #170b12)`); vi.alt = w.d; vi.removeAttribute('src'); vi.decoding = 'sync'; if (thumb?.complete && thumb.currentSrc) vi.src = thumb.currentSrc; vi.style.opacity = vi.hasAttribute('src') ? '' : 0;
  $$('.ghost', view).forEach(g => g.remove());
  $('#v-t').textContent = w.t; $('#v-d').textContent = w.d; $('#v-h').textContent = w.h ? `Висит в зале «${w.h}»` : 'План всей галереи'; $('#v-z').textContent = w.z || ''; view.scrollTop = 0; tint();
}
const fit = () => sharpen(W[list[vat]], vi.clientWidth * Math.min(devicePixelRatio || 1, 2));
const away = (o, b) => ({ x: o.left + o.width / 2 - b.left - b.width / 2, y: o.top + o.height / 2 - b.top - b.height / 2, s: o.width / b.width });
// Открытие: подходим к картине. Она сама вырастает из своего места в зале до полного размера и поднимается над стеной (тень растёт), фон окна проявляется без разлива и вспышек, текст появляется следом
function bloom(open) {
  const mk = (el, o, f) => el.animate({ opacity: f }, { fill: 'both', ...o });
  return open ? [mk($('#v-bloom'), { duration: 620, easing: 'cubic-bezier(.3,.6,.3,1)' }, [0, 1]), mk($('#v-air'), { duration: 900, delay: 200, easing: 'ease-out' }, [0, 1])]
    : [mk($('#v-bloom'), { duration: 420, easing: 'ease-in' }, [1, 0]), mk($('#v-air'), { duration: 300, easing: 'ease-in' }, [1, 0])];
}
const lift = open => $$('.v-txt > *,.v-nav,#v-zoom').map((e, i) => e.animate(open ? [{ opacity: 0, transform: 'translateY(12px)' }, { opacity: 1, transform: 'none' }] : [{ opacity: 1 }, { opacity: 0 }], { duration: open ? 600 : 200, delay: open ? 420 + i * 70 : 0, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'both' }));
let from_ = null, shutting = false, want = 0, next_ = null; // next_: куда история перешла, пока окно закрывалось
// У открытой картины есть свой адрес: ссылку можно отправить, а «Назад» на телефоне закрывает картину и оставляет в том же зале
let own = false; const home = document.title;
const address = (w, how) => { try { history[how]({ work: w.id, list }, '', `kartina-${w.s}.html`); document.title = `«${w.t}», Елена Сазанчук`; return true; } catch { return false; } };
addEventListener('popstate', e => { if (view.open) { own = false; if (shutting) next_ = W[e.state?.work] ? e.state : null; else shut(); } else if (W[e.state?.work]) { openWork(e.state.work, e.state.list, null, true); document.title = `«${W[e.state.work].t}», Елена Сазанчук`; } });
function openWork(id, ids, thumb, back) {
  list = ids?.includes(id) ? ids : WORKS.map(w => w.id); const from = thumb?.getBoundingClientRect(); show(list.indexOf(id), thumb); from_ = thumb; view.showModal(); $('#v-t').focus({ preventScroll: true }); own = back || address(W[id], 'pushState');
  const r = vi.getBoundingClientRect();
  if (moving) {
    view.classList.add('fly'); const a = [...bloom(true), ...lift(true)];
    Promise.allSettled(a.map(x => x.finished)).then(() => a.forEach(x => x.cancel()));
    if (from?.width) { const o = away(from, r); vi.animate([{ transform: `translate(${o.x}px,${o.y}px) scale(${o.s})`, boxShadow: '0 1px 3px #0002' }, { transform: 'none', boxShadow: getComputedStyle(vi).boxShadow }], { duration: 820, easing: 'cubic-bezier(.22,1,.36,1)' }).finished.then(fit, () => {}).then(() => view.classList.remove('fly')); }
    else { vi.animate([{ opacity: 0, transform: 'scale(.94)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }); fit(); view.classList.remove('fly'); }
  } else fit();
}
const early = i => { const w = W[list[(i + list.length) % list.length]], im = new Image(); im.src = file(w, vi.clientWidth * Math.min(devicePixelRatio || 1, 2)); return im.decode().then(() => im, () => null); };
async function turnTo(d) {
  const i = vat + d, my = ++want, im = await early(i); if (my !== want || !view.open) return; show(i, im && { complete: true, currentSrc: im.src }); if (own) address(W[list[vat]], 'replaceState');
  from_ = $$(`section [data-work="${list[vat]}"] img`).find(e => { const r = e.getBoundingClientRect(); return r.width && r.bottom > 0 && r.top < innerHeight && r.right > 0 && r.left < innerWidth && !e.closest('.layer'); }) || null; fit(); early(vat + d);
  if (moving) vi.animate([{ opacity: 0, transform: `translateX(${d * 48}px) scale(.97)` }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
}
// закрываем тем же путём: картина возвращается на своё место в зале, цвет стягивается обратно
async function shut() {
  if (shutting) return; shutting = true; want++; document.title = home; if (own) { own = false; history.back(); }
  if (zoomed) { near(false); if (moving) await new Promise(r => setTimeout(r, 240)); }
  const b = from_?.isConnected && from_.getBoundingClientRect(), r = vi.getBoundingClientRect(), on = b && b.width && b.bottom > 0 && b.top < innerHeight && b.right > 0 && b.left < innerWidth;
  let a = []; if (moving) { view.classList.add('fly');
    a = [...bloom(false), ...lift(false)];
    if (on) { const o = away(b, r); a.push(vi.animate([{ transform: 'none' }, { transform: `translate(${o.x}px,${o.y}px) scale(${o.s})` }], { duration: 520, easing: 'cubic-bezier(.5,0,.2,1)', fill: 'forwards' })); }
    else a.push(vi.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: 'scale(.94)' }], { duration: 240, easing: 'cubic-bezier(.4,0,.2,1)', fill: 'forwards' })); }
  await Promise.allSettled(a.map(x => x.finished)); view.close(); a.forEach(x => x.cancel()); view.classList.remove('fly'); shutting = false; window.repaintBar();
  if (next_) { const to = next_; next_ = null; openWork(to.work, to.list, null, true); document.title = `«${W[to.work].t}», Елена Сазанчук`; }
}
view.addEventListener('cancel', e => { e.preventDefault(); shut(); });
$('#v-prev').onclick = () => turnTo(-1); $('#v-next').onclick = () => turnTo(1); $('#v-close').onclick = shut; vz.onclick = () => near(!zoomed);
vi.onclick = e => near(!zoomed, e); vi.addEventListener('pointermove', e => { if (zoomed) { aim(e); kick(); } });
view.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && e.target.tagName !== 'INPUT') turnTo(d); });

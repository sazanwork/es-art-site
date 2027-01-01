// Страница картины: «Подойти ближе» и стрелки на клавиатуре. Без скрипта та же кнопка просто открывает большой файл.
(() => {
  const pic = document.querySelector('main figure'), im = pic.querySelector('img'), btn = document.querySelector('.closer'), Z = 2.6;
  const calm = document.documentElement.classList.contains('calm'), clamp = v => Math.min(1, Math.max(0, v));
  let near = false, at = [.5, .5];
  // Точка картины под указателем остаётся под ним, поэтому край картины не показывает фон
  const place = () => { im.style.transform = near ? `translate(${-(Z - 1) * at[0] * im.offsetWidth}px,${-(Z - 1) * at[1] * im.offsetHeight}px) scale(${Z})` : ''; };
  const aim = e => { const r = pic.getBoundingClientRect(), l = r.left + im.offsetLeft, t = r.top + im.offsetTop; at = [clamp((e.clientX - l) / im.offsetWidth * 1.3 - .15), clamp((e.clientY - t) / im.offsetHeight * 1.3 - .15)]; };
  // Большой файл подменяет обычный, только когда уже пришёл: пустого места нет
  const sharp = async () => { const big = new Image(); big.src = btn.href; try { await big.decode(); } catch { return; } im.removeAttribute('srcset'); im.src = big.src; };
  const turn = e => {
    if (pic.classList.contains('wait')) return; // картина ещё проявляется
    near = !near; if (near) { at = [.5, .5]; if (e.currentTarget === im) aim(e); sharp(); }
    pic.classList.toggle('near', near); btn.textContent = near ? 'Отойти' : 'Подойти ближе'; btn.setAttribute('aria-pressed', near); place();
  };
  if (calm) im.style.transition = 'none';
  btn.setAttribute('role', 'button'); btn.setAttribute('aria-pressed', 'false'); im.classList.add('can');
  btn.addEventListener('click', e => { if (e.ctrlKey || e.metaKey || e.shiftKey) return; e.preventDefault(); turn(e); });
  btn.addEventListener('keydown', e => { if (e.key === ' ') { e.preventDefault(); turn(e); } });
  im.addEventListener('click', turn);
  // Мышь ведёт взгляд сама, палец тянет картину за собой
  let last = null;
  im.addEventListener('pointerdown', e => { last = e.pointerType === 'mouse' ? null : [e.clientX, e.clientY]; });
  im.addEventListener('pointermove', e => {
    if (!near) return;
    if (e.pointerType === 'mouse') aim(e);
    else if (last) { at = [clamp(at[0] - (e.clientX - last[0]) / ((Z - 1) * im.offsetWidth)), clamp(at[1] - (e.clientY - last[1]) / ((Z - 1) * im.offsetHeight))]; last = [e.clientX, e.clientY]; }
    place();
  });
  addEventListener('resize', place);
  addEventListener('keydown', e => {
    if (e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
    if (e.key === 'Escape' && near) return btn.click();
    const to = { ArrowLeft: 'prev', ArrowRight: 'next' }[e.key]; if (to && !near) document.querySelector(`.turn [rel=${to}]`)?.click();
  });
})();

/* GYM FOREVER — utilidades de interfaz compartidas (socios y admin) */
(() => {
  try { if (new URLSearchParams(location.search).get('motion') === '1' || localStorage.getItem('gf_motion') === '1') document.documentElement.classList.add('force-motion'); } catch (e) {}
  const { esc } = GF;
  // El logo de arriba alterna Forever Gym y Forever Dance
  setInterval(() => document.querySelectorAll('.logoswap').forEach(l => l.classList.toggle('is-b')), 4500);
  const UI = {
    $: (s, c = document) => c.querySelector(s),
    $$: (s, c = document) => [...c.querySelectorAll(s)],
    initials: n => String(n || '?').trim().split(/\s+/).slice(0, 2).map(w => w[0]).join('').toUpperCase(),
    thumb: (e) => e && e.imagen_url
      ? `<img class="thumb" src="${esc(e.imagen_url)}" alt="${esc(e.nombre)}" loading="lazy" />`
      : `<div class="noimg">${esc(e ? e.nombre : 'Sin imagen')}</div>`,
    sets: (it) => {
      const f = [['series', 'Series'], ['reps', 'Repeticiones'], ['tiempo', 'Tiempo'], ['descanso', 'Descanso']].filter(([k]) => it && String(it[k] ?? '').trim());
      return f.length ? `<div class="sets">${f.map(([k, l]) => `<span class="set"><small>${l}</small><b>${esc(it[k])}</b></span>`).join('')}</div>` : '';
    },
    badge: (st) => `<span class="badge badge--${st.key}">${esc(st.label)}</span>`,
    areaTag: a => `<span class="tag ${a === 'danza' ? 'tag--danza' : ''}">${esc(GF.AREAS[a] || a)}</span>`,
    toast(msg) {
      let t = document.querySelector('.toast');
      if (!t) { t = document.createElement('div'); t.className = 'toast'; document.body.appendChild(t); }
      t.textContent = msg; t.classList.add('is-on');
      clearTimeout(t._h); t._h = setTimeout(() => t.classList.remove('is-on'), 2600);
    },
    waIcon: '<svg viewBox="0 0 32 32"><path d="M16 3a13 13 0 0 0-11.2 19.6L3 29l6.6-1.7A13 13 0 1 0 16 3Zm5.8 15.7c-.3-.2-1.9-.9-2.2-1-.3-.1-.5-.2-.7.2l-1 1.2c-.2.2-.4.2-.7.1a8.7 8.7 0 0 1-4.3-3.8c-.3-.6.3-.5.9-1.7.1-.2 0-.4 0-.5l-1-2.4c-.3-.6-.5-.5-.7-.5h-.6c-.2 0-.6.1-.9.4-.3.3-1.2 1.1-1.2 2.8s1.2 3.2 1.4 3.5c.2.2 2.4 3.7 5.8 5.1 2.2.9 3 1 4.1.8.7-.1 1.9-.8 2.2-1.5.3-.8.3-1.4.2-1.5-.1-.1-.3-.2-.6-.3Z"/></svg>',
    logo: `<a href="index.html" class="nav__logo" aria-label="Forever Gym y Forever Dance, inicio"><span class="logoswap" aria-hidden="true"><img src="img/logo-sm.webp" alt="" class="logoswap__a" width="240" height="111" /><img src="img/logo-dance-sm.webp" alt="" class="logoswap__b" width="200" height="194" /></span></a>`,
    demoBar() {
      if (GF.mode !== 'demo') return '';
      return `<div class="demo-bar">Modo demostración: los datos se guardan solo en este navegador. <button type="button" data-reset-demo>Reiniciar datos de ejemplo</button>${GF.cfg.supabaseUrl ? ' · <a href="?demo=0">Salir del modo demo</a>' : ''}</div>`;
    },
    bindDemoReset() {
      document.addEventListener('click', e => { if (e.target.closest('[data-reset-demo]') && confirm('¿Borrar los cambios y volver a los datos de ejemplo?')) GF.resetDemo(); });
    },
    dialog(id, cls = '') {
      let d = document.getElementById(id);
      if (!d) { d = document.createElement('dialog'); d.id = id; d.className = 'dlg ' + cls; document.body.appendChild(d); }
      // d.guard (opcional): evita cerrar sin querer una ventana con datos que no se pueden volver a ver
      d.addEventListener('click', e => {
        const x = e.target.closest('[data-close]');
        if (d.guard ? x && d.guard() : x || e.target === d) d.close();
      });
      d.addEventListener('cancel', e => { if (d.guard && !d.guard()) e.preventDefault(); });
      d.addEventListener('close', () => { d.guard = null; });
      return d;
    },
    weekLabel(mondayIso) {
      const m = GF.D.parse(mondayIso), s = GF.D.add(m, 6);
      const same = m.getMonth() === s.getMonth();
      return `${m.getDate()}${same ? '' : ' ' + GF.D.fmt(m, { month: 'short' })} – ${s.getDate()} ${GF.D.fmt(s, { month: 'short' })}`;
    },
  };
  window.UI = UI;
})();

/* =========================================================
   GYM FOREVER — Panel de administración (admin.html)
   Todo manual: activar/renovar socios, armar la semana de cada
   socio, biblioteca de ejercicios, rutinas y planes.
   ========================================================= */
(() => {
  const { esc, D, DIAS, COMIDAS, AREAS, estadoDe, waLink, pageUrl } = GF;
  const { $, $$, thumb, toast } = UI;
  const app = $('#app');
  UI.bindDemoReset();

  let me = null;
  let data = { socios: [], planes: [], ejercicios: [], rutinas: [] };
  const st = { tab: 'socios', filtro: 'todos', area: 'todas', q: '', exArea: 'todos', exQ: '' };
  const planById = id => data.planes.find(p => p.id === id);
  // Cada socio solo puede tener planes de su área (si un área no tiene planes, se muestran todos)
  const planesDe = area => { const l = data.planes.filter(p => p.area === area); return l.length ? l : data.planes; };
  const planOpts = (area, sel) => planesDe(area).map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${esc(p.nombre)} — ${p.dias} días — S/ ${esc(p.precio)}</option>`).join('');
  const planAjeno = s => { const p = planById(s.plan_id); return !!p && p.area !== s.area; };
  const exById = id => data.ejercicios.find(e => e.id === id);
  const rutById = id => data.rutinas.find(r => r.id === id);
  const fmtD = d => d ? D.fmt(d, { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

  /* ---------- Arranque ---------- */
  async function boot() {
    const s = await GF.auth.session().catch(() => null);
    if (!s || !s.profile || s.profile.rol !== 'admin') {
      app.innerHTML = `${UI.demoBar()}<header class="app-top">${UI.logo}</header>
        <main class="wrap"><div class="locked"><strong>Acceso solo para administradores</strong>
        <p class="muted">Ingresa con la cuenta del administrador.</p><p style="margin-top:16px"><a class="b" href="cuenta.html">Ir a ingresar</a></p></div></main>`;
      return;
    }
    me = s.profile;
    await reload();
    render();
  }
  async function reload() {
    const [socios, planes, ejercicios, rutinas] = await Promise.all([GF.socios.list(), GF.catalog.planes(), GF.catalog.ejercicios(), GF.catalog.rutinas()]);
    data = { socios, planes, ejercicios, rutinas };
  }

  function render() {
    const tabs = [['socios', 'Socios', data.socios.filter(s => estadoDe(s).key === 'pendiente').length], ['ejercicios', 'Ejercicios'], ['rutinas', 'Rutinas'], ['planes', 'Planes'], ['web', 'Fotos de la web']];
    app.innerHTML = `
      ${UI.demoBar()}
      <header class="app-top">${UI.logo}
        <div class="app-top__right">
          <a href="index.html" class="hide-sm">Ver la web</a>
          <span class="app-top__user"><span class="avatar">${esc(UI.initials(me.nombre))}</span><span class="hide-sm">Admin</span></span>
          <button class="b b--ghost b--sm" id="logout">Salir</button>
        </div>
      </header>
      <main class="wrap">
        <h1 class="app-title">Panel <em>de administración</em></h1>
        <p class="app-sub">${esc(D.fmtLong(new Date()))}</p>
        <div class="tabs">${tabs.map(([k, l, c]) => `<button data-tab="${k}" class="${st.tab === k ? 'is-on' : ''}">${l}${c ? `<span class="count">${c}</span>` : ''}</button>`).join('')}</div>
        <section id="view"></section>
      </main>`;
    $('#logout').onclick = async () => { await GF.auth.signOut(); location.href = 'cuenta.html'; };
    $$('[data-tab]').forEach(b => b.onclick = () => { st.tab = b.dataset.tab; render(); });
    ({ socios: viewSocios, ejercicios: viewEjercicios, rutinas: viewRutinas, planes: viewPlanes, web: viewWeb })[st.tab]();
  }

  /* =========================================================
     SOCIOS
     ========================================================= */
  const waMsg = (s) => {
    const e = estadoDe(s), p = planById(s.plan_id), n = s.nombre.split(' ')[0];
    const venc = s.fecha_vencimiento ? D.fmt(s.fecha_vencimiento, { day: 'numeric', month: 'long' }) : '';
    if (e.key === 'pendiente') return `Hola ${n}, recibimos tu registro en Forever 💪. Para activar tu plan puedes pagar en recepción o por Yape/Plin y enviarnos el comprobante por aquí.`;
    if (e.key === 'por_vencer') return `Hola ${n}, te recordamos que tu plan ${p ? p.nombre : ''} vence ${e.dias === 0 ? 'hoy' : 'el ' + venc}. ¿Lo renovamos para que no pierdas tu ritmo? 💪`;
    if (e.key === 'vencido') return `Hola ${n}, tu plan ${p ? p.nombre : ''} venció el ${venc}. Cuando quieras lo renovamos y seguimos entrenando 💪`;
    return `Hola ${n}, ya puedes ver tu rutina y alimentación de la semana en tu cuenta: ${pageUrl('cuenta.html')}`;
  };

  function viewSocios() {
    const v = $('#view');
    const withSt = data.socios.map(s => ({ s, e: estadoDe(s) }));
    const count = k => withSt.filter(x => k === 'todos' || x.e.key === k).length;
    const cards = [['todos', 'Socios', ''], ['pendiente', 'Por activar', 'pend'], ['activo', 'Activos', ''], ['por_vencer', 'Vencen pronto', 'warn'], ['vencido', 'Vencidos', 'bad']];
    const q = st.q.toLowerCase();
    const list = withSt.filter(({ s, e }) =>
      (st.filtro === 'todos' || e.key === st.filtro) &&
      (st.area === 'todas' || s.area === st.area) &&
      (!q || s.nombre.toLowerCase().includes(q) || String(s.telefono).includes(q) || (s.email || '').toLowerCase().includes(q)))
      .sort((a, b) => {
        const order = { pendiente: 0, por_vencer: 1, vencido: 2, activo: 3, suspendido: 4 };
        return order[a.e.key] - order[b.e.key] || (a.e.dias ?? 0) - (b.e.dias ?? 0);
      });

    v.innerHTML = `
      <div class="stats">${cards.map(([k, l, c]) => `<button class="stat-card ${c ? 'stat-card--' + c : ''} ${st.filtro === k ? 'is-on' : ''}" data-f="${k}"><b>${count(k)}</b><span>${l}</span></button>`).join('')}</div>
      <div class="toolbar">
        <div class="chips">${[['todas', 'Todas las áreas'], ['gym', 'Forever Gym'], ['danza', 'Forever Dance'], ['ambos', 'Gym + Dance']].map(([k, l]) => `<button class="chip ${st.area === k ? 'is-on' : ''}" data-a="${k}">${l}</button>`).join('')}</div>
        <div class="toolbar__right">
          <input class="input search" id="q" placeholder="Buscar nombre, celular o correo…" value="${esc(st.q)}" />
          <button class="b b--ghost" id="csv">Descargar Excel (CSV)</button>
          <button class="b" id="nuevoSocio">+ Nuevo socio</button>
        </div>
      </div>
      ${list.length ? `<div class="table-wrap"><table class="t">
        <thead><tr><th>Socio</th><th>Área</th><th>Plan</th><th>Vence</th><th>Estado</th><th style="text-align:right">Acciones</th></tr></thead>
        <tbody>${list.map(({ s, e }) => {
          const p = planById(s.plan_id);
          const canWeek = ['activo', 'por_vencer', 'vencido'].includes(e.key);
          return `<tr>
            <td><div class="who"><span class="avatar">${esc(UI.initials(s.nombre))}</span><div>${esc(s.nombre)}<small>${esc(s.telefono || '')}${s.email && !GF.isPhoneEmail(s.email) ? ' · ' + esc(s.email) : ''}</small></div></div></td>
            <td>${UI.areaTag(s.area)}</td>
            <td>${esc(p ? p.nombre : '—')}${planAjeno(s) ? '<br/><small class="plan-mal">⚠ No es de su área. Corrígelo en ✎</small>' : ''}</td>
            <td>${fmtD(s.fecha_vencimiento)}${e.dias != null ? `<br/><small class="muted">${e.dias < 0 ? `hace ${-e.dias} d` : e.dias === 0 ? 'hoy' : `en ${e.dias} d`}</small>` : ''}</td>
            <td>${UI.badge(e)}</td>
            <td><div class="acts">
              <button class="b b--sm" data-plan="${s.id}">${e.key === 'pendiente' ? 'Activar' : 'Renovar'}</button>
              ${canWeek ? `<button class="b b--ghost b--sm" data-week="${s.id}">Ejercicios y comida</button>` : ''}
              <a class="b b--wa b--sm b--icon" title="Escribirle por WhatsApp (no incluye la contraseña)" target="_blank" rel="noopener" href="${waLink(s.telefono, waMsg(s))}">${UI.waIcon}</a>
              <button class="b b--ghost b--sm" title="Ver su contraseña y enviársela" data-clave="${s.id}">Contraseña</button>
              <button class="b b--ghost b--sm b--icon" title="Editar datos" data-edit="${s.id}">✎</button>
            </div></td></tr>`;
        }).join('')}</tbody></table></div>`
        : `<div class="empty"><strong>No hay socios con ese filtro</strong>Crea socios con el botón "+ Nuevo socio".</div>`}`;

    $$('[data-f]', v).forEach(b => b.onclick = () => { st.filtro = b.dataset.f; viewSocios(); });
    $$('[data-a]', v).forEach(b => b.onclick = () => { st.area = b.dataset.a; viewSocios(); });
    const q$ = $('#q', v); q$.oninput = () => { st.q = q$.value; const pos = q$.selectionStart; viewSocios(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); };
    $('#csv', v).onclick = exportCSV;
    $('#nuevoSocio', v).onclick = openNuevoSocio;
    $$('[data-plan]', v).forEach(b => b.onclick = () => openPlanDlg(b.dataset.plan));
    $$('[data-week]', v).forEach(b => b.onclick = () => openWeek(b.dataset.week));
    $$('[data-edit]', v).forEach(b => b.onclick = () => openEditSocio(b.dataset.edit));
    $$('[data-clave]', v).forEach(b => b.onclick = () => openClave(b.dataset.clave));
  }

  function exportCSV() {
    const rows = [['Nombre', 'Celular', 'Correo', 'Área', 'Plan', 'Inicio', 'Vencimiento', 'Estado', 'Pago', 'Registrado']];
    data.socios.forEach(s => rows.push([s.nombre, s.telefono, GF.isPhoneEmail(s.email) ? '' : s.email, AREAS[s.area], planById(s.plan_id)?.nombre || '', s.fecha_inicio || '', s.fecha_vencimiento || '', estadoDe(s).label, s.nota_pago || '', (s.created_at || '').slice(0, 10)]));
    const csv = '﻿' + rows.map(r => r.map(c => `"${String(c ?? '').replace(/"/g, '""')}"`).join(';')).join('\r\n');
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8' }));
    a.download = `socios-gym-forever-${D.iso(new Date())}.csv`; a.click();
  }

  /* ---------- Activar / renovar plan ---------- */
  const dlgPlan = UI.dialog('dlgPlan');
  function openPlanDlg(id) {
    const s = data.socios.find(x => x.id === id), e = estadoDe(s);
    const planes = planesDe(s.area);
    const def = planById(s.plan_id) && planes.includes(planById(s.plan_id)) ? s.plan_id : planes[0]?.id;
    // Renovación: si aún no venció, la nueva etapa empieza al día siguiente del vencimiento
    const inicio = (s.fecha_vencimiento && D.parse(s.fecha_vencimiento) >= D.today()) ? D.iso(D.add(D.parse(s.fecha_vencimiento), 1)) : D.iso(D.today());
    dlgPlan.innerHTML = `
      <form method="dialog" id="fPlan">
        <div class="dlg__head"><h3>${e.key === 'pendiente' ? 'Activar' : 'Renovar'} · ${esc(s.nombre)}</h3><button type="button" class="x" data-close>✕</button></div>
        <div class="dlg__body">
          <p class="small muted" style="margin-bottom:16px">${UI.areaTag(s.area)} &nbsp; Estado actual: ${UI.badge(e)} ${s.fecha_vencimiento ? '· vence ' + fmtD(s.fecha_vencimiento) : ''}</p>
          <label class="field"><span>Plan</span><select class="input" name="plan">${planOpts(s.area, def)}</select></label>
          <div class="row">
            <label class="field"><span>Fecha de inicio</span><input class="input" type="date" name="inicio" value="${inicio}" required /></label>
            <label class="field"><span>Vence el</span><input class="input" type="date" name="fin" required /></label>
          </div>
          <label class="field"><span>Pago (opcional)</span><input class="input" name="pago" placeholder="Ej. Yape S/ 129 – op. 123456" value="" /></label>
          <p class="small muted">El vencimiento se calcula solo con la duración del plan; puedes cambiarlo a mano si hace falta. Solo salen los planes de su área: para cambiarla usa ✎.</p>
        </div>
        <div class="dlg__foot"><button type="button" class="b b--ghost" data-close>Cancelar</button><button class="b" value="ok">${e.key === 'pendiente' ? 'Activar socio' : 'Guardar renovación'}</button></div>
      </form>`;
    const f = $('#fPlan');
    const calc = () => { const p = planById(f.plan.value); if (p && f.inicio.value) f.fin.value = D.iso(D.add(D.parse(f.inicio.value), p.dias - 1)); };
    f.plan.onchange = calc; f.inicio.onchange = calc; calc();
    f.onsubmit = async ev => {
      ev.preventDefault();
      if (!f.inicio.value || !f.fin.value) return;
      try {
        await GF.socios.update(id, { estado: 'activo', plan_id: f.plan.value, fecha_inicio: f.inicio.value, fecha_vencimiento: f.fin.value, nota_pago: f.pago.value || s.nota_pago || '' });
        dlgPlan.close(); await reload(); render(); toast(`${s.nombre.split(' ')[0]} activo hasta el ${fmtD(f.fin.value)}`);
      } catch (err) { alert(err.message); }
    };
    dlgPlan.showModal();
  }

  /* ---------- Nuevo socio (lo registra el entrenador) ---------- */
  const gen = () => { const a = new Uint32Array(1); crypto.getRandomValues(a); return String(a[0] % 1000000).padStart(6, '0'); };
  // Ventana final con el usuario y la contraseña: se envían por WhatsApp o se copian.
  // Se puede volver a abrir cuando haga falta con el botón "Contraseña" de la lista.
  function showDatos(dlg, { titulo, intro, tel, texto, clave, onOtra }) {
    dlg.innerHTML = `
      <div class="dlg__head"><h3>${esc(titulo)}</h3><button type="button" class="x" data-close>✕</button></div>
      <div class="dlg__body">
        <p>${intro}</p>
        <p class="clave">${esc(clave)}</p>
        <pre class="datos" id="datosTxt">${esc(texto)}</pre>
        <div class="datos__acts">
          <a class="b b--wa" target="_blank" rel="noopener" href="${waLink(tel, texto)}">${UI.waIcon} Enviar por WhatsApp</a>
          <button type="button" class="b b--ghost" data-copy>Copiar mensaje</button>
        </div>
        <p class="small muted" style="margin-top:14px">Si WhatsApp se abre sin el mensaje, pulsa “Copiar mensaje” y pégalo en el chat. Puedes volver a ver estos datos cuando quieras con el botón “Contraseña” de la lista.</p>
      </div>
      <div class="dlg__foot">${onOtra ? '<div class="left"><button type="button" class="b b--ghost" data-otra>Cambiar por otra</button></div>' : ''}<button type="button" class="b" data-close>Listo</button></div>`;
    if (onOtra) $('[data-otra]', dlg).onclick = onOtra;
    $('[data-copy]', dlg).onclick = async e => {
      const b = e.currentTarget;
      try { await navigator.clipboard.writeText(texto); b.textContent = 'Copiado ✓'; }
      catch (err) { getSelection().selectAllChildren($('#datosTxt', dlg)); b.textContent = 'Mantén pulsado el texto y copia'; }
    };
  }
  const dlgNuevo = UI.dialog('dlgNuevo');
  function openNuevoSocio() {
    const clave = gen();
    dlgNuevo.innerHTML = `
      <form method="dialog" id="fNuevo">
        <div class="dlg__head"><h3>Nuevo socio</h3><button type="button" class="x" data-close>✕</button></div>
        <div class="dlg__body">
          <div class="row">
            <label class="field"><span>Nombre completo</span><input class="input" name="nombre" required /></label>
            <label class="field"><span>Celular (WhatsApp)</span><input class="input" name="telefono" required inputmode="tel" placeholder="9XX XXX XXX" /></label>
          </div>
          <div class="row">
            <label class="field"><span>Área</span><select class="input" name="area">${Object.entries(AREAS).map(([k, l]) => `<option value="${k}">${l}</option>`).join('')}</select></label>
            <div class="field"><span>Contraseña (la genera el sistema)</span><div style="display:flex;gap:8px"><input class="input" name="password" value="${clave}" readonly style="letter-spacing:.2em;font-weight:600" /><button type="button" class="b b--ghost" id="nvGen" title="Generar otra">↻</button></div></div>
          </div>
          <label class="field"><span>Plan</span><select class="input" name="plan"><option value="">Sin plan todavía (queda pendiente)</option>${planOpts('gym')}</select></label>
          <div class="row" id="nvFechas" hidden>
            <label class="field"><span>Fecha de inicio</span><input class="input" type="date" name="inicio" value="${D.iso(D.today())}" /></label>
            <label class="field"><span>Vence el</span><input class="input" type="date" name="fin" /></label>
          </div>
          <label class="field" id="nvPago" hidden><span>Pago (opcional)</span><input class="input" name="pago" placeholder="Ej. Yape S/ 129 – op. 123456" /></label>
          <p class="small muted">El socio entrará con su celular y esta contraseña de 6 números. Al guardar podrás enviársela por WhatsApp.</p>
          <p class="msg" id="nvMsg"></p>
        </div>
        <div class="dlg__foot"><button type="button" class="b b--ghost" data-close>Cancelar</button><button class="b" id="nvOk">Crear socio</button></div>
      </form>`;
    const f = $('#fNuevo'), msg = $('#nvMsg');
    const calc = () => { const p = planById(f.plan.value); $('#nvFechas').hidden = $('#nvPago').hidden = !p; if (p && f.inicio.value) f.fin.value = D.iso(D.add(D.parse(f.inicio.value), p.dias - 1)); };
    f.plan.onchange = calc; f.inicio.onchange = calc;
    f.area.onchange = () => { f.plan.innerHTML = '<option value="">Sin plan todavía (queda pendiente)</option>' + planOpts(f.area.value); calc(); };
    $('#nvGen').onclick = () => { f.password.value = gen(); };
    let creado = null; // si la cuenta se creó pero falló el plan, al reintentar no se vuelve a crear
    f.onsubmit = async ev => {
      ev.preventDefault();
      const nombre = f.nombre.value.trim(), tel = GF.normPhone(f.telefono.value), pw = f.password.value.trim();
      const fail = m => { msg.className = 'msg msg--err'; msg.textContent = m; };
      if (!nombre) return fail('Escribe el nombre.');
      if (tel.length !== 9) return fail('Revisa el celular (9 dígitos).');
      if (!/^\d{6}$/.test(pw)) return fail('La contraseña debe ser de 6 números.');
      const p = planById(f.plan.value);
      if (p && (!f.inicio.value || !f.fin.value)) return fail('Completa las fechas del plan.');
      $('#nvOk').disabled = true; msg.className = 'msg'; msg.textContent = 'Creando…';
      try {
        if (!creado) {
          creado = await GF.socios.create({ nombre, telefono: tel, password: pw, area: f.area.value });
          f.telefono.readOnly = true; $('#nvGen').disabled = true;
        }
        const id = creado;
        await GF.socios.setPassword(id, pw); // la deja guardada para poder verla después
        if (p) await GF.socios.update(id, { estado: 'activo', plan_id: p.id, fecha_inicio: f.inicio.value, fecha_vencimiento: f.fin.value, nota_pago: f.pago.value || '' });
        await reload(); render();
        const texto = `Hola ${nombre.split(' ')[0]}, ya tienes tu cuenta en Forever 💪\n\nIngresa aquí: ${pageUrl('cuenta.html')}\nCelular: ${tel}\nContraseña: ${pw}\n\nAhí verás tu rutina y alimentación de cada semana.`;
        showDatos(dlgNuevo, { titulo: 'Socio creado', tel, texto, clave: pw,
          intro: `<strong>${esc(nombre)}</strong> ya tiene su cuenta${p ? ` y está activo hasta el ${fmtD(f.fin.value)}` : ' (pendiente de activar)'}. Envíale estos datos:` });
      } catch (err) { $('#nvOk').disabled = false; fail(err.message); }
    };
    dlgNuevo.showModal();
  }

  /* ---------- Contraseña del socio: verla y enviársela ----------
     Solo se cambia si el administrador lo pide. */
  const dlgClave = UI.dialog('dlgClave');
  async function openClave(id) {
    const s = data.socios.find(x => x.id === id);
    const conCelular = !s.email || GF.isPhoneEmail(s.email);
    const usuario = conCelular ? GF.normPhone(s.telefono) : s.email;
    const ver = (clave, titulo) => showDatos(dlgClave, {
      titulo, tel: s.telefono, clave, onOtra: () => cambiar(true),
      intro: `<strong>${esc(s.nombre)}</strong> entra con <b>${esc(usuario)}</b> y esta contraseña:`,
      texto: `Hola ${s.nombre.split(' ')[0]}, estos son tus datos para entrar a Forever 💪\n\nIngresa aquí: ${pageUrl('cuenta.html')}\n${conCelular ? 'Celular' : 'Correo'}: ${usuario}\nContraseña: ${clave}`,
    });
    const cambiar = (guardada) => {
      dlgClave.innerHTML = `
        <form method="dialog" id="fClave">
          <div class="dlg__head"><h3>Contraseña · ${esc(s.nombre)}</h3><button type="button" class="x" data-close>✕</button></div>
          <div class="dlg__body">
            <p>${guardada ? 'Se le pondrá esta contraseña y la anterior dejará de funcionar.' : 'La contraseña de este socio se creó antes de que el panel las guardara, así que no se puede mostrar. <b>Si la tienes en tu WhatsApp, escríbela aquí</b> y seguirá siendo la misma. Si no, deja la que aparece y se le pondrá esa.'}</p>
            <label class="field" style="margin-top:16px"><span>Contraseña (6 números)</span><input class="input" name="clave" value="${gen()}" inputmode="numeric" maxlength="6" autocomplete="off" style="letter-spacing:.2em;font-weight:600" /></label>
            <p class="msg" id="clMsg"></p>
          </div>
          <div class="dlg__foot"><button type="button" class="b b--ghost" data-close>Cancelar</button><button class="b" id="clOk">Guardar contraseña</button></div>
        </form>`;
      const f = $('#fClave');
      f.onsubmit = async ev => {
        ev.preventDefault();
        const msg = $('#clMsg'), clave = f.clave.value.trim();
        const fail = m => { msg.className = 'msg msg--err'; msg.textContent = m; };
        if (!/^\d{6}$/.test(clave)) return fail('La contraseña debe ser de 6 números.');
        $('#clOk').disabled = true; msg.className = 'msg'; msg.textContent = 'Guardando…';
        try { await GF.socios.setPassword(id, clave); ver(clave, 'Contraseña guardada'); }
        catch (err) { $('#clOk').disabled = false; fail(err.message); }
      };
    };
    try {
      const clave = await GF.socios.getPassword(id);
      if (clave) ver(clave, 'Contraseña'); else cambiar(false);
      dlgClave.showModal();
    } catch (err) { alert(err.message); }
  }

  /* ---------- Editar datos del socio ---------- */
  const dlgSocio = UI.dialog('dlgSocio');
  function openEditSocio(id) {
    const s = data.socios.find(x => x.id === id);
    dlgSocio.innerHTML = `
      <form method="dialog" id="fSocio">
        <div class="dlg__head"><h3>Datos del socio</h3><button type="button" class="x" data-close>✕</button></div>
        <div class="dlg__body">
          <div class="row">
            <label class="field"><span>Nombre</span><input class="input" name="nombre" value="${esc(s.nombre)}" required /></label>
            <label class="field"><span>Celular</span><input class="input" name="telefono" value="${esc(s.telefono || '')}" /></label>
          </div>
          <div class="row">
            <label class="field"><span>Correo</span><input class="input" value="${esc(s.email && !GF.isPhoneEmail(s.email) ? s.email : '— (entra con su celular)')}" disabled /></label>
            <label class="field"><span>Área</span><select class="input" name="area">${Object.entries(AREAS).map(([k, l]) => `<option value="${k}" ${s.area === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
          </div>
          <div class="row">
            <label class="field"><span>Estado</span><select class="input" name="estado">${[['pendiente', 'Pendiente'], ['activo', 'Activo'], ['suspendido', 'Suspendido']].map(([k, l]) => `<option value="${k}" ${s.estado === k ? 'selected' : ''}>${l}</option>`).join('')}</select></label>
            <label class="field"><span>Vencimiento</span><input class="input" type="date" name="fin" value="${s.fecha_vencimiento || ''}" /></label>
          </div>
          <label class="field"><span>Plan (cambiarlo aquí no mueve las fechas)</span><select class="input" name="plan"></select></label>
          <label class="field"><span>Nota de pago / observaciones</span><input class="input" name="pago" value="${esc(s.nota_pago || '')}" /></label>
          <p class="small muted">Registrado el ${fmtD((s.created_at || '').slice(0, 10))}.</p>
        </div>
        <div class="dlg__foot"><div class="left"><button type="button" class="b b--danger" id="delSocio">Eliminar socio</button></div><button type="button" class="b b--ghost" data-close>Cancelar</button><button class="b">Guardar</button></div>
      </form>`;
    const f = $('#fSocio');
    const llenar = () => {
      const area = f.area.value, act = planById(s.plan_id);
      const fuera = act && !planesDe(area).includes(act);
      f.plan.innerHTML = (act ? '' : '<option value="">Sin plan</option>')
        + (fuera ? `<option value="${act.id}">⚠ ${esc(act.nombre)} (no es de su área)</option>` : '') + planOpts(area, act?.id);
      // Si se cambia de área, se propone el plan de la nueva; si no, se deja el que tiene
      if (fuera && area !== s.area) f.plan.value = planesDe(area)[0].id;
    };
    f.area.onchange = llenar; llenar();
    f.onsubmit = async ev => {
      ev.preventDefault();
      try {
        // El celular es también el usuario con el que entra: se cambian juntos
        const tel = GF.normPhone(f.telefono.value);
        if (tel !== GF.normPhone(s.telefono)) {
          if (tel.length !== 9) throw new Error('Revisa el celular (9 dígitos).');
          await GF.socios.setPhone(id, tel);
        }
        await GF.socios.update(id, { nombre: f.nombre.value.trim(), area: f.area.value, plan_id: f.plan.value || null, estado: f.estado.value, fecha_vencimiento: f.fin.value || null, nota_pago: f.pago.value });
        dlgSocio.close(); await reload(); render(); toast('Datos guardados');
      } catch (err) { alert(err.message); }
    };
    $('#delSocio').onclick = async () => {
      if (!confirm(`¿Eliminar a ${s.nombre} y todas sus semanas? Esta acción no se puede deshacer.`)) return;
      try { await GF.socios.remove(id); dlgSocio.close(); await reload(); render(); toast('Socio eliminado'); } catch (err) { alert(err.message); }
    };
    dlgSocio.showModal();
  }

  /* ---------- Editor de la semana del socio ----------
     Cada día: título, ejercicios (sueltos o cargados desde una rutina),
     indicación del día y alimentación. */
  const dlgWeek = UI.dialog('dlgWeek', 'dlg--wide');
  let wk = null; // { socio, week, dirty, days, nota, isNew }
  async function openWeek(id, week) {
    const socio = data.socios.find(x => x.id === id);
    wk = { socio, week: week || D.iso(D.monday(new Date())), dirty: false };
    await renderWeek();
    if (!dlgWeek.open) dlgWeek.showModal();
  }
  const emptyMeals = () => Object.fromEntries(COMIDAS.map(([k]) => [k, '']));
  const normDay = d => {
    d = d || {};
    const e = GF.entrenoDia(d, data.rutinas);
    return {
      titulo: e ? e.titulo : (d.titulo || ''),
      items: e ? JSON.parse(JSON.stringify(e.items)) : [],
      nota: d.nota || '',
      comidas: { ...emptyMeals(), ...(d.comidas || {}) },
    };
  };
  const areasDe = socio => socio.area === 'ambos' ? ['gym', 'danza'] : [socio.area];

  async function renderWeek(fill) {
    const { socio, week } = wk;
    const sem = fill || await GF.semanas.get(socio.id, week);
    wk.isNew = !sem || !!fill;
    wk.nota = sem?.nota || '';
    wk.days = {}; for (let i = 1; i <= 7; i++) wk.days[i] = normDay(sem?.dias?.[i]);
    drawWeek();
  }

  function exOptions(socio, sel) {
    const pool = data.ejercicios.filter(e => areasDe(socio).includes(e.area) || e.id === sel);
    const groups = {}; pool.forEach(e => { const g = e.grupo || 'Otros'; (groups[g] = groups[g] || []).push(e); });
    return Object.keys(groups).sort((a, b) => a.localeCompare(b)).map(g =>
      `<optgroup label="${esc(g)}">${groups[g].map(e => `<option value="${e.id}" ${e.id === sel ? 'selected' : ''}>${esc(e.nombre)}</option>`).join('')}</optgroup>`).join('');
  }

  function dayItemsHtml(i) {
    const d = wk.days[i], socio = wk.socio;
    if (!d.items.length) return `<p class="small muted wk-rest">Sin ejercicios: el socio verá <b>día de descanso</b>.</p>`;
    return `<div class="wk-items">${d.items.map((it, j) => {
      const e = exById(it.ejercicio_id);
      return `<div class="wk-it" data-j="${j}">
        <div class="wk-it__img">${thumb(e)}</div>
        <label class="wk-f wk-f--ex"><span>${j + 1}. Ejercicio</span><select class="input" data-k="ejercicio_id">${exOptions(socio, it.ejercicio_id)}</select></label>
        <label class="wk-f"><span>Series</span><input class="input" data-k="series" value="${esc(it.series ?? '')}" placeholder="Ej. 4" inputmode="numeric" /></label>
        <label class="wk-f"><span>Repeticiones</span><input class="input" data-k="reps" value="${esc(it.reps ?? '')}" placeholder="Ej. 10–12" /></label>
        <label class="wk-f"><span>Tiempo</span><input class="input" data-k="tiempo" value="${esc(it.tiempo ?? '')}" placeholder="Ej. 30 s" /></label>
        <label class="wk-f"><span>Descanso</span><input class="input" data-k="descanso" value="${esc(it.descanso ?? '')}" placeholder="Ej. 60 s" /></label>
        <label class="wk-f wk-f--nota"><span>Nota (opcional)</span><input class="input" data-k="nota" value="${esc(it.nota ?? '')}" placeholder="Ej. Baja lento, sube con fuerza" /></label>
        <div class="acts" style="flex-wrap:nowrap"><button type="button" class="b b--ghost b--sm b--icon" data-mv="-1" title="Subir">↑</button><button type="button" class="b b--ghost b--sm b--icon" data-mv="1" title="Bajar">↓</button><button type="button" class="b b--danger b--sm b--icon" data-rm title="Quitar">✕</button></div>
      </div>`;
    }).join('')}</div>`;
  }

  function bindDay(i) {
    const box = $(`.wk-day[data-i="${i}"]`, dlgWeek), d = wk.days[i];
    const redraw = () => { $('.wk-day__list', box).innerHTML = dayItemsHtml(i); $('.wk-count', box).textContent = d.items.length ? `${d.items.length} ejercicio${d.items.length > 1 ? 's' : ''}` : 'Descanso'; bindDay(i); };
    $$('.wk-it', box).forEach(row => {
      const j = +row.dataset.j;
      $$('[data-k]', row).forEach(inp => inp.onchange = inp.oninput = () => {
        d.items[j][inp.dataset.k] = inp.value; wk.dirty = true;
        if (inp.dataset.k === 'ejercicio_id') $('.wk-it__img', row).innerHTML = thumb(exById(inp.value));
      });
      $$('[data-mv]', row).forEach(b => b.onclick = () => { const k = j + +b.dataset.mv; if (k < 0 || k >= d.items.length) return; [d.items[j], d.items[k]] = [d.items[k], d.items[j]]; wk.dirty = true; redraw(); });
      $('[data-rm]', row).onclick = () => { d.items.splice(j, 1); wk.dirty = true; redraw(); };
    });
    $('[data-add]', box).onclick = () => {
      const pool = data.ejercicios.filter(e => areasDe(wk.socio).includes(e.area));
      if (!pool.length) return toast('Primero sube ejercicios en la pestaña Ejercicios');
      const last = d.items[d.items.length - 1];
      d.items.push({ ejercicio_id: pool[0].id, series: last?.series || '3', reps: last?.reps || '10', tiempo: '', descanso: last?.descanso || '60 s', nota: '' });
      wk.dirty = true; redraw();
      const sels = $$('.wk-it select', box); sels[sels.length - 1]?.focus();
    };
    $('[data-load]', box).onchange = ev => {
      const r = rutById(ev.target.value); ev.target.value = '';
      if (!r) return;
      if (d.items.length && !confirm(`¿Reemplazar los ejercicios del ${DIAS[i - 1].toLowerCase()} por la rutina "${r.nombre}"?`)) return;
      d.items = JSON.parse(JSON.stringify(r.items || []));
      d.titulo = r.nombre; $(`[name="t${i}"]`, box).value = r.nombre;
      wk.dirty = true; redraw();
    };
    $('[data-clear]', box).onclick = () => { if (!d.items.length) return; if (!confirm('¿Quitar todos los ejercicios de este día?')) return; d.items = []; wk.dirty = true; redraw(); };
  }

  function drawWeek() {
    const { socio, week } = wk;
    const monday = D.parse(week);
    const rut = data.rutinas.filter(r => areasDe(socio).includes(r.area));
    dlgWeek.innerHTML = `
      <form method="dialog" id="fWeek">
        <div class="dlg__head">
          <h3>Semana de ${esc(socio.nombre.split(' ')[0])}</h3>
          <button type="button" class="b b--ghost b--sm" data-wn="-1" aria-label="Semana anterior">←</button>
          <span class="small" style="min-width:120px;text-align:center">${esc(UI.weekLabel(week))}${wk.isNew ? ' <span class="muted">(nueva)</span>' : ''}</span>
          <button type="button" class="b b--ghost b--sm" data-wn="1" aria-label="Semana siguiente">→</button>
          <button type="button" class="x" data-close>✕</button>
        </div>
        <div class="dlg__body">
          <p class="small muted" style="margin-bottom:14px">Para cada día agrega los ejercicios con <b>+ Ejercicio</b> y escribe sus <b>series, repeticiones, tiempo y descanso</b> (deja vacío lo que no uses: por ejemplo, la plancha lleva tiempo y no repeticiones). También puedes cargar una rutina guardada. Abajo de cada día está su alimentación.</p>
          <label class="field"><span>Nota para toda la semana (opcional)</span><textarea class="input" name="nota" rows="2" placeholder="Ej. Esta semana sube cargas en piernas. Duerme 8 horas.">${esc(wk.nota)}</textarea></label>
          ${[1, 2, 3, 4, 5, 6, 7].map(i => {
            const d = wk.days[i];
            const filled = COMIDAS.some(([k]) => d.comidas[k]);
            return `<div class="wk-day" data-i="${i}">
              <div class="wk-day__top">
                <div class="wk-day__name"><span class="wk-day__n">${i}</span>${DIAS[i - 1]}<small>${esc(D.fmt(D.add(monday, i - 1)))} · <span class="wk-count">${d.items.length ? `${d.items.length} ejercicio${d.items.length > 1 ? 's' : ''}` : 'Descanso'}</span></small></div>
                <label class="field" style="margin:0"><span>Título del día</span><input class="input" name="t${i}" value="${esc(d.titulo)}" placeholder="Ej. Pierna, Pecho y tríceps…" /></label>
                <label class="field" style="margin:0"><span>Cargar rutina guardada</span><select class="input" data-load><option value="">Elegir rutina…</option>${rut.map(r => `<option value="${r.id}">${esc(r.nombre)}</option>`).join('')}</select></label>
              </div>
              <div class="wk-day__list">${dayItemsHtml(i)}</div>
              <div class="wk-day__btns">
                <button type="button" class="b b--sm" data-add>+ Ejercicio</button>
                <button type="button" class="b b--ghost b--sm" data-clear>Dejar como descanso</button>
              </div>
              <label class="field" style="margin:10px 0 0"><span>Indicación del día</span><input class="input" name="n${i}" value="${esc(d.nota)}" placeholder="Opcional. Ej. Sube 2.5 kg en sentadilla" /></label>
              <details ${filled ? 'open' : ''}><summary>🍽 Alimentación del ${DIAS[i - 1].toLowerCase()} ${filled ? '· con recomendaciones' : ''}</summary>
                <div class="wk-meals">${COMIDAS.map(([k, l]) => `<label class="field" style="margin:0"><span>${l}</span><textarea class="input" name="c${i}_${k}" rows="2">${esc(d.comidas[k])}</textarea></label>`).join('')}</div>
              </details>
            </div>`;
          }).join('')}
        </div>
        <div class="dlg__foot">
          <div class="left">
            <button type="button" class="b b--ghost b--sm" id="copyPrev">Copiar semana anterior</button>
            <button type="button" class="b b--ghost b--sm" id="copyMeals">Usar comidas del lunes en toda la semana</button>
          </div>
          <button class="b b--ghost" value="save">Guardar</button>
          <button class="b b--wa" value="wa">${UI.waIcon} Guardar y avisar</button>
        </div>
      </form>`;

    const f = $('#fWeek');
    f.addEventListener('input', () => { wk.dirty = true; });
    for (let i = 1; i <= 7; i++) bindDay(i);
    const collect = () => {
      const dias = {};
      for (let i = 1; i <= 7; i++) {
        const d = wk.days[i];
        dias[i] = {
          titulo: f['t' + i].value.trim(),
          items: d.items.filter(it => exById(it.ejercicio_id)),
          nota: f['n' + i].value.trim(),
          comidas: Object.fromEntries(COMIDAS.map(([k]) => [k, f[`c${i}_${k}`].value.trim()])),
        };
      }
      return { dias, nota: f.nota.value.trim() };
    };
    $$('[data-wn]', dlgWeek).forEach(b => b.onclick = async () => {
      if (wk.dirty && !confirm('Hay cambios sin guardar en esta semana. ¿Cambiar de semana igualmente?')) return;
      wk.week = D.iso(D.add(monday, 7 * +b.dataset.wn)); wk.dirty = false; renderWeek();
    });
    $('#copyPrev').onclick = async () => {
      const prev = await GF.semanas.get(socio.id, D.iso(D.add(monday, -7)));
      if (!prev) return toast('No hay una semana anterior guardada');
      await renderWeek(prev); wk.dirty = true; toast('Copiada. Revisa y guarda.');
    };
    $('#copyMeals').onclick = () => {
      COMIDAS.forEach(([k]) => { const v = f[`c1_${k}`].value; for (let i = 2; i <= 7; i++) f[`c${i}_${k}`].value = v; });
      wk.dirty = true; toast('Comidas del lunes copiadas a toda la semana');
    };
    f.onsubmit = async ev => {
      ev.preventDefault();
      const mode = ev.submitter?.value;
      try {
        await GF.semanas.save(socio.id, week, collect());
        wk.dirty = false; toast('Semana guardada');
        if (mode === 'wa') {
          const n = socio.nombre.split(' ')[0];
          window.open(waLink(socio.telefono, `Hola ${n} 💪 ya tienes tu plan de la semana del ${UI.weekLabel(week)} (ejercicios y alimentación). Míralo aquí: ${pageUrl('cuenta.html')}`), '_blank', 'noopener');
        }
        renderWeek();
      } catch (err) { alert(err.message); }
    };
  }
  dlgWeek.addEventListener('cancel', e => { if (wk?.dirty && !confirm('Hay cambios sin guardar. ¿Cerrar igualmente?')) e.preventDefault(); });

  /* =========================================================
     EJERCICIOS
     ========================================================= */
  function viewEjercicios() {
    const v = $('#view'); const q = st.exQ.toLowerCase();
    const list = data.ejercicios.filter(e => (st.exArea === 'todos' || e.area === st.exArea) && (!q || e.nombre.toLowerCase().includes(q) || (e.grupo || '').toLowerCase().includes(q)));
    v.innerHTML = `
      <div class="toolbar">
        <div class="chips">${[['todos', 'Todos'], ['gym', 'Forever Gym'], ['danza', 'Forever Dance']].map(([k, l]) => `<button class="chip ${st.exArea === k ? 'is-on' : ''}" data-a="${k}">${l}</button>`).join('')}</div>
        <div class="toolbar__right"><input class="input search" id="q" placeholder="Buscar…" value="${esc(st.exQ)}" /><button class="b" id="newEx">+ Nuevo ejercicio</button></div>
      </div>
      <p class="small muted" style="margin-bottom:14px">Sube aquí la foto o GIF de cada ejercicio con su nombre. Todos los socios pueden ver esta biblioteca.</p>
      <div class="grid grid--4">${list.map(e => `
        <button class="ex-card" data-ex="${e.id}"><div class="ex-card__img">${thumb(e)}</div>
        <div class="ex-card__body"><h4>${esc(e.nombre)}</h4><span class="small muted">${esc(e.grupo || '')} · ${esc(AREAS[e.area] || '')}</span></div></button>`).join('') || '<div class="empty"><strong>No hay ejercicios</strong></div>'}</div>`;
    $$('[data-a]', v).forEach(b => b.onclick = () => { st.exArea = b.dataset.a; viewEjercicios(); });
    const q$ = $('#q', v); q$.oninput = () => { st.exQ = q$.value; const pos = q$.selectionStart; viewEjercicios(); const n = $('#q'); n.focus(); n.setSelectionRange(pos, pos); };
    $('#newEx').onclick = () => openEx(null);
    $$('[data-ex]', v).forEach(b => b.onclick = () => openEx(b.dataset.ex));
  }

  const dlgEx = UI.dialog('dlgExEdit');
  function openEx(id) {
    const e = id ? exById(id) : { nombre: '', grupo: '', area: st.exArea === 'danza' ? 'danza' : 'gym', descripcion: '', imagen_url: '' };
    const grupos = [...new Set(data.ejercicios.map(x => x.grupo).filter(Boolean))];
    let newFile = null;
    dlgEx.innerHTML = `
      <form method="dialog" id="fEx">
        <div class="dlg__head"><h3>${id ? 'Editar' : 'Nuevo'} ejercicio</h3><button type="button" class="x" data-close>✕</button></div>
        <div class="dlg__body">
          <div class="img-pick">
            <div class="img-pick__prev" id="prev">${thumb(e)}</div>
            <div>
              <label class="field"><span>Foto o GIF (desde tu computadora o celular)</span><input class="input" type="file" accept="image/*,.gif" name="file" /></label>
              <label class="field"><span>…o enlace de la imagen</span><input class="input" name="url" value="${esc(e.imagen_url && !e.imagen_url.startsWith('data:') ? e.imagen_url : '')}" placeholder="https://…" /></label>
            </div>
          </div>
          <div class="row">
            <label class="field"><span>Nombre</span><input class="input" name="nombre" value="${esc(e.nombre)}" required /></label>
            <label class="field"><span>Grupo muscular / estilo</span><input class="input" name="grupo" value="${esc(e.grupo || '')}" list="grupos" placeholder="Piernas, Pecho, Salsa…" /></label>
            <label class="field"><span>Área</span><select class="input" name="area"><option value="gym" ${e.area === 'gym' ? 'selected' : ''}>Forever Gym</option><option value="danza" ${e.area === 'danza' ? 'selected' : ''}>Forever Dance</option></select></label>
          </div>
          <datalist id="grupos">${grupos.map(g => `<option value="${esc(g)}">`).join('')}</datalist>
          <label class="field"><span>Cómo se hace</span><textarea class="input" name="descripcion" rows="4">${esc(e.descripcion || '')}</textarea></label>
        </div>
        <div class="dlg__foot">${id ? '<div class="left"><button type="button" class="b b--danger" id="delEx">Eliminar</button></div>' : ''}<button type="button" class="b b--ghost" data-close>Cancelar</button><button class="b">Guardar</button></div>
      </form>`;
    const f = $('#fEx');
    f.file.onchange = () => { newFile = f.file.files[0] || null; if (newFile) $('#prev').innerHTML = `<img class="thumb" src="${URL.createObjectURL(newFile)}" alt="" />`; };
    f.url.oninput = () => { if (!newFile) $('#prev').innerHTML = thumb({ nombre: f.nombre.value, imagen_url: f.url.value.trim() }); };
    f.onsubmit = async ev => {
      ev.preventDefault();
      if (!f.nombre.value.trim()) return f.nombre.focus();
      const btn = ev.submitter; btn.disabled = true; btn.textContent = 'Guardando…';
      try {
        let imagen_url = e.imagen_url || '';
        if (newFile) imagen_url = await GF.catalog.uploadImagen(newFile);
        else if (f.url.value.trim()) imagen_url = f.url.value.trim();
        else if (!e.imagen_url?.startsWith('data:')) imagen_url = '';
        await GF.catalog.saveEjercicio({ ...(id ? { id } : {}), nombre: f.nombre.value.trim(), grupo: f.grupo.value.trim(), area: f.area.value, descripcion: f.descripcion.value.trim(), imagen_url });
        dlgEx.close(); await reload(); render(); toast('Ejercicio guardado');
      } catch (err) { alert(err.message); btn.disabled = false; btn.textContent = 'Guardar'; }
    };
    $('#delEx')?.addEventListener('click', async () => {
      const usado = data.rutinas.filter(r => (r.items || []).some(it => it.ejercicio_id === id));
      if (!confirm(usado.length ? `Este ejercicio está en ${usado.length} rutina(s): ${usado.map(r => r.nombre).join(', ')}. Se quitará de ellas. ¿Eliminar?` : '¿Eliminar este ejercicio?')) return;
      try {
        for (const r of usado) await GF.catalog.saveRutina({ ...r, items: r.items.filter(it => it.ejercicio_id !== id) });
        await GF.catalog.deleteEjercicio(id); dlgEx.close(); await reload(); render(); toast('Ejercicio eliminado');
      } catch (err) { alert(err.message); }
    });
    dlgEx.showModal();
  }

  /* =========================================================
     RUTINAS (plantillas que se asignan por día)
     ========================================================= */
  function viewRutinas() {
    const v = $('#view');
    v.innerHTML = `
      <div class="toolbar"><p class="small muted">Rutinas reutilizables. Sirven como plantilla: en <b>Ejercicios y comida</b> de cada socio las cargas en un día y las ajustas. Todos los socios pueden verlas.</p>
        <div class="toolbar__right"><button class="b" id="newRut">+ Nueva rutina</button></div></div>
      <div class="grid">${data.rutinas.map(r => `
        <div class="rut" style="display:flex;align-items:center;gap:14px;padding:16px 20px;flex-wrap:wrap">
          <div style="margin-right:auto"><h4 style="font-size:17px;font-weight:600">${esc(r.nombre)}</h4><p class="small muted">${(r.items || []).map(it => exById(it.ejercicio_id)?.nombre).filter(Boolean).join(' · ') || 'Sin ejercicios'}</p></div>
          ${UI.areaTag(r.area)}
          <button class="b b--ghost b--sm" data-dup="${r.id}">Duplicar</button>
          <button class="b b--sm" data-ed="${r.id}">Editar</button>
        </div>`).join('') || '<div class="empty"><strong>Aún no hay rutinas</strong></div>'}</div>`;
    $('#newRut').onclick = () => openRut(null);
    $$('[data-ed]', v).forEach(b => b.onclick = () => openRut(b.dataset.ed));
    $$('[data-dup]', v).forEach(b => b.onclick = async () => {
      const r = rutById(b.dataset.dup);
      await GF.catalog.saveRutina({ nombre: r.nombre + ' (copia)', area: r.area, descripcion: r.descripcion, items: r.items });
      await reload(); render(); toast('Rutina duplicada');
    });
  }

  const dlgRut = UI.dialog('dlgRut', 'dlg--wide');
  function openRut(id) {
    const r = id ? JSON.parse(JSON.stringify(rutById(id))) : { nombre: '', area: 'gym', descripcion: '', items: [] };
    const draw = () => {
      const exOpts = sel => ['gym', 'danza'].map(a => `<optgroup label="${AREAS[a]}">${data.ejercicios.filter(e => e.area === a).map(e => `<option value="${e.id}" ${e.id === sel ? 'selected' : ''}>${esc(e.nombre)}</option>`).join('')}</optgroup>`).join('');
      $('#items').innerHTML = r.items.length ? `<div class="it-head"><span>Ejercicio</span><span>Series</span><span>Repeticiones</span><span>Tiempo</span><span>Descanso</span><span>Nota</span><span></span></div>` + r.items.map((it, i) => `
        <div class="it-row" data-i="${i}">
          <select class="input" data-k="ejercicio_id">${exOpts(it.ejercicio_id)}</select>
          <input class="input" data-k="series" value="${esc(it.series ?? '')}" placeholder="4" />
          <input class="input" data-k="reps" value="${esc(it.reps ?? '')}" placeholder="10-12" />
          <input class="input" data-k="tiempo" value="${esc(it.tiempo ?? '')}" placeholder="30 s" />
          <input class="input" data-k="descanso" value="${esc(it.descanso ?? '')}" placeholder="60 s" />
          <input class="input" data-k="nota" value="${esc(it.nota ?? '')}" placeholder="Opcional" />
          <div class="acts" style="flex-wrap:nowrap"><button type="button" class="b b--ghost b--sm b--icon" data-mv="-1" title="Subir">↑</button><button type="button" class="b b--ghost b--sm b--icon" data-mv="1" title="Bajar">↓</button><button type="button" class="b b--danger b--sm b--icon" data-rm title="Quitar">✕</button></div>
        </div>`).join('') : '<p class="muted small">Agrega los ejercicios de esta rutina.</p>';
      $$('.it-row').forEach(row => {
        const i = +row.dataset.i;
        $$('[data-k]', row).forEach(inp => inp.oninput = inp.onchange = () => { r.items[i][inp.dataset.k] = inp.value; });
        $$('[data-mv]', row).forEach(b => b.onclick = () => { const j = i + +b.dataset.mv; if (j < 0 || j >= r.items.length) return; [r.items[i], r.items[j]] = [r.items[j], r.items[i]]; draw(); });
        $('[data-rm]', row).onclick = () => { r.items.splice(i, 1); draw(); };
      });
    };
    dlgRut.innerHTML = `
      <form method="dialog" id="fRut">
        <div class="dlg__head"><h3>${id ? 'Editar' : 'Nueva'} rutina</h3><button type="button" class="x" data-close>✕</button></div>
        <div class="dlg__body">
          <div class="row">
            <label class="field"><span>Nombre</span><input class="input" name="nombre" value="${esc(r.nombre)}" required placeholder="Ej. Pierna A" /></label>
            <label class="field"><span>Área</span><select class="input" name="area"><option value="gym" ${r.area === 'gym' ? 'selected' : ''}>Forever Gym</option><option value="danza" ${r.area === 'danza' ? 'selected' : ''}>Forever Dance</option></select></label>
          </div>
          <label class="field"><span>Descripción (opcional)</span><input class="input" name="descripcion" value="${esc(r.descripcion || '')}" /></label>
          <div id="items"></div>
          <button type="button" class="b b--ghost b--sm" id="addIt" style="margin-top:8px">+ Agregar ejercicio</button>
        </div>
        <div class="dlg__foot">${id ? '<div class="left"><button type="button" class="b b--danger" id="delRut">Eliminar rutina</button></div>' : ''}<button type="button" class="b b--ghost" data-close>Cancelar</button><button class="b">Guardar rutina</button></div>
      </form>`;
    const f = $('#fRut');
    $('#addIt').onclick = () => {
      const pool = data.ejercicios.filter(e => e.area === f.area.value);
      if (!data.ejercicios.length) return toast('Primero crea ejercicios en la pestaña Ejercicios');
      r.items.push({ ejercicio_id: (pool[0] || data.ejercicios[0]).id, series: '3', reps: '10', descanso: '60 s', nota: '' }); draw();
    };
    f.onsubmit = async ev => {
      ev.preventDefault();
      if (!f.nombre.value.trim()) return f.nombre.focus();
      try {
        await GF.catalog.saveRutina({ ...(id ? { id } : {}), nombre: f.nombre.value.trim(), area: f.area.value, descripcion: f.descripcion.value.trim(), items: r.items });
        dlgRut.close(); await reload(); render(); toast('Rutina guardada');
      } catch (err) { alert(err.message); }
    };
    $('#delRut')?.addEventListener('click', async () => {
      if (!confirm('¿Eliminar esta rutina? Los días donde estaba asignada quedarán como descanso.')) return;
      try { await GF.catalog.deleteRutina(id); dlgRut.close(); await reload(); render(); toast('Rutina eliminada'); } catch (err) { alert(err.message); }
    });
    draw();
    dlgRut.showModal();
  }

  /* =========================================================
     PLANES (tipos de membresía)
     ========================================================= */
  function viewPlanes() {
    const v = $('#view');
    const fijos = GF.webPlanIds(data.planes);
    v.innerHTML = `
      <div class="toolbar"><p class="small muted">Tipos de plan que vende el gimnasio. La duración se usa para calcular el vencimiento.<br/>Los planes marcados <b>“En la web”</b> son los precios que se ven en la página principal: puedes cambiar su nombre y precio, pero no eliminarlos.</p>
        <div class="toolbar__right"><button class="b" id="newPlan">+ Agregar plan</button></div></div>
      <div class="table-wrap"><table class="t" style="min-width:640px">
        <thead><tr><th>Nombre</th><th>Área</th><th>Duración (días)</th><th>Precio (S/)</th><th></th></tr></thead>
        <tbody>${data.planes.map(p => { const fijo = fijos.includes(p.id); return `<tr data-id="${p.id}">
          <td><input class="input" data-k="nombre" value="${esc(p.nombre)}" />${fijo ? '<small class="web-tag">En la web</small>' : ''}</td>
          <td><select class="input" data-k="area" ${fijo ? 'disabled title="Plan de la web: el área no se cambia"' : ''}>${Object.entries(AREAS).map(([k, l]) => `<option value="${k}" ${p.area === k ? 'selected' : ''}>${l}</option>`).join('')}</select></td>
          <td><input class="input" data-k="dias" type="number" min="1" value="${esc(p.dias)}" ${fijo ? 'disabled title="Plan de la web: siempre 30 días"' : ''} /></td>
          <td><input class="input" data-k="precio" type="number" min="0" step="0.5" value="${esc(p.precio)}" /></td>
          <td><div class="acts"><button class="b b--sm" data-save>Guardar</button>${fijo ? '<span class="b b--ghost b--sm b--icon" title="Este plan se muestra en la web y no se puede eliminar">🔒</span>' : '<button class="b b--danger b--sm b--icon" data-del title="Eliminar">✕</button>'}</div></td>
        </tr>`; }).join('')}</tbody></table></div>`;
    $('#newPlan').onclick = async () => { await GF.catalog.savePlan({ nombre: 'Nuevo plan', area: 'gym', dias: 30, precio: 0 }); await reload(); render(); };
    $$('tr[data-id]', v).forEach(tr => {
      const id = tr.dataset.id;
      $('[data-save]', tr).onclick = async () => {
        const row = Object.fromEntries($$('[data-k]', tr).map(i => [i.dataset.k, i.type === 'number' ? Number(i.value) : i.value.trim()]));
        if (!row.nombre || !row.dias) return toast('Completa nombre y duración');
        try { await GF.catalog.savePlan({ id, ...row }); await reload(); render(); toast('Plan guardado'); } catch (err) { alert(err.message); }
      };
      const delBtn = $('[data-del]', tr);
      if (delBtn) delBtn.onclick = async () => {
        if (GF.webPlanIds(data.planes).includes(id)) return alert('Este plan se muestra en la web y no se puede eliminar.');
        const usan = data.socios.filter(s => s.plan_id === id).length;
        if (usan) return alert(`No se puede eliminar: ${usan} socio(s) tienen este plan.`);
        if (!confirm('¿Eliminar este plan?')) return;
        try { await GF.catalog.deletePlan(id); await reload(); render(); } catch (err) { alert(err.message); }
      };
    });
  }

  /* =========================================================
     FOTOS DE LA WEB (lo que se ve en la página principal)
     ========================================================= */
  const WEB_SLOTS = [
    ['Inicio · video o foto grande', 'Aparece a pantalla completa con “Tu cuerpo tiene algo que decir”. Ideal: un video de YouTube.', [['inicio-video', 'Video o foto principal']]],
    ['Inicio · Fotos y videos (parte final)', 'Las dos filas que se mueven al bajar. Fotos horizontales o videos de YouTube.', Array.from({ length: 10 }, (_, i) => ['galeria-' + String(i + 1).padStart(2, '0'), 'Espacio ' + (i + 1)])],
    ['Servicios · tarjetas', 'Una foto vertical por servicio.', [['servicio-01', 'Peso libre'], ['servicio-02', 'Clase de baile'], ['servicio-03', 'Máquinas'], ['servicio-04', 'Tu plan semanal'], ['servicio-05', 'Cardio'], ['servicio-06', 'Alimentación']]],
    ['Nosotros', 'Foto grande junto a las cifras.', [['nosotros-sala', 'Sala de entrenamiento']]],
    ['Horario · profesores', 'Foto de cara de cada profe (cuadrada).', [['profe-gym', 'Entrenador Forever Gym'], ['profe-manana', 'Profe de baile · mañana'], ['profe-tarde', 'Profe de baile · tarde'], ['profe-noche', 'Profe de baile · noche']]],
    ['Pie de página', 'Foto pequeña junto a la frase del fundador.', [['fundador', 'Fundador/a']]],
  ];
  const ytId = u => { const m = String(u || '').match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?(?:.*&)?v=|shorts\/|embed\/|live\/))([\w-]{11})/); return m ? m[1] : null; };
  async function viewWeb() {
    const v = $('#view');
    v.innerHTML = '<p class="muted">Cargando…</p>';
    let media = [];
    try { media = await GF.web.list(); }
    catch (err) { v.innerHTML = `<div class="empty"><strong>Falta activar las fotos de la web</strong>Ejecuta el archivo supabase/web-publica.sql en Supabase (SQL Editor) y vuelve a abrir esta pestaña.<br/><small class="muted">${esc(err.message)}</small></div>`; return; }
    const by = Object.fromEntries(media.map(m => [m.slot, m]));
    const prev = m => !m ? '<div class="wm__empty">Sin foto</div>'
      : m.tipo === 'youtube' ? `<img src="https://i.ytimg.com/vi/${esc(ytId(m.url))}/hqdefault.jpg" alt="" /><span class="wm__yt">▶ YouTube</span>`
      : `<img src="${esc(m.url)}" alt="" />`;
    v.innerHTML = `
      <p class="small muted" style="margin-bottom:18px">Sube fotos desde tu celular o computadora: la página las reduce sola para que carguen rápido. Para videos, súbelos a YouTube y pega el enlace. Los cambios se ven en la web al recargarla.</p>
      ${WEB_SLOTS.map(([title, help, slots]) => `
        <section class="wm-group">
          <h3>${esc(title)}</h3><p class="small muted">${esc(help)}</p>
          <div class="wm-grid">${slots.map(([slot, label]) => `
            <div class="wm" data-slot="${slot}">
              <div class="wm__prev">${prev(by[slot])}</div>
              <b>${esc(label)}</b>
              <div class="wm__acts">
                <label class="b b--sm">Subir foto<input type="file" accept="image/*" hidden data-up /></label>
                <button class="b b--ghost b--sm" data-yt>YouTube</button>
                ${by[slot] ? '<button class="b b--danger b--sm b--icon" data-rm title="Quitar">✕</button>' : ''}
              </div>
            </div>`).join('')}</div>
        </section>`).join('')}`;
    $$('.wm', v).forEach(card => {
      const slot = card.dataset.slot;
      $('[data-up]', card).onchange = async e => {
        const file = e.target.files[0]; if (!file) return;
        $('.wm__prev', card).innerHTML = '<div class="wm__empty">Subiendo…</div>';
        try { const url = await GF.web.upload(file, slot); await GF.web.set(slot, 'foto', url); toast('Foto guardada'); }
        catch (err) { alert(err.message); }
        viewWeb();
      };
      $('[data-yt]', card).onclick = async () => {
        const u = prompt('Pega el enlace del video de YouTube (también sirve un Short):', by[slot]?.tipo === 'youtube' ? by[slot].url : '');
        if (u == null) return;
        if (!ytId(u)) return alert('Ese enlace no parece de YouTube. Cópialo desde el botón “Compartir” del video.');
        try { await GF.web.set(slot, 'youtube', u.trim()); toast('Video guardado'); } catch (err) { alert(err.message); }
        viewWeb();
      };
      const rm = $('[data-rm]', card);
      if (rm) rm.onclick = async () => {
        if (!confirm('¿Quitar esta foto o video de la página?')) return;
        try { await GF.web.remove(slot); toast('Quitado'); } catch (err) { alert(err.message); }
        viewWeb();
      };
    });
  }

  boot();
})();

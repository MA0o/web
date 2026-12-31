// Las tres fases: índice de parámetros, hoja de variaciones y ficha final.
let fase = 'configuracion', activo = null, escala = 'toda', tira = null;
const FASES = ['configuracion', 'variacion', 'comparacion', 'definicion'], cen = {}, coma = (x, d) => String(+x.toFixed(d ?? 3)).replace('.', ',').replace('-', '−'), lee = t => { const v = parseFloat(String(t).replace(/\s/g, '').replace('−', '-').replace(',', '.')); return Number.isFinite(v) ? v : null; };
const tx = (k, v) => esAuto(k, v) ? 'Auto' : coma(v), leeK = (k, s) => k in AUTO && /^\s*a/i.test(s) ? 0 : lee(s);
const uni = k => enPc(k, p) ? '%' : DEF[k][5], nom = k => /^(cArr|cAba)$/.test(k) ? `Cierre ${k === 'cArr' ? 'arriba' : 'abajo'}` : /A(rr|ba)$/.test(k) ? `${DEF[k][1]}, ${/Arr$/.test(k) ? 'arriba' : 'abajo'}`.replace(' del cierre', '').replace(' de la cúpula', ' de cúpula') : k === 'fuente' ? 'Forma de la luz' : DEF[k][1] || { forma: 'Silueta', tipo: 'Patrón' }[k], etq = (k, v) => (ops(DEF[k]) ? DEF[k][2].find(o => o[0] === v)?.[1].replace(/ \(n .*\)/, '') : tx(k, v)) ?? '';
const opc = k => DEF[k][2].filter(o => !o[2] || o[2](p)), igualIni = k => valDe(p, k) === INI[k] && (!DEF[k][8] || p[uk(k)] === INI[uk(k)]);
// silueta como opción: «Cintura» y «Bombé» son la misma forma con el centro más estrecho o más ancho
const valDe = (q, k) => k === 'forma' ? sil(q) : q[k];
const conValor = (q, k, v) => { if (k !== 'forma') return valida({ ...q, [k]: v, ...(k === 'tres' && v === 'si' && q.filas < 2 ? { filas: 2 } : {}) }); const R = rb(q); if (v === 'cintura') return valida({ ...q, forma: 'barril', ...(sil(q) === 'cintura' ? {} : { u_radioMedio: 'mm', radioMedio: Math.round(R * .66) }) }); if (v === 'barril') return valida({ ...q, forma: v, ...(sil(q) === 'barril' || q.forma !== 'barril' && enMm('radioMedio', q) > R * 1.05 ? {} : { u_radioMedio: 'mm', radioMedio: Math.round(R * 1.25) }) }); if (v === 'cono' && q.forma !== 'cono' && Math.abs(enMm('radioSup', q) / R - 1) < .1) return valida({ ...q, forma: v, u_radioSup: 'mm', radioSup: Math.round(R * .6) }); return valida({ ...q, forma: v }); };
const eligeV = (k, v) => k === 'forma' ? cambia(conValor(p, k, v), true) : elige(k, v);
const ajusta = (k, v) => { const [a, b] = rango(k, p), s = DEF[k][4]; v = fijo(Math.min(b, Math.max(a, Math.round(v / s) * s)), 3); return k === 'lados' && v > 0 && v < 3 ? (v >= 2 ? 3 : 0) : k === 'celda' && v > 0 && v < .15 ? (v > .07 ? .15 : 0) : v; };

let altura = 0; try { history.scrollRestoration = 'manual'; } catch { }
function ponFase(f) {
  if (fase === 'configuracion') altura = scrollY;   // Configuración se retoma donde estaba
  fase = FASES.includes(f) ? f : 'configuracion'; document.body.dataset.fase = fase; archivo(false); tintas(); zoom = null;
  for (const a of document.querySelectorAll('#fases a')) a.hash === '#' + fase ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current');
  scrollTo(0, 0); if (fase === 'variacion') entraHoja(); else if (fase === 'comparacion') pintaComp(); else { corta_(); if (fase === 'configuracion') { malla3(); pideExtra(); } dibuja(); grafica(); } if (fase === 'configuracion') { pinta(); scrollTo(0, altura); }
}

// ------------------------------------------------------------- 1 Configuración
const bonito = x => { const e = 10 ** Math.floor(Math.log10(x)), m = x / e; return [1, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10].reduce((a, b) => Math.abs(b - m) < Math.abs(a - m) ? b : a) * e; };
// valores que se imprimen en cada línea: todo el recorrido útil, el entorno del valor o los pasos mínimos
function marcas_(k) {
  const s = DEF[k][4], [a, b] = rango(k, p), n = innerWidth <= 800 ? 8 : 11, c = cen[k] ?? p[k], T = new Set(), mete = v => { v = fijo(Math.round(v / s) * s, 3); if (v >= a && v <= b && !(k === 'lados' && v > 0 && v < 3) && !(k === 'celda' && v > 0 && v < .15)) T.add(v); }; if (k in AUTO && escala === 'toda') T.add(0);
  if (escala !== 'toda') { const m = (n - 1) / 2 | 0, sp = enPc(k, p) || !pistas[k] ? b - a : pistas[k](p)[1] - pistas[k](p)[0], q = escala === 'fina' ? s : Math.max(2 * s, bonito(Math.max(LOG.test(k) ? c * .06 : sp * .02, s))); for (let i = -m; i <= m; i++) mete(c + i * q); }
  else {
    let [x, y] = pistas[k] && !enPc(k, p) ? pistas[k](p) : [a, b]; x = Math.max(a, x); y = Math.min(b, y);
    if ((y - x) / s <= n - 1) for (let v = x; v <= y + 1e-9; v += s) mete(v);
    else if (x < 0) { const q = bonito((y - x) / (n - 2)); for (let v = Math.ceil(x / q) * q; v <= y; v += q) mete(v); }
    else if (DEF[k][5] === '%' || enPc(k, p) || /°/.test(DEF[k][5])) { const q = bonito((y - x) / (n - 2)); mete(x); for (let v = Math.ceil(x / q + .5) * q; v <= y; v += q) mete(v); }
    else { const x0 = Math.max(x, y / 60, s); mete(x); for (let i = 0; i < n - 1; i++) mete(i === n - 2 ? y : bonito(x0 * (y / x0) ** (i / (n - 2)))); if (b > y * 1.5) mete(b); }
  }
  let L = [...T].sort((q, r) => q - r); while (L.length > n) L.splice(L.length - 2, 1); return L;
}
function montaIndice() {
  let nr; $('indice').innerHTML = G.map(([g, t, gs], i) => { nr = 0; return `<section class="g" id="s-${g}"><h2>${t}</h2>` + gs.flatMap(([, cs]) => cs).map(d => { const [k] = d; nr++; const n = `${i + 1}${String(nr).padStart(2, '0')}`;
    return `<div class="f${ops(d) ? ' o' : ''}" data-f="${k}"><span>${n}</span><span id="n-${k}">${nom(k)}</span><div class="t${ops(d) ? ' op' : ''}" role="${ops(d) ? 'group' : 'slider'}" ${ops(d) ? '' : 'tabindex="0"'} aria-labelledby="n-${k}"></div><button class="pt" title="Volver al valor inicial" aria-label="Volver al valor inicial de ${nom(k)}"></button><div class="va">${ops(d) ? '' : `<input id="i-${k}" inputmode="decimal" autocomplete="off" aria-label="${nom(k)}">` + (d[8] ? `<button class="un" data-u="${k}"></button>` : `<span class="un">${d[5]}</span>`)}</div></div>`; }).join('')
    + (g === 'luz' ? `<div class="f o"><span>2${''}99</span><span>Bombilla típica</span><div class="t op" id="tipica">${TIP.map((t, i) => `<b role="button" tabindex="0" data-t="${i}">${t[0]}</b>`).join('')}</div></div>` : '') + '</section>'; }).join('').replace('299', '3TT').replace('3TT', '320');
  const I = $('indice'); let g = null;
  const def = e => e.target.closest('[data-f]')?.dataset.f;
  const deX = (el, k, x) => { const B = [...el.querySelectorAll('b')].map(b => { const r = b.getBoundingClientRect(); return [(r.left + r.right) / 2, +b.dataset.v, r.width / 2 + 2]; }); if (!B.length) return p[k]; const z = B.reduce((a, b) => Math.abs(b[0] - x) < Math.abs(a[0] - x) ? b : a); if (Math.abs(z[0] - x) <= z[2]) return z[1]; for (let i = 1; i < B.length; i++) if (x < B[i][0]) { const [a, b] = [B[i - 1], B[i]]; return x < a[0] ? a[1] : a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); } return B.at(-1)[1]; };
  I.addEventListener('pointerdown', e => { const t = e.target.closest('.t'), k = def(e); if (k) { activo = k; ayuda(); } if (!t || !k || ops(DEF[k]) || e.button) return; g = { t, k, id: e.pointerId, x: e.clientX }; tira = k; cen[k] ??= p[k]; t.setPointerCapture(e.pointerId); });
  I.addEventListener('pointermove', e => { if (!g || e.pointerId !== g.id) return; if (!g.m && Math.abs(e.clientX - g.x) < 4) return; g.m = true; const v = ajusta(g.k, deX(g.t, g.k, e.clientX)); if (v !== p[g.k]) cambia({ [g.k]: v }); });
  const fin = e => { if (!g || e.pointerId !== g.id) return; const { k, t, m } = g; g = null; tira = null; if (e.type === 'pointerup') cambia({ [k]: ajusta(k, deX(t, k, e.clientX)) }, true); else if (m) cambia({}, true); cen[k] = p[k]; pinta(); };
  I.addEventListener('pointerup', fin); I.addEventListener('pointercancel', fin);
  I.addEventListener('click', e => { const k = def(e), b = e.target.closest('b[data-v]'); if (e.target.dataset.t) { const t = TIP[e.target.dataset.t]; return cambia({ emision: 'isotropa', ...t[1] }, true); } if (!k) return;
    if (ops(DEF[k]) && b) return eligeV(k, b.dataset.v);
    if (e.target.closest('.pt.x')) { const o = { [k]: INI[k] }; if (DEF[k][8]) o[uk(k)] = INI[uk(k)]; cen[k] = INI[k]; return cambia(o, true); }
    if (e.target.dataset.u) { const ks = /^l[1-4]$/.test(k) ? ['l1', 'l2', 'l3', 'l4'] : [k], pc = enPc(k, p), o = { [uk(k)]: pc ? 'mm' : '%' }; for (const q of ks) { const de = DEF[q][8].de(p); o[q] = Math.round(pc ? p[q] * de / 100 : 100 * p[q] / de); delete cen[q]; } cambia(o, true); } });
  I.addEventListener('keydown', e => { const k = def(e); if (e.target.matches('b') && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); return e.target.click(); } if (!k || ops(DEF[k])) return; const s = DEF[k][4] * (e.shiftKey ? 10 : 1), d = { ArrowUp: 1, ArrowRight: 1, ArrowDown: -1, ArrowLeft: -1 }[e.key], campo = e.target.tagName === 'INPUT';
    if (campo && e.key === 'Enter') return e.target.blur(); if (campo && e.key === 'Escape') { e.target.value = tx(k, p[k]); return e.target.blur(); } if (!d || campo && /Left|Right/.test(e.key)) return; e.preventDefault(); let v = p[k] + d * s; if (k === 'lados' && v < 3) v = d > 0 ? 3 : 0; if (k === 'celda' && v < .15) v = d > 0 ? .15 : 0; cambia({ [k]: ajusta(k, v) }, true); if (campo) { e.target.value = tx(k, p[k]); e.target.select(); } });
  I.addEventListener('focusin', e => { const k = def(e); if (k) { activo = k; ayuda(); } if (e.target.tagName === 'INPUT') e.target.select(); });
  I.addEventListener('change', e => { const k = def(e); if (!k || e.target.tagName !== 'INPUT') return; const v = leeK(k, e.target.value); if (v !== null) { cambia({ [k]: ajusta(k, v) }, true); cen[k] = p[k]; } e.target.value = tx(k, p[k]); pinta(); });
  I.addEventListener('pointerover', e => { if (e.pointerType !== 'mouse' || e.buttons) return; const k = def(e); if (k && k !== activo) { activo = k; ayuda(); } });
  $('escala').onclick = e => { const z = e.target.closest('button')?.dataset.z; if (z) { escala = z; for (const k in cen) delete cen[k]; pinta(); } };
  $('cero').onclick = () => { for (const k in cen) delete cen[k]; cambia({ ...INI }, true); };
  const T = ['sis', 'claro', 'oscuro'], pt = () => { $('tema').textContent = { sis: 'Tema auto', claro: 'Tema claro', oscuro: 'Tema oscuro' }[V.tm]; }; $('tema').onclick = () => { ponV({ tm: T[(T.indexOf(V.tm) + 1) % 3] }); pt(); }; pt();
  addEventListener('hashchange', () => ponFase(location.hash.slice(1)));
  montaHoja(); montaComp(); montaFicha();
  $('barch').onclick = () => archivo($('arch').hidden); $('xarch').onclick = () => archivo(false); $('fases').addEventListener('click', e => { if (e.target.closest('a')) archivo(false); });   // también al pulsar la fase en la que ya estás
  addEventListener('keydown', e => { if (e.key === 'Escape' && !$('arch').hidden) archivo(false); });
}
function ayuda() {                               // leyenda, y a su lado el rango del parámetro activo
  const d = DEF[activo]; let t = ''; if (d) { t = nom(activo); if (!ops(d)) { const [a, b] = rango(activo, p); t += `: ${tx(activo, a)} a ${coma(b)}${uni(activo) ? ' ' + uni(activo) : ''}`; if (esAuto(activo, p[activo]) && ult) t += `, ahora ${es(AUTO[activo](ult.info), activo === 'celda' ? 2 : 1)} mm`; else if (enPc(activo, p)) t += `, ahora ${es(p[activo] * d[8].de(p) / 100)} mm`; else if (/\d\s*%? = |^±|^Positivo/.test(d[6] || '')) t += '. ' + d[6].split('. ')[0]; } }
  $('ayuda').innerHTML = `<span><i class="lg x"></i>Cambiado</span><span><i class="lg"></i>Inicial</span><span><i class="lb"></i>Entre dos valores</span><span class="ran">${t}</span>`;
}
function pinta() {
  for (const f of document.querySelectorAll('[data-f]')) {
    const k = f.dataset.f, d = DEF[k], v = visible(d, p); f.hidden = !v; if (!v) continue; const t = f.querySelector('.t'), n = f.querySelector('.pt'); n.classList.toggle('x', !igualIni(k)); n.tabIndex = igualIni(k) ? -1 : 0;
    if (ops(d)) { const h = opc(k).map(o => `<b role="button" tabindex="0" data-v="${o[0]}" aria-pressed="${o[0] === valDe(p, k)}" class="${o[0] === valDe(p, k) ? 'x' : ''}">${etq(k, o[0])}</b>`).join(''); if (t.dataset.h !== h) { const foco = document.activeElement?.closest?.('.t') === t; t.innerHTML = h; t.dataset.h = h; if (foco) t.querySelector('.x')?.focus(); } continue; }
    if (tira !== k) { const M = marcas_(k); if (cen[k] === undefined && escala !== 'toda') cen[k] = p[k]; else if (escala !== 'toda' && (p[k] < M[0] || p[k] > M.at(-1))) { cen[k] = p[k]; } const h = marcas_(k).map(v => `<b data-v="${v}">${tx(k, v)}</b>`).join('') + '<i hidden></i>'; if (t.dataset.h !== h) { t.innerHTML = h; t.dataset.h = h; } }
    const B = [...t.querySelectorAll('b')], c = t.querySelector('i'); let en = false; for (const b of B) { const x = +b.dataset.v === p[k]; b.classList.toggle('x', x); en ||= x; }
    c.hidden = en; if (!en && B.length) { const j = B.findIndex(b => +b.dataset.v > p[k]); c.style.left = (j < 0 ? B.at(-1).offsetLeft + B.at(-1).offsetWidth + 3 : j === 0 ? -3 : (() => { const a = B[j - 1], b = B[j], q = (p[k] - a.dataset.v) / (b.dataset.v - a.dataset.v), x0 = a.offsetLeft + a.offsetWidth; return x0 + (b.offsetLeft - x0) * q; })()) + 'px'; }
    t.setAttribute('aria-valuenow', p[k]); t.setAttribute('aria-valuetext', tx(k, p[k]) + (esAuto(k, p[k]) ? '' : ' ' + uni(k))); const [a, b] = rango(k, p); t.setAttribute('aria-valuemin', a); t.setAttribute('aria-valuemax', b);
    const i = $('i-' + k); if (document.activeElement !== i) i.value = tx(k, p[k]); if (k in AUTO) i.nextElementSibling.textContent = p[k] ? uni(k) : ''; const u = f.querySelector('[data-u]'); if (u) { u.textContent = uni(k); u.setAttribute('aria-label', `Unidad de ${nom(k)}: ${uni(k)}. Cambiar`); }
  }
  for (const b of $('escala').querySelectorAll('button')) b.setAttribute('aria-pressed', b.dataset.z === escala);
  ayuda(); $('cod').value = Codigo.escribe(p); $('des').disabled = !hist.length; $('step').disabled = $('liso').disabled = !ult || ocupado;
  if (fase === 'definicion') frase();
}

// ------------------------------------------------------------------ 2 Variación
// Solo entran parámetros que cambian la forma. Dos ejes compuestos (cierres y patrón) reúnen opciones sueltas para llenar siempre la hoja.
const H = { x: null, y: null, salto: 2, base: null, orden: [], Q: [] }, SALTO = ['Fino', 'Medio', 'Ancho'];
const NUM = ['alto', 'radio', 'radioSup', 'radioMedio', 'l4', 'l3', 'l2', 'l1', 'lados', 'domArr', 'domAba', 'nlen', 'filas', 'mezcla', 'caras', 'anl', 'anillos', 'anchoAn', 'cint', 'centro', 'pmax', 'diamL', 'dzL'];
const CI = { 'abierta|abierta': 'Abierta', 'cupula|abierta': 'Cúpula arriba', 'abierta|cupula': 'Cúpula abajo', 'cupula|cupula': 'Dos cúpulas', 'tapa|abierta': 'Tapa arriba' }, CN = { abierta: 'abierta', cupula: 'cúpula', tapa: 'tapa' };
const COMP = {
  forma: { n: 'Silueta', v: DEFORMA => ['cilindro', 'cono', 'barril', 'cintura', 'libre'], de: q => sil(q), pon: (q, v) => conValor(q, 'forma', v), t: v => ({ cilindro: 'Cilindro', cono: 'Cono', barril: 'Bombé', cintura: 'Cintura', libre: 'Libre' })[v] },
  cierres: { n: 'Cierres', v: () => Object.keys(CI), de: q => q.cArr + '|' + q.cAba, pon: (q, v) => { const [a, b] = v.split('|'); return valida({ ...q, cArr: a, cAba: b }); }, t: v => CI[v] || v.split('|').map(x => CN[x]).join(' y ') },
  patron: { n: 'Patrón', v: () => ['lentes', 'alternas', 'una', 'anillos', 'partidos'], de: q => ani(q) ? q.caras ? 'partidos' : 'anillos' : q.nlen * q.filas === 1 ? 'una' : q.tres === 'si' && q.filas > 1 ? 'alternas' : 'lentes',
    pon: (q, v) => COMP.patron.de(q) === v ? q : valida({ ...q, ...{ lentes: { tipo: 'lentes', tres: 'no', nlen: q.nlen * q.filas > 1 ? q.nlen : 4 }, alternas: { tipo: 'lentes', tres: 'si', nlen: Math.max(3, q.nlen), filas: Math.max(3, q.filas) }, una: { tipo: 'lentes', nlen: 1, filas: 1 }, anillos: { tipo: 'anillos', caras: 0 }, partidos: { tipo: 'anillos', caras: Math.max(8, q.nlen) } }[v] }), t: v => ({ lentes: 'Lentes', alternas: 'Alternadas', una: 'Una lente', anillos: 'Anillos', partidos: 'Partidos' })[v] },
};
const nomE = k => COMP[k]?.n || nom(k), deE = (q, k) => COMP[k] ? COMP[k].de(q) : q[k], ponE = (q, k, v) => COMP[k] ? COMP[k].pon(q, v) : valida({ ...q, [k]: v }), txE = (k, v) => COMP[k] ? COMP[k].t(v) : k === 'diamL' && !v || esAuto(k, v) ? 'Auto' : coma(v) + (enPc(k, H.base) ? ' %' : DEF[k][5] ? ' ' + DEF[k][5] : '');
const pasoDe = (k, f) => { const s = DEF[k][4], [a, b] = pistas[k] && !enPc(k, H.base) ? pistas[k](H.base) : rango(k, H.base), v = Math.abs(H.base[k]), g = v > (b - a) * .02 ? Math.min(v * .25, (b - a) / 6) || s : (b - a) / 10; return Math.max(s, fijo(Math.round(bonito(Math.max(s, g * f)) / s) * s, 3)); };
// siempre devuelve n valores distintos, con el actual entre ellos
function serie(k, n, salto = H.salto) {
  const v = deE(H.base, k), ventana = L => { const i = L.indexOf(v), a = Math.max(0, Math.min(L.length - n, i - (n >> 1))); return L.slice(a, a + n); };
  if (COMP[k]) { let L = COMP[k].v(); if (!L.includes(v)) L = [v, ...L]; return L.indexOf(v) < n ? L.slice(0, n) : [...L.slice(0, n - 1), v]; }
  if (k === 'lados') return ventana([...new Set([0, 3, 4, 5, 6, 8, 10, 12, 16, v])].sort((a, b) => a - b));
  if (k === 'diamL' && !v && !enPc(k, H.base)) { const s = 2 * perfil(H.base).vec; return [0, 1, .8, .6, .4].slice(0, n).map(f => Math.round(f * s)); }
  const s = DEF[k][4], [r0, r1] = rango(k, H.base), pi = pistas[k] && !enPc(k, H.base) ? pistas[k](H.base) : [r0, r1]; let a = Math.max(r0, Math.min(pi[0], v)), b = Math.min(r1, Math.max(pi[1], v)); if ((b - a) / s < n) { a = r0; b = r1; }
  const d = Math.max(s, Math.min(pasoDe(k, (LOG.test(k) ? [.25, .6, 1.1] : [.3, .8, 1.7])[salto]), Math.floor((b - a) / (n - 1) / s + 1e-6) * s)); let x = v - (n >> 1) * d; while (x < a - 1e-9) x += d; while (x + (n - 1) * d > b + 1e-9 && x - d >= a - 1e-9) x -= d; if (x + (n - 1) * d > r1 + 1e-9) x = v - (n - 1) * d;
  return Array.from({ length: n }, (_, i) => fijo(x + i * d, 3));
}
// cuánto cambia el dibujo cada parámetro: diferencia media de tono respecto a la de partida, encajadas en el mismo cuadro: cuentan silueta y proporción, no tamaño
function ordena() {
  const w = 72, h = 90, b = 3, T = q => { const t = new Float32Array(w * h); pieza(null, q, { w, h, q: 1, margen: .9, tono: t }); const m = new Float32Array(w / b * h / b); for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) m[(j / b | 0) * (w / b) + (i / b | 0)] += t[j * w + i] / 9; return m; }, t0 = T(H.base);
  const L = [...Object.keys(COMP), ...NUM.filter(k => visible(DEF[k], H.base))].map(k => { const v = deE(H.base, k), S = serie(k, 5, 2).filter(x => x !== v); let s = 0; for (const x of S) { const t = T(ponE(H.base, k, x)); for (let i = 0; i < t.length; i++) s += Math.abs(t[i] - t0[i]); } return [k, s / (S.length || 1)]; }).sort((a, b) => b[1] - a[1]);
  H.orden = L.filter(([, s]) => s > L[0][1] * .01).map(l => l[0]);
}
const corta_ = () => { };
function montaHoja() {
  const eje = (r, k) => { const o = r === 'x' ? 'y' : 'x'; if (H[o] === k) H[o] = H[r]; H[r] = k; if (choca(k, H[o])) H[o] = H.orden.find(q => q !== k && !choca(k, q)); H.mio = true; rebasa(); };
  $('ejel').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.s) { H.salto = +b.dataset.s; rebasa(); } else eje(b.dataset.r, b.dataset.k); });
  $('ejem').addEventListener('change', e => { const r = e.target.dataset.r; if (r === 's') { H.salto = +e.target.value; rebasa(); } else eje(r, e.target.value); });
  $('hoja').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const q = H.Q[b.dataset.n]; if (b.className === 'mas') compara(Codigo.escribe(q)); else cambia(q, true); marcaHoja(); });
  $('barra').addEventListener('click', e => { const a = e.target.dataset.a; if (a === 'cmp') { compara(Codigo.escribe(p)); marcaHoja(); } if (a === 'hoja') { rebasa(true); } if (a === 'def') location.hash = 'definicion'; });
  let w = innerWidth, h = innerHeight, t; addEventListener('resize', () => { if (innerWidth === w && Math.abs(innerHeight - h) < 90) return; w = innerWidth; h = innerHeight; clearTimeout(t); t = setTimeout(() => { if (fase === 'variacion') pintaHoja(); if (fase === 'comparacion') pintaComp(); }, 200); });
}
const rebasa = todo => { H.base = { ...p }; if (todo) ordena(); pintaHoja(); };
// parejas en las que un eje depende del otro y la hoja saldría repetida
const DEP = { forma: /^(radioSup|radioMedio|l\d)$/, cierres: /^dom/, patron: /^(nlen|filas|mezcla|caras|anl|anillos|anchoAn|cint|centro|diamL|dzL)$/ }, choca = (a, b) => !!(DEP[a]?.test(b) || DEP[b]?.test(a));
function entraHoja() {
  const c = Codigo.escribe(p); if (H.Q.some(q => Codigo.escribe(q) === c)) return pintaHoja();           // se vuelve a la misma hoja, sin recolocarla
  H.base = { ...p }; ordena(); if (!H.mio || !H.orden.includes(H.x) || !H.orden.includes(H.y)) { H.x = H.orden[0]; H.y = H.orden.find(k => k !== H.x && !choca(H.x, k) && !(/^(alto|radio)$/.test(k) && /^(alto|radio)$/.test(H.x))); H.mio = false; } pintaHoja();   // alto con radio solo repetiría la misma proporción

}
function pintaHoja() {
  const mv = innerWidth <= 800, h = $('hoja'), nx = mv ? 4 : 5, ny = mv ? 5 : 4; H.X = serie(H.x, nx); H.Y = serie(H.y, ny); H.Q = H.Y.flatMap(y => H.X.map(x => H.x === 'forma' ? ponE(ponE(H.base, H.y, y), H.x, x) : ponE(ponE(H.base, H.x, x), H.y, y)));
  $('ejel').innerHTML = `<p class="ca2"><span>→</span><span>↓</span></p>` + H.orden.map(k => `<div class="${k === H.x || k === H.y ? 'x' : ''}">` + ['x', 'y'].map(r => `<button data-r="${r}" data-k="${k}" aria-pressed="${H[r] === k}" aria-label="${nomE(k)}, eje ${r === 'x' ? 'horizontal' : 'vertical'}"></button>`).join('') + `<span>${nomE(k)}</span></div>`).join('') + `<p class="sal">` + SALTO.map((n, i) => `<button data-s="${i}" aria-pressed="${i === H.salto}">${n}</button>`).join('') + '</p>';
  $('ejem').innerHTML = ['x', 'y'].map(r => `<label>${r === 'x' ? '→' : '↓'}<select data-r="${r}" aria-label="Eje ${r === 'x' ? 'horizontal' : 'vertical'}">${H.orden.map(k => `<option value="${k}"${H[r] === k ? ' selected' : ''}>${nomE(k)}</option>`).join('')}</select></label>`).join('') + `<label><select data-r="s" aria-label="Salto">${SALTO.map((n, i) => `<option value="${i}"${i === H.salto ? ' selected' : ''}>${n}</option>`).join('')}</select></label>`;
  h.style.gridTemplate = `auto repeat(${ny},minmax(0,1fr)) / ${mv ? '3.6em' : '6em'} repeat(${nx},minmax(0,1fr))`;
  h.innerHTML = '<span></span>' + H.X.map(v => `<span>${txE(H.x, v)}</span>`).join('') + H.Y.map((y, j) => `<span class="z">${txE(H.y, y)}</span>` + H.X.map((x, i) => `<div><button class="la" data-n="${j * nx + i}" aria-label="${nomE(H.x)} ${txE(H.x, x)}, ${nomE(H.y)} ${txE(H.y, y)}"><canvas></canvas></button><button class="mas" data-n="${j * nx + i}"></button></div>`).join('')).join('');
  const C = [...h.querySelectorAll('canvas')], w = C[0].clientWidth, a = C[0].clientHeight, E = H.Q.map(q => { const [d, z] = talla(q); return Math.min(w * .84 / d, a * .88 / z); }), e = Math.min(...E); C.forEach((c, n) => pieza(c, H.Q[n], { e: e * (E[n] / e) ** .75 })); marcaHoja();   // casi todas llenan su celda; el tamaño real solo se insinúa
}
let hal = null;
function marcaHoja() {
  hal?.remove(); hal = null; const c = Codigo.escribe(p), Z = H.Q.map(q => Codigo.escribe(q)); let n = Z.indexOf(c); $('hoja').querySelectorAll('div').forEach((d, i) => { const b = d.firstChild, m = d.lastChild, k = CMP.indexOf(Z[i]) + 1; b.setAttribute('aria-pressed', i === n); m.textContent = k || ''; m.title = k ? 'Quitar de comparación' : 'Comparar'; m.setAttribute('aria-label', m.title); m.setAttribute('aria-pressed', !!k); if (i === n) { hal = document.createElement('canvas'); b.prepend(hal); mancha(hal, b.clientWidth, b.clientHeight); } });
  $('barra').innerHTML = `<span>${[H.x, H.y].map(k => `${nomE(k)}: ${txE(k, deE(p, k))}`).join(', ')}</span><button data-a="cmp">${CMP.includes(c) ? 'Quitar de comparación' : 'Comparar'}</button><button data-a="hoja"${JSON.stringify(H.base) === JSON.stringify(p) ? ' disabled' : ''}>Nueva hoja desde esta</button><button data-a="def">Definir</button>`;
}

// --------------------------------------------------------------- 3 Comparación
let CMP = []; try { CMP = (JSON.parse(localStorage.getItem('fresnel-comparar')) || []).filter(c => Codigo.lee(c)).slice(0, 4); } catch { }
const cuentaC = () => { $('nc').textContent = CMP.length || ''; };
function compara(c) { if (CMP.includes(c)) CMP = CMP.filter(x => x !== c); else CMP = [...CMP, c].slice(-4); try { localStorage.setItem('fresnel-comparar', JSON.stringify(CMP)); } catch { } cuentaC(); if (fase === 'comparacion') pintaComp(); }
function montaComp() {
  cuentaC(); $('comp').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; const c = CMP[b.dataset.c]; if (b.dataset.a === 'quita') compara(c); else if (b.dataset.a === 'mas') compara(Codigo.escribe(p)); else { cambia(Codigo.lee(c), true); location.hash = b.dataset.a === 'def' ? 'definicion' : 'variacion'; } });
}
function pintaComp() {
  const Q = CMP.map(c => valida(Codigo.lee(c))), h = $('comp'), act = Codigo.escribe(p), mas = CMP.includes(act) || CMP.length > 3 ? '' : `<button data-a="mas">Añadir la lámpara actual</button>`;
  if (!Q.length) { h.innerHTML = `<p class="gr">Nada que comparar todavía.</p><p>${mas} <a href="#variacion">Elegir en Variación</a></p>`; return; }
  const dif = Object.keys(DEF).filter(k => Q.some(q => visible(DEF[k], q)) && new Set(Q.map(q => visible(DEF[k], q) ? valDe(q, k) + '|' + (DEF[k][8] ? q[uk(k)] : '') : '–')).size > 1), v = (q, k) => !visible(DEF[k], q) ? '–' : etq(k, valDe(q, k)) + (ops(DEF[k]) || esAuto(k, q[k]) ? '' : enPc(k, q) ? ' %' : DEF[k][5] ? ' ' + DEF[k][5] : '');
  h.innerHTML = `<div class="tc" style="--n:${Q.length}"><span></span>${Q.map((q, i) => `<canvas data-i="${i}" role="img" aria-label="Lámpara ${i + 1}"></canvas>`).join('')}` + dif.map(k => `<span class="k">${nom(k)}</span>` + Q.map(q => `<span>${v(q, k)}</span>`).join('')).join('') + `<span class="k"></span>` + Q.map((q, i) => `<span class="ac"><button data-a="def" data-c="${i}">Definir esta</button><button data-a="var" data-c="${i}">Variar</button><button data-a="quita" data-c="${i}">Quitar</button></span>`).join('') + `</div><p class="pc">${mas}</p>`;
  const C = [...h.querySelectorAll('canvas')], e = Math.min(...Q.map((q, i) => { const [d, z] = talla(q); return Math.min(C[i].clientWidth * .84 / d, C[i].clientHeight * .9 / z); })); C.forEach((c, i) => pieza(c, Q[i], { e }));
}
// guardadas: se abren desde cualquier fase
function archivo(si) { $('arch').hidden = !si; $('barch').setAttribute('aria-expanded', si); if (si) { $('cod').value = Codigo.escribe(p); pieza($('mini'), p, { margen: .86 }); $('nom').textContent = nombra(p); lista(); $('xarch').focus({ preventScroll: true }); } }

// ----------------------------------------------------------------- 4 Definición
let rot = .42, abierto = null, escribe_ = null, rafD = 0;
const pintaDef = () => { cancelAnimationFrame(rafD); rafD = requestAnimationFrame(() => { if (fase !== 'definicion') return; frase(); retrato(); if (ult) { dibS(); dibL(); } }); };
function retrato(r) { const c = $('vd'), w = c.clientWidth, h = c.clientHeight; if (!w) return; const v = pieza(c, p, { margen: .6, rot, q: r ? 1 : 0 }), g = c.getContext('2d'), q = c.width / w; if (ult?.reja && ult.clave === JSON.stringify(p)) { g.setTransform(q, 0, 0, q, 0, 0); flechas(g, v, ult.reja, { largo: Math.min(w, h) * .26 }); g.setTransform(1, 0, 0, 1, 0, 0); } }
function trozos() {                                // la descripción, a trozos: texto, cifra editable o palabra con alternativas
  const T = [], t = s => T.push(s), n = k => T.push({ k }), o = (k, m) => T.push({ o: k, m }), mm = k => { n(k); t(enPc(k, p) ? ' ' + DEF[k][8].t : ' mm'); }, cu = { abierta: 'abierta', cupula: 'en cúpula', tapa: 'con tapa' };
  t('Una pantalla '); o('forma', { cilindro: 'cilíndrica', cono: 'cónica', barril: 'bombeada', cintura: 'entallada', libre: 'de perfil libre' }); t(' de '); n('alto'); t(' mm de alto y ');
  if (libre(p)) { t('radios de '); ['l0', 'l1', 'l2', 'l3', 'l4'].forEach((k, i) => { if (i) t(i === 4 ? ' y ' : ', '); n(k); if (enPc(k, p)) t(' %'); }); t(' mm de abajo arriba'); }
  else { mm('radio'); t(' de radio'); if (p.forma === 'cono') { t(' en la base y '); mm('radioSup'); t(' arriba'); } if (p.forma === 'barril') { t(' en los bordes y '); mm('radioMedio'); t(' en el centro'); } }
  if (p.lados) { t(', con planta de '); n('lados'); t(' lados'); } t(', '); o('cArr', cu); t(' por arriba y '); o('cAba', cu); t(' por abajo. ');
  if (len(p)) { t(p.nlen * p.filas > 1 ? 'La rodean ' : 'La cubre '); n('nlen'); t(p.nlen > 1 ? ' lentes' : ' lente'); if (p.filas > 1) { t(' por fila, en '); n('filas'); t(' filas' + (p.tres === 'si' ? ' alternadas,' : ',')); } t(' de '); if (p.modoAn === 'numero') { n('anl'); t(' anillos'); } else { t('anillos de '); n('anchoAn'); t(' mm'); } }
  else { t('La recorren '); if (p.modoAn === 'numero') { n('anillos'); t(' anillos continuos'); } else { t('anillos continuos de '); n('anchoAn'); t(' mm'); } if (p.caras) { t(' en '); n('caras'); t(' divisiones'); } }
  if (p.pmax) { t(' y hasta '); n('pmax'); t(' mm de relieve'); } else { t(' y relieve '); n('pmax'); } if (len(p) && p.nlen * p.filas > 1) { if (p.mezcla) { t(', que se mezclan un '); n('mezcla'); t(' %'); } else t(', sin mezclarse'); } t('. ');
  if (p.filete) { t('Aristas redondeadas a '); n('filete'); t(' mm. '); }
  T[T.length - 1] = T.at(-1).trimEnd(); return T;
}
const cifra = x => esAuto(x.k, p[x.k]) ? 'automático' : coma(x.abs ? Math.abs(p[x.k]) : p[x.k]);
const plano_ = () => trozos().map(x => typeof x === 'string' ? x : x.o ? x.m[valDe(p, x.o)] : cifra(x)).join('');
function frase() {
  if (escribe_) return; const f = $('frase'); f.innerHTML = trozos().map(x => typeof x === 'string' ? x : x.o ? (abierto === x.o ? opc(x.o).map(o => `<button data-e="${o[0]}" data-o="${x.o}" class="${o[0] === valDe(p, x.o) ? 'x' : ''}">${x.m[o[0]]}</button>`).join(', ') : `<button data-o="${x.o}">${x.m[valDe(p, x.o)]}</button>`) : `<button data-k="${x.k}">${cifra(x)}</button>`).join('').replace(/(<button[^>]*>[^<]*<\/button>)((?: (?:%|mm)\b| %)?[,.]?)/g, (_, b, u) => u ? `<span>${b}${u}</span>` : b);
  f.style.fontSize = ''; if (innerWidth > 800) { const m = f.parentNode.clientHeight - 4; let t = parseFloat(getComputedStyle(f).fontSize); while (f.offsetHeight > m && t > 24) f.style.fontSize = (t -= 1.5) + 'px'; }
}
function montaFicha() {
  $('frase').addEventListener('click', e => { const b = e.target.closest('button'); if (!b) { abierto = null; return frase(); } if (b.dataset.e) { abierto = null; return eligeV(b.dataset.o, b.dataset.e); } if (b.dataset.o) { abierto = b.dataset.o; return frase(); }
    const k = b.dataset.k, i = document.createElement('input'); i.value = tx(k, p[k]); i.inputMode = 'decimal'; i.setAttribute('aria-label', nom(k)); escribe_ = k; b.replaceWith(i); i.focus(); i.select();
    const sal = si => { if (escribe_ !== k) return; escribe_ = null; const v = leeK(k, i.value); if (si && v !== null) cambia({ [k]: ajusta(k, v) }, true); else frase(); }; i.onblur = () => sal(true); i.onkeydown = q => { if (q.key === 'Enter') i.blur(); if (q.key === 'Escape') sal(false); }; });
  const c = $('vd'); let g = null; c.onpointerdown = e => { g = e.clientX; c.setPointerCapture(e.pointerId); }; c.onpointermove = e => { if (g === null) return; rot += (e.clientX - g) * .008; g = e.clientX; cancelAnimationFrame(rafD); rafD = requestAnimationFrame(() => retrato(true)); }; c.onpointerup = c.onpointercancel = () => { if (g !== null) { g = null; cancelAnimationFrame(rafD); retrato(); } };
  $('bcs').onclick = () => { cotasS = !cotasS; $('bcs').setAttribute('aria-pressed', cotasS); dibS(); }; $('gdef').onclick = () => archivo(true);
  $('img').onclick = () => imagen(false); $('imgt').onclick = () => imagen(true);
}
// imagen para guardar: el grano se dibuja a la mitad y se amplía sin suavizar, para que aguante al reducirla
async function imagen(texto) {
  $('msg').textContent = 'Preparando la imagen…'; for (let i = 0; i < 240 && !alDia(); i++) await new Promise(r => setTimeout(r, 250)); if (!alDia()) { $('msg').textContent = 'No se ha podido calcular esta combinación.'; return; } await document.fonts.load('40px Grot');
  const W = 2160, H = texto ? 2700 : 2160, m = 110, c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d'); g.fillStyle = TIN.bgC; g.fillRect(0, 0, W, H); let alto = H, tam = 0, L = [];
  if (texto) { const f = plano_().split(' '); for (tam = 122; tam > 40; tam -= 2) { g.font = `${tam}px Grot`; g.letterSpacing = `${-.04 * tam}px`; g.wordSpacing = `${-.05 * tam}px`; L = ['']; for (const w of f) { const t = L.at(-1) ? L.at(-1) + ' ' + w : w; if (g.measureText(t).width > W - 2 * m) L.push(w); else L[L.length - 1] = t; } if (L.length * tam * 1.09 < 1020) break; } alto = H - L.length * tam * 1.09 - 210; }
  const o = document.createElement('canvas'), v = pieza(o, p, { w: W / 2, h: alto / 2, q: 1, rot, margen: .6 }); g.imageSmoothingEnabled = false; g.drawImage(o, 0, 0, W, alto); g.save(); g.scale(2, 2); flechas(g, v, ult.reja, { largo: Math.min(W, alto) / 2 * .26, g: 1.25 }); g.restore();
  g.fillStyle = TIN.inkC; if (texto) { g.textBaseline = 'alphabetic'; L.forEach((l, i) => g.fillText(l, m - 4, alto + tam * .9 + i * tam * 1.09)); g.letterSpacing = g.wordSpacing = '0px'; g.font = '30px Grot'; g.fillText(Codigo.escribe(p), m, H - 78); }
  const b = await new Promise(r => c.toBlob(r, 'image/png')); return guarda(nombre() + (texto ? '_ficha' : '') + '.png', b);
}

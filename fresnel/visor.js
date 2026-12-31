'use strict';
// Visor 3D, estado, vistas de sección y encendida, exportación y configuraciones guardadas.
const $ = i => document.getElementById(i), es = (x, d = 0) => x.toLocaleString('es-ES', { minimumFractionDigits: d, maximumFractionDigits: d }), INI = Codigo.INI;
const libre = p => p.forma === 'libre', len = p => p.tipo === 'lentes', ani = p => !len(p), cerr = (p, k) => p[k] !== 'abierta', rb = p => libre(p) ? p.l0 : p.u_radio === '%' ? p.alto * p.radio / 100 : p.radio, alt = p => ult ? ult.info.H : p.alto;
// número: [clave, etiqueta, mín, máx, paso, unidad, ayuda, visible si, relativo]   opciones: [clave, etiqueta, [[valor, texto]], 'b'otones | 's'elector, visible si]
const relR = { r: [10, 300], de: rb, t: '% del radio base' }, relA = { r: [-100, 100], de: p => p.alto, t: '% del alto del cuerpo' };
const cie = (n, k, d, q, a) => [n, [
  [k, 'Cierre', [['abierta', 'Abierta'], ['cupula', 'Cúpula'], ['tapa', 'Tapa plana']], 'b'],
  [d, 'Altura de la cúpula', 5, 200, 1, '%', '100 % = media esfera (pastilla). Sigue la curva del cuerpo en barril y libre', p => p[k] === 'cupula'],
  [q, 'Relieve del cierre', [['sigue', 'Continúa el patrón'], ['axial', 'Lente en el eje', len], ['lisa', 'Lisa']], 'b', p => cerr(p, k)],
  [a, 'Abertura', 0, 600, 1, 'mm', 'Diámetro del hueco para cable o portalámparas. 0 = cerrada', p => cerr(p, k)]]];
const G = [
  ['forma', 'Forma', [
    ['Silueta', [
      ['forma', '', [['cilindro', 'Cilindro'], ['cono', 'Cono'], ['barril', 'Barril'], ['libre', 'Libre']], 'b'],
      ['alto', 'Alto del cuerpo', 20, 2000, 1, 'mm', 'Sin contar los cierres'],
      ['radio', 'Radio base', 5, 750, 1, 'mm', 'Interior', p => !libre(p), { r: [5, 300], de: p => p.alto, t: '% del alto: escala toda la pantalla' }],
      ['radioSup', 'Radio arriba', 5, 750, 1, 'mm', '', p => p.forma === 'cono', relR],
      ['radioMedio', 'Radio en el centro', 5, 750, 1, 'mm', '', p => p.forma === 'barril', relR],
      ['l4', 'Radio arriba', 5, 750, 1, 'mm', '', libre, relR], ['l3', 'Radio a ¾', 5, 750, 1, 'mm', '', libre, relR], ['l2', 'Radio a media altura', 5, 750, 1, 'mm', '', libre, relR], ['l1', 'Radio a ¼', 5, 750, 1, 'mm', '', libre, relR], ['l0', 'Radio base', 5, 750, 1, 'mm', '', libre],
      ['lados', 'Lados de la planta', 0, 16, 1, '', '0 = redonda; de 3 en adelante, polígono']]]]],
  ['cierres', 'Cierres', [cie('Arriba', 'cArr', 'domArr', 'patArr', 'agArr'), cie('Abajo', 'cAba', 'domAba', 'patAba', 'agAba'),
    ['', [['canto', 'Radio del canto', 1, 200, 1, 'mm', 'Redondeo entre el cuerpo y la tapa', p => p.cArr === 'tapa' || p.cAba === 'tapa']]]]],
  ['luz', 'Luz', [
    ['Fuente', [
      ['fuente', 'Forma', [['esfera', 'Esfera'], ['tubo', 'Tubo vertical'], ['tuboh', 'Tubo horizontal'], ['disco', 'Disco / COB'], ['aro', 'Aro'], ['caja', 'Caja / panel']], 'b'],
      ['fd', 'Diámetro', 0, 800, .5, 'mm', '', p => p.fuente !== 'caja'], ['fl', 'Largo', 1, 1500, 1, 'mm', '', p => ['tubo', 'tuboh', 'caja'].includes(p.fuente)],
      ['fa', 'Ancho', 1, 800, 1, 'mm', '', p => p.fuente === 'caja'], ['fh', 'Alto', 0, 800, .5, 'mm', '', p => p.fuente === 'caja'], ['fg', 'Grosor del aro', .5, 100, .5, 'mm', '', p => p.fuente === 'aro'],
      ['emision', 'Emite hacia', [['isotropa', 'Todas partes'], ['arriba', 'Arriba'], ['abajo', 'Abajo'], ['fuera', 'Los lados']], 'b']]],
    ['Posición', [
      ['fRef', 'Altura medida desde', [['base', 'Abajo'], ['centro', 'El centro'], ['arriba', 'Arriba']], 'b'],
      ['fOff', 'Distancia', -2000, 4000, 1, 'mm', ' ', , { r: [-100, 100], de: alt, t: '% de la altura total' }],
      ['focoX', 'Desplazamiento lateral', -500, 500, 1, 'mm', '0 = en el eje', , { r: [-100, 100], de: rb, t: '% del radio base' }]]]]],
  ['lente', 'Lente', [
    ['Patrón', [
      ['tipo', '', [['lentes', 'Lentes proyectadas'], ['anillos', 'Anillos continuos']], 'b'],
      ['nlen', 'Lentes alrededor', 1, 24, 1, '', '', len], ['filas', 'Filas de lentes', 1, 12, 1, '', '1 lente x 1 fila = una sola lente', len], ['tres', 'Filas alternadas (2 filas o más)', [['no', 'No'], ['si', 'Sí']], 'b', len],
      ['mezcla', 'Interferencia', 0, 100, 1, '%', '0 = cada lente se corta donde empieza la otra. Al subir, los anillos se cruzan como ondas', p => len(p) && (p.nlen * p.filas > 1 || cerr(p, 'cArr') && p.patArr === 'axial' || cerr(p, 'cAba') && p.patAba === 'axial')],
      ['caras', 'Divisiones verticales', 0, 180, 1, '', '0 = anillos circulares continuos, sin caras', ani]]],
    ['Anillos', [
      ['modoAn', 'Definir por', [['numero', 'Cantidad'], ['ancho', 'Ancho']], 'b'],
      ['anl', 'Anillos por lente', 2, 80, 1, '', 'Decide su ancho: radio de la lente entre este número', p => len(p) && p.modoAn === 'numero'], ['anillos', 'Anillos', 3, 150, 1, '', 'De extremo a extremo del patrón', p => ani(p) && p.modoAn === 'numero'],
      ['anchoAn', 'Ancho de anillo', .5, 150, .5, 'mm', 'Al cambiar las medidas, cambia la cantidad', p => p.modoAn === 'ancho'],
      ['cint', 'Diámetro del círculo interior', 0, 600, 1, 'mm', '0 = como un anillo más. Al agrandarlo sustituye a los primeros anillos; los demás conservan su ancho', len, { r: [0, 90], de: () => ult?.info.diamLente || 100, t: '% del diámetro de la lente' }],
      ['centro', 'Zona central', 0, 1500, 1, 'mm', 'Sección frente al foco. 0 = igual que los demás anillos', ani, { r: [0, 90], de: p => p.alto, t: '% del alto del cuerpo' }],
      ['perfilA', 'Perfil', [['fresnel', 'Diente Fresnel'], ['onda', 'Onda suave']], 'b', p => len(p) && p.perfilA === 'onda'],
      ['pmax', 'Relieve máximo', 0, 150, .5, 'mm', 'Auto = el que pida la óptica, hasta 1,5 veces el ancho del anillo. Cuánto sobresalen. Si la óptica pide más, se recorta y concentra menos']]],
    ['Tamaño y posición de cada lente', [
      ['diamL', 'Diámetro máximo', 0, 1500, 1, 'mm', '0 = automático. Con un valor, fuera queda la pared lisa', len, { r: [0, 300], de: () => ult?.info.sep || 100, t: '% de la distancia entre lentes' }],
      ['cRef', 'Altura de los centros', [['foco', 'La del foco'], ['base', 'Abajo'], ['centro', 'Centro'], ['arriba', 'Arriba']], 's', p => len(p) && p.filas === 1],
      ['dzL', 'Subir o bajar los centros', -2000, 2000, 1, 'mm', 'Al alejarlos del foco, el haz se inclina', len, relA]], len]]],
  ['acabado', 'Acabado', [
    ['Aristas', [['filete', 'Radio de filete', 0, 20, .1, 'mm', 'Redondea crestas y valles, también en el STL. Donde no cabe, se reduce solo. Cuanto mayor, menos concentra la luz', p => ani(p) || p.perfilA !== 'onda']]],
    ['Difusión', [['difV', 'Apertura del haz', 0, 35, 1, '±°', 'Curva cada diente para abrir la luz'], ['difH', 'Apertura horizontal', 0, 35, 1, '±°', 'Ensancha la franja iluminada', p => ani(p) && (p.caras > 0 || p.lados > 0 || p.focoX != 0)], ['rugosidad', 'Dispersión del acabado', 0, 20, .5, '°', 'Solo afecta a la simulación: 0 pulido, 10 mate']]],
    ['Fabricación', [['material', 'Material', [['resina', 'Resina (n 1,51)'], ['pmma', 'PMMA (n 1,49)'], ['petg', 'PETG (n 1,57)'], ['pla', 'PLA (n 1,46)'], ['pc', 'Policarbonato (n 1,585)']], 's'], ['cara', 'Relieve en la cara', [['exterior', 'Exterior'], ['interior', 'Interior']], 'b'], ['espesor', 'Pared mínima', .8, 15, .1, 'mm'], ['borde', 'Aro liso en los bordes abiertos', 0, 100, .5, 'mm'],
      ['segmentos', 'Tramos por diente', 1, 16, 1, '', '1 = diente de cara recta, más fácil de mecanizar', ani], ['celda', 'Triángulo del STL', 0, 2, .05, 'mm', 'Auto = según el tamaño de la pieza. Los bordes de los anillos salen limpios con cualquier valor. 0,8 basta para casi todo; más pequeño pesa más']]]]]];
const DEF = {}; for (const [, , gs] of G) for (const [, cs] of gs) for (const d of cs) DEF[d[0]] = d;
DEF.forma[2] = [['cilindro', 'Cilindro'], ['cono', 'Cono'], ['barril', 'Bombé'], ['cintura', 'Cintura'], ['libre', 'Libre']];   // «Cintura» es un bombé con el centro más estrecho
const ops = d => Array.isArray(d[2]), uk = k => /^l[1-4]$/.test(k) ? 'u_l' : 'u_' + k, visible = (d, p) => { const f = d[ops(d) ? 4 : 7]; return f ? f(p) : true; };
const LOG = /^(radio|radioSup|radioMedio|l\d|alto)$/, enPc = (k, q) => DEF[k][8] && q[uk(k)] === '%', rango = (k, q) => enPc(k, q) ? DEF[k][8].r : [DEF[k][2], DEF[k][3]];
const AUTO = { pmax: i => i.prof, celda: i => i.celdaAuto }, esAuto = (k, v) => k in AUTO && !v;   // aquí 0 es «Auto»; la función dice cuánto sale
const pistas = { celda: () => [.15, 2], fOff: q => { const h = alt(q); return q.fRef === 'centro' ? [-h / 2, h / 2] : [0, h]; }, dzL: q => [-q.alto / 2, q.alto / 2], centro: q => [0, q.alto], focoX: q => [-rb(q), rb(q)], diamL: q => [0, Math.max(100, rb(q) * 3)], cint: q => [0, Math.max(50, rb(q) * 1.5)], pmax: q => [.5, Math.max(20, rb(q) * .4)], fd: q => [0, 2 * rb(q)], fl: q => [1, Math.max(2 * rb(q), q.alto)], fa: q => [1, 2 * rb(q)], fh: q => [0, q.alto], canto: q => [1, Math.max(10, rb(q) * .45)], agArr: q => [0, 2 * rb(q)], agAba: q => [0, 2 * rb(q)], filete: () => [0, 6] };
const movil = Math.min(screen.width, screen.height) < 700;
const TIP = [['G9', { fuente: 'tubo', fd: 15, fl: 40 }], ['E14 vela', { fuente: 'tubo', fd: 35, fl: 70 }], ['E27 estándar', { fuente: 'esfera', fd: 60 }], ['E27 globo 95', { fuente: 'esfera', fd: 95 }], ['E27 globo 125', { fuente: 'esfera', fd: 125 }], ['E27 tubular 300', { fuente: 'tubo', fd: 30, fl: 280 }], ['COB 15 mm hacia arriba', { fuente: 'disco', fd: 15, emision: 'arriba' }], ['Tubo T5 de 300', { fuente: 'tubo', fd: 16, fl: 300 }], ['Aro de tira LED 100', { fuente: 'aro', fd: 100, fg: 8, emision: 'fuera' }]];
let p = { ...INI }, hist = [], ult = null, sim = null, extra = null, cam = { a: -.5, e: .3, d: 1.28 }, zoom = null, W, pid = 0, ocupado = false, estilo = 'solido', corte = false, conRayos = true, cotas = false;
const valida = q => {                          // claves conocidas, en rango y redondeadas a su paso
  if (q && q.tipo && !('fRef' in q)) q = Codigo.migra(q);
  const r = Codigo.redondea({ ...INI, ...q });
  for (const k in DEF) if (!ops(DEF[k])) { const [a, b] = rango(k, r); r[k] = Math.min(b, Math.max(a, r[k])); }
  if (r.lados && r.lados < 3) r.lados = 3; if (r.celda && r.celda < .15) r.celda = .15;
  if (ani(r)) for (const k of ['patArr', 'patAba']) if (r[k] === 'axial') r[k] = 'sigue';   // en anillos continuos es lo mismo
  return r;
};
const fijo = (x, d) => +x.toFixed(d);
// ------------------------------------------------- ajustes de vista
// No cambian la pieza ni su código: se recuerdan en este navegador.
// número: [clave, etiqueta, mín, máx, paso, unidad, inicial]   lista: [clave, etiqueta, [[valor, texto]]]   color: [clave, etiqueta, variable CSS]
const en3 = () => true, VG = [
  ['Página', () => true, [['tm', 'Tema', [['sis', 'El del sistema'], ['claro', 'Claro'], ['oscuro', 'Oscuro']]], ['ib', 'Tinta del menú', 0, 400, 5, '%', 100], ['bl', 'Desenfoque del menú', 0, 3, .05, 'px', 0], ['ig', 'Tinta de los gráficos', 0, 400, 5, '%', 100]]],
  ['Rayos', () => true, [['rn', 'Cantidad', 10, 400, 5, '%', 100], ['rl', 'Largo', 20, 300, 5, '%', 100], ['rg', 'Grosor', .5, 8, .1, 'px', 2.2], ['rf', 'Punta de flecha', 0, 30, .5, 'px', 9], ['ro', 'Opacidad', 5, 100, 1, '%', 100], ['cr', 'Color de la luz', '--luz']]],
  ['Sólido', () => en3() && estilo === 'solido', [['tr', 'Trama', [['punto', 'Punteada'], ['raya', 'Rayada']]], ['tg', 'Grano', .5, 6, .1, 'px', .5], ['dt', 'Detalle del relieve', 0, 300, 5, '%', 100], ['cn', 'Contorno', 0, 4, .1, 'px', 1], ['si', 'Luz principal', 0, 250, 5, '%', 100], ['sr', 'Luz de relleno', 0, 250, 5, '%', 100], ['sg', 'Giro de la luz', -180, 180, 5, '°', 0], ['sb', 'Brillo', 0, 100, 1, '%', 8], ['ct', 'Contraste de valles', 0, 200, 5, '%', 100], ['cp', 'Color de la pieza', '--pieza']]],
  ['Líneas', () => en3() && estilo === 'lineas', [['lg', 'Grosor de línea', .5, 6, .1, 'px', 1], ['ls', 'Grosor de silueta', 0, 400, 10, '%', 100]]],
  ['Malla', () => en3() && estilo === 'malla', [['md', 'Densidad', 25, 300, 5, '%', 100], ['mg', 'Grosor de línea', .5, 6, .1, 'px', 1]]],
  ['Corte', () => corte, [['kg', 'Giro del corte', -180, 180, 1, '°', 0], ['ka', 'Apertura', 10, 170, 1, '°', 90]]],
  ['Encendida', () => true, [['fe', 'Fondo', [['tema', 'El del tema'], ['claro', 'Blanco, luz negra'], ['oscuro', 'Negro, luz blanca']]], ['gr', 'Grano', .3, 8, .1, 'px', .3], ['ex', 'Exposición', 10, 500, 5, '%', 100], ['eg', 'Contraste', 30, 250, 5, '%', 100]]],
  ['Cámara y fondo', () => true, [['rt', 'Retícula', [['si', 'Sí'], ['no', 'No']]], ['fv', 'Campo de visión', 5, 90, 1, '°', 32], ['cf', 'Fondo', '--con']]]];
const VD = {}; for (const [, , cs] of VG) for (const d of cs) VD[d[0]] = d;
const esColor = d => typeof d[2] === 'string', VINI = Object.fromEntries(Object.values(VD).map(d => [d[0], esColor(d) ? '' : ops(d) ? d[2][0][0] : d[6]]));
let V = { ...VINI }; try { const g = JSON.parse(localStorage.getItem('fresnel-vista-6') || localStorage.getItem('fresnel-vista-5') || localStorage.getItem('fresnel-vista-4') || localStorage.getItem('fresnel-vista-3') || localStorage.getItem('fresnel-vista-2')) || {}; if (!localStorage.getItem('fresnel-vista-6')) { delete g.ib; delete g.bl; } if (!['4', '5', '6'].some(v => localStorage.getItem('fresnel-vista-' + v))) { delete g.gr; delete g.tg; } for (const k in VD) if (ops(VD[k])) { if (VD[k][2].some(o => o[0] === g[k])) V[k] = g[k]; } else if (esColor(VD[k]) ? /^#[0-9a-f]{6}$/i.test(g[k]) : Number.isFinite(g[k])) V[k] = esColor(VD[k]) ? g[k] : Math.min(VD[k][3], Math.max(VD[k][2], g[k])); } catch { }
$('ver').innerHTML = `<div class="vt"><b>Ajustes</b><button id="vcero">Restablecer</button><button id="vx" aria-label="Cerrar">Cerrar</button></div><div id="vc">` + VG.map(([t, , cs], i) => `<fieldset id="vg${i}"><legend>${t}</legend>` + cs.map(d => `<div class="c" id="c-${d[0]}"><label for="i-${d[0]}">${d[1]}</label><div>` + (ops(d) ? `<select id="i-${d[0]}">${d[2].map(o => `<option value="${o[0]}">${o[1]}</option>`).join('')}</select>` : esColor(d) ? `<button class="un" data-auto="${d[0]}" title="Volver al color automático">auto</button><input type="color" id="i-${d[0]}">` : `<input type="number" inputmode="decimal" id="i-${d[0]}" min="${d[2]}" max="${d[3]}" step="${d[4]}"><span class="un">${d[5]}</span>`) + '</div></div>').join('') + '</fieldset>').join('') + '</div>';
const aHex = c => '#' + c.match(/[\d.]+/g).slice(0, 3).map(x => Math.round(x).toString(16).padStart(2, '0')).join('');
function tintaPagina() {                       // el mismo efecto para textos y sección, con filtros SVG
  const k = V.ib / 100, t = k, h = document.documentElement; h.classList.toggle('tinta', k > 0 || V.bl > 0); h.classList.toggle('tintag', V.ig > 0);
  { const f = $('fg'), z = V.ig / 100; f.querySelector('feGaussianBlur').setAttribute('stdDeviation', .26 * z); f.querySelector('feDisplacementMap').setAttribute('scale', .95 * z); }
  for (const [id, m, g] of [['fb', 1, .06], ['fs', 1, .06]]) {
    const f = $(id), [a, b] = f.querySelectorAll('feGaussianBlur'), q = f.querySelector('feFuncA'), u = Math.min(1, k); a.setAttribute('stdDeviation', .26 * t * m); f.querySelector('feDisplacementMap').setAttribute('scale', .95 * t * m); b.setAttribute('stdDeviation', V.bl * (id === 'fb' ? .6 : .52));
    q.setAttribute('slope', 1 + 1.3 * u); q.setAttribute('intercept', -.5 * u + g * Math.max(0, k - 1));
  }
}
function temaVista() {
  if (V.tm === 'sis') delete document.documentElement.dataset.tema; else document.documentElement.dataset.tema = V.tm;
  tintaPagina();                         // colores propios; con un fondo elegido, los textos se adaptan a él
  const e = $('esc').style; for (const [k, v] of [['cr', '--luz'], ['cp', '--pieza'], ['cf', '--con']]) V[k] ? e.setProperty(v, V[k]) : e.removeProperty(v);
  const blanca = V.cr && Math.min(...[1, 3, 5].map(i => parseInt(V.cr.slice(i, i + 2), 16))) > 215;
  for (const o of [e, document.documentElement.style]) V.cr ? o.setProperty('--hilo', blanca ? 'var(--ink)' : V.cr) : o.removeProperty('--hilo');
  e.setProperty('--borde', blanca ? '#0a0a0a' : 'var(--con)');
  $('lz').style.colorScheme = V.fe === 'claro' ? 'light' : V.fe === 'oscuro' ? 'dark' : '';
  if (V.cf) { const [a, b, c] = [1, 3, 5].map(i => parseInt(V.cf.slice(i, i + 2), 16)); e.colorScheme = .3 * a + .59 * b + .11 * c > 130 ? 'light' : 'dark'; } else e.colorScheme = '';
}
function pintaVer() {
  VG.forEach(([, f], i) => { $('vg' + i).hidden = !f(); }); 
  for (const k in VD) { const i = $('i-' + k); if (esColor(VD[k])) { i.value = V[k] || aHex(color(VD[k][2])); i.previousSibling.style.visibility = V[k] ? '' : 'hidden'; } else if (document.activeElement !== i) i.value = V[k]; }
}
let tHaz;
function ponV(o) {
  Object.assign(V, o); try { localStorage.setItem('fresnel-vista-6', JSON.stringify(V)); } catch { } temaVista(); pintaVer(); const h = k => k in o;
  if (h('kg') || h('ka')) pide();
  if (h('rn') || h('md')) { clearTimeout(tHaz); tHaz = setTimeout(() => { if (h('rn')) W.postMessage({ haz: densR() }); if (h('md')) pideExtra(); }, 120); }
  if (!(Object.keys(o).length === 1 && h('fv'))) malla3(); dibuja();
}
function abreVer(v) { $('ver').hidden = !v; $('bver').setAttribute('aria-expanded', v); if (v) pintaVer(); }
$('bver').onclick = () => abreVer($('ver').hidden); $('vx').onclick = () => { abreVer(false); $('bver').focus(); };
$('vcero').onclick = () => ponV({ ...VINI });
$('ver').addEventListener('keydown', e => { if (e.key === 'Escape') $('vx').click(); });
$('ver').addEventListener('input', e => { const k = e.target.id.slice(2), d = VD[k]; if (!d || e.target.value === '') return; if (esColor(d) || ops(d)) return ponV({ [k]: e.target.value }); const v = +e.target.value; if (v >= d[2] && v <= d[3]) ponV({ [k]: v }); });
$('ver').addEventListener('change', e => { const k = e.target.id.slice(2), d = VD[k]; if (d && !esColor(d) && !ops(d)) { if (e.target.value !== '') ponV({ [k]: Math.min(d[3], Math.max(d[2], +e.target.value)) }); e.target.value = V[k]; } });
$('ver').addEventListener('click', e => { const k = e.target.dataset.auto; if (k) ponV({ [k]: '' }); });
$('ver').addEventListener('dblclick', e => { const k = e.target.closest('label')?.htmlFor?.slice(2); if (VD[k]) { document.activeElement.blur(); ponV({ [k]: VINI[k] }); } });
let temp, espera = false, clave = '', claveR = '';          // clave: parámetros del último cálculo fino pedido
let fina = false, exporta = false;             // hay una malla fina a medias / un archivo generándose
function motor() { W?.terminate(); W = new Worker('motor.js'); W.onmessage = recibe; W.onerror = () => { $('err').hidden = false; $('err').textContent = 'No se ha podido cargar el motor de cálculo. Recarga la página.'; }; fina = espera = false; }
const alDia = () => !!ult && !ult.rapido && ult.clave === JSON.stringify(p);
const densR = () => V.rn / (movil ? 350 : 200);
const conV = o => ({ ...o, corteG: V.kg * Math.PI / 180, corteA: V.ka * Math.PI / 180 });
function pide(ya) {
  if (JSON.stringify(p) !== bienvenida) { bienvenida = ''; try { localStorage.setItem('fresnel3', JSON.stringify(p)); } catch { } }
  // borrador inmediato mientras se arrastra; malla fina y simulación al parar
  clearTimeout(temp); const id = ++pid;
  if (fina && !exporta) motor();               // el cambio cancela el cálculo anterior: si no, habría que esperarlo entero
  if (!espera) { espera = true; claveR = JSON.stringify(p); W.postMessage({ id, rapido: true, dens: densR(), p: conV({ ...p, rejilla: len(p) && p.nlen * p.filas > 6, celda: 0, tope: 36000 }) }); }
  temp = setTimeout(() => { fina = true; clave = JSON.stringify(p); W.postMessage({ id: ++pid, dens: densR(), p: conV({ ...p, celda: 0, tope: (movil ? 90000 : 220000) / (len(p) && p.nlen * p.filas > 6 ? 2 : 1) }) }); }, ya ? 0 : 380);
}
let antes = null;                              // valor previo al gesto, para deshacer
function cambia(o, fin) {
  if (!antes) antes = { ...p };
  p = valida({ ...p, ...o });
  if (fin) { if (JSON.stringify(antes) !== JSON.stringify(p)) hist.push(antes); antes = null; if (hist.length > 60) hist.shift(); }
  pinta(); pide();
}
// valor arrastrable: a los lados cambia, un toque sin mover lo abre para escribir
function arrastrable(raiz, { lee, def, rango, span, log, pon, toca }) {
  let g = null;
  raiz.addEventListener('pointerdown', e => { const i = e.target; if (i.type !== 'number' || e.button || document.activeElement === i) return; if (e.pointerType === 'mouse') e.preventDefault(); const k = i.id.slice(2); toca?.(k); g = { i, k, id: e.pointerId, x: e.clientX, v: lee(k), u: span(k), mueve: false }; i.setPointerCapture(e.pointerId); });
  raiz.addEventListener('pointermove', e => {
    if (!g || e.pointerId !== g.id) return; if (!g.mueve && Math.abs(e.clientX - g.x) < 4) return; if (!g.mueve) { g.mueve = true; g.x = e.clientX; g.i.classList.add('tira'); g.i.blur(); }
    const f = e.shiftKey ? 10 : e.ctrlKey || e.metaKey ? .1 : 1, d = (e.clientX - g.x) * f, { k } = g, q = def(k)[4], [a, b] = rango(k); g.x = e.clientX;
    g.v = log(k) ? g.v * Math.exp(d * .005) : g.v + d * g.u / 300; g.v = Math.min(b, Math.max(a, g.v)); const v = fijo(Math.round(g.v / q) * q, 3); if (v !== lee(k)) pon(k, v, false);
  });
  const fin = e => { if (!g || e.pointerId !== g.id) return; const { i, k, mueve } = g; g = null; i.classList.remove('tira'); if (mueve) { i.blur(); pon(k, lee(k), true); } else if (e.type === 'pointerup') { i.focus(); i.select(); } };
  raiz.addEventListener('pointerup', fin); raiz.addEventListener('pointercancel', fin);
  raiz.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.type === 'number') e.target.blur(); });
}
arrastrable($('ver'), { lee: k => V[k], def: k => VD[k], rango: k => [VD[k][2], VD[k][3]], log: () => false, span: k => VD[k][3] - VD[k][2], pon: (k, v) => ponV({ [k]: v }) });
function elige(k, v) {
  if (k === 'fRef' && ult) {                   // cambia la referencia sin mover el foco
    const H = ult.info.H, z = ult.info.focoZ, d = v === 'base' ? z : v === 'arriba' ? H - z : z - H / 2; return cambia({ fRef: v, fOff: Math.round(p.u_fOff === '%' ? 100 * d / H : d) }, true);
  }
  cambia({ [k]: v, ...(k === 'tres' && v === 'si' && p.filas < 2 ? { filas: 2 } : {}) }, true);
}
$('des').onclick = () => { p = hist.pop(); pinta(); pide(true); };

// ------------------------------------------------------------------ vistas
const color = (v, en = 'esc') => { const s = document.createElement('i'); s.style.color = `var(${v})`; $(en).append(s); const c = getComputedStyle(s).color; s.remove(); return `rgb(${c.match(/[\d.]+/g).slice(0, 3).map(x => Math.round(x)).join(',')})`; };
const boton = (b, f) => { $(b).onclick = () => { $(b).setAttribute('aria-pressed', f()); malla3(); if (!$('ver').hidden) pintaVer(); dibuja(); }; };
boton('corte', () => corte = !corte); boton('brayos', () => conRayos = !conRayos); boton('bcotas', () => cotas = !cotas);
const pideExtra = () => { if (estilo !== 'solido' && ult) W.postMessage({ estilo, dens: V.md / 100 }); };
function ponEstilo(e) { estilo = e; for (const b of $('estilos').children) b.setAttribute('aria-pressed', b.dataset.e === e); extra = null; pideExtra(); malla3(); if (!$('ver').hidden) pintaVer(); dibuja(); }
$('estilos').onclick = e => { if (e.target.dataset.e) ponEstilo(e.target.dataset.e); };

let cielo; const luces = [];
let RT, RZ, tinta3;
let R3, esc, cam3, camP, camO, orto = false, grupo, gCot, marcas = [];
function inicia3() {
  if (!self.THREE) throw 0;
  R3 = new THREE.WebGLRenderer({ canvas: $('v3'), antialias: true, alpha: true });
  R3.localClippingEnabled = true; esc = new THREE.Scene(); camP = new THREE.PerspectiveCamera(32, 1, 1, 20000); camO = new THREE.OrthographicCamera(-1, 1, 1, -1, 1, 20000); cam3 = camP;
  esc.add(cielo = new THREE.HemisphereLight(0xffffff, 0x4a4a50, .52)); resPx.value = new THREE.Vector2(1, 1);
  // luz principal rasante desde la izquierda, relleno a la derecha
  for (const c of [camP, camO]) { for (const [k, i, x, y, z] of [[0xffffff, .66, -2.4, 1.7, .9], [0xffffff, .3, 2.2, .3, 1.2]]) { const l = new THREE.DirectionalLight(k, i); c.add(l, l.target); l.position.set(x, y, z); luces.push([l, i, i > .5 ? 'si' : 'sr', [x, y, z]]); } esc.add(c); }
}
const segs = (v, c, o = {}) => { const k = new THREE.BufferGeometry(); k.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); return new THREE.LineSegments(k, new THREE.LineBasicMaterial({ color: c, ...o })); };
// Líneas con grosor en píxeles y punta de flecha opcional: una tira y un triángulo por tramo, orientados en pantalla.
// v: x,y,z de los dos extremos; k: r,g,b,a de los dos extremos; punta: 1 si el tramo acaba en flecha
function trazos(v, k, punta, grosor, flecha, rec = {}, borde = 0) {
  const T = THREE, g = new T.InstancedBufferGeometry(), n = v.length / 6, F = v instanceof Float32Array ? v : Float32Array.from(v), C = Float32Array.from(k);
  g.setAttribute('position', new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0, 0, -1, 1, 0, 1, 1, 1, 0, 1, .3, 0, 1], 3)); g.setIndex([0, 1, 2, 0, 2, 3, 4, 6, 7, 7, 6, 5]);
  const a = new T.InstancedInterleavedBuffer(F, 6), c = new T.InstancedInterleavedBuffer(C, 8); g.setAttribute('pa', new T.InterleavedBufferAttribute(a, 3, 0)); g.setAttribute('pb', new T.InterleavedBufferAttribute(a, 3, 3)); g.setAttribute('ca', new T.InterleavedBufferAttribute(c, 4, 0)); g.setAttribute('cb', new T.InterleavedBufferAttribute(c, 4, 4)); g.setAttribute('fl', new T.InstancedBufferAttribute(Float32Array.from(punta), 1)); g.instanceCount = n;
  const m = new T.ShaderMaterial({ uniforms: { res: resPx, gr: { value: grosor }, fle: { value: flecha }, bo: { value: borde } }, transparent: true, depthWrite: false, side: T.DoubleSide, clipping: !!rec.clippingPlanes, ...rec,
    vertexShader: `attribute vec3 pa, pb; attribute vec4 ca, cb; attribute float fl; uniform vec2 res; uniform float gr, fle, bo; varying vec4 col;
#include <clipping_planes_pars_vertex>
void main() {
  vec4 a = modelViewMatrix * vec4(pa, 1.), b = modelViewMatrix * vec4(pb, 1.); float zn = -projectionMatrix[3][2] / (projectionMatrix[2][2] - 1.) * .5;
  if (projectionMatrix[3][3] < .5) { zn = -abs(projectionMatrix[3][2] / (projectionMatrix[2][2] - 1.)) * 1.01; if (a.z > zn && b.z <= zn) a = mix(a, b, (zn - a.z) / (b.z - a.z)); else if (b.z > zn && a.z <= zn) b = mix(b, a, (zn - b.z) / (a.z - b.z)); }
  vec4 A = projectionMatrix * a, B = projectionMatrix * b; vec2 sa = A.xy / A.w * res * .5, sb = B.xy / B.w * res * .5, d = sb - sa; float l = length(d); d = l > 1e-3 ? d / l : vec2(1., 0.); vec2 n = vec2(-d.y, d.x);
  float L = fl * min(fle, l * .6), cor = l > 0. ? L * .65 / l : 0.; float t; vec2 o;
  if (position.z < .5) { t = position.x * (1. - cor); o = n * position.y * (gr * .5 + bo) + d * bo * (position.x * (1. - fl) - 1. + position.x) * step(.01, bo); }
  else { t = 1.; o = -d * L * (1. - position.x) + n * position.y * L * .44 + (position.x > .9 ? d * bo * 2.6 : position.y != 0. ? -d * bo * 1.1 + n * position.y * bo * 1.6 : -d * bo); if (L < .01) o = vec2(0.); }
  vec4 P = mix(A, B, clamp(position.z < .5 ? (t * A.w) / (B.w + t * (A.w - B.w)) : 1., 0., 1.)); P.xy += o / res * 2. * P.w; gl_Position = P; col = mix(ca, cb, t);
  vec4 mvPosition = mix(a, b, t);
#include <clipping_planes_vertex>
}`, fragmentShader: `varying vec4 col;
#include <clipping_planes_pars_fragment>
void main() {
#include <clipping_planes_fragment>
  gl_FragColor = col; }` });
  const o = new T.Mesh(g, m); o.frustumCulled = false; return o;
}
const resPx = { value: null };
function geoFuente() {
  const T = THREE, r = Math.max(p.fd / 2, .8), giro = g => g.rotateX(Math.PI / 2);
  return { esfera: () => new T.SphereGeometry(r, 28, 18), tubo: () => giro(new T.CylinderGeometry(r, r, p.fl, 28)), tuboh: () => new T.CylinderGeometry(r, r, p.fl, 28).rotateZ(Math.PI / 2), disco: () => giro(new T.CylinderGeometry(r, r, Math.max(.6, r * .06), 36)), aro: () => new T.TorusGeometry(r, p.fg / 2, 12, 60), caja: () => new T.BoxGeometry(p.fl, p.fa, Math.max(p.fh, .6)) }[p.fuente]();
}
const textoFuente = () => ({ esfera: `Ø ${es(p.fd, p.fd % 1 ? 1 : 0)}`, tubo: `Ø ${es(p.fd)} × ${es(p.fl)}`, tuboh: `Ø ${es(p.fd)} × ${es(p.fl)}`, disco: `Ø ${es(p.fd)}`, aro: `Ø ${es(p.fd)}, grosor ${es(p.fg)}`, caja: `${es(p.fl)} × ${es(p.fa)} × ${es(p.fh)}` })[p.fuente] + ' mm';
const mediaFuente = () => ({ esfera: [p.fd / 2, p.fd / 2], tubo: [p.fd / 2, p.fl / 2], tuboh: [p.fl / 2, p.fd / 2], disco: [p.fd / 2, 0], aro: [p.fd / 2 + p.fg / 2, p.fg / 2], caja: [p.fl / 2, p.fh / 2] })[p.fuente];
const xFoco = () => p.u_focoX === '%' ? rb(p) * p.focoX / 100 : p.focoX;
// cotas comunes a 3D y sección: [x1, z1, x2, z2, texto, x del texto, z del texto]
function listaCotas() {
  const i = ult.info, D = i.diam, a = D * .57, b = i.z0 - i.alto * .07, f = i.focoZ, ref = { base: 0, centro: i.H / 2, arriba: i.H }[p.fRef], x = xFoco(), [mx] = mediaFuente(), t = D * .02;
  const o = [[a, i.z0, a, i.z1, `${es(i.alto)} mm`, a, i.z0 + i.alto * .82], [-D / 2, b, D / 2, b, `Ø ${es(D)} mm`, 0, b], [x + mx, f, a * .8, f, textoFuente(), a * .62, f]];
  if (Math.abs(f - ref) > .5) o.push([-a, ref, -a, f, `${es(Math.abs(f - ref))} mm desde ${{ base: 'abajo', centro: 'el centro', arriba: 'arriba' }[p.fRef]}`, -a, (f + ref) / 2], [-a, f, x - mx, f]); else o.push([-a, f, x - mx, f, `foco a ${es(f)} mm`, -a, f]);
  for (const c of o.slice(0, 2)) c.t = t; return o;
}
// ruido azul de 64 × 64: umbrales repartidos sin grumos, para que el punteado conserve el dibujo del relieve
let rAzul; function ruidoAzul() {
  if (rAzul) return rAzul; const N = 64, M = N * N; let a = new Float32Array(M), z = 11; for (let i = 0; i < M; i++) { z = z * 16807 % 2147483647; a[i] = z / 2147483647; }
  const K = [.05, .24, .42, .24, .05], b = new Float32Array(M), c = new Float32Array(M), O = Uint16Array.from({ length: M }, (_, i) => i);
  for (let v = 0; v < 14; v++) {
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let t = 0; for (let q = -2; q <= 2; q++) t += K[q + 2] * a[y * N + (x + q + N) % N]; b[y * N + x] = t; }
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { let t = 0; for (let q = -2; q <= 2; q++) t += K[q + 2] * b[(y + q + N) % N * N + x]; c[y * N + x] = t; }
    for (let i = 0; i < M; i++) a[i] -= c[i]; O.sort((i, j) => a[i] - a[j]); O.forEach((i, j) => a[i] = j / M);
  }
  const d = new Uint8Array(4 * M); a.forEach((x, i) => d.fill(x * 255, 4 * i, 4 * i + 4)); rAzul = new THREE.DataTexture(d, N, N); rAzul.wrapS = rAzul.wrapT = THREE.RepeatWrapping; rAzul.needsUpdate = true; return rAzul;
}
// el tono de los valles viene en los colores de vértice; ct lo suaviza o lo acentúa
const UZ = { zt: { value: null }, zc: { value: null }, zp: { value: null }, zr: { value: null }, zd: { value: 0 } };   // profundidad de la pieza y medidas para leerla
function matSolido(rec) {
  const I = ult.info;
  const b = V.sb / 100, m = new THREE.MeshPhongMaterial({ color: new THREE.Color(color('--pieza')), vertexColors: true, side: THREE.DoubleSide, shininess: 22 + 90 * Math.max(0, b - .08), specular: new THREE.Color(b, b, b), ...rec }), ct = (V.ct / 100).toFixed(2);
  m.onBeforeCompile = s => {
    for (const k in UZ) s.uniforms[k] = UZ[k];
    // lee la profundidad de los píxeles vecinos: dónde hay valle, cresta o un borde que tapa lo de detrás
    s.fragmentShader = `uniform sampler2D zt; uniform vec4 zc; uniform vec4 zp; uniform vec2 zr; uniform float zd;
      float zl(vec2 q) { float z = texture2D(zt, q / zc.xy).x; return z > .99999 ? 1e6 : zp.z > .5 ? zp.x + z * (zp.y - zp.x) : zp.x * zp.y / (zp.y - z * (zp.y - zp.x)); }
      vec2 relieveZ(out float borde) {
        float d = zl(gl_FragCoord.xy), H = zc.z, wp = zp.z > .5 ? zp.w : zp.w * d, rr = clamp(zc.w * .42 / wp, 2. * zr.y, 16. * zr.y), cav = 0., fino = 0., e = 0.;
        for (int i = 0; i < 8; i++) { float a = float(i) * .3927; vec2 u = vec2(cos(a), sin(a));
          float p = zl(gl_FragCoord.xy + u * rr), q = zl(gl_FragCoord.xy - u * rr); if (p < 1e5 && q < 1e5) cav += clamp((p + q) * .5 - d, -H, H);
          p = zl(gl_FragCoord.xy + u * rr * .4); q = zl(gl_FragCoord.xy - u * rr * .4); if (p < 1e5 && q < 1e5) fino += clamp((p + q) * .5 - d, -H, H);
          if (zr.x > 0.) { p = zl(gl_FragCoord.xy + u * zr.x); q = zl(gl_FragCoord.xy - u * zr.x); e = max(e, p + q - 2. * d); } }
        borde = smoothstep(.35, .7, e / max(H, 5. * wp)); return vec2(cav, fino) / (8. * H);
      }\n` + s.fragmentShader;
    if (ct !== '1.00') s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', `diffuseColor.rgb *= clamp(vec3(.753) + (vColor.rgb - .753) * ${ct}, 0., 1.);`);
    // sale un tono continuo; la última pasada lo convierte en puntos. El alfa dice qué es: .5 cara exterior, .25 interior
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 oP, oN;').replace('#include <begin_vertex>', '#include <begin_vertex>\noP = position; oN = normal;');
    s.fragmentShader = 'varying vec3 oP, oN;\n' + s.fragmentShader.replace('#include <dithering_fragment>', `float lz = clamp(dot(gl_FragColor.rgb, vec3(.3, .59, .11)) / max(.05, dot(diffuse, vec3(.3, .59, .11))), 0., 1.), bz; vec2 cz = relieveZ(bz);
      bool dentro = vColor.a < .75 && normalize(oN).z * sign(oP.z - ${((I.z0 + I.z1) / 2).toFixed(2)}) < .7;   // cara interior, sin el canto de las bocas
      lz = dentro ? .42 + .68 * lz : 1.12 * pow(lz, 1.15);
      lz -= .22 * smoothstep(${(-I.diam * .1).toFixed(2)}, ${(I.diam * .5).toFixed(2)}, zl(gl_FragCoord.xy) - zd);
      lz = clamp(lz + (cz.x * .55 + cz.y * .3) * ${(V.dt / 100).toFixed(2)}, 0., 1.) * (1. - .85 * bz);
      gl_FragColor = vec4(vec3(lz), dentro ? .25 : .5);`);
  }; m.customProgramCacheKey = () => ['sol', ct, V.dt, I.diam, I.z0, I.z1].join();
  const a = V.sg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
  for (const [l, i, k, [x, y, z]] of luces) { l.intensity = i * V[k] / 100; l.position.set(x * c + z * s, y, z * c - x * s); } cielo.intensity = .52 * V.sr / 100; return m;
}
function malla3() {
  if (!R3 || !ult || fase !== 'configuracion') return;   // fuera de esa fase no se construye: se rehace al volver
  if (grupo) { esc.remove(grupo); grupo.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); }
  const I = ult.info, T = THREE; grupo = new T.Group(); grupo.rotation.x = -Math.PI / 2; grupo.position.y = -(I.z0 + I.z1) / 2;
  const [A, B] = ult.cortes, f = A.phi, g = B.phi;
  // cada plano recorta su lado; con clipIntersection solo desaparece la cuña
  const pl = [new T.Vector3(Math.sin(f), 0, Math.cos(f)), new T.Vector3(-Math.sin(g), 0, -Math.cos(g))].map(n => new T.Plane(n, 0)), rec = corte ? { clippingPlanes: pl, clipIntersection: true } : {};
  const geo = new T.BufferGeometry(), malla = estilo === 'malla' && extra?.extra === 'malla';
  { geo.setAttribute('position', new T.BufferAttribute(ult.malla.pos, 3)); geo.setAttribute('normal', new T.BufferAttribute(ult.malla.nor, 4, true)); geo.setAttribute('color', new T.BufferAttribute(ult.malla.col, 4, true)); }
  const ink = color('--ink'), lejos = { polygonOffset: true, polygonOffsetFactor: 2, polygonOffsetUnits: 2 };
  if (estilo === 'solido') { grupo.add(new T.Mesh(geo, matSolido(rec))); const z = new T.Mesh(geo, new T.MeshBasicMaterial({ side: T.DoubleSide, ...rec })); z.layers.set(1); grupo.add(z); }
  else {
    // relleno que tapa lo de detrás, un poco hundido para no comerse las líneas
    const f = new T.MeshBasicMaterial({ color: color('--con'), side: T.DoubleSide, ...lejos, ...rec }), b = (estilo === 'malla' ? 2.5 * I.prof + .02 * I.diam : (I.diam + I.alto) * .0025 + Math.min(p.filete, I.prof / 2)).toFixed(4);
    f.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `#include <project_vertex>\nvec4 hz = projectionMatrix * vec4(mvPosition.xy, mvPosition.z - ${b}, 1.0); gl_Position.z = hz.z / hz.w * gl_Position.w;`); }; f.customProgramCacheKey = () => 'hun' + b; grupo.add(new T.Mesh(geo, f));
    if (malla) {                               // una sola tinta
      const a = new T.Color(ink), b = a, q = new T.Color(), C = new Float32Array(extra.k.length * 3); extra.k.forEach((k, i) => { q.copy(a).lerp(b, Math.min(1, k)); C.set([q.r, q.g, q.b], 3 * i); });
      if (V.mg < .6) { const l = segs(extra.v, 0xffffff, { vertexColors: true, ...rec }); l.geometry.setAttribute('color', new T.BufferAttribute(C, 3)); grupo.add(l); }
      else { const k = new Float32Array(extra.k.length * 4); for (let i = 0; i < extra.k.length; i++) k.set([C[3 * i], C[3 * i + 1], C[3 * i + 2], 1], 4 * i); grupo.add(trazos(extra.v, k, new Float32Array(extra.k.length / 2), V.mg, 0, rec)); }
    }
    if (estilo === 'lineas') {
      if (extra?.extra === 'lineas') {
        if (V.lg < .6) grupo.add(segs(extra.v, ink, rec)); else { const q = new T.Color(ink), n = extra.v.length / 6, k = new Float32Array(8 * n); for (let i = 0; i < 2 * n; i++) k.set([q.r, q.g, q.b, 1], 4 * i); grupo.add(trazos(extra.v, k, new Float32Array(n), V.lg, 0, rec)); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(extra.P, 3)); g.setAttribute('normal', new T.BufferAttribute(extra.n, 4, true)); g.setIndex(new T.BufferAttribute(extra.i, 1));
        const c = new T.MeshBasicMaterial({ color: ink, side: T.BackSide, polygonOffset: true, polygonOffsetFactor: 3, polygonOffsetUnits: 3 }), e = (I.diam + I.alto) * .0011 * V.ls / 100;   // silueta: la malla engrosada vista por detrás
        const atras = (p.filete > 0 ? +b + 2.5 * I.prof : 0).toFixed(4);   // con filete, solo el contorno exterior
        c.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `vec3 transformed = position + normalize(normal) * ${e.toFixed(4)};`).replace('#include <project_vertex>', `#include <project_vertex>\nvec4 hz = projectionMatrix * vec4(mvPosition.xy, mvPosition.z - ${atras}, 1.0); gl_Position.z = hz.z / hz.w * gl_Position.w;`); }; c.customProgramCacheKey = () => 'sil' + e.toFixed(4) + atras; if (!corte && e) grupo.add(new T.Mesh(g, c));
      }
    }
  }
  if (corte) for (const s of ult.cortes) {
    const c = [...s.ext, ...[...s.int].reverse()].filter((q, i, a) => !i || Math.hypot(q[0] - a[i - 1][0], q[1] - a[i - 1][1]) > 1e-4).map(q => new T.Vector2(q[0], q[1])), t = T.ShapeUtils.triangulateShape(c.slice(), []);
    const v = new Float32Array(c.length * 3); c.forEach((q, i) => v.set([q.x * Math.cos(s.phi), q.x * Math.sin(s.phi), q.y], 3 * i));
    const k = new T.BufferGeometry(); k.setAttribute('position', new T.BufferAttribute(v, 3)); k.setIndex(t.flat()); grupo.add(new T.Mesh(k, new T.MeshBasicMaterial({ color: ink, side: T.DoubleSide })));
  }
  if (conRayos) {                              // solo la luz que cruza limpia (entra y sale); la que rebota se omite
    const qF = new T.Color(color('--luz')), qH = new T.Color(color('--hilo')), op = V.ro / 100, lote = () => ({ v: [], k: [], f: [] }), X = lote(), N = lote(), pon = (L, a, x, y, f) => { L.v.push(...a); const q = f ? qF : qH; L.k.push(q.r, q.g, q.b, x * op, q.r, q.g, q.b, y * op); L.f.push(f); };
    const sale = r => { const o = r.slice(6); for (let i = 0; i < 3; i++) o[3 + i] = o[i] + (o[3 + i] - o[i]) * V.rl / 100; return o; };
    const cuna = r => { const a = Math.atan2(r[7], r[6]), t = Math.PI * 2, d = (a - f + 2 * t) % t; return corte && d > 0 && d < (g - f + t) % t; };
    const G = lote(), flecha = r => { const o = sale(r), m = [0, 1, 2].map(i => o[i] + (o[3 + i] - o[i]) * .52); pon(X, o, 1, 1, 0); pon(G, [...m, o[3], o[4], o[5]], 1, 1, 1); };
    for (const r of ult.rayos) if (r.length === 12 && !cuna(r)) flecha(r);
    if (corte) for (const r of ult.rayosCorte) if (r.length === 12) { pon(N, r.slice(0, 6), 1, 1, 0); pon(N, r.slice(3, 9), 1, 1, 0); flecha(r); }
    const capa = (L, g, f, b, o) => { if (!L.f.length) return; let k = L.k; if (b) { const c = new T.Color(color('--borde')); k = L.f.flatMap(() => [c.r, c.g, c.b, op, c.r, c.g, c.b, op]); } const m = trazos(L.v, k, L.f, g, f, {}, b); m.renderOrder = o; grupo.add(m); };
    capa(N, Math.max(.6, V.rg * .35), 0, 0, 1); capa(X, Math.max(.6, V.rg * .35), 0, 0, 2); capa(G, V.rg, V.rf, 1.3, 3); capa(G, V.rg, V.rf, 0, 4);
  }
  const luz = new T.Mesh(geoFuente(), new T.MeshBasicMaterial({ color: color('--luz'), side: T.DoubleSide, ...(cotas ? { depthTest: false } : {}) })); luz.position.set(xFoco(), 0, I.focoZ); luz.material.transparent = true; luz.renderOrder = 8; grupo.add(luz);
  if (p.fuente !== 'aro') {                    // aro de papel alrededor, para que no se pierda entre los rayos
    const t = new T.Box3().setFromObject(new T.Mesh(luz.geometry)).getSize(new T.Vector3()), e = I.diam * .022, c = new T.Mesh(geoFuente(), new T.MeshBasicMaterial({ color: color('--borde'), side: T.BackSide, transparent: true, ...(cotas ? { depthTest: false } : {}) })); c.scale.set(1 + e / Math.max(t.x, .1), 1 + e / Math.max(t.y, .1), 1 + e / Math.max(t.z, .1)); c.position.copy(luz.position); c.renderOrder = 6; grupo.add(c);
  }
  { const l = new T.Box3().setFromObject(new T.Mesh(luz.geometry)).getSize(new T.Vector3()), e = I.diam * .05, x = xFoco(), z = I.focoZ, v = [], q = new T.Color(color('--hilo')); for (const [a, b, c] of [[l.x / 2 + e, 0, 0], [0, l.y / 2 + e, 0], [0, 0, l.z / 2 + e]]) v.push(x - a, -b, z - c, x + a, b, z + c);
    const c = trazos(v, Array.from({ length: 6 }, () => [q.r, q.g, q.b, 1]).flat(), new Float32Array(3), 1.6, 0, cotas ? { depthTest: false } : {}); c.renderOrder = 7; grupo.add(c); }
  if (V.rt === 'si') {                         // limbo graduado en la base: marcas cada 5°, 15° y 45°, y el giro del corte
    const v = [], R = I.diam * .74, z = I.z0, L = (a, r0, r1) => v.push(r0 * Math.cos(a), r0 * Math.sin(a), z, r1 * Math.cos(a), r1 * Math.sin(a), z), g5 = Math.PI / 36;
    for (let i = 0; i < 72; i++) { L(i * g5, R, R * (i % 9 ? i % 3 ? 1.025 : 1.05 : 1.1)); for (let j = 0; j < 3; j++) { const a = (i + j / 3) * g5, b = a + g5 / 3; v.push(R * Math.cos(a), R * Math.sin(a), z, R * Math.cos(b), R * Math.sin(b), z); } }
    for (let i = 0; i < 4; i++) L(i * Math.PI / 2, I.diam * .54, R); if (corte) for (const a of [f, g]) L(a, 0, R * 1.1);
    const qt = new T.Color(ink), nv = v.length / 6; grupo.add(trazos(v, Array.from({ length: 2 * nv }, () => [qt.r, qt.g, qt.b, 1]).flat(), new Float32Array(nv), .9, 0));
  }
  $('placa').innerHTML = `<b>${len(p) ? `${p.nlen * p.filas} ${p.nlen * p.filas > 1 ? 'lentes' : 'lente'}` : 'Anillos'}</b><span>Ø ${es(I.diam)} × ${es(I.alto)} mm</span><span>${es(I.anillos)} anillos de ${es(I.paso, 1)} mm</span>`;
  $('eti').replaceChildren(); marcas = []; gCot = null;
  if (cotas) {
    const q = []; for (const [a, b, c, d] of listaCotas()) q.push(a, 0, b, c, 0, d);
    const a = I.diam * .57, t = I.diam * .02; for (const z of [I.z0, I.z1]) q.push(a - t, 0, z, a + t, 0, z); for (const x of [-I.diam / 2, I.diam / 2]) { const b = I.z0 - I.alto * .07; q.push(x, 0, b - t, x, 0, b + t); }
    const qt = new T.Color(ink), nv = q.length / 6; gCot = trazos(q, Array.from({ length: 2 * nv }, () => [qt.r, qt.g, qt.b, 1]).flat(), new Float32Array(nv), 1, 0, { depthTest: false }); gCot.renderOrder = 9; grupo.add(gCot);
    for (const [, , , , t, x, z] of listaCotas()) if (t) { const s = document.createElement('span'); s.textContent = t; $('eti').append(s); marcas.push([s, x, z]); }
  }
  esc.add(grupo);
}
function dib3() {
  if (!R3 || fase !== 'configuracion') return;
  const c = $('v3'), w = c.clientWidth, h = c.clientHeight; if (!R3 || !w || !h || !ult) return;
  R3.setPixelRatio(Math.min(devicePixelRatio, 2)); R3.setSize(w, h, false); resPx.value.set(w, h); cam3 = orto ? camO : camP; camP.visible = !orto; camO.visible = orto;
  const I = ult.info, t = Math.hypot(I.alto, I.diam * 1.45) / 2, md = V.fv * Math.PI / 360, d = t / Math.sin(md) / Math.min(1, w / h * 1.05) * cam.d, ce = Math.cos(cam.e), se = Math.sin(cam.e), ca = Math.cos(cam.a), sa = Math.sin(cam.a), y = d * Math.tan(md);
  camP.aspect = w / h; camP.fov = V.fv; camO.top = y; camO.bottom = -y; camO.right = y * w / h; camO.left = -camO.right;
  // en ortogonal la cámara se aleja para no cortar la pieza al acercar
  const k = orto ? Math.max(d, 4 * t) : d; cam3.near = k / 50; cam3.far = k * 5; cam3.up.set(-se * ca, ce, -se * sa); cam3.position.set(k * ce * ca, k * se, k * ce * sa); cam3.lookAt(0, 0, 0); cam3.updateProjectionMatrix(); dibEjes();
  if (gCot) gCot.rotation.z = -cam.a + Math.PI / 2;   // las cotas miran siempre a la cámara
  const T = THREE, b = R3.getDrawingBufferSize(new T.Vector2()), dp = b.y / h;
  if (!RT || RT.width !== b.x || RT.height !== b.y) {
    RT?.dispose(); RZ?.dispose(); RT = new T.WebGLRenderTarget(b.x, b.y, { samples: 4 }); RZ = new T.WebGLRenderTarget(b.x, b.y, { depthTexture: new T.DepthTexture(b.x, b.y, T.UnsignedIntType), minFilter: T.NearestFilter, magFilter: T.NearestFilter });
  }
  R3.setClearColor(color('--con'), 1);
  if (estilo === 'solido') {
    UZ.zt.value = RZ.depthTexture; UZ.zc.value = new T.Vector4(b.x, b.y, Math.max(.4, I.prof * .45), I.paso); UZ.zp.value = new T.Vector4(cam3.near, cam3.far, orto ? 1 : 0, orto ? 2 * y / b.y : 2 * Math.tan(md) / b.y); UZ.zr.value = new T.Vector2(V.cn * dp, dp); UZ.zd.value = k;
    cam3.layers.set(1); R3.setRenderTarget(RZ); R3.render(esc, cam3); cam3.layers.set(0);
  }
  R3.setRenderTarget(RT); R3.render(esc, cam3); R3.setRenderTarget(null);
  // la tinta se corre: cada píxel toma algo de la tinta vecina y el borde tiembla con el grano del papel
  if (!tinta3) {
    const u = {}; for (const k of ['t', 'ruido', 'px', 'k', 'os', 'mono', 'cel', 'raya', 'dos', 'cR', 'cZ']) u[k] = { value: null };
    const m = new T.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'void main() { gl_Position = vec4(position.xy, 0., 1.); }', fragmentShader: `uniform sampler2D t, ruido; uniform vec2 px; uniform float k, os, mono, cel, raya, dos; uniform vec3 cR, cZ;
    const float LO = .039, HI = .918;
    float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
    float n(vec2 p) { vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + 1.), f.x), f.y); }
    void main() {
      vec2 q = gl_FragCoord.xy, g = q / px.y, s = 1. / vec2(textureSize(t, 0)); q += (vec2(n(g * .9), n(g * .9 + 71.)) - .5) * .65 * k * px.y; float R = .55 * k * px.y;
      vec4 e = texture2D(t, q * s);
      if (e.a < .75) {                          // pieza: el tono se reparte en puntos o rayas; por dentro se imprime con la tinta de la luz
        float p, w = clamp((e.r - .5) * 1.04 + .5, 0., 1.);
        if (raya > .5) { float f = (gl_FragCoord.x + gl_FragCoord.y) / (cel * 7.), an = 2.8 / (cel * 7.); p = smoothstep(-an, an, w * 1.1 - .05 - abs(fract(f) - .5) * 2.); }
        else p = step(texture2D(ruido, (floor(gl_FragCoord.xy / cel) + .5) / 64.).r * .97 + .015, w);
        gl_FragColor = vec4(e.a > .4 && (dos < .5 || (e.r - e.b) / (cR.r - cR.b) < .12) ? mix(vec3(LO), cZ, p) : os > .5 || dos > .5 ? mix(cR, cZ, p) : mix(vec3(LO), cR, p), 1.); return;
      }
      vec3 c = e.rgb, m = c, a = c * 2.; for (int i = 0; i < 6; i++) { float w = float(i) * 1.0472; vec4 f = texture2D(t, (q + R * vec2(cos(w), sin(w))) * s); vec3 v = f.a < .75 ? c : f.rgb; a += v; m = os > .5 ? min(m, v) : max(m, v); }
      a /= 8.; c = mix(c, mix(a, m, .3), min(1., k));
      if (mono > .5) {                          // separa cada píxel en papel, negro y rojo y deja solo tintas planas
        float r = dos < .5 ? 0. : clamp((c.r - c.b) / (cR.r - cR.b), 0., 1.), p = clamp((c.g - r * cR.g - (1. - r) * LO) / ((HI - LO) * max(.02, 1. - r)), 0., 1.);
        c = mix(mix(vec3(LO), vec3(.9333, .9216, .8941), smoothstep(.34, .62, p + (os > .5 ? -.02 : .06))), cR, smoothstep(.3, .58, r));
      }
      gl_FragColor = vec4(c, 1.);
    }` });
    tinta3 = new T.Scene(); tinta3.add(new T.Mesh(new T.PlaneGeometry(2, 2), m)); tinta3.m = m; }
  const u = tinta3.m.uniforms, cR = new T.Color(color('--hilo')); u.t.value = RT.texture; u.ruido.value = ruidoAzul(); u.px.value = new T.Vector2(1 / b.x, dp); u.k.value = V.ig / 100; u.cel.value = Math.max(1, Math.round(V.tg * dp)); u.raya.value = V.tr === 'raya' ? 1 : 0; u.cR.value = cR; u.cZ.value = new T.Color(color('--pieza'));
  const neutra = Math.max(cR.r, cR.g, cR.b) - Math.min(cR.r, cR.g, cR.b) < .08; u.dos.value = !neutra && Math.abs(cR.r - cR.b) >= .3 ? 1 : 0; u.mono.value = V.cf || !neutra && !u.dos.value ? 0 : 1; u.os.value = +color('--ink').match(/\d+/)[0] < 128 ? 1 : 0; R3.render(tinta3, camO);
  const cenital = Math.abs(cam.e) > 1.1;       // desde arriba, las cotas de altura no se leen
  for (const [s, x, z] of marcas) { s.hidden = cenital && !s.textContent.startsWith('Ø ' + es(ult.info.diam)); const v = gCot.localToWorld(new THREE.Vector3(x, 0, z)).project(cam3), a = s.offsetWidth, b = s.offsetHeight; s.style.transform = `translate(${Math.min(w - a - 4, Math.max(4, (v.x + 1) / 2 * w - a / 2))}px,${Math.min(h - b - 2, Math.max(2, (1 - v.y) / 2 * h - b / 2))}px)`; }
}
// ------------------------------------------------- ejes de navegación
const EJES = [['X', 1, 0, 0, 'var(--ink)'], ['Y', 0, 1, 0, 'var(--ink)'], ['Z', 0, 0, 1, 'var(--ink)']], VIS = { X1: ['Derecha', 0, 0], X0: ['Izquierda', Math.PI, 0], Y1: ['Detrás', -Math.PI / 2, 0], Y0: ['Frente', Math.PI / 2, 0], Z1: ['Arriba', Math.PI / 2, Math.PI / 2], Z0: ['Abajo', Math.PI / 2, -Math.PI / 2] };
let fija = false;                              // vista alineada a un eje: al girar vuelve la perspectiva
function ponOrto(v) { orto = v; $('orto').setAttribute('aria-checked', v); $('orto').title = v ? 'Ortogonal' : 'Perspectiva'; }
$('orto').onclick = () => { fija = false; ponOrto(!orto); pronto(); };
$('ejes').innerHTML = '<g id="ejl"></g>' + EJES.flatMap(([n, , , , c]) => [1, 0].map(s => `<g class="ej" id="e${n}${s}" role="button" tabindex="0" aria-label="Vista ${VIS[n + s][0].toLowerCase()} (${s ? '' : '-'}${n})"><circle r="17" fill="transparent"/><circle r="${s ? 10 : 5}" fill="${s ? c : 'var(--con)'}" stroke="${c}" stroke-width="1.5"/>${s ? `<text text-anchor="middle" y="4.5" fill="var(--con)">${n}</text>` : ''}</g>`)).join('');
function dibEjes() {
  const ce = Math.cos(cam.e), se = Math.sin(cam.e), ca = Math.cos(cam.a), sa = Math.sin(cam.a), P = [];
  for (const [n, x, y, z, c] of EJES) for (const s of [1, 0]) { const k = s ? 1 : -1, X = k * x, Y = k * z, Z = -k * y; P.push([n + s, 36 * (X * sa - Z * ca), -36 * (-se * ca * X + ce * Y - se * sa * Z), ce * ca * X + se * Y + ce * sa * Z, c, s]); }
  $('ejl').innerHTML = P.filter(q => q[5]).map(q => `<line x2="${q[1].toFixed(1)}" y2="${q[2].toFixed(1)}" stroke="${q[4]}" stroke-width="1.5"/>`).join('');
  const foco = document.activeElement; P.sort((a, b) => a[3] - b[3]).forEach(q => { const g = $('e' + q[0]); g.setAttribute('transform', `translate(${q[1].toFixed(1)} ${q[2].toFixed(1)})`);  if (!arrastra) $('ejes').append(g); }); if (foco?.classList?.contains('ej') && document.activeElement !== foco) foco.focus();
}
let arrastra = false, anim;
function mira(id) {                            // como en Blender: repetir el mismo eje da la vista opuesta
  const igual = v => Math.abs(cam.e - v[2]) < .01 && Math.abs(Math.sin((cam.a - v[1]) / 2)) < .01; if (igual(VIS[id])) id = id[0] + (id[1] === '1' ? '0' : '1');
  const [n, a1, e1] = VIS[id], a0 = cam.a, e0 = cam.e, da = Math.atan2(Math.sin(a1 - a0), Math.cos(a1 - a0)), t0 = performance.now(), T = matchMedia('(prefers-reduced-motion:reduce)').matches ? 1 : 220;
  fija = true; ponOrto(true); cancelAnimationFrame(anim); $('pie').textContent = `Vista ortogonal: ${n.toLowerCase()}. Gira para volver a la perspectiva.`;
  const paso = t => { const u = Math.min(1, (t - t0) / T), k = Math.max(0, u * u * (3 - 2 * u)); cam.a = a0 + da * k; cam.e = e0 + (e1 - e0) * k; dib3(); if (u < 1) anim = requestAnimationFrame(paso); }; anim = requestAnimationFrame(paso);
}
{
  const g = $('ejes'); let q = null, pulsa = null;
  g.onpointerdown = e => { pulsa = e.target.closest('.ej')?.id.slice(1); q = [e.clientX, e.clientY]; arrastra = false; g.setPointerCapture(e.pointerId); };
  g.onpointermove = e => { if (!q) return; const x = e.clientX - q[0], y = e.clientY - q[1]; if (!arrastra && Math.hypot(x, y) < 5) return; arrastra = true; cancelAnimationFrame(anim); if (fija) { fija = false; ponOrto(false); } cam.a += x * .015; cam.e = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, cam.e + y * .015)); q = [e.clientX, e.clientY]; pronto(); };
  g.onpointerup = g.onpointercancel = e => { if (q && !arrastra && pulsa && e.type === 'pointerup') mira(pulsa); q = null; arrastra = false; };
  g.onkeydown = e => { const k = e.target.closest?.('.ej'); if (k && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); mira(k.id.slice(1)); } };
}
let raf; const pronto = () => { cancelAnimationFrame(raf); raf = requestAnimationFrame(dib3); };
{
  const c = $('v3'), P = new Map(); let sep = 0;
  c.onpointerdown = e => { c.setPointerCapture(e.pointerId); P.set(e.pointerId, [e.clientX, e.clientY]); sep = 0; };
  c.onpointerup = c.onpointercancel = e => { P.delete(e.pointerId); sep = 0; };
  c.onpointermove = e => {
    const a = P.get(e.pointerId); if (!a) return;
    if (P.size === 1) { cam.a += (e.clientX - a[0]) * .008; cam.e = Math.max(-Math.PI / 2, Math.min(Math.PI / 2, cam.e + (e.clientY - a[1]) * .008)); if (fija) { fija = false; ponOrto(false); } }
    P.set(e.pointerId, [e.clientX, e.clientY]);
    if (P.size === 2) { const [q, r] = [...P.values()], s = Math.hypot(q[0] - r[0], q[1] - r[1]); if (sep) cam.d = Math.max(.08, Math.min(3, cam.d * sep / s)); sep = s; }
    pronto();
  };
  c.addEventListener('wheel', e => { e.preventDefault(); cam.d = Math.max(.08, Math.min(3, cam.d * Math.exp(e.deltaY * .001))); pronto(); }, { passive: false });
}
function dibS() {
  const s = $('vs'), w = s.clientWidth, h = s.clientHeight; if (!ult || !w) return;
  const I = ult.info, A = ult.cortes[0], cf = Math.cos(A.phi), sf = Math.sin(A.phi), xf = xFoco() * cf, [mx, mz] = mediaFuente(), extraX = cotasS ? I.diam * .16 : 0;
  const x0 = Math.min(cotasS ? -I.diam * .2 : 0, xf - mx) - 8, x1 = I.diam / 2 + Math.max(true ? Math.max(40, I.diam * .45) * V.rl / 100 + 8 : 8, extraX), alto = I.alto + (cotasS ? I.alto * .2 : 16);
  const ret = V.rt === 'si', mg = ret ? 32 : 0; let k = Math.min((w - 2 * mg) / (x1 - x0), (h - 2 * mg) / alto), vw = w / k, vh = h / k, vx = (x0 + x1 - vw) / 2, vy = -(I.z0 + I.z1) / 2 - vh / 2 + (cotasS ? I.alto * .03 : 0);
  if (zoom) { vx = zoom[0] - vw / 10; vy = zoom[1] - vh / 10; vw /= 5; vh /= 5; k *= 5; }
  s.style.cursor = zoom ? 'zoom-out' : 'zoom-in'; s.setAttribute('viewBox', [vx, vy, vw, vh].join(' '));
  const pt = q => q[0].toFixed(3) + ',' + (-q[1]).toFixed(3), ray = r => { const o = []; for (let i = 0; i < r.length; i += 3) o.push(pt([r[i] * cf + r[i + 1] * sf, r[i + 2]])); return o.join(' '); }, n = 'vector-effect="non-scaling-stroke"', f = I.focoZ;
  const lz = `fill="var(--luz)" stroke="var(--borde)" stroke-width="5" paint-order="stroke" ${n}`, caja = (x, z, a, b) => `<rect x="${x - a}" y="${-z - b}" width="${2 * a}" height="${2 * b}" ${lz}/>`, r = Math.max(p.fd / 2, 6 / k);
  const luz = p.fuente === 'esfera' ? `<circle cx="${xf}" cy="${-f}" r="${r}" ${lz}/>` : p.fuente === 'aro' ? [-1, 1].map(q => `<circle cx="${xf + q * p.fd / 2}" cy="${-f}" r="${p.fg / 2}" ${lz}/>`).join('') : caja(xf, f, Math.max(mx, 1), Math.max(mz, .5));
  let cot = '';
  if (cotasS && !zoom) {
    const t = I.diam * .02, a = I.diam * .57, b = I.z0 - I.alto * .07, L = [[a, I.z0, a, I.z1], [a - t, I.z0, a + t, I.z0], [a - t, I.z1, a + t, I.z1], [0, b, I.diam / 2, b], [0, b - t, 0, b + t], [I.diam / 2, b - t, I.diam / 2, b + t]], tx = [], ref = { base: 0, centro: I.H / 2, arriba: I.H }[p.fRef], y = -I.diam * .1;
    tx.push([`${es(I.alto)} mm`, a, (I.z0 + I.z1) / 2 + I.alto * .2, 'middle'], [`radio ${es(I.diam / 2, 1)} mm`, I.diam / 4, b, 'middle'], [textoFuente(), Math.max(xf + mx + 4 / k, 0), f - mz - 16 / k, 'start']);
    if (Math.abs(f - ref) > .5) { L.push([y, ref, y, f], [y - t, ref, 0, ref], [y - t, f, xf - mx, f]); tx.push([`${es(Math.abs(f - ref))} mm`, y, (f + ref) / 2, 'middle']); }
    cot = L.map(q => `<line x1="${q[0]}" y1="${-q[1]}" x2="${q[2]}" y2="${-q[3]}" stroke="var(--ink)" ${n}/>`).join('') + tx.map(q => `<text x="${q[1]}" y="${-q[2] + 4.5 / k}" text-anchor="${q[3]}" font-size="${12 / k}"  fill="var(--ink)" stroke="var(--con)" stroke-width="${5 / k}" paint-order="stroke">${q[0]}</text>`).join('');
  }
  // retícula polar con centro en el foco: ángulo de cada rayo respecto a la horizontal y radios en mm
  let red = '', marco = '';
  if (ret) {
    const m = (zoom ? 0 : mg) / k, X0 = vx + m, X1 = vx + vw - m, Y0 = vy + m, Y1 = vy + vh - m, cx = xf, cy = -f, R = Math.hypot(Math.max(cx - X0, X1 - cx), Math.max(cy - Y0, Y1 - cy)), paso = [5, 10, 20, 25, 50, 100, 200, 500].find(q => q * k > 58) || 1000, tx = (x, y, t, a = 'middle') => `<text x="${x}" y="${y + 4 / k}" text-anchor="${a}" font-size="${12 / k}"  fill="var(--ink)">${t}</text>`;
    red = `<clipPath id="mk"><rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}"/></clipPath><g clip-path="url(#mk)" stroke="var(--ink)" stroke-width=".5" fill="none">`;
    for (let q = paso, i = 1; q < R; q += paso, i++) red += `<circle cx="${cx}" cy="${cy}" r="${q}" ${i % 2 ? 'stroke-dasharray="1 4"' : 'stroke-dasharray="9 3"'} ${n}/>`;
    for (let a = 0; a < 360; a += 15) { const c = Math.cos(a * Math.PI / 180), e = -Math.sin(a * Math.PI / 180); red += `<line x1="${cx + c * paso * .5}" y1="${cy + e * paso * .5}" x2="${cx + c * R}" y2="${cy + e * R}" ${a % 45 ? 'stroke-dasharray="1 3"' : ''} ${n}/>`;
      if (!zoom && cx > X0 && cx < X1 && cy > Y0 && cy < Y1) { const tX = c > 1e-6 ? (X1 - cx) / c : c < -1e-6 ? (X0 - cx) / c : 1e9, tY = e > 1e-6 ? (Y1 - cy) / e : e < -1e-6 ? (Y0 - cy) / e : 1e9, t = Math.min(tX, tY), x = cx + c * t, y = cy + e * t, g = a > 90 && a < 270 ? 180 - a : a >= 270 ? a - 360 : a; if (a % 30 === 0 || w > 500) marco += tX < tY ? tx(x + (c > 0 ? 16 : -16) / k, y, g + '°') : x > X0 + 12 / k && x < X1 - 12 / k ? tx(x, y + (e > 0 ? 14 : -14) / k, g + '°') : ''; } }
    red += '</g>'; if (!zoom) marco = `<rect x="${X0}" y="${Y0}" width="${X1 - X0}" height="${Y1 - Y0}" fill="none" stroke="var(--ink)" ${n}/>` + marco + (X1 - X0 > 3 * paso ? `<path d="M${X1 - 8 / k - paso} ${Y1 - 8 / k}h${paso}" stroke="var(--ink)" stroke-width="5" ${n}/><text x="${X1 - 14 / k - paso}" y="${Y1 - 4 / k}" text-anchor="end" font-size="${12 / k}"  fill="var(--ink)" stroke="var(--con)" stroke-width="${4 / k}" paint-order="stroke">${paso} mm</text>` : '');
  }
  const tra = `<pattern id="ry" patternUnits="userSpaceOnUse" width="${2.6 / k}" height="${2.6 / k}" patternTransform="rotate(45)"><rect width="${2.6 / k}" height="${2.6 / k}" fill="var(--con)"/><rect width="${.55 / k}" height="${2.6 / k}" fill="var(--ink)"/></pattern>`;
  s.innerHTML = `<defs>${tra}</defs>${red}<line x1="0" x2="0" y1="${-I.z1 - I.alto * .1}" y2="${-I.z0 + I.alto * .1}" stroke="var(--ink)" stroke-dasharray="12 4 2 4" ${n}/><polygon points="${[...A.ext, ...[...A.int].reverse()].map(pt).join(' ')}" fill="url(#ry)" stroke="var(--ink)" stroke-width="1.6" ${n}/>` +
    (true ? `<g opacity="${V.ro / 100}" ${ret ? 'clip-path="url(#mk)"' : ''}>` + ult.plano.map(r => {
      if (r.length !== 12) return `<polyline points="${ray(r)}" fill="none" stroke="var(--hilo)" stroke-width=".6" stroke-dasharray="1 4" ${n}/>`;
      const o = r.slice(6), q = V.rl / 100; for (let i = 0; i < 3; i++) o[3 + i] = o[i] + (o[3 + i] - o[i]) * q;
      const A = [o[0] * cf + o[1] * sf, -o[2]], B = [o[3] * cf + o[4] * sf, -o[5]], l = Math.hypot(B[0] - A[0], B[1] - A[1]) || 1, u = [(B[0] - A[0]) / l, (B[1] - A[1]) / l], L = Math.min(V.rf / k, l * .6), C = [B[0] - u[0] * L, B[1] - u[1] * L], N = [B[0] - u[0] * L * .7, B[1] - u[1] * L * .7], M = [A[0] + (B[0] - A[0]) * .52, A[1] + (B[1] - A[1]) * .52], P = z => z.map(x => x.toFixed(3)).join(',');
      const pu = L ? `M${P(B)}L${P([C[0] - u[1] * L * .44, C[1] + u[0] * L * .44])}L${P(N)}L${P([C[0] + u[1] * L * .44, C[1] - u[0] * L * .44])}Z` : '', tr = `M${P(M)}L${P(L ? N : B)}`;
      return `<polyline points="${ray(r.slice(0, 9))} ${P(M)}" fill="none" stroke="var(--hilo)" stroke-width="${Math.max(.5, V.rg * .28)}" ${n}/><path d="${tr}" stroke="var(--borde)" stroke-width="${V.rg + 2.2}" ${n}/><path d="${pu}" fill="var(--borde)" stroke="var(--borde)" stroke-width="2.6" ${n}/><path d="${tr}" stroke="var(--luz)" stroke-width="${V.rg}" ${n}/><path d="${pu}" fill="var(--luz)"/>`;
    }).join('') + '</g>' : '') + `<path d="M${xf - mx - 26 / k} ${-f}H${xf + mx + 26 / k}M${xf} ${-f - mz - 26 / k}V${-f + mz + 26 / k}" stroke="var(--con)" stroke-width="5" ${n}/><path d="M${xf - mx - 26 / k} ${-f}H${xf + mx + 26 / k}M${xf} ${-f - mz - 26 / k}V${-f + mz + 26 / k}" stroke="var(--hilo)" stroke-width="1.4" ${n}/>` + luz + cot + marco;
}
$('vs').onclick = e => { if (zoom) zoom = null; else { const m = $('vs').getScreenCTM().inverse(), q = new DOMPoint(e.clientX, e.clientY).matrixTransform(m); zoom = [q.x, q.y]; } dibS(); };
function dibL() {
  const c = $('vl'), w = c.clientWidth, h = c.clientHeight, r = Math.min(devicePixelRatio, 3); if (!w) return;
  c.width = w * r; c.height = h * r; const g = c.getContext('2d'); g.scale(r, r); const papel = aHex(color('--con', 'lz')), tinta = aHex(color('--ink', 'lz')), roja = tinta; g.fillStyle = papel; g.fillRect(0, 0, w, h); if (!sim) return;
  const F = sim.fresnel, lado = F.lado, esc = Math.min((w / 2 - 40) / (2 * lado), (h - 72) / F.zH), iw = 2 * lado * esc, ih = F.zH * esc;
  // suaviza el grano sin perder el dibujo; si la pieza es simétrica, suma los dos lados
  const lado2 = !xFoco() && !(len(p) && p.tres === 'si'), limpia = S => {
    const X = S.nx, Z = S.nz, k = 1 / (S.n || 1), a = new Float64Array(X * Z), b = new Float64Array(X * Z), K = [.06, .24, .4, .24, .06];
    for (let j = 0; j < Z; j++) for (let i = 0; i < X; i++) a[j * X + i] = k * (lado2 ? (S.img[j * X + i] + S.img[j * X + X - 1 - i]) / 2 : S.img[j * X + i]);
    for (const [o, d, dx, dz] of [[a, b, 1, 0], [b, a, 0, 1]]) for (let j = 0; j < Z; j++) for (let i = 0; i < X; i++) { let t = 0; for (let q = -2; q <= 2; q++) { const x = i + q * dx, z = j + q * dz; if (x >= 0 && x < X && z >= 0 && z < Z) t += K[q + 2] * o[z * X + x]; } d[j * X + i] = t; }
    return a;
  };
  const im1 = limpia(F), v = [...im1].filter(x => x > 0).sort((a, b) => a - b), tope = v[Math.floor(v.length * .985)] || 1;
  [[sim.lisa, 'Sin lente', w / 4], [F, 'Con lente', w * 3 / 4]].forEach(([S, t, cx]) => {
    const img = S === F ? im1 : limpia(S);
    const o = document.createElement('canvas'); o.width = S.nx; o.height = S.nz; const og = o.getContext('2d'), im = og.createImageData(S.nx, S.nz);
    for (let j = 0; j < S.nz; j++) for (let i = 0; i < S.nx; i++) { const q = Math.min(1, img[j * S.nx + i] / tope * V.ex / 100) ** (.62 * V.eg / 100), k = 4 * ((S.nz - 1 - j) * S.nx + i); im.data[k] = im.data[k + 1] = im.data[k + 2] = 255 * q; im.data[k + 3] = 255; }
    og.putImageData(im, 0, 0);
    // se amplía suave y se convierte a puntos: cada celda es tinta o papel y reparte su error entre las vecinas
    const ce = Math.max(1, Math.round(V.gr * r)) / r, X = Math.max(2, Math.round(iw / ce)), Z = Math.max(2, Math.round(ih / ce)), d = document.createElement('canvas'); d.width = X; d.height = Z; const dg = d.getContext('2d'); dg.imageSmoothingQuality = 'high'; dg.drawImage(o, 0, 0, X, Z);
    const D = dg.getImageData(0, 0, X, Z), G = new Float32Array(X * Z), [t0, t1] = [papel, roja].map(c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16))); for (let i = 0; i < G.length; i++) G[i] = D.data[4 * i] / 255;
    let az = 7; for (let j = 0; j < Z; j++) for (let i = 0; i < X; i++) { const k = j * X + i, v = G[k]; az = (az * 16807) % 2147483647; const on = v > .5 + (az / 2147483647 - .5) * .35, e = v - (on ? 1 : 0); if (i + 1 < X) G[k + 1] += e * 7 / 16; if (j + 1 < Z) { if (i) G[k + X - 1] += e * 3 / 16; G[k + X] += e * 5 / 16; if (i + 1 < X) G[k + X + 1] += e / 16; } const c = on ? t1 : t0; D.data[4 * k] = c[0]; D.data[4 * k + 1] = c[1]; D.data[4 * k + 2] = c[2]; }
    dg.putImageData(D, 0, 0); g.imageSmoothingEnabled = false;
    const x = Math.round((cx - iw / 2) * r) / r, y = Math.round(((h - 30 - ih) / 2 + 4) * r) / r; g.drawImage(d, x, y, X * ce, Z * ce);
    g.strokeStyle = g.fillStyle = tinta; g.lineWidth = 1; g.beginPath();
    const E = ult.cortes[0].ext; E.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](cx + q[0] * esc, y + ih - (q[1] - F.z0) * esc)); for (const q of [...E].reverse()) g.lineTo(cx - q[0] * esc, y + ih - (q[1] - F.z0) * esc); g.closePath(); g.stroke();
    // regla cada 10 mm a cada lado y cruz de centro
    g.beginPath(); const pm = [10, 20, 50, 100].find(q => q * esc > 5) || 200; for (let q = 0, i = 0; q <= F.zH; q += pm, i++) { const yy = y + ih - q * esc, l = i % 5 ? 4 : 9; g.moveTo(cx - iw / 2 - 3, yy); g.lineTo(cx - iw / 2 - 3 - l, yy); g.moveTo(cx + iw / 2 + 3, yy); g.lineTo(cx + iw / 2 + 3 + l, yy); }
    const yf = y + ih - (ult.info.focoZ - F.z0) * esc; g.moveTo(cx, y - 12); g.lineTo(cx, y - 3); g.moveTo(cx - iw / 2 - 16, yf); g.lineTo(cx - iw / 2 - 3, yf); g.moveTo(cx + iw / 2 + 3, yf); g.lineTo(cx + iw / 2 + 16, yf); g.stroke();
    g.font = '500 14px Grot,Arial,sans-serif'; g.textAlign = 'center'; g.fillText(t, cx, y + ih + 24);
  });
}
const pie = () => { $('pie').textContent = estilo === 'malla' ? `Meridianos y paralelos sobre el relieve (hasta ${ult ? es(ult.info.prof, 1) : '–'} mm).` : 'Arrastra para girar. Rueda o pellizco para acercar.'; };
let cotasS = false;
function dibuja() { pie(); if (fase === 'configuracion') pronto(); else if (fase === 'definicion') pintaDef(); }
function grafica() {
  const s = $('graf'), w = s.clientWidth, h = 120; if (!sim || !w) return; s.setAttribute('viewBox', `0 0 ${w} ${h}`);
  const D = [sim.lisa.vert, sim.fresnel.vert].map((v, i) => { const t = (i ? sim.fresnel : sim.lisa).enl || 1; return [...v].map(x => x / t); }), m = Math.max(...D[0], ...D[1]) || 1, B = h - 22;
  const y = v => B - v / m * (B - 6), x = i => i / 90 * w, L = d => d.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)} ${x(i + 1).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  s.innerHTML = `<defs><pattern id="rg" patternUnits="userSpaceOnUse" width="4" height="4" patternTransform="rotate(45)"><rect width="1" height="4" fill="var(--ink)"/></pattern></defs><polygon points="0,${B} ${L(D[0])} ${w},${B}" fill="url(#rg)"/><polyline points="${L(D[1])}" fill="none" stroke="var(--ink)" stroke-width="2"/><line x1="0" x2="${w}" y1="${B}" y2="${B}" stroke="var(--ink)"/>` +
    [[-90, 'start'], [0, 'middle'], [90, 'end']].map(([g, a]) => `<text x="${(g + 90) / 180 * w}" y="${h - 5}" text-anchor="${a}">${g ? g + '°' : len(p) ? 'eje' : 'normal'}</text>`).join('') + `<text x="0" y="14" style="fill:var(--ink)">con lente: línea</text><text x="0" y="30">sin lente: rayado</text>`;
}
const AVISOS = false;                          // true vuelve a mostrar los consejos de óptica y fabricación sobre el índice
function datos() {
  const i = ult.info, a = [], cor = i.recorte;
  if (sim) {
    const f = sim.fresnel, l = sim.lisa, q = (x, y) => es(100 * x / (y || 1)) + ' %';
    $('dl').innerHTML = [[`Luz a menos de 15° ${len(p) ? 'del eje' : 'de la normal'}`, q(f.d15, f.enl)], ['La misma, sin lente', q(l.d15, l.enl)], ['Sale por la pared', q(f.pared, f.n)], ['Por las bocas', q(f.bocas, f.n)], ['Alto total', es(i.alto) + ' mm'], ['Ø exterior', es(i.diam) + ' mm'], ...(len(p) ? [['Cruza las lentes', q(f.enl, f.n)]] : []), ['Material', es(i.vol) + ' cm³'], ['Anillos', es(i.anillos)], ['Ancho de anillo', es(i.paso, 1) + ' mm'], ['Relieve', es(i.prof, 1) + ' mm']].map(([t, d]) => `<div><dt>${t}</dt><dd>${d}</dd></div>`).join('');
  }
  if (i.cerrada) a.push('Está cerrada por los dos lados. Deja una abertura en Cierres para meter la luz y vaciar la resina.');
  if (len(p) && cor > .05) a.push(`En el ${es(100 * cor)} % de la lente, el relieve no basta para dirigir la luz. Usa más anillos${p.pmax ? ' o sube el relieve máximo' : ''}${p.nlen < 4 ? '. Una lente que abraza más de unos 90° no puede doblar la luz de sus bordes: reduce el diámetro máximo' : ''}.`);
  if (!len(p) && cor > .02) a.push(i.tapado ? `En el ${es(100 * cor)} % de la superficie, la óptica pide más relieve del permitido. Usa más anillos${p.pmax ? ', reduce la zona central o sube el relieve máximo' : ' o reduce la zona central'}.` : `En el ${es(100 * cor)} % de la superficie, el rayo llega demasiado inclinado y no alcanza la normal. Aumenta el radio, baja el alto${p.cara === 'interior' ? ', pasa el relieve al exterior' : ''} o centra el foco.`);
  if (i.paso < 1) a.push('Anillos de menos de 1 mm: difíciles de imprimir y de limpiar. Usa menos.');
  if (i.caras && i.caras !== p.caras && p.caras) a.push(`Se usan ${i.caras} divisiones: tienen que ser múltiplo del número de lados.`);
  $('avisos').innerHTML = !AVISOS ? '' : a.map(t => `<li><span>${t}</span></li>`).join('');
}

// ---------------------------------------------------------------- exportar
let DL = null;
const di = t => { $('msg').textContent = t; };
async function guarda(filename, data, extra = '') {
  if (!DL && !window.claude) {                 // en una web propia: descarga normal del navegador
    const u = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])), a = document.createElement('a'); a.href = u; a.download = filename; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 60000); return di('Listo: ' + filename + extra);
  }
  if (!DL) return di('Aquí no se pueden guardar archivos. Abre la página en claude.ai con tu cuenta.');
  try { di('Preparando archivo…'); await DL.save({ filename, data }); di('Listo: ' + filename + extra); }
  catch (e) { di(e.code === 'declined' ? 'Descarga cancelada.' : e.code === 'rate_limited' ? 'Espera unos segundos y vuelve a intentarlo.' : e.code === 'host_unavailable' ? 'Esta app no guarda archivos. Abre la página en el navegador.' : 'No se ha podido guardar el archivo (' + (e.code || e.message) + ').'); }
}
const nombre = () => `pantalla_${len(p) ? p.nlen * p.filas + 'lentes_' : ''}${p.lados ? p.lados + 'lados_' : ''}${p.forma}_${Math.round(ult.info.diam)}x${Math.round(ult.info.alto)}`;
$('stl').onclick = () => { exporta = true; $('stl').disabled = true; di('Generando la malla fina. Con muchas lentes o filete puede tardar un par de minutos…'); W.postMessage({ stl: { ...p, codigo: Codigo.escribe(p), tope: movil ? 1e6 : 2e6 } }); };
const pideStep = liso => { exporta = true; ocupado = true; pinta(); di('Generando el STEP…'); W.postMessage({ step: { ...p, codigo: Codigo.escribe(p) }, liso }); };
$('step').onclick = () => pideStep(false); $('liso').onclick = () => pideStep(true);
// ---------------------------------------------------------- configuraciones
const cm = t => { $('cmsg').textContent = t; };
let guardadas = null, DB = null, base = '';     // null = aún cargando
const LS = 'fresnel-guardadas';
function carga(q, txt) { hist.push({ ...p }); p = valida(q); antes = null; document.activeElement?.blur(); pinta(); pide(true); cm(txt); }
function abre() {
  const q = Codigo.lee($('pega').value);
  if (!q) return cm('Ese código no es válido. Cópialo entero, incluido el principio («F5-»).');
  $('pega').value = ''; carga(q, 'Configuración abierta. «Deshacer» recupera la anterior.');
}
$('abre').onclick = abre; $('pega').onkeydown = e => { if (e.key === 'Enter') abre(); };
$('cop').onclick = async () => { try { await navigator.clipboard.writeText($('cod').value); cm('Código copiado.'); } catch { $('cod').focus(); $('cod').select(); cm('Mantén pulsado el código para copiarlo.'); } };
function lista() {
  const u = $('lista'); u.replaceChildren();
  $('guar').disabled = !guardadas;
  if (!guardadas) return;
  for (const g of guardadas) {
    const li = document.createElement('li'), b = document.createElement('b'), s = document.createElement('small'), a = document.createElement('button'), x = document.createElement('button');
    b.textContent = g.nombre; s.textContent = new Date(g.fecha).toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: 'numeric' }); b.append(s);
    a.textContent = 'Abrir'; x.textContent = 'Borrar'; a.setAttribute('aria-label', 'Abrir ' + g.nombre); x.setAttribute('aria-label', 'Borrar ' + g.nombre);
    a.onclick = () => { const q = Codigo.lee(g.codigo); archivo(false); q ? carga(q, `«${g.nombre}» abierta.`) : cm('Esta configuración está dañada.'); };
    x.onclick = async () => {
      if (x.textContent === 'Borrar') { x.textContent = '¿Seguro?'; setTimeout(() => { x.textContent = 'Borrar'; }, 3500); return; }
      x.disabled = true;
      try { if (DB) await DB.doc(base + '/' + g.id).delete(); else { const n = guardadas.filter(q => q !== g); localStorage.setItem(LS, JSON.stringify(n)); guardadas = n; lista(); } cm(`«${g.nombre}» borrada.`); }
      catch { x.disabled = false; cm('No se ha podido borrar. Vuelve a intentarlo.'); }
    };
    const q = Codigo.lee(g.codigo), cv = document.createElement('canvas'), k = document.createElement('button'); const tk = () => { k.textContent = CMP.includes(g.codigo) ? 'Quitar de comparación' : 'Comparar'; }; tk(); k.onclick = () => { compara(g.codigo); tk(); };
    cv.onclick = a.onclick; const c = document.createElement('button'); c.textContent = 'Código'; c.setAttribute('aria-label', 'Copiar el código de ' + g.nombre);
    c.onclick = async () => {                      // la respuesta va en el propio botón: el mensaje general puede quedar fuera de pantalla
      try { await navigator.clipboard.writeText(g.codigo); c.textContent = 'Copiado'; setTimeout(() => { c.textContent = 'Código'; }, 2000); }
      catch { c.textContent = g.codigo; c.style.userSelect = c.style.webkitUserSelect = 'text'; c.style.textAlign = 'left'; getSelection().selectAllChildren(c); }
    };
    li.append(cv, b, a, c, k, x); u.append(li); if (q && !$('arch').hidden) pieza(cv, q, { margen: .86 });
  }
}
const nombra = p => `${len(p) ? p.nlen * p.filas + (p.nlen * p.filas > 1 ? ' lentes' : ' lente') : p.anillos + ' anillos'}, ${{ barril: 'bombé' }[sil(p)] || sil(p)}, alto ${p.alto}`;
$('guar').onclick = async () => {
  const nombre = nombra(p);
  const id = 'c' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6), g = { nombre, codigo: Codigo.escribe(p), fecha: Date.now() };
  $('guar').disabled = true;
  try {
    if (DB) await DB.doc(base + '/' + id).set(g); else { const n = [{ id, ...g }, ...guardadas]; localStorage.setItem(LS, JSON.stringify(n)); guardadas = n; }
    cm(`«${nombre}» guardada${DB ? '' : ' solo en este dispositivo'}.`);
  } catch { cm('No se ha podido guardar. Copia el código para no perderla.'); }
  lista();
};
function enLocal() { if (guardadas) return; try { guardadas = JSON.parse(localStorage.getItem(LS)) || []; } catch { guardadas = []; } lista(); cm(window.claude ? 'Sin conexión con tu cuenta: lo que guardes se quedará en este dispositivo.' : 'Se guardan en este navegador.'); }
{
  const reloj = setTimeout(() => { if (!DB) enLocal(); }, 12000);
  Promise.all([window.claude?.use?.('db'), window.claude?.use?.('user')]).then(async ([d, u]) => {
    const id = d && u ? await u.id() : null; if (!id) { clearTimeout(reloj); return enLocal(); }
    base = 'data/users/' + id;
    d.collection(base).onSnapshot(s => {
      clearTimeout(reloj); DB = d; if ($('cmsg').textContent.startsWith('Sin conexión')) cm('');
      guardadas = s.docs.map(x => ({ id: x.id, ...x.data() })).filter(x => typeof x.codigo === 'string').sort((a, b) => b.fecha - a.fecha); lista();
    }, () => { clearTimeout(reloj); if (!DB) enLocal(); });
  }).catch(() => { clearTimeout(reloj); enLocal(); });
}

// ---------------------------------------------------------------- arranque
// Lámpara de bienvenida: distinta cada vez y con carácter. Proporciones, cúpulas y relieves exagerados; solo se evita lo que
// el motor no puede calcular con soltura (demasiadas lentes o anillos muy finos).
function alAzar(R = Math.random) {
  const en = (a, b) => a + (b - a) * R(), ent = (a, b) => Math.floor(en(a, b + 1)), de = o => { let x = R() * Object.values(o).reduce((a, b) => a + b); for (const k in o) if ((x -= o[k]) < 0) return k; return Object.keys(o)[0]; };
  for (let i = 0; i < 80; i++) {
    const f = de({ cilindro: 12, cono: 22, barril: 34, cintura: 32 }), r = en(35, 100), q = { ...INI, forma: f === 'cintura' ? 'barril' : f, radio: r, alto: r * Math.exp(en(-.6, 1.6)), lados: +de({ 0: 64, 3: 7, 4: 8, 5: 6, 6: 8, 8: 7 }) };
    if (f === 'cono') q.radioSup = r * (R() < .6 ? en(.12, .55) : en(1.6, 2.6)); if (f === 'barril') q.radioMedio = r * en(1.4, 2.7); if (f === 'cintura') q.radioMedio = Math.max(16, r * en(.22, .6));
    q.cArr = de({ abierta: 32, cupula: 54, tapa: 14 }); q.cAba = de({ abierta: 42, cupula: 48, tapa: 10 }); q.domArr = ent(6, 36) * 5; q.domAba = ent(6, 36) * 5; q.canto = ent(4, 35);
    if (R() < .84) {
      q.nlen = ent(3, 12); q.filas = +de({ 1: 40, 2: 22, 3: 18, 4: 12, 5: 8 }); if (q.nlen * q.filas > 36) continue; q.tres = q.filas > 1 && R() < .65 ? 'si' : 'no'; q.mezcla = ent(0, 20) * 5; q.anl = +de({ 2: 10, 3: 16, 5: 24, 8: 24, 12: 16, 18: 10 });
      if (R() < .25) { q.u_diamL = '%'; q.diamL = ent(9, 17) * 5; q.anl = Math.min(8, q.anl); } if (R() < .2) { q.u_cint = '%'; q.cint = ent(6, 14) * 5; }
    } else { q.tipo = 'anillos'; q.anillos = +de({ 6: 35, 10: 30, 18: 20, 30: 15 }); if (R() < .5) q.caras = ent(3, 16) * 2; }
    const v = valida(q), [d, h] = talla(v), w = perfil(v).paso; if (w < 2.2 || h / d > 3.8 || h / d < .3 || d < 90 || d > 480 || h > 620) continue;
    q.pmax = Math.max(3, Math.min(40, w * en(1, 2))); return valida(q);
  }
  return { ...INI };
}
let bienvenida = '';                           // mientras no se toque, no sustituye a la última lámpara en la que se trabajó
function recibe({ data: m }) {
  if (m.stl || m.step || m.falloStl || m.falloStep) exporta = false;
  if (m.stl) return guarda(nombre() + '.stl', new Blob([m.stl]), ` (${es((m.stl.byteLength - 84) / 5e7, 1)} M triángulos, ${es(m.stl.byteLength / 1e6)} MB)`).finally(() => { $('stl').disabled = !ult; });
  if (m.step) { ocupado = false; pinta(); return guarda(nombre() + (m.liso ? '_sin_relieve' : '') + '.step', m.step, ` (sólido de ${es(m.caras)} caras, ${es(m.step.length / 1e6, 1)} MB). Las puntas de los dientes van redondeadas: para imprimir, usa el STL.`); }
  if (m.falloStep) { ocupado = false; pinta(); return di(m.falloStep); }
  if (m.falloStl) { $('stl').disabled = !ult; return di('No se ha podido generar la malla. Sube el tamaño de triángulo.'); }
  if (m.haz) { if (ult && m.id === ult.id) { ult.rayos = m.rayos; ult.plano = m.plano; malla3(); dibuja(); } return; }
  if (m.extra) { if (m.extra === estilo && ult && m.id === ult.id) { extra = m; malla3(); pronto(); } return; }
  if (m.rapido) espera = false; else if (m.malla || m.error) fina = false;
  if (m.rapido ? m.id > pid : m.id !== pid) return;
  if (m.malla || m.error) { $('err').hidden = !m.error; if (m.error) { $('err').textContent = m.error; ult = null; $('stl').disabled = $('step').disabled = $('liso').disabled = true; return; } }
  if (m.malla) { ult = m; m.clave = m.rapido ? claveR : clave; if (estilo === 'malla' || !m.rapido) extra = null; $('stl').disabled = false; pinta(); if (!(m.rapido && estilo === 'malla')) pideExtra(); malla3(); datos(); dibuja(); }
  if (m.fresnel) { sim = m; datos(); grafica(); if (fase === 'definicion') { dibL(); } }
}
const hot = window.claude?.hot;
const arranca = d => {
  let g = null; try { g = JSON.parse(localStorage.getItem('fresnel3')); } catch { }
  if (g && !g.tipo) g = null;                  // guardado de la primera versión
  if (d?.p?.tipo) { p = valida(d.p); hist = Array.isArray(d.hist) ? d.hist.map(valida) : []; }
  else { p = alAzar(); bienvenida = JSON.stringify(p); hist = g ? [valida(g)] : []; }   // «Deshacer» recupera la última de la visita anterior
  temaVista(); montaIndice(); try { inicia3(); } catch { $('err').hidden = false; $('err').textContent = 'Este navegador no puede mostrar el 3D. El resto funciona.'; }
  motor();
  pinta(); pide(true); ponFase(location.hash.slice(1));
};
hot?.snapshot?.(() => ({ p, hist }));
const ro = new ResizeObserver(() => { dibuja(); grafica(); }); for (const i of ['lienzo', 'graf', 'vd', 'vs', 'vl']) ro.observe($(i));
const mo = new MutationObserver(() => { tintas(); malla3(); dibuja(); if (fase === 'variacion') pintaHoja(); }); mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme', 'data-tema'] });
matchMedia('(prefers-color-scheme:dark)').addEventListener('change', () => { tintas(); malla3(); dibuja(); if (fase === 'variacion') pintaHoja(); });
document.fonts?.ready.then(() => dibuja());
window.claude?.use?.('downloads').then(d => { DL = d; }, () => { });

if (hot?.ready) hot.ready(arranca); else arranca(hot?.data ?? {});

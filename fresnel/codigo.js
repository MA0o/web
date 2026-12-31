// Código de configuración: guarda solo lo que cambia respecto a los valores
// iniciales, más una suma de control. Las tablas están congeladas: para cambiar
// rangos, valores iniciales o parámetros, añade otra versión y conserva estas.
'use strict';
const Codigo = (() => {
  // [clave, mínimo, paso, nº de valores, inicial]  o  [clave, [opciones], inicial]
  const n = (k, a, b, s, d) => [k, a, s, Math.round((b - a) / s) + 1, d];
  const F1 = [
    ['tipo', ['lentes', 'anillos'], 'lentes'], n('nlen', 1, 24, 1, 4), n('filas', 1, 12, 1, 1), ['tres', ['no', 'si'], 'no'],
    n('cint', 0, 600, 1, 0), n('anl', 2, 80, 1, 10), n('diamL', 0, 1500, 1, 0), n('dzL', -1000, 1000, 1, 0), ['perfilA', ['fresnel', 'onda'], 'fresnel'],
    n('mezcla', 0, 100, 1, 35), n('pmax', .5, 150, .5, 10), n('anillos', 3, 150, 1, 36), n('centro', 0, 1500, 1, 0), n('caras', 0, 180, 1, 0),
    ['cara', ['exterior', 'interior'], 'exterior'], n('segmentos', 1, 16, 1, 6), ['material', ['resina', 'pmma', 'petg', 'pla', 'pc'], 'resina'],
    ['forma', ['cilindro', 'cono', 'barril', 'libre'], 'cilindro'], n('radio', 10, 750, 1, 90), n('radioSup', 10, 750, 1, 65), n('radioMedio', 10, 750, 1, 110),
    n('l0', 10, 750, 1, 75), n('l1', 10, 750, 1, 95), n('l2', 10, 750, 1, 105), n('l3', 10, 750, 1, 90), n('l4', 10, 750, 1, 70),
    n('lados', 0, 16, 1, 0), n('alto', 20, 2000, 1, 220), n('espesor', .8, 15, .1, 3), n('borde', 0, 100, .5, 6), n('focoZ', 0, 2000, 1, 110), n('focoX', -300, 300, 1, 0),
    n('emisor', 0, 80, .5, 3), ['emision', ['isotropa', 'arriba', 'abajo'], 'isotropa'], n('difV', 0, 35, 1, 6), n('difH', 0, 35, 1, 12), n('rugosidad', 0, 20, .5, 2), n('celda', .15, 2, .05, .4)];
  const u = k => ['u_' + k, ['mm', '%'], 'mm'];
  const F2 = [
    ['forma', ['cilindro', 'cono', 'barril', 'libre'], 'cilindro'], n('radio', 5, 750, 1, 90), u('radio'), n('alto', 20, 2000, 1, 220), n('radioSup', 5, 750, 1, 65), u('radioSup'), n('radioMedio', 5, 750, 1, 110), u('radioMedio'),
    n('l0', 5, 750, 1, 75), n('l1', 5, 750, 1, 95), n('l2', 5, 750, 1, 105), n('l3', 5, 750, 1, 90), n('l4', 5, 750, 1, 70), u('l'), n('lados', 0, 16, 1, 0),
    ['cArr', ['abierta', 'cupula', 'tapa'], 'abierta'], n('domArr', 5, 200, 1, 100), ['patArr', ['sigue', 'lisa'], 'sigue'], n('agArr', 0, 600, 1, 0),
    ['cAba', ['abierta', 'cupula', 'tapa'], 'abierta'], n('domAba', 5, 200, 1, 100), ['patAba', ['sigue', 'lisa'], 'sigue'], n('agAba', 0, 600, 1, 0), n('canto', 1, 200, 1, 10),
    ['fuente', ['esfera', 'tubo', 'tuboh', 'disco', 'aro', 'caja'], 'esfera'], n('fd', 0, 800, .5, 6), n('fl', 1, 1500, 1, 60), n('fg', .5, 100, .5, 8), n('fa', 1, 800, 1, 40), n('fh', 0, 800, .5, 5),
    ['emision', ['isotropa', 'arriba', 'abajo', 'fuera'], 'isotropa'], ['fRef', ['base', 'centro', 'arriba'], 'centro'], n('fOff', -2000, 4000, 1, 0), u('fOff'), n('focoX', -500, 500, 1, 0), u('focoX'),
    ['tipo', ['lentes', 'anillos'], 'lentes'], n('nlen', 1, 24, 1, 4), n('filas', 1, 12, 1, 1), ['tres', ['no', 'si'], 'no'], ['cRef', ['foco', 'base', 'centro', 'arriba'], 'foco'], n('dzL', -2000, 2000, 1, 0), u('dzL'),
    n('mezcla', 0, 100, 1, 35), ['modoAn', ['numero', 'ancho'], 'numero'], n('anl', 2, 80, 1, 10), n('anillos', 3, 150, 1, 36), n('anchoAn', .5, 150, .5, 6), n('cint', 0, 600, 1, 0), u('cint'), n('diamL', 0, 1500, 1, 0), u('diamL'),
    n('centro', 0, 1500, 1, 0), u('centro'), ['perfilA', ['fresnel', 'onda'], 'fresnel'], n('pmax', .5, 150, .5, 10), ['cara', ['exterior', 'interior'], 'exterior'], n('caras', 0, 180, 1, 0),
    n('difV', 0, 35, 1, 6), n('difH', 0, 35, 1, 12), n('rugosidad', 0, 20, .5, 2), ['material', ['resina', 'pmma', 'petg', 'pla', 'pc'], 'resina'],
    n('espesor', .8, 15, .1, 3), n('borde', 0, 100, .5, 6), n('segmentos', 1, 16, 1, 6), n('celda', .15, 2, .05, .4)];
  // F3: el cierre distingue entre continuar el patrón y llevar una lente en el eje
  const F3 = F2.map(e => /^pat/.test(e[0]) ? [e[0], ['sigue', 'axial', 'lisa'], 'sigue'] : e);
  // F4: radio de filete en las aristas del relieve
  const F4 = [...F3, n('filete', 0, 20, .1, 0)];
  // F5: 0 = automático en el relieve máximo y en el triángulo del STL
  const F5 = F4.map(e => e[0] === 'pmax' ? n('pmax', 0, 150, .5, 10) : e[0] === 'celda' ? n('celda', 0, 2, .05, .4) : e);
  const migra2 = p => { const r = { ...p }; if (p.tipo === 'lentes') for (const k of ['patArr', 'patAba']) if (p[k] === 'sigue') r[k] = 'axial'; return r; };
  // de la versión 1 a la actual: el foco se medía desde la base y era una esfera
  const migra = p => ({ ...INI, ...p, fRef: 'base', fOff: p.focoZ, fuente: p.emision === 'isotropa' ? 'esfera' : 'disco', fd: 2 * p.emisor });
  const AB = '0123456789ABCDEFGHJKMNPQRSTVWXYZ', lista = e => Array.isArray(e[1]);
  const cuenta = e => lista(e) ? e[1].length : e[3], ini = e => lista(e) ? e[2] : e[4], ancho = e => Math.max(1, Math.ceil(Math.log2(cuenta(e))));
  const indice = (e, v) => lista(e) ? e[1].indexOf(v) : Math.min(e[3] - 1, Math.max(0, Math.round((v - e[1]) / e[2])));
  const valor = (e, i) => lista(e) ? e[1][i] : +(e[1] + i * e[2]).toFixed(3);
  const suma = b => { let h = 0x811c9dc5; for (const x of b) h = Math.imul(h ^ x.charCodeAt(0), 0x01000193) >>> 0; return ((h ^ h >>> 13) & 1023).toString(2).padStart(10, '0'); };
  const INI = Object.fromEntries(F5.map(e => [e[0], lista(e) ? e[2] : e[4]]));
  function escribe(p) {
    let b = '';
    for (const e of F5) { const i = indice(e, p[e[0]]); b += i === indice(e, ini(e)) ? '0' : '1' + i.toString(2).padStart(ancho(e), '0'); }
    b = b.replace(/0+$/, '') + '1'; b = suma(b) + b;             // el último 1 marca el final
    b = b.padEnd(Math.ceil(b.length / 5) * 5, '0');
    return 'F5-' + b.match(/.{5}/g).map(x => AB[parseInt(x, 2)]).join('').match(/.{1,4}/g).join('-');
  }
  function lee(t) {                            // devuelve los parámetros o null
    t = String(t).toUpperCase().replace(/[^0-9A-Z]/g, '').replace(/O/g, '0').replace(/[IL]/g, '1');
    const T = { F1, F2, F3, F4, F5 }[t.slice(0, 2)]; if (!T || t.length < 5) return null;
    let b = ''; for (const c of t.slice(2)) { const i = AB.indexOf(c); if (i < 0) return null; b += i.toString(2).padStart(5, '0'); }
    const s = b.slice(0, 10); b = b.slice(10).replace(/0+$/, '');
    if (!b || suma(b) !== s) return null;
    b = b.slice(0, -1); let k = 0; const p = {};
    const saca = m => { const x = b.slice(k, k + m).padEnd(m, '0'); k += m; return parseInt(x, 2); };
    for (const e of T) { if (saca(1)) { const i = saca(ancho(e)); if (i >= cuenta(e)) return null; p[e[0]] = valor(e, i); } else p[e[0]] = ini(e); }
    return T === F1 ? redondea(migra(p)) : { ...INI, ...(T === F2 ? migra2(p) : p) };
  }
  const redondea = p => { const r = {}; for (const e of F5) { const i = indice(e, p[e[0]] ?? ini(e)); r[e[0]] = i < 0 ? ini(e) : valor(e, i); } return r; };
  return { escribe, lee, redondea, migra, INI, F2: F5 };
})();
if (typeof module !== 'undefined') module.exports = Codigo;

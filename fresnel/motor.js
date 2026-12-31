// Motor óptico y geométrico. Funciona en un Web Worker y en Node.
// Unidades: mm y radianes. Eje de la pantalla = Z.
// La pantalla es un meridiano (R, Z) recorrido por su longitud s, de abajo
// arriba y de polo a polo si está cerrada. El relieve h crece según la normal D
// del meridiano, así que cuerpo, cúpulas y tapas se tratan igual.
// Para que un rayo a (índice n1) salga como b (índice n2), la normal de la
// cara es N ~ n2*b - n1*a (Snell vectorial, exacto con cualquier foco).
'use strict';
const Motor = (() => {
  const EPS = 0.02, NT = 1600, PI2 = 2 * Math.PI, rad = g => g * Math.PI / 180, lim72 = Math.tan(rad(72));
  const INDICES = { resina: 1.51, pmma: 1.49, petg: 1.57, pla: 1.46, pc: 1.585 };
  class Aviso extends Error {}
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
  const lin = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
  const media = v => v.reduce((a, b) => a + b, 0) / v.length;

  // ------------------------------------------------- medidas relativas -> mm
  function resuelve(q) {
    const p = { ...q }, pc = k => q['u_' + k] === '%';
    if (pc('radio')) p.radio = q.alto * q.radio / 100;
    const rb = q.forma === 'libre' ? q.l0 : p.radio;
    for (const k of ['radioSup', 'radioMedio', 'focoX']) if (pc(k)) p[k] = rb * q[k] / 100;
    if (q.u_l === '%') for (const k of ['l1', 'l2', 'l3', 'l4']) p[k] = rb * q[k] / 100;
    for (const k of ['centro', 'dzL']) if (pc(k)) p[k] = q.alto * q[k] / 100;
    return p;
  }

  // ------------------------------------------------------------ meridiano
  const bez = (a, b, c, d, n) => Array.from({ length: n }, (_, i) => { const t = (i + 1) / n, u = 1 - t; return [0, 1].map(k => u * u * u * a[k] + 3 * u * u * t * b[k] + 3 * u * t * t * c[k] + t * t * t * d[k]); });
  // Del borde (R, 0) al eje, con z hacia fuera. m = dr/dz del cuerpo en el borde.
  function cierre(R, m, tipo, dom, canto, ag) {
    m = clamp(m, -1.5, 1.5); let v = [];
    if (tipo === 'cupula') {                    // sigue la tangente del cuerpo; en un cilindro es una pastilla
      const H = R * dom / 100, a = Math.max(.15 * R, R + m * .5523 * H);
      v = bez([R, 0], [a, .5523 * H], [Math.min(.5523 * R, a), H], [0, H], 260);
    } else if (tipo === 'tapa') {
      const k = clamp(canto, 1, .45 * R), x = R + m * k * .5 - k;
      v = [...bez([R, 0], [R + m * .5523 * k, .5523 * k], [x + .5523 * k, k], [x, k], 80), ...lin(x, 0, 41).slice(1).map(r => [r, k])];
    } else return { v, polo: false };
    const h = Math.min(ag / 2, .8 * R); if (h <= 0) return { v, polo: true };
    const i = v.findIndex(q => q[0] <= h), a = i ? v[i - 1] : [R, 0], b = v[i], t = (a[0] - h) / (a[0] - b[0]);
    return { v: [...v.slice(0, i), [h, a[1] + t * (b[1] - a[1])]], polo: false };
  }
  const deriva = (t, h) => t.map((_, i) => i === 0 ? (t[1] - t[0]) / h : i === t.length - 1 ? (t[i] - t[i - 1]) / h : (t[i + 1] - t[i - 1]) / (2 * h));
  function curva(v, u) {                       // cúbica suave por puntos equidistantes
    const m = v.length - 1, x = Math.min(u * m, m - 1e-9), i = x | 0, t = x - i;
    const d = j => j <= 0 ? v[1] - v[0] : j >= m ? v[m] - v[m - 1] : (v[j + 1] - v[j - 1]) / 2;
    const a = v[i], b = v[i + 1], p = d(i), q = d(i + 1);
    return a + p * t + (3 * (b - a) - 2 * p - q) * t * t + (2 * (a - b) + p + q) * t * t * t;
  }

  function preparar(q) {
    const p = resuelve(q), c = { ...p, n: INDICES[p.material], ext: p.cara === 'exterior', prof: p.prof || 4 };
    const g = u => p.forma === 'cono' ? p.radio + (p.radioSup - p.radio) * u : p.forma === 'barril' ? p.radio + 4 * u * (1 - u) * (p.radioMedio - p.radio)
      : p.forma === 'libre' ? curva([p.l0, p.l1, p.l2, p.l3, p.l4], u) : p.radio;
    const nb = 500, cuerpo = lin(0, 1, nb + 1).map(u => [g(u), u * p.alto]);
    if (cuerpo.some(v => v[0] < 4)) throw new Aviso('La forma se estrecha hasta cerrarse. Aumenta los radios.');
    const m0 = (cuerpo[1][0] - cuerpo[0][0]) * nb / p.alto, m1 = (cuerpo[nb][0] - cuerpo[nb - 1][0]) * nb / p.alto;
    const ab = cierre(cuerpo[0][0], -m0, p.cAba, p.domAba, p.canto, p.agAba), ar = cierre(cuerpo[nb][0], m1, p.cArr, p.domArr, p.canto, p.agArr);
    const pts = [...ab.v.map(v => [v[0], -v[1]]).reverse(), ...cuerpo, ...ar.v.map(v => [v[0], p.alto + v[1]])];
    c.poloA = ab.polo; c.poloB = ar.polo;
    const L = [0]; for (let i = 1; i < pts.length; i++) L.push(L[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    c.S = L[L.length - 1]; c.h = c.S / NT; c.sB0 = L[ab.v.length]; c.sB1 = L[ab.v.length + nb];
    c.quiebres = [...(p.cAba === 'tapa' && ab.v.length > 80 ? [L[ab.v.length - 80]] : []), c.sB0, c.sB1, ...(p.cArr === 'tapa' && ar.v.length > 80 ? [L[ab.v.length + nb + 80]] : [])];
    const R = [], Z = [], zmin = Math.min(...pts.map(v => v[1])); let k = 0;
    for (let i = 0; i <= NT; i++) {
      const s = i * c.h; while (k < pts.length - 2 && L[k + 1] < s) k++;
      const t = clamp((s - L[k]) / (L[k + 1] - L[k] || 1), 0, 1); R.push(pts[k][0] + t * (pts[k + 1][0] - pts[k][0])); Z.push(pts[k][1] + t * (pts[k + 1][1] - pts[k][1]) - zmin);
    }
    c.H = Math.max(...Z); c.zCuerpo = -zmin;
    const rs = deriva(R, c.h), zs = deriva(Z, c.h); let Dr = zs.slice(), Dz = rs.map(x => -x);
    for (let i = 0; i <= NT; i++) { const l = Math.hypot(Dr[i], Dz[i]); Dr[i] /= l; Dz[i] /= l; }
    if (c.poloA) { Dr[0] = 0; Dz[0] = -1; } if (c.poloB) { Dr[NT] = 0; Dz[NT] = 1; }
    const Drs = deriva(Dr, c.h), Dzs = deriva(Dz, c.h);
    const tabla = o => {                        // superficie desplazada o mm según la normal
      const r = R.map((x, i) => Math.max(0, x + o * Dr[i])), z = Z.map((x, i) => x + o * Dz[i]), a = new Float64Array(8 * (NT + 1)), r1 = deriva(r, c.h), z1 = deriva(z, c.h);
      for (let i = 0; i <= NT; i++) a.set([r[i], r1[i], z[i], z1[i], Dr[i], Drs[i], Dz[i], Dzs[i]], 8 * i);
      return a;
    };
    c.tInt = tabla(0); c.tLente = c.ext ? tabla(p.espesor) : c.tInt; c.tLisa = c.ext ? c.tInt : tabla(p.espesor + c.prof);
    c.Rm = Math.max(...R) + p.espesor;
    // foco: referencia + distancia
    const off = q.u_fOff === '%' ? c.H * p.fOff / 100 : p.fOff;
    c.focoZ = { base: 0, centro: c.H / 2, arriba: c.H }[p.fRef] + (p.fRef === 'arriba' ? -off : off);
    c.foco = [p.focoX, 0, c.focoZ];
    // el patrón cubre el cuerpo y los cierres que lo continúan; los bordes abiertos llevan aro liso
    const sigA = p.cAba !== 'abierta' && p.patAba !== 'lisa', sigB = p.cArr !== 'abierta' && p.patArr !== 'lisa';
    c.axA = sigA && p.patAba === 'axial'; c.axB = sigB && p.patArr === 'axial';
    c.sigA = sigA; c.sigB = sigB;
    c.sA = sigA ? (c.poloA ? 0 : p.borde) : c.sB0 + (p.cAba === 'abierta' ? p.borde : 0);
    c.sB = sigB ? (c.poloB ? c.S : c.S - p.borde) : c.sB1 - (p.cArr === 'abierta' ? p.borde : 0);
    if (c.sB - c.sA < 5) throw new Aviso('No queda superficie para la lente. Reduce el aro liso o aumenta el alto.');
    c.enEje = Math.abs(p.focoX) < 1e-6; c.lentes = p.tipo === 'lentes';
    c.simetrica = c.enEje && !p.lados && !c.lentes;
    c.luzSim = ['esfera', 'tubo', 'disco', 'aro'].includes(p.fuente);
    cabe(c);
    c.area = 0; for (let i = 0; i <= NT; i++) { const s = i * c.h; if (s >= c.sA && s <= c.sB) c.area += PI2 * c.tLente[8 * i] * c.h; }
    // tamaño de triángulo: fijo al exportar (celda), según presupuesto en pantalla (tope = vértices)
    const largo = c.sB - c.sA, ancho = PI2 * c.Rm;
    c.tope = p.tope || 60000; if (c.lentes && (c.perfilA === 'onda' || c.filete > 0) && !p.celda && c.tope > 50000) c.tope *= c.perfilA === 'onda' ? .55 : .42;   // en la onda el detalle lo ponen los cortes, no la rejilla
    c.celdaFija = !!p.celda; c.celda = Math.max(p.celda || 0, Math.sqrt(largo * ancho / c.tope));
    if (c.lentes) c.L = redLentes(c); else if (!c.pmax) c.pmax = topeAuto(c, bordes(c).reduce((m, v, i, e) => i ? Math.max(m, v - e[i - 1]) : 0, 0));
    return c;
  }
  // Relieve automático (pmax = 0): sin recortar lo que pide la óptica. El tope solo frena lo que
  // ninguna cara plana resolvería: dientes más hondos que TA veces su ancho o que la mitad del radio.
  const TA = 1.5;
  const topeAuto = (c, w) => c.perfilA === 'onda' && c.lentes ? .35 * w : Math.max(.5, Math.min(150, TA * w, .5 * c.Rm));
  // Triángulo automático (celda = 0): en proporción al tamaño de la pieza, para que todas pesen parecido
  const celdaAuto = c => Math.round(20 * clamp(Math.sqrt(c.area) / 700, .15, 1)) / 20;
  function cabe(c) {
    const { fd, fl, fg, fa, fh } = c, x = Math.abs(c.foco[0]), r = fd / 2, z = c.focoZ;
    const v = { esfera: () => lin(0, Math.PI, 9).map(a => [x + r * Math.sin(a), z + r * Math.cos(a)]), tubo: () => [[x + r, z - fl / 2], [x + r, z], [x + r, z + fl / 2]], tuboh: () => [[Math.hypot(x + fl / 2, r), z - r], [Math.hypot(x + fl / 2, r), z + r]],
      disco: () => [[x + r, z]], aro: () => [[x + r + fg / 2, z - fg / 2], [x + r + fg / 2, z + fg / 2]], caja: () => [[Math.hypot(x + fl / 2, fa / 2), z - fh / 2], [Math.hypot(x + fl / 2, fa / 2), z + fh / 2]] }[c.fuente]();
    for (const [a, h] of v) {
      let m = -1; for (let i = 0; i < NT; i++) { const z0 = c.tInt[8 * i + 2], z1 = c.tInt[8 * i + 10]; if ((z0 - h) * (z1 - h) <= 0) m = Math.max(m, c.tInt[8 * i]); }
      if (m < 0 ? (h < 0 ? c.poloA : c.poloB) : a >= m) throw new Aviso('La fuente de luz no cabe dentro de la pantalla. Reduce sus medidas, muévela o agranda la pantalla.');
    }
  }

  // S: superficie base en (s, phi), en el marco local (radial, tangencial, z)
  let LADO = null;                              // lado fijo: el cálculo no salta al vecino en las aristas
  const S = { f: 1, fp: 0, R: 0, Rs: 0, Z: 0, Zs: 0, Dr: 1, Drs: 0, Dz: 0, Dzs: 0, a: 1, b: 0, c: 0 };
  function factor(c, phi) {
    if (!c.lados) { S.f = 1; S.fp = 0; return 1; }
    const a = PI2 / c.lados, q = LADO === null ? a : PI2, d = phi - (LADO || 0) + q / 2, x = clamp(((d % q) + q) % q - q / 2, -1.2, 1.2);
    S.f = 1 / Math.cos(x); S.fp = S.f * Math.tan(x); return S.f;
  }
  function meri(c, t, s) {
    const x = clamp(s / c.h, 0, NT), i = Math.min(x | 0, NT - 1), u = x - i, j = 8 * i, v = k => t[j + k] + (t[j + 8 + k] - t[j + k]) * u;
    S.R = v(0); S.Rs = v(1); S.Z = v(2); S.Zs = v(3); S.Dr = v(4); S.Drs = v(5); S.Dz = v(6); S.Dzs = v(7);
  }
  function sup(c, t, phi, s) {
    const f = factor(c, phi); meri(c, t, s);
    const a = f * S.Zs, b = -S.fp * S.Zs, e = -f * f * S.Rs, l = 1 / (Math.hypot(a, b, e) || 1);
    S.a = a * l; S.b = b * l; S.c = e * l; return S;
  }

  // -------------------------------------------------------------------- óptica
  const O = { hs: 0, hp: 0, ti: 0, rec: 0 };
  // Pendiente del relieve en (s, phi) con altura h para que el rayo salga según
  // la normal de la pantalla + (ov, oh), o según la dirección fija E
  function pend(c, s, phi, h, ov, oh, E) {
    if (!c.lados) return pend0(c, s, phi, h, ov, oh, E);
    LADO = Math.round(phi * c.lados / PI2) * PI2 / c.lados; pend0(c, s, phi, h, ov, oh, E); LADO = null; return O;
  }
  function pend0(c, s, phi, h, ov, oh, E) {
    const cp = Math.cos(phi), sp = Math.sin(phi), F = c.foco;
    if (!c.ext) sup(c, c.tLisa, phi, s);
    let na = S.a, nb = S.b, nc = S.c;
    sup(c, c.tLente, phi, s); if (c.ext) { na = S.a; nb = S.b; nc = S.c; }
    const { f, fp, R, Rs, Zs, Dr, Drs, Dz, Dzs } = S, pr = R * f + h * Dr, pz = S.Z + h * Dz;
    let s0, s1, s2;
    if (E) { s0 = E[0] * cp + E[1] * sp; s1 = E[1] * cp - E[0] * sp; s2 = E[2]; }
    else {
      const l = Math.hypot(f, fp), hx = fp / l, hy = f / l, vx = -nc * hy, vy = nc * hx, vz = na * hy - nb * hx;
      const k1 = Math.cos(ov) * Math.cos(oh), k2 = Math.cos(ov) * Math.sin(oh), k3 = Math.sin(ov);
      s0 = k1 * na + k2 * hx + k3 * vx; s1 = k1 * nb + k2 * hy + k3 * vy; s2 = k1 * nc + k3 * vz;
    }
    let i0, i1, i2, n0, n1, n2;
    if (!c.ext) {
      const dx = pr - (F[0] * cp + F[1] * sp), dy = F[0] * sp - F[1] * cp, dz = pz - F[2], l = 1 / Math.hypot(dx, dy, dz);
      const w = refr(s0, s1, s2, na, nb, nc, 1 / c.n); i0 = w[0]; i1 = w[1]; i2 = w[2];
      n0 = c.n * i0 - dx * l; n1 = c.n * i1 - dy * l; n2 = c.n * i2 - dz * l;
    } else {
      // punto Q donde el rayo cruza la cara interior lisa: se corrige sobre su plano tangente
      const px = pr * cp, py = pr * sp; let qs = s, qp = phi, w;
      for (let it = 0; it < 14; it++) {
        sup(c, c.tLisa, qp, qs); const cq = Math.cos(qp), sq = Math.sin(qp), r = S.R * S.f;
        const qx = r * cq, qy = r * sq, qz = S.Z, nx = S.a * cq - S.b * sq, ny = S.a * sq + S.b * cq, nz = S.c;
        const dx = qx - F[0], dy = qy - F[1], dz = qz - F[2], l = 1 / (Math.hypot(dx, dy, dz) || 1);
        w = refr(dx * l, dy * l, dz * l, nx, ny, nz, 1 / c.n);
        const t = ((px - qx) * nx + (py - qy) * ny + (pz - qz) * nz) / Math.max(w[0] * nx + w[1] * ny + w[2] * nz, .3);
        const ex = px - t * w[0] - qx, ey = py - t * w[1] - qy, ez = pz - t * w[2] - qz;
        if (Math.abs(ex) + Math.abs(ey) + Math.abs(ez) < 1e-7) break;
        const br = S.Rs * S.f, b2 = br * br + S.Zs * S.Zs, gx = S.R * S.fp, gy = r, g2 = gx * gx + gy * gy;
        qs = clamp(qs + ((ex * cq + ey * sq) * br + ez * S.Zs) / (b2 || 1), 0, c.S);
        if (g2 > 1e-4) qp += clamp(((ex * cq + ey * sq) * gx + (ey * cq - ex * sq) * gy) / g2, -.4, .4);
      }
      i0 = w[0] * cp + w[1] * sp; i1 = w[1] * cp - w[0] * sp; i2 = w[2];
      n0 = c.n * i0 - s0; n1 = c.n * i1 - s1; n2 = c.n * i2 - s2;
    }
    const nd = n0 * Dr + n2 * Dz, k0 = Math.max(nd, 1e-6), ar = Rs * f + h * Drs, az = Zs + h * Dzs, ls = Math.hypot(ar, az) || 1, gx = R * fp, gy = R * f + h * Dr, lp = Math.hypot(gx, gy);
    const a = -(n0 * ar + n2 * az) / k0 / ls, b = lp > 1e-6 ? -(n0 * gx + n1 * gy) / k0 / lp : 0, m = Math.hypot(a, b), k = Math.min(1, lim72 / Math.max(m, 1e-12));
    O.hs = a * k * ls; O.hp = b * k * lp; O.rec = m > lim72 ? 1 : 0;
    O.ti = (i0 * ar + i2 * az) / ls / Math.max(i0 * Dr + i2 * Dz, .2);
    return O;
  }
  function refr(x, y, z, a, b, e, k) {
    const d = x * a + y * b + z * e;
    const tx = (x - d * a) * k, ty = (y - d * b) * k, tz = (z - d * e) * k;
    const q = Math.sqrt(Math.max(0, 1 - tx * tx - ty * ty - tz * tz));
    return [tx + q * a, ty + q * b, tz + q * e];
  }


  // ------------------------------------------------- lentes concéntricas proyectadas
  // Cada lente recoge la luz del foco en un haz paralelo a su eje. La distancia
  // al centro se mide sobre la superficie desplegada: al llegar a un cierre, los
  // anillos se doblan por el canto y conservan su ancho.
  const sDeZ = (c, z) => { let b = c.sB0, m = 1e9; for (let i = 0; i <= NT; i++) { const s = i * c.h; if (s < c.sB0 || s > c.sB1) continue; const d = Math.abs(c.tInt[8 * i + 2] - z); if (d < m) { m = d; b = s; } } return b; };
  const punto = (c, s, phi, h = 0) => { sup(c, c.tLente, phi, s); const r = S.R * S.f + h * S.Dr; return [r * Math.cos(phi), r * Math.sin(phi), S.Z + h * S.Dz]; };
  // Dirección de salida: el eje de la lente, sin apartarse más de 45° de la normal
  function hacia(N, E) {
    const k = clamp(N[0] * E[0] + N[1] * E[1] + N[2] * E[2], -1, 1); if (k > Math.SQRT1_2) return E;
    const T = E.map((v, i) => v - k * N[i]), l = Math.hypot(...T); return l < 1e-6 ? N : N.map((v, i) => Math.SQRT1_2 * (v + T[i] / l));
  }
  // dist2: distancia² desplegada de un punto (x, y), con radio de meridiano R y posición s, al centro de la lente
  const dist2 = (l, x, y, R, s) => (s - l.s) ** 2 + Math.max(0, (x - l.x) ** 2 + (y - l.y) ** 2 - (R - l.R) ** 2);
  const anguloEn = (l, x, y, R, s) => l.polo ? Math.atan2(y, x) : Math.atan2(s - l.s, Math.sqrt(Math.max(0, (x - l.x) ** 2 + (y - l.y) ** 2 - (R - l.R) ** 2)) * ((x - l.x) * l.U[0] + (y - l.y) * l.U[1] < 0 ? -1 : 1));
  function redLentes(c) {
    const N = c.nlen, M = c.filas, s0 = Math.max(c.sA, c.sB0), s1 = Math.min(c.sB, c.sB1), H = s1 - s0, F = c.foco, L = [], cache = {};
    let R = 1e9; for (let i = 0; i <= NT; i++) if (i * c.h >= s0 && i * c.h <= s1) R = Math.min(R, c.tLente[8 * i]);
    const dh = N > 1 ? 2 * R * Math.sin(Math.PI / N) : 2 * R, vecina = Math.min(dh, M > 1 ? H / M : dh) / 2, sep = 2 * vecina, sola = N * M === 1 && !c.sigA && !c.sigB;
    const dl = c.u_diamL === '%' ? sep * c.diamL / 100 : c.diamL;
    // radio máximo: el pedido; sin pedir, hasta la vecina (o lo que la óptica alcanza si solo hay una)
    const medio = dl > 0 ? dl / 2 : N * M === 1 ? .8 * R : vecina, Rm = dl > 0 || sola ? medio : Infinity;
    const anl = c.modoAn === 'ancho' ? clamp(Math.round(medio / c.anchoAn), 2, 200) : c.anl, ci = c.u_cint === '%' ? 2 * medio * c.cint / 100 : c.cint;
    // el ancho sale del radio de la lente y el número de anillos; un círculo interior
    // mayor sustituye a los primeros anillos sin estrechar los demás
    const rc = Math.min(ci > 0 ? ci / 2 : medio / anl, medio * .95), w0 = medio / anl, nr = Math.max(1, Math.round((medio - rc) / w0)), w = Rm < Infinity ? (medio - rc) / nr : w0;
    const rp = Math.min(.35 * Math.min(w, rc), c.rejilla ? 1.3 * c.celda : clamp(.05 * Math.min(w, rc), .05, .4)), NA = 64; c.pmax ||= topeAuto(c, Math.max(w, rc)); const pmax = c.pmax;
    const alcance = Math.min(2 * c.Rm + c.S, sep * 4 + rc), K = Math.ceil((alcance - rc) / w) + 3, ini = k => k ? rc + (k - 1) * w : 0;
    const G = { L, Rm, kmax: Rm < Infinity ? nr : Infinity, w, rc, r: rp, K, NA, medio, sep, anl: nr + 1, sg: sep * c.mezcla / 100 * .5 };
    const zr = { foco: c.focoZ, base: 0, centro: c.H / 2, arriba: c.H }[c.cRef];
    const pon = (s, ph, polo, clave) => {
      const C = punto(c, s, ph), l0 = { x: C[0], y: C[1], z: C[2], s, R: S.R, polo, U: [-Math.sin(ph), Math.cos(ph)] }, eje = C.map((v, k) => v - F[k]), l = Math.hypot(...eje); for (let k = 0; k < 3; k++) eje[k] /= l;
      const D = (si, fi) => { const q = punto(c, si, fi); return Math.sqrt(dist2(l0, q[0], q[1], S.R, si)); };
      let T = clave !== null ? cache[clave] : null;
      if (!T && c.perfilA !== 'onda') {        // pendiente radial de la cara en [anillo][ángulo]
        T = { s: new Float64Array(K * NA), rec: 0, n: 0 };
        for (let a = 0; a < NA; a++) for (let k = 0; k < K; k++) {
          const rho = Math.max(ini(k), rc * .02), an = a * PI2 / NA; let si, fi;
          if (polo) { si = s - polo * rho; fi = an; }
          else {
            si = s + rho * Math.sin(an); const u = rho * Math.abs(Math.cos(an)), sg = Math.cos(an) < 0 ? -1 : 1; let b0 = 0, b1 = 1.7;
            if (si > 0 && si < c.S) { for (let it = 0; it < 22; it++) { const b = (b0 + b1) / 2, q = punto(c, si, ph + sg * b); if (dist2({ ...l0, s: si }, q[0], q[1], S.R, si) < u * u) b0 = b; else b1 = b; } if (b0 > 1.69) si = -1; }
            fi = ph + sg * b0;
          }
          if (!(si > 0 && si < c.S)) { T.s[k * NA + a] = k ? T.s[(k - 1) * NA + a] : 0; continue; }   // fuera de la pantalla: conserva la última pendiente
          pend(c, si, fi, pmax * .3, 0, 0, hacia(dirNormal(c, si, fi), eje)); const hs = O.hs, hp = O.hp, rec = O.rec; sup(c, c.tLente, fi, si);
          const br = S.Rs * S.f, b2 = br * br + S.Zs * S.Zs, g2 = Math.max((S.R * S.f) ** 2 + (S.R * S.fp) ** 2, 1e-6), ds = Math.min(.01 * rho + 1e-3, si, c.S - si), dp = .002;
          const ps = (D(si + ds, fi) - D(si - ds, fi)) / (2 * ds || 1), pp = (D(si, fi + dp) - D(si, fi - dp)) / (2 * dp), v = (hs * ps / b2 + hp * pp / g2) / Math.max(ps * ps / b2 + pp * pp / g2, .05);
          T.s[k * NA + a] = v; if (rho < medio * 1.2) { T.n++; T.rec += rec || Math.abs(v) * (k ? w : rc / 2) > pmax * 1.02 ? 1 : 0; }
        }
        if (clave !== null) cache[clave] = T;
      }
      L.push({ ...l0, eje, T });
    };
    for (let j = 0; j < M; j++) {
      const s = M === 1 ? clamp(sDeZ(c, zr + (c.dzL || 0)), s0, s1) : clamp(s0 + (j + .5) * H / M + (c.dzL || 0), s0, s1);
      for (let i = 0; i < N; i++) pon(s, (i + (c.tres === 'si' && j % 2 ? .5 : 0)) * PI2 / N, 0, c.enEje && !c.lados ? j : null);
    }
    // lente propia en el eje, si se pide; si no, los anillos laterales siguen por el cierre
    if (c.axB) pon(c.S, 0, 1, null); if (c.axA) pon(0, 0, -1, null);
    G.rec = c.perfilA === 'onda' ? 0 : L.reduce((a, l) => a + l.T.rec / l.T.n, 0) / L.length;
    return G;
  }
  // Filete: arco de radio F tangente a los dos lados de una arista. x = distancia a
  // la arista; s1, s2 = pendientes a izquierda y derecha; m1, m2 = tramo libre en
  // cada lado. Devuelve lo que se suma a la recta del lado en que cae x.
  function filo(F, x, s1, s2, m1, m2) {
    const n1 = Math.hypot(1, s1), n2 = Math.hypot(1, s2), co = clamp(-(1 + s1 * s2) / (n1 * n2), -1, 1), ta = Math.sqrt((1 - co) / (1 + co + 1e-12)); if (ta > 300) return 0;   // ta = tan(mitad del ángulo)
    const T = Math.min(F / ta, m1 * n1, m2 * n2); if (x <= -T / n1 || x >= T / n2) return 0;
    const Re = T * ta, bx = -1 / n1 + 1 / n2, by = -s1 / n1 + s2 / n2, l = Math.hypot(bx, by), d = T * Math.sqrt(1 + ta * ta), cx = bx / l * d, cy = by / l * d;
    return cy + (s2 < s1 ? 1 : -1) * Math.sqrt(Math.max(0, Re * Re - (x - cx) ** 2)) - (x < 0 ? s1 : s2) * x;
  }
  // canto del relieve junto a los aros lisos y las bocas
  function orilla(c, s, h) {
    const F = c.filete; if (!(F > 0) || h <= 0) return h;
    if (!(c.poloA && c.sA === 0)) { const q = Math.min(F, h), d = s - c.sA; if (d < q) h += Math.sqrt(Math.max(0, q * q - (q - Math.max(0, d)) ** 2)) - q; }
    if (!(c.poloB && c.sB === c.S)) { const q = Math.min(F, h), d = c.sB - s; if (d < q) h += Math.sqrt(Math.max(0, q * q - (q - Math.max(0, d)) ** 2)) - q; }
    return h;
  }
  const ARCO = n => Array.from({ length: n }, (_, i) => 1 - Math.sin(Math.PI / 2 * (i + (n < 3 ? .35 : 0)) / n));   // reparto de cortes a lo largo de un arco
  // Relieve de una lente a distancia rho de su centro, en la dirección an
  let AMP = 0;                                  // altura del diente en el último punto pedido a relieve()
  function relieve(c, G, l, rho, an) {
    const { w, rc, r, K, NA } = G, k = rho < rc ? 0 : 1 + Math.floor((rho - rc) / w), an1 = k ? w : rc, t = (rho - (k ? rc + (k - 1) * w : 0)) / an1, f = r / an1;
    const F = c.perfilA === 'onda' ? 0 : c.filete || 0;
    if (k > G.kmax + (F ? 1 : 0)) return 0;
    AMP = c.pmax; if (c.perfilA === 'onda') return c.pmax * (.5 + .5 * Math.cos(k ? PI2 * t + Math.PI : Math.PI * t));
    const u = ((an / PI2 % 1) + 1) % 1 * NA, a0 = Math.floor(u) % NA, a1 = (a0 + 1) % NA, fr = u - Math.floor(u), S = l.T.s;
    const v = q => { q = Math.min(q, K - 1) * NA; return S[q + a0] * (1 - fr) + S[q + a1] * fr; };
    let p0 = 0, p1 = 0;                           // pendientes al principio y al final de la última cara pedida
    const cara = (q, x) => {
      if (q > G.kmax) { AMP = p0 = p1 = 0; return 0; }                    // altura en la fracción x de la cara del anillo q
      const W = (q ? w : rc) - r, a = v(q), b = v(q + 1), I = y => W * (a * y + (b - a) * y * y / 2), tot = I(1);
      const h = tot < 0 ? I(x) - tot : I(x), e = Math.abs(tot) > c.pmax ? c.pmax / Math.abs(tot) : 1; AMP = Math.abs(tot) * e; p0 = a * e + G.dif; p1 = b * e - G.dif;
      return h * e + W * G.dif * x * (1 - x);
    };
    if (F && !G.vivo) {
      // arista entre los anillos b y b+1: la cara b llega a A, el escalón va de A a B
      const borde = b => { const A = cara(b, 1), sa = p1, pa = AMP, B = cara(b + 1, 0), sb = p0; return { A, B, sa, sb, pa, pb: AMP, m: (B - A) / r, la: ((b ? w : rc) - r) / 2, lb: (w - r) / 2 }; }, x = t * an1, xA = an1 - r, lim = 6 * F;
      if (x > xA) { const e = borde(k), q = (x - xA) / r; AMP = e.pa * (1 - q) + e.pb * q; return e.A * (1 - q) + e.B * q + filo(F, x - xA, e.sa, e.m, e.la, r / 2) + filo(F, x - an1, e.m, e.sb, r / 2, e.lb); }
      let h = cara(k, x / xA); const amp = AMP;
      if (k && x < Math.min(lim, xA / 2)) { const e = borde(k - 1); h += filo(F, x, e.m, e.sb, r / 2, e.lb); }
      if (xA - x < Math.min(lim, xA / 2) && k <= G.kmax) { const e = borde(k); h += filo(F, x - xA, e.sa, e.m, e.la, r / 2); }
      AMP = amp; return h;
    }
    if (t <= 1 - f) return cara(k, t / (1 - f));
    const m = (t - 1 + f) / f, h0 = cara(k, 1), a0_ = AMP, h1 = cara(k + 1, 0), a1_ = k + 1 > G.kmax ? 0 : AMP; AMP = a0_ * (1 - m) + a1_ * m; return h0 * (1 - m) + h1 * m;
  }
  function campoLentes(c) {
    const G = c.L, multi = c.lados ? 2 * c.lados : 4, np = Math.max(96, Math.ceil(PI2 * c.Rm / c.celda / multi) * multi), phis = Array.from({ length: np }, (_, i) => i * PI2 / np);
    G.dif = Math.tan(rad(c.difV)) / (c.n - 1);
    const a = c.sA + EPS / 2, b = c.sB - EPS / 2, filas = lin(a, b, Math.max(20, Math.ceil((b - a) / c.celda)) + 1), n = G.L.length, D = new Float64Array(n), s2 = 2 * G.sg * G.sg, R = [];
    let prof = 0;
    for (const s of filas) {
      const h1 = new Float64Array(np);
      for (let i = 0; i < np; i++) {
        const [x, y] = punto(c, s, phis[i]), Rq = S.R; let dm = Infinity, im = 0;
        for (let j = 0; j < n; j++) { const d = dist2(G.L[j], x, y, Rq, s); D[j] = d; if (d < dm) { dm = d; im = j; } }
        let h = 0, W = 0;
        for (let j = 0; j < n; j++) {
          let p = j === im ? 1 : s2 > 0 ? Math.exp((dm - D[j]) / s2) : 0; if (p < .004) continue;
          const l = G.L[j], rho = Math.sqrt(D[j]); if (rho >= G.Rm) continue;
          if (G.Rm < Infinity) p *= Math.min(1, (G.Rm - rho) / (1.3 * c.celda));
          h += p * relieve(c, G, l, rho, anguloEn(l, x, y, Rq, s)); W += p;
        }
        h = orilla(c, s, W > 0 ? h / W : 0); if (h > prof) prof = h; h1[i] = h;
      }
      R.push(h1);
    }
    return { phis, filas, R, prof };
  }
  // Bordes de los anillos: zona central frente al foco y el resto repartido
  function bordes(c) {
    const a = c.sA, b = c.sB, n = c.modoAn === 'ancho' ? clamp(Math.round((b - a) / c.anchoAn), 1, 400) : c.anillos;
    if (!(c.centro > 0) || n < 3) return lin(a, b, n + 1);
    const zc = clamp(sDeZ(c, c.focoZ), a, b), m = Math.min(c.centro, .9 * (b - a)), lo = Math.max(a, zc - m / 2), hi = Math.min(b, zc + m / 2), A = lo - a > .5 ? lo - a : 0, B = b - hi > .5 ? b - hi : 0;
    if (!A && !B) return [a, b];
    let na = Math.round((n - 1) * A / (A + B)); na = Math.min(n - 1 - (B ? 1 : 0), Math.max(A ? 1 : 0, na)); const nb = n - 1 - na;
    return [...(A ? lin(a, lo, na + 1) : [a]), ...(B ? lin(hi, b, nb + 1) : [b])];
  }
  // Filas para un tramo liso: solo las que pide la curvatura
  function lisas(c, a, b) {
    const v = [a]; let k = a; const an = s => { meri(c, c.tInt, s); return Math.atan2(S.Dz, S.Dr); }; let ref = an(a);
    for (let i = Math.ceil(a / c.h); i * c.h < b - 1e-6; i++) { const s = i * c.h, x = an(s); if (Math.abs(x - ref) > rad(1.2) && s - k > .2) { v.push(s); k = s; ref = x; } }
    v.push(b); return v;
  }
  function integra(y, x) { const s = [0]; for (let i = 1; i < y.length; i++) s.push(s[i - 1] + (y[i] + y[i - 1]) / 2 * (x[i] - x[i - 1])); return s; }
  const desdeCero = v => { const m = Math.min(...v); return v.map(x => x - m); }, maxDe = A => A.reduce((m, x) => Math.max(m, ...x), 0);

  // ------------------------------------------ malla de lentes ajustada a los anillos
  // Parte de una rejilla y corta cada triángulo por los bordes de los anillos y
  // por las fronteras entre lentes: ninguna arista viva queda escalonada.
  function campo(c) {                           // distancias, pesos y altura del relieve en un punto
    const G = c.L, n = G.L.length, D = new Float64Array(n), s2 = 2 * G.sg * G.sg, q = { im: 0, dm: 0, g: 0, x: 0, y: 0, R: 0 };
    G.dif = Math.tan(rad(c.difV)) / (c.n - 1); const fil = c.perfilA === 'onda' ? 0 : c.filete || 0, blando = fil > 0 && n > 1 && !(s2 > 0); G.e = 1.5 * G.r + (blando ? Math.min(2 * fil, .7 * G.w) : 0); const Rf = G.Rm + (fil ? Math.min(fil * 1.5, G.w / 2) : 0);
    const mide = (s, phi) => {
      const [x, y] = punto(c, s, phi), R = S.R; let a = Infinity, b = Infinity, im = 0;
      for (let j = 0; j < n; j++) { const d = dist2(G.L[j], x, y, R, s); D[j] = d; if (d < a) { b = a; a = d; im = j; } else if (d < b) b = d; }
      q.im = im; q.dm = a; q.g = Math.sqrt(b) - Math.sqrt(a); q.x = x; q.y = y; q.R = R; return q;
    };
    const peso = j => { if (j === q.im) return 1; if (s2 > 0) return Math.max(0, (Math.exp((q.dm - D[j]) / s2) - .08) / .92); const u = Math.max(0, 1 - (Math.sqrt(D[j]) - Math.sqrt(q.dm)) / G.e); return blando ? u * u : u; };
    const altura = (s, phi) => {
      mide(s, phi); let h = 0, W = 0, A = 0;
      for (let j = 0; j < n; j++) {
        let p = peso(j); if (p <= 0) continue; const l = G.L[j], rho = Math.sqrt(D[j]); if (rho >= Rf) continue;
        if (G.Rm < Infinity) p *= Math.min(1, (Rf - rho) / G.r); h += p * relieve(c, G, l, rho, anguloEn(l, q.x, q.y, q.R, s)); A += p * AMP; W += p;
      }
      q.med = W > 0 ? A / W / 2 : 0; return orilla(c, s, W > 0 ? h / W : 0);
    };
    return { G, D, q, mide, peso, altura, suave: s2 > 0 || blando };
  }
  function construirLentes(c) {
    const K = campo(c), { G } = K, multi = c.lados ? 2 * c.lados : 4, cel = clamp(Math.min(G.w, 2 * G.rc) / 2, .6 * c.celda, c.celda);
    const np = Math.max(96, Math.ceil(PI2 * c.Rm / cel / multi) * multi), a0 = c.sA + EPS / 2, b0 = c.sB - EPS / 2, medio = lin(a0, b0, Math.max(20, Math.ceil((b0 - a0) / cel)) + 1);
    const ini = c.sA > EPS ? lisas(c, 0, c.sA - EPS / 2) : [], fin = c.S - c.sB > EPS ? lisas(c, c.sB + EPS / 2, c.S) : []; const fil = c.perfilA === 'onda' ? 0 : c.filete || 0, nA = G.L.length > 6 ? 2 : c.celdaFija ? 5 : c.tope > 37000 ? 3 : 1;   // cortes por arco
    if (fil) { const q = Math.min(fil, c.pmax), L = ARCO(nA + 1).map(x => x * q); if (ini.length) medio.push(...L.map(x => a0 + x)); if (fin.length) medio.push(...L.map(x => b0 - x)); medio.sort((a, b) => a - b); for (let i = medio.length - 1; i > 0; i--) if (medio[i] - medio[i - 1] < 1e-3) medio.splice(i === medio.length - 1 ? i - 1 : i, 1); }
    if (!ini.length) medio[0] = 0; if (!fin.length) medio[medio.length - 1] = c.S;
    const sL = [...ini, ...medio, ...fin], sO = lisas(c, 0, c.S), vs = [], vf = [], vt = [];   // s, phi y tipo: 0 relieve, 1 liso en la misma cara, 2 cara opuesta
    const reja = (ss, tipo) => {
      const o = vs.length, m = ss.length, id = new Uint32Array(np * m);
      for (let i = 0; i < np; i++) for (let j = 0; j < m; j++) {
        if (i && (c.poloA && j === 0 || c.poloB && j === m - 1)) { id[i * m + j] = id[j]; continue; }   // un solo vértice en el polo
        id[i * m + j] = vs.length; vs.push(ss[j]); vf.push(i * PI2 / np); vt.push(tipo(j));
      }
      return { id, m, o };
    };
    const A = reja(sL, j => j >= ini.length && j < ini.length + medio.length ? 0 : 1), B = reja(sO, () => 2), [E, I] = c.ext ? [A, B] : [B, A], T = [], ex = [];
    const tri = (a, b, d, e) => { if (a !== b && b !== d && a !== d) { T.push(a, b, d); ex.push(e); } };
    for (const [R, e] of [[E, 1], [I, 0]]) for (let i = 0; i < np; i++) for (let j = 0; j < R.m - 1; j++) { const k = (i + 1) % np, a = R.id[i * R.m + j], b = R.id[k * R.m + j], a1 = R.id[i * R.m + j + 1], b1 = R.id[k * R.m + j + 1]; if (e) { tri(a, b, b1, 1); tri(a, b1, a1, 1); } else { tri(b1, b, a, 0); tri(a1, b1, a, 0); } }
    for (let i = 0; i < np; i++) {
      const k = (i + 1) % np, f = (R, i, j) => R.id[i * R.m + j]; if (!c.poloA) { const a = f(E, i, 0), b = f(E, k, 0), p = f(I, i, 0), q = f(I, k, 0); tri(a, p, q, 0); tri(a, q, b, 0); }
      if (!c.poloB) { const a = f(E, i, E.m - 1), b = f(E, k, E.m - 1), p = f(I, i, I.m - 1), q = f(I, k, I.m - 1); tri(q, p, a, 0); tri(b, q, a, 0); }
    }
    const lineas = [], borde = []; for (const R of [E, I]) for (const j of [...(c.poloA ? [] : [0]), ...(c.poloB ? [] : [R.m - 1])]) for (let i = 0; i < np; i++) borde.push(R.id[i * R.m + j], R.id[(i + 1) % np * R.m + j]);
    if (c.lados) for (let k = 0; k < c.lados; k++) { const i = Math.round((k + .5) * np / c.lados) % np; for (let j = 0; j < A.m - 1; j++) borde.push(A.id[i * A.m + j], A.id[i * A.m + j + 1]); }

    const polo = v => c.poloA && vs[v] === 0 || c.poloB && vs[v] === c.S;
    // punto de la arista a-b donde f se anula
    const raiz = (a, b, f, fa, fb) => {
      const s0 = vs[a], ds = vs[b] - s0, p0 = polo(a) ? vf[b] : vf[a]; let dp = polo(a) || polo(b) ? 0 : vf[b] - vf[a]; dp -= PI2 * Math.round(dp / PI2);
      let x0 = 0, x1 = 1, y0 = fa, y1 = fb, x = .5, lado = 0;
      for (let it = 0; it < 30; it++) { x = (x0 * y1 - x1 * y0) / (y1 - y0); if (!(x > x0 && x < x1)) x = (x0 + x1) / 2; const y = f(s0 + x * ds, p0 + x * dp); if (Math.abs(y) < 1e-9 || x1 - x0 < 1e-12) break; if ((y > 0) === (y1 > 0)) { x1 = x; y1 = y; if (lado === 1) y0 /= 2; lado = 1; } else { x0 = x; y0 = y; if (lado === -1) y1 /= 2; lado = -1; } }
      vs.push(s0 + x * ds); vf.push(p0 + x * dp); vt.push(0); return vs.length - 1;
    };
    const clave = (a, b) => a < b ? a * 67108864 + b : b * 67108864 + a;
    // reparte un triángulo cuyos lados tienen puntos nuevos puestos por un vecino
    const reparte = (a, b, d, la, lb, ld, sal) => {   // la: puntos de a a b, lb: de b a d, ld: de d a a
      const n = (la.length > 0) + (lb.length > 0) + (ld.length > 0); if (!n) return void sal.push(a, b, d);
      if (la.length) { const k = la.length >> 1, p = la[k]; reparte(a, p, d, la.slice(0, k), [], ld, sal); reparte(p, b, d, la.slice(k + 1), lb, [], sal); } else if (lb.length) reparte(b, d, a, lb, ld, la, sal); else reparte(d, a, b, ld, la, lb, sal);
    };
    const pon = (t, sal) => { const e = ex[t]; for (let k = 0; k < sal.length; k += 3) if (!k) { T[3 * t] = sal[0]; T[3 * t + 1] = sal[1]; T[3 * t + 2] = sal[2]; } else { T.push(sal[k], sal[k + 1], sal[k + 2]); ex.push(e); } };
    // corta por los niveles de un campo escalar. val: valor por vértice (NaN = no participa)
    function corta(val, niveles, ev, apunta) {
      const cache = new Map(), toca = new Uint8Array(vs.length), nT = ex.length, NUL = [], valNuevo = [], n0 = vs.length, V = v => v < n0 ? val[v] : valNuevo[v - n0];
      const lado = (a, b) => {                  // puntos de nivel en la arista, de menor a mayor valor
        const k = clave(a, b); let l = cache.get(k); if (l) return l; if (val[a] > val[b]) [a, b] = [b, a]; const tol = (c.perfilA === 'onda' ? 1e-2 : c.filete > 0 ? 1e-3 : 4e-5) * Math.max(.2, G.w); l = [];
        for (const r of niveles(val[a] + tol, val[b] - tol)) { l.push(raiz(a, b, (s, p) => ev(s, p) - r, val[a] - r, val[b] - r)); valNuevo.push(r); }
        if (l.length) { toca[a] = toca[b] = 1; } cache.set(k, l); return l;
      };
      const activos = []; for (let t = 0; t < nT; t++) {
        const a = T[3 * t], b = T[3 * t + 1], d = T[3 * t + 2], x = val[a], y = val[b], z = val[d]; if (!(x === x && y === y && z === z)) continue;
        activos.push(t); if (niveles(Math.min(x, y, z), Math.max(x, y, z), true)) { lado(a, b); lado(b, d); lado(d, a); }
      }
      const es = new Uint8Array(nT); for (const t of activos) es[t] = 1;
      for (let t = 0; t < nT; t++) {
        const a = T[3 * t], b = T[3 * t + 1], d = T[3 * t + 2]; if (toca[a] + toca[b] + toca[d] < 2) continue;
        const ab = cache.get(clave(a, b)) || NUL, bd = cache.get(clave(b, d)) || NUL, da = cache.get(clave(d, a)) || NUL; if (!ab.length && !bd.length && !da.length) continue; const sal = [];
        if (es[t]) {                            // tira entre las dos cadenas que van del vértice menor al mayor
          const o = [[a, 0], [b, 1], [d, 2]].sort((p, q) => val[p[0]] - val[q[0]]), [lo, me, hi] = o.map(p => p[0]), par = (o[1][1] - o[0][1] + 3) % 3 === 1, L = (p, q) => cache.get(clave(p, q)) || NUL;
          const P = [lo, ...L(lo, hi), hi], Q = [lo, ...L(lo, me), me, ...L(me, hi), hi]; let i = 0, j = 0; const y = (p, q, r) => { if (p !== q && q !== r && p !== r) par ? sal.push(p, q, r) : sal.push(p, r, q); };
          while (i < P.length - 1 || j < Q.length - 1) { const vi = i < P.length - 1 ? V(P[i + 1]) : Infinity, vj = j < Q.length - 1 ? V(Q[j + 1]) : Infinity; if (vi <= vj) { y(P[i], Q[j], P[i + 1]); i++; } else { y(P[i], Q[j], Q[j + 1]); j++; } if (apunta && P[i] !== Q[j] && P[i] >= n0 && Math.abs(V(P[i]) - V(Q[j])) < 1e-9) apunta(P[i], Q[j], V(P[i])); }
        } else { const dir = (p, q, l) => { if (l.length < 2) return l; const d0 = Math.abs(vs[l[0]] - vs[p]) + Math.abs(Math.sin((vf[l[0]] - vf[p]) / 2)), d1 = Math.abs(vs[l[l.length - 1]] - vs[p]) + Math.abs(Math.sin((vf[l[l.length - 1]] - vf[p]) / 2)); return d0 <= d1 ? l : l.slice().reverse(); }; reparte(a, b, d, dir(a, b, ab), dir(b, d, bd), dir(d, a, da), sal); }
        pon(t, sal);
      }
    }
    // la onda se corta en curvas repartidas según su giro: más juntas en crestas y valles
    const onda = c.perfilA === 'onda', cortes = (() => { const s = c.pmax * Math.PI / G.w, a = [0], N = 400, M = G.L.length > 6 ? 2 : c.celdaFija ? 10 : c.tope > 40000 ? 8 : 2; for (let i = 1; i <= N; i++) a.push(a[i - 1] + Math.abs(Math.atan(s * Math.sin(PI2 * i / N)) - Math.atan(s * Math.sin(PI2 * (i - 1) / N))) + .6 / N); const o = []; let j = 0; for (let k = 1; k <= M; k++) { while (a[j] < a[N] * k / M - 1e-9) j++; o.push(j / N); } o[M / 2 - 1] = .5; o[M - 1] = 1; return o; })();
    const nivelesOnda = (lo, hi, solo) => {
      const o = []; for (let k = lo < G.rc ? 0 : 1 + Math.floor((lo - G.rc) / G.w); k <= G.kmax; k++) { const b = k ? G.rc + (k - 1) * G.w : 0; if (b >= hi) break; for (const t of cortes) { const r = b + (k ? t * G.w : t * G.rc); if (r > lo && r < hi) { if (solo) return true; o.push(r); } } } return solo ? false : o;
    };
    // con filete, además de los dos bordes del escalón se corta a lo largo de cada arco
    const T0 = Math.min(1.4 * fil, (G.w - G.r) / 2), dist = fil ? [...ARCO(nA).map(x => -G.r - x * T0), -G.r, ...(nA > 2 ? [-.85 * G.r, -.5 * G.r, -.15 * G.r] : [-.5 * G.r]), 0, ...ARCO(nA).map(x => x * T0).reverse()] : null;
    const nivelesFilete = (lo, hi, solo) => {
      const o = []; for (let k = Math.max(0, Math.floor((lo - G.rc - T0) / G.w)); k <= G.kmax; k++) { const r = G.rc + k * G.w; if (r + dist[0] >= hi) break; for (const d of dist) { const x = r + d; if (x > lo && x < hi) { if (solo) return true; o.push(x); } } } return solo ? false : o;
    };
    const nivelesAnillo = onda ? nivelesOnda : fil ? nivelesFilete : (lo, hi, solo) => {     // principio y fin de cada escalón
      const o = []; for (let k = Math.max(0, Math.floor((lo - G.rc) / G.w)); k <= G.kmax; k++) { const r = G.rc + k * G.w; if (r - G.r >= hi) break; if (r - G.r > lo) o.push(r - G.r); if (r > lo && r < hi) o.push(r); if (solo && o.length) return true; } return solo ? false : o;
    };
    // de cada escalón se dibuja solo la cresta: el lado más alto
    const dientes = true, cresta = (l, a, r) => {
      const k = Math.round((r - G.rc) / G.w), fuera = Math.abs(r - G.rc - k * G.w) < 1e-6, R = fuera ? r : r + G.r, [x, y] = punto(c, vs[a], vf[a]), an = anguloEn(l, x, y, S.R, vs[a]);
      if (onda) return r > G.rc && Math.abs((r - G.rc) / G.w % 1 - .5) < 1e-4;
      if (fil && !fuera && Math.abs(r + G.r - G.rc - Math.round((r + G.r - G.rc) / G.w) * G.w) > 1e-6) return false;
      G.vivo = true; const h1 = relieve(c, G, l, R + 1e-7, an), h0 = relieve(c, G, l, R - G.r - 1e-7, an); G.vivo = false; return Math.max(h0, h1) > .03 && fuera === h1 >= h0;
    };
    if (!K.suave) {
      // frontera entre lentes: por donde cambia la más cercana
      if (G.L.length > 1) {
        const im = vs.map((s, v) => vt[v] ? -1 : K.mide(s, vf[v]).im), cache = new Map(), toca = new Uint8Array(vs.length), nT = ex.length;
        for (let t = 0; t < nT; t++) { const q = [T[3 * t], T[3 * t + 1], T[3 * t + 2]]; if (q.some(v => im[v] < 0)) continue; for (let k = 0; k < 3; k++) { const a = q[k], b = q[(k + 1) % 3], y = clave(a, b); if (im[a] === im[b] || cache.has(y)) continue; const la = G.L[im[a]], lb = G.L[im[b]], f = (s, p) => { const [x, z] = punto(c, s, p); return dist2(la, x, z, S.R, s) - dist2(lb, x, z, S.R, s); }, fa = f(vs[a], vf[a]), fb = f(vs[b], vf[b]); if (fa > -1e-6 || fb < 1e-6) continue; cache.set(y, raiz(a, b, f, fa, fb)); toca[a] = toca[b] = 1; } }
        for (let t = 0; t < nT; t++) {
          let q = [T[3 * t], T[3 * t + 1], T[3 * t + 2]]; if (toca[q[0]] + toca[q[1]] + toca[q[2]] < 2) continue; let m = [0, 1, 2].map(k => cache.get(clave(q[k], q[(k + 1) % 3]))); const n = m.filter(x => x !== undefined).length; if (!n) continue; let sal = [];
          if (n === 3) { sal = [q[0], m[0], m[2], m[0], q[1], m[1], m[2], m[1], q[2], m[0], m[1], m[2]]; }
          else if (n === 2) { while (m[1] !== undefined) { q = [q[1], q[2], q[0]]; m = [m[1], m[2], m[0]]; } sal = [q[0], m[0], m[2], m[0], q[1], q[2], m[0], q[2], m[2]]; }
          else reparte(q[0], q[1], q[2], m[0] === undefined ? [] : [m[0]], m[1] === undefined ? [] : [m[1]], m[2] === undefined ? [] : [m[2]], sal);
          pon(t, sal);
        }
        const g = vs.map((s, v) => vt[v] ? NaN : K.mide(s, vf[v]).g); corta(g, (lo, hi, solo) => solo ? lo < G.e && hi > G.e : lo < G.e && hi > G.e ? [G.e] : [], (s, p) => K.mide(s, p).g);
      }
      if (dientes) corta(vs.map((s, v) => vt[v] ? NaN : Math.sqrt(K.mide(s, vf[v]).dm)), nivelesAnillo, (s, p) => Math.sqrt(K.mide(s, p).dm), (a, b, r) => { if (cresta(G.L[K.mide(vs[a], vf[a]).im], a, r)) lineas.push(a, b); });
    } else if (dientes) for (let j = 0; j < G.L.length; j++) {
      // con interferencia, los anillos de cada lente se cortan allí donde pesan
      const l = G.L[j], peso = new Float32Array(vs.length), val = new Float64Array(vs.length), ev = (s, p) => { const [x, y] = punto(c, s, p); return Math.sqrt(dist2(l, x, y, S.R, s)); };
      for (let v = 0; v < vs.length; v++) { if (vt[v]) { val[v] = NaN; continue; } K.mide(vs[v], vf[v]); val[v] = Math.sqrt(K.D[j]); peso[v] = K.peso(j); }
      const n0 = vs.length, nv = Float64Array.from(val); for (let t = 0; t < ex.length; t++) { const a = T[3 * t], b = T[3 * t + 1], d = T[3 * t + 2]; if (peso[a] > 0 || peso[b] > 0 || peso[d] > 0) continue; nv[a] = nv[a]; }
      // un vértice participa si algún triángulo suyo tiene peso
      const viva = new Uint8Array(n0); for (let t = 0; t < ex.length; t++) { const a = T[3 * t], b = T[3 * t + 1], d = T[3 * t + 2]; if (peso[a] > 0 || peso[b] > 0 || peso[d] > 0) viva[a] = viva[b] = viva[d] = 1; } for (let v = 0; v < n0; v++) if (!viva[v]) nv[v] = NaN;
      corta(nv, nivelesAnillo, ev, (a, b, r) => { if ((K.mide(vs[a], vf[a]), K.peso(j)) > .13 && cresta(l, a, r)) lineas.push(a, b); });
    }

    // posiciones
    const nv = vs.length, pos = new Float64Array(3 * nv), rel = new Float32Array(nv); let prof = 0, dmax = 0, z0 = 1e9, z1 = -1e9;
    for (let v = 0; v < nv; v++) {
      const h = vt[v] ? 0 : K.altura(vs[v], vf[v]); if (!vt[v]) rel[v] = h - K.q.med; const t = vt[v] === 2 ? c.tLisa : c.tLente; if (h > prof) prof = h;
      const f = factor(c, vf[v]); meri(c, t, vs[v]); const r = polo(v) ? 0 : S.R * f + h * S.Dr, z = S.Z + h * S.Dz; pos[3 * v] = r * Math.cos(vf[v]); pos[3 * v + 1] = r * Math.sin(vf[v]); pos[3 * v + 2] = z; if (r > dmax) dmax = r; if (z < z0) z0 = z; if (z > z1) z1 = z;
    }
    // la onda y los filetes no tienen aristas: sus normales salen de la propia superficie y no de los triángulos
    let nor = null;
    if ((onda || fil && c.tope !== 36000) && !c.celdaFija) {
      nor = new Float32Array(3 * nv); const pto = (s, p, t) => { const h = K.altura(s, p), f = factor(c, p); meri(c, t, s); const r = S.R * f + h * S.Dr; return [r * Math.cos(p), r * Math.sin(p), S.Z + h * S.Dz]; };
      for (let v = 0; v < nv; v++) {
        if (vt[v] || polo(v)) continue; const e = onda ? .05 : Math.min(.03, G.r / 6), s0 = Math.max(c.sA, vs[v] - e), s1 = Math.min(c.sB, vs[v] + e), rr = Math.hypot(pos[3 * v], pos[3 * v + 1]), ep = e / Math.max(1, rr);
        const a = pto(s0, vf[v], c.tLente), b = pto(s1, vf[v], c.tLente), d = pto(vs[v], vf[v] - ep, c.tLente), g = pto(vs[v], vf[v] + ep, c.tLente), ux = g[0] - d[0], uy = g[1] - d[1], uz = g[2] - d[2], wx = b[0] - a[0], wy = b[1] - a[1], wz = b[2] - a[2];
        const x = uy * wz - uz * wy, y = uz * wx - ux * wz, z = ux * wy - uy * wx, l = Math.hypot(x, y, z); if (l > 0) { nor[3 * v] = x / l; nor[3 * v + 1] = y / l; nor[3 * v + 2] = z / l; }
      }
    }
    const nT = ex.length, idx = new Uint32Array(3 * nT); let w = 0; for (const q of [1, 0]) for (let t = 0; t < nT; t++) if (ex[t] === q) { idx[w++] = T[3 * t]; idx[w++] = T[3 * t + 1]; idx[w++] = T[3 * t + 2]; }
    const nExt = ex.reduce((a, q) => a + q, 0), perfil = (phi, rel) => { const o = [], n = rel ? Math.min(6000, Math.ceil(c.S / Math.max(.04, G.r / 2))) : 300; for (let i = 0; i <= n; i++) { const s = c.S * i / n, h = rel && s >= c.sA && s <= c.sB ? K.altura(s, phi) : 0; factor(c, phi); meri(c, rel || !c.ext && rel !== false ? c.tLente : c.tLisa, s); const q = [Math.max(0, S.R * S.f + h * S.Dr), S.Z + h * S.Dz], a = o[o.length - 1], b = o[o.length - 2]; if (b && Math.abs((a[0] - b[0]) * (q[1] - b[1]) - (a[1] - b[1]) * (q[0] - b[0])) < 2e-3 * Math.hypot(q[0] - b[0], q[1] - b[1]) && (a[0] - b[0]) * (q[0] - a[0]) + (a[1] - b[1]) * (q[1] - a[1]) > 0) o[o.length - 1] = q; else o.push(q); } return o; };
    const seccion = phi => ({ phi, ext: perfil(phi, c.ext), int: perfil(phi, !c.ext) });
    return { pos, idx, rel, nor, cortes: [seccion(c.corteG || 0), seccion((c.corteG || 0) + (c.corteA || PI2 / 4))], nExt, vs: Float64Array.from(vs), len: true, trazos: Uint32Array.from([...borde, ...lineas]),
      info: { tapado: false, anillos: G.anl, caras: 0, celda: cel, paso: G.w, sep: G.sep, diamLente: 2 * G.medio, prof, recorte: G.rec, diam: 2 * dmax, alto: z1 - z0, z0, z1, H: c.H, focoZ: c.focoZ, vol: volumen(pos, idx), tris: nT, cerrada: c.poloA && c.poloB } };
  }
  function volumen(pos, idx) {
    let v = 0; for (let i = 0; i < idx.length; i += 3) { const a = idx[i] * 3, b = idx[i + 1] * 3, d = idx[i + 2] * 3; v += pos[a] * (pos[b + 1] * pos[d + 2] - pos[b + 2] * pos[d + 1]) - pos[a + 1] * (pos[b] * pos[d + 2] - pos[b + 2] * pos[d]) + pos[a + 2] * (pos[b] * pos[d + 1] - pos[b + 1] * pos[d]); } return v / 6000;
  }

  function construir(c, { lisa = false, solo = false } = {}) {
    const len = c.lentes && !solo;
    if (len && !lisa && !c.rejilla) return construirLentes(c);
    // más tramos en los dientes altos, para que la zona central salga lisa
    const nsDe = h => c.segmentos === 1 ? 2 : Math.max(c.segmentos + 1, Math.min(200, Math.ceil(h / Math.max(1, 2 * c.celda)) + 1));
    const e = bordes(c), NA = e.length - 1, fil = len ? 0 : c.filete || 0, nA = c.celdaFija ? 8 : c.tope > 40000 ? 6 : 3, filasT = e.slice(1).reduce((a, v, i) => a + nsDe(v - e[i]) + (fil ? 2 * nA + 1 : 0), 0), continua = c.simetrica && (solo || !c.caras);
    let nc, mh, ancho = 0, centros, uh, caras = 0;
    if (continua) {
      nc = Math.round(Math.max(360, Math.min(4096, c.tope / filasT, PI2 * c.Rm / (c.celdaFija ? c.celda : .8)))); mh = 1; uh = [0]; centros = Array.from({ length: nc }, (_, i) => i * PI2 / nc);
    } else {
      caras = nc = c.lados ? c.lados * Math.max(1, Math.ceil((c.caras || 1) / c.lados)) : (c.caras || 72);
      ancho = PI2 / nc; mh = Math.max(7, 2 * Math.ceil(Math.min(ancho * c.Rm / c.celda, c.tope / (nc * filasT)) / 2) + 1); uh = lin(-1, 1, mh);
      const des = c.lados && (nc / c.lados) % 2 === 0 ? ancho / 2 : 0; centros = Array.from({ length: nc }, (_, i) => i * ancho + des);
    }
    // con simetría basta calcular una celda (o las de un lado) y repetirla
    const nu = c.simetrica ? 1 : c.enEje && c.lados ? nc / c.lados : nc, semi = ancho / 2 - EPS / c.Rm / 2;
    let phis = []; for (const q of centros) for (const u of uh) phis.push(q + u * semi);
    const CL = len ? campoLentes(c) : null; if (len) { phis = CL.phis; caras = 0; }
    const np = phis.length, dv = rad(c.difV), dh = rad(c.difH), F = [];     // F: filas { s, h, marca }
    let tope = false, recorte = len ? c.L.rec * (c.sB - c.sA) : 0, prof = len ? CL.prof : 0;
    if (len) CL.filas.forEach((s, j) => F.push({ s, h: CL.R[j] }));
    else if (!lisa) for (let t = 0; t < NA; t++) {
      const a = e[t], b = e[t + 1], sm = (a + b) / 2, paso = b - a, ns = nsDe(paso), uv = lin(-1, 1, ns), topeA = c.pmax * (mh > 1 ? .85 : 1);
      let he = Math.min(c.prof, c.pmax) / 3, contra = 0, z, A, rec, tapado = false;
      for (let it = 0; it < 6; it++) {
        // el escalón exterior sigue al rayo interno: así no roba luz
        const lo = a + Math.max(contra, EPS / 2), hi = b - Math.max(-contra, EPS / 2);
        z = uv.map(u => (lo + hi) / 2 + u * (hi - lo) / 2); A = []; rec = 0; let sti = 0, t0 = 0, t1 = 0;
        for (let i = 0; i < nu; i++) {
          const sz = []; for (let j = 0; j < ns; j++) { pend(c, z[j], centros[i], he, -dv * uv[j], 0); sz.push(O.hs); sti += O.ti; rec += O.rec; if (!j) t0 += O.ti; t1 = O.ti; }
          A.push(desdeCero(integra(sz, z)));
        }
        const mA = maxDe(A); tapado = mA > topeA; if (tapado) A = A.map(x => x.map(v => v * topeA / mA));   // relieve máximo
        rec /= nu * ns; const tm = sti / (nu * ns);
        if (c.ext) { const baja = Math.sign(media(A.map(x => x[0] - x[ns - 1]))); contra = baja * tm > 0 && t0 * t1 > 0 ? baja * Math.min(media(A.map(x => Math.max(...x))) * Math.abs(tm), .6 * paso) : 0; }
        he = media(A.map(media));
      }
      let B = [], rh = 0;
      for (let i = 0; i < nu; i++) {
        if (mh === 1) { B.push([0]); continue; }
        const q = uh.map(u => centros[i] + u * semi), sh = [];
        for (let j = 0; j < mh; j++) { pend(c, sm, q[j], he, 0, dh || c.lados ? -dh * uh[j] : 0, dh || c.lados ? null : dirNormal(c, sm, centros[i])); sh.push(O.hp); rh += O.rec; }
        B.push(desdeCero(integra(sh, q)));
      }
      const mB = maxDe(B), topeB = Math.max(0, c.pmax - maxDe(A));
      if (mB > 0 && mB > topeB) { B = B.map(x => x.map(v => v * topeB / mB)); if (mB > topeB * 1.3) tapado = true; }
      tope = tope || tapado; recorte += (tapado ? 1 : Math.max(rec, rh / (nu * mh))) * paso;
      for (let j = 0; j < ns; j++) {
        const h = new Float64Array(np);
        for (let i = 0; i < nc; i++) for (let k = 0; k < mh; k++) { const d = A[i % nu][j] + B[i % nu][k]; if (d > prof) prof = d; h[i * mh + k] = d; }
        F.push({ s: z[j], h, med: (maxDe(A) + maxDe(B)) / 2, marca: j === 0 || j === ns - 1 });
      }
    }
    if (fil && F.length) {                      // redondea las aristas de cada diente, columna a columna
      const D = []; for (let j = 0, a = 0; j < F.length; j++) if (F[j].marca && j > a) { D.push(F.slice(a, j + 1)); a = j + 1; j++; }
      const N = c.simetrica && mh === 1 ? 1 : np, val = (d, s, i) => { let k = 1; while (k < d.length - 1 && d[k].s < s) k++; const a = d[k - 1], b = d[k]; return a.h[i] + (b.h[i] - a.h[i]) * (s - a.s) / (b.s - a.s); };
      F.length = 0; prof = 0;
      const mete = (s, h1, med, x) => { const h = new Float64Array(np); for (let i = 0; i < N; i++) { h[i] = orilla(c, s, h1(i)); if (h[i] > prof) prof = h[i]; } if (N === 1) h.fill(h[0]); F.push({ s, h, med, marca: false, ...x }); };
      D.forEach((d, t) => {
        const a = d[0].s, b = d[d.length - 1].s, P = D[t - 1], Q = D[t + 1], M = (b - a) / 2, T0 = Math.min(1.4 * fil, M), n = d.length - 1, ar = ARCO(nA).map(x => x * T0);
        const S = [...new Set([...d.map(f => f.s), ...ar.map(x => a + x), ...ar.map(x => b - x)])].sort((x, y) => x - y).filter((x, i, v) => !i || x === b || x - v[i - 1] > 2e-3 && b - x > 2e-3 || x === a);
        const sA = i => (d[1].h[i] - d[0].h[i]) / (d[1].s - a), sB = i => (d[n].h[i] - d[n - 1].h[i]) / (b - d[n - 1].s);
        for (const s of S) mete(s, i => {
          let h = val(d, s, i);
          if (P && s - a < M) { const f = P[P.length - 1], w = a - f.s; h += filo(fil, s - a, (d[0].h[i] - f.h[i]) / w, sA(i), w / 2, M); }
          if (Q && b - s < M) { const w = Q[0].s - b; h += filo(fil, s - b, sB(i), (Q[0].h[i] - d[n].h[i]) / w, M, w / 2); }
          return h;
        }, d[0].med, { marca: s === a || s === b });
        if (Q) {                                // el escalón: su mitad separa los dientes en el STEP
          const w = Q[0].s - b, x = w > .3 ? [...ARCO(3).slice(1).map(q => q / 2), .5, ...ARCO(3).slice(1).map(q => 1 - q / 2).reverse()].sort((p, q) => p - q) : [.5], sc = i => (Q[1].h[i] - Q[0].h[i]) / (Q[1].s - Q[0].s), M2 = (Q[Q.length - 1].s - Q[0].s) / 2;
          for (const u of x) mete(b + u * w, i => { const m = (Q[0].h[i] - d[n].h[i]) / w; return d[n].h[i] * (1 - u) + Q[0].h[i] * u + filo(fil, u * w, sB(i), m, M, w / 2) + filo(fil, (u - 1) * w, m, sc(i), w / 2, M2); }, d[0].med, { medio: u === .5 });
        }
      });
    }
    let filas;
    if (lisa) filas = lisas(c, 0, c.S).map(s => ({ s, h: null }));
    else {
      const ini = c.sA > EPS ? lisas(c, 0, c.sA - EPS / 2).map(s => ({ s, h: null })) : [], fin = c.S - c.sB > EPS ? lisas(c, c.sB + EPS / 2, c.S).map(s => ({ s, h: null })) : [];
      if (!ini.length) F[0].s = 0; if (!fin.length) F[F.length - 1].s = c.S; filas = [...ini, ...F, ...fin];
    }
    const otra = lisas(c, 0, c.S).map(s => ({ s, h: null })), [fe, fi] = c.ext ? [filas, otra] : [otra, filas], [te, ti] = c.ext ? [c.tLente, c.tLisa] : [c.tLisa, c.tLente];
    const me = fe.length, mi = fi.length, pos = new Float64Array(3 * np * (me + mi)), idx = new Uint32Array(6 * np * (me + mi)), cs = phis.map(Math.cos), sn = phis.map(Math.sin), fac = phis.map(q => factor(c, q));
    let w = 0, dmax = 0, z0 = 1e9, z1 = -1e9;
    for (const [ff, t, o, m] of [[fe, te, 0, me], [fi, ti, np * me, mi]]) for (let j = 0; j < m; j++) {
      meri(c, t, ff[j].s); const polo = c.poloA && j === 0 || c.poloB && j === m - 1, h = ff[j].h, hm = polo && h ? media([...h]) : 0;
      for (let i = 0; i < np; i++) {
        const d = polo ? hm : h ? h[i] : 0, r = polo ? 0 : S.R * fac[i] + d * S.Dr, z = S.Z + d * S.Dz, v = 3 * (o + i * m + j);
        pos[v] = r * cs[i]; pos[v + 1] = r * sn[i]; pos[v + 2] = z; if (r > dmax) dmax = r; if (z < z0) z0 = z; if (z > z1) z1 = z;
      }
    }
    const off = np * me, tri = (a, b, d) => { idx[w++] = a; idx[w++] = b; idx[w++] = d; };
    const rejilla = (o, m, inv) => {
      for (let i = 0; i < np; i++) for (let j = 0; j < m - 1; j++) {
        const a = o + i * m + j, b = o + (i + 1) % np * m + j;
        if (!(c.poloA && j === 0)) inv ? tri(b + 1, b, a) : tri(a, b, b + 1);
        if (!(c.poloB && j === m - 2)) inv ? tri(a + 1, b + 1, a) : tri(a, b + 1, a + 1);
      }
    };
    rejilla(0, me, false); const nExt = w / 3; rejilla(off, mi, true);
    for (let i = 0; i < np; i++) {
      const i2 = (i + 1) % np; let a = i * me, b = i2 * me, p = off + i * mi, q = off + i2 * mi;
      if (!c.poloA) { tri(a, p, q); tri(a, q, b); }
      a += me - 1; b += me - 1; p += mi - 1; q += mi - 1; if (!c.poloB) { tri(q, p, a); tri(b, q, a); }
    }
    let vol = 0;
    for (let i = 0; i < w; i += 3) {
      const a = idx[i] * 3, b = idx[i + 1] * 3, d = idx[i + 2] * 3;
      vol += pos[a] * (pos[b + 1] * pos[d + 2] - pos[b + 2] * pos[d + 1]) - pos[a + 1] * (pos[b] * pos[d + 2] - pos[b + 2] * pos[d]) + pos[a + 2] * (pos[b] * pos[d + 1] - pos[b + 1] * pos[d]);
    }
    const perfil = (i, o, m) => Array.from({ length: m }, (_, j) => { const v = 3 * (o + i * m + j); return [Math.hypot(pos[v], pos[v + 1]), pos[v + 2]]; });
    const seccion = i => ({ phi: phis[i], ext: perfil(i, 0, me), int: perfil(i, off, mi) }), col = g => ((len ? Math.round(np * g / PI2) : Math.round(nc * g / PI2) * mh + (mh >> 1)) % np + np) % np, i0 = col(c.corteG || 0), i1 = col((c.corteG || 0) + (c.corteA || PI2 / 4));
    const anchos = e.slice(1).map((v, i) => v - e[i]);
    const vs = new Float64Array(np * (me + mi)), rel = new Float32Array(np * (me + mi)); { const [ff, o, M] = c.ext ? [fe, 0, me] : [fi, off, mi]; ff.forEach((f, j) => { if (f.h && f.med) for (let i = 0; i < np; i++) rel[o + i * M + j] = f.h[i] - f.med; }); } for (let i = 0; i < np; i++) { for (let j = 0; j < me; j++) vs[i * me + j] = fe[j].s; for (let j = 0; j < mi; j++) vs[off + i * mi + j] = fi[j].s; }
    return {
      vs, rel, pos, idx: idx.slice(0, w), cortes: [seccion(i0), seccion(i1)], nExt, me, mi, np, mh, fe, fi, phis, len,
      info: { tapado: tope, anillos: len ? c.L.anl : NA, caras, celda: c.celda, paso: len ? c.L.w : Math.min(...anchos), sep: len ? c.L.sep : 0, diamLente: len ? 2 * c.L.medio : 0, prof, recorte: recorte / (c.sB - c.sA),
        diam: 2 * dmax, alto: z1 - z0, z0, z1, H: c.H, focoZ: c.focoZ, vol: vol / 6000, tris: w / 3, cerrada: c.poloA && c.poloB }
    };
  }
  function dirNormal(c, s, phi) { sup(c, c.ext ? c.tLente : c.tLisa, phi, s); const a = Math.cos(phi), b = Math.sin(phi); return [S.a * a - S.b * b, S.a * b + S.b * a, S.c]; }

  // Relieve interior: la pared exterior se coloca según la profundidad real
  function pantalla(p) {
    let c = preparar(p), m = construir(c);
    if (!c.ext) for (let i = 0; i < 2; i++) { c = preparar({ ...p, prof: m.info.prof + .01 }); m = construir(c); }
    m.info.celdaAuto = celdaAuto(c); return { c, m };
  }

  // Líneas del dibujo: contorno de anillos, celdas y bocas
  function lineas(c, m) {
    if (m.trazos) { const o = new Float32Array(3 * m.trazos.length); m.trazos.forEach((v, i) => { for (let k = 0; k < 3; k++) o[3 * i + k] = m.pos[3 * v + k]; }); return o; }
    const { pos, me, mi, np, mh, len } = m, o = [], off = np * me, F = c.ext ? m.fe : m.fi, base = c.ext ? 0 : off, M = c.ext ? me : mi;
    const V = (v, d) => { o.push(pos[3 * v], pos[3 * v + 1], pos[3 * v + 2], pos[3 * d], pos[3 * d + 1], pos[3 * d + 2]); };
    const vuelta = (b, n, j) => { for (let i = 0; i < np; i++) V(b + i * n + j, b + (i + 1) % np * n + j); };
    for (const [b, n] of [[0, me], [off, mi]]) { if (!c.poloA) vuelta(b, n, 0); if (!c.poloB) vuelta(b, n, n - 1); }
    if (!len) {
      const alt = f => f.h.reduce((a, b) => a + b, 0) / f.h.length, mk = F.map((f, j) => f.marca ? j : -1).filter(j => j >= 0);
      // las marcas van por parejas (fin de un diente, principio del siguiente): se queda la más alta
      for (let i = 0; i < mk.length; i += i ? 2 : 1) { const a = mk[i], b = i ? mk[i + 1] : undefined; const j = b === undefined || alt(F[a]) >= alt(F[b]) ? a : b; if (alt(F[j]) > .03) vuelta(base, M, j); }
      if (mh > 1) for (let i = 0; i < np; i += mh) for (let j = 0; j < M - 1; j++) V(base + i * M + j, base + i * M + j + 1);
      return Float32Array.from(o);
    }
    return Float32Array.from(o);
  }

  // Vista de malla: meridianos y paralelos que siguen el relieve, con su altura
  function trama(c, m, dens = 1) {
    const v = [], k = [], prof = Math.max(m.info.prof, .01), t = c.tLente, F = c.ext ? m.fe : m.fi, n = 6 * Math.max(2, Math.round(dens * 10 / (c.lentes ? Math.max(1, c.nlen / 6) : 1))), K = m.len ? campo(c) : null;
    const P = (s, phi, h) => { factor(c, phi); meri(c, t, s); const r = Math.max(0, S.R * S.f + h * S.Dr); return [r * Math.cos(phi), r * Math.sin(phi), S.Z + h * S.Dz]; };
    const linea = q => { for (let i = 1; i < q.length; i++) { v.push(...q[i - 1][0], ...q[i][0]); k.push(q[i - 1][1] / prof, q[i][1] / prof); } };
    const filas = m.len ? lin(0, c.S, Math.min(1600, Math.ceil(c.S / Math.max(.2, c.L.w / 24)))).map(s => ({ s })) : F, np = m.len ? 0 : m.phis.length;
    const col = phi => { let b = 0, d = 9; for (let i = 0; i < np; i++) { const e = Math.abs(Math.sin((m.phis[i] - phi) / 2)); if (e < d) { d = e; b = i; } } return b; };
    for (let i = 0; i < n; i++) { let phi = i * PI2 / n, j = 0; if (!m.len) { j = col(phi); phi = m.phis[j]; } linea(filas.map(f => { const h = m.len ? f.s >= c.sA && f.s <= c.sB ? K.altura(f.s, phi) : 0 : f.h ? f.h[j] : 0; return [P(f.s, phi, h), h]; })); }
    const paso = PI2 * c.Rm / n, np2 = 720;
    for (let i = 1; i * paso < c.S; i++) {
      const s = i * paso, f = m.len ? null : F.reduce((a, b) => Math.abs(b.s - s) < Math.abs(a.s - s) ? b : a), q = [];
      if (m.len) for (let j = 0; j <= np2; j++) { const phi = j * PI2 / np2, h = s >= c.sA && s <= c.sB ? K.altura(s, phi) : 0; q.push([P(s, phi, h), h]); } else for (let j = 0; j <= np; j++) { const h = f.h ? f.h[j % np] : 0; q.push([P(f.s, m.phis[j % np], h), h]); }
      linea(q);
    }
    return { v: Float32Array.from(v), k: Float32Array.from(k) };
  }
  // Contorno para la silueta: normales promediadas, sin partir las aristas
  function contorno({ pos, idx }) {
    const N = new Float64Array(pos.length);
    for (let i = 0; i < idx.length; i += 3) { const a = 3 * idx[i], b = 3 * idx[i + 1], c = 3 * idx[i + 2], ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2], x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx; for (const v of [a, b, c]) { N[v] += x; N[v + 1] += y; N[v + 2] += z; } }
    const n = new Int8Array(pos.length / 3 * 4); for (let i = 0; i < pos.length / 3; i++) { const l = 127 / (Math.hypot(N[3 * i], N[3 * i + 1], N[3 * i + 2]) || 1); for (let k = 0; k < 3; k++) n[4 * i + k] = N[3 * i + k] * l; } return n;
  }

  // Malla para dibujar: normales suaves salvo en las aristas de más de 20°
  function suave({ pos, idx, rel, nor, nExt = Infinity }, grados = 20) {
    const nt = idx.length / 3, nv = pos.length / 3, N = new Float32Array(3 * nt), A = new Float32Array(nt), ini = new Uint32Array(nv + 1), ady = new Uint32Array(3 * nt);
    for (let t = 0; t < nt; t++) {
      const a = 3 * idx[3 * t], b = 3 * idx[3 * t + 1], c = 3 * idx[3 * t + 2];
      const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z); A[t] = l;
      if (l) { N[3 * t] = x / l; N[3 * t + 1] = y / l; N[3 * t + 2] = z / l; }
      for (let k = 0; k < 3; k++) ini[idx[3 * t + k] + 1]++;
    }
    for (let i = 0; i < nv; i++) ini[i + 1] += ini[i];
    const w = ini.slice(); for (let i = 0; i < 3 * nt; i++) ady[w[idx[i]]++] = i / 3 | 0;
    const P = new Float32Array(9 * nt), M = new Int8Array(12 * nt), lim = Math.cos(rad(grados)), tono = new Uint8Array(nv), col = new Uint8Array(12 * nt);
    // tono según la altura dentro de cada diente: valle oscuro, cresta clara. Varía en línea recta por la cara, así que no deja escalones
    let top = .5; for (let v = 0; v < nv; v++) top = Math.max(top, Math.abs(rel[v])); for (let v = 0; v < nv; v++) tono[v] = clamp(192 + 62 * rel[v] / top, 60, 255);
    const lado = (v, x, y, z) => { let q = 0; for (let k = ini[v]; k < ini[v + 1]; k++) { const f = ady[k]; q += A[f] * (N[3 * f] * x + N[3 * f + 1] * y + N[3 * f + 2] * z); } return q; };
    for (let i = 0; i < 3 * nt; i++) {
      const t = 3 * (i / 3 | 0), v = idx[i], nx = N[t], ny = N[t + 1], nz = N[t + 2]; let x = 0, y = 0, z = 0;
      const n = nor && [0, 1, 2].every(k => { const q = 3 * idx[t + k]; return nor[q] || nor[q + 1] || nor[q + 2]; });
      if (n) { x = nor[3 * v]; y = nor[3 * v + 1]; z = nor[3 * v + 2]; const s = lado(v, x, y, z); if (s < 0) { x = -x; y = -y; z = -z; } }
      else for (let k = ini[v]; k < ini[v + 1]; k++) { const f = ady[k], q = 3 * f; if (N[q] * nx + N[q + 1] * ny + N[q + 2] * nz > lim) { x += N[q] * A[f]; y += N[q + 1] * A[f]; z += N[q + 2] * A[f]; } }
      const l = Math.hypot(x, y, z) || 1; M[4 * i] = 127 * x / l; M[4 * i + 1] = 127 * y / l; M[4 * i + 2] = 127 * z / l;
      col[4 * i] = col[4 * i + 1] = col[4 * i + 2] = tono[v]; col[4 * i + 3] = t / 3 < nExt ? 255 : 128; P[3 * i] = pos[3 * v]; P[3 * i + 1] = pos[3 * v + 1]; P[3 * i + 2] = pos[3 * v + 2];
    }
    return { pos: P, nor: M, col };
  }

  function stl(p) {                             // STL binario en alta resolución
    if (!p.celda) p = { ...p, celda: celdaAuto(preparar({ ...p, tope: 20000 })) };
    let { m } = pantalla(p), celda = p.celda;     // más de 4 M de triángulos (200 MB) no lo abre ningún laminador con soltura: se abre la malla lo justo
    for (let i = 0; i < 4 && m.idx.length > 1.2e7; i++) { celda *= Math.max(1.2, m.idx.length / 1.05e7); m = null; m = pantalla({ ...p, celda }).m; }
    const pos = Float32Array.from(m.pos), todos = m.idx, idx = new Uint32Array(todos.length);
    // el STL guarda 32 bits: los triángulos con dos vértices que ahí coinciden se colapsan
    let ni = 0; const igual = (a, b) => pos[3 * a] === pos[3 * b] && pos[3 * a + 1] === pos[3 * b + 1] && pos[3 * a + 2] === pos[3 * b + 2];
    for (let i = 0; i < todos.length; i += 3) { const x = todos[i], y = todos[i + 1], z = todos[i + 2]; if (igual(x, y) || igual(y, z) || igual(z, x)) continue; idx[ni++] = x; idx[ni++] = y; idx[ni++] = z; }
    const n = ni / 3, b = new ArrayBuffer(84 + 50 * n), d = new DataView(b);
    [...('Pantallas Fresnel ' + (p.codigo || ''))].slice(0, 80).forEach((x, i) => d.setUint8(i, x.charCodeAt(0)));   // el código viaja en la cabecera
    d.setUint32(80, n, true);
    for (let i = 0, o = 84; i < n; i++, o += 50) {
      const a = idx[3 * i] * 3, q = idx[3 * i + 1] * 3, e = idx[3 * i + 2] * 3;
      const ux = pos[q] - pos[a], uy = pos[q + 1] - pos[a + 1], uz = pos[q + 2] - pos[a + 2], vx = pos[e] - pos[a], vy = pos[e + 1] - pos[a + 1], vz = pos[e + 2] - pos[a + 2];
      const x = uy * vz - uz * vy, y = uz * vx - ux * vz, z = ux * vy - uy * vx, l = Math.hypot(x, y, z) || 1;
      d.setFloat32(o, x / l, true); d.setFloat32(o + 4, y / l, true); d.setFloat32(o + 8, z / l, true);
      for (let k = 0; k < 3; k++) { d.setFloat32(o + 12 + 4 * k, pos[a + k], true); d.setFloat32(o + 24 + 4 * k, pos[q + k], true); d.setFloat32(o + 36 + 4 * k, pos[e + k], true); }
    }
    return b;
  }

  // ------------------------------------------------------------- STEP (AP214)
  // Sólido B-rep para CAD. Con anillos continuos cada cara es exacta (plano,
  // cilindro, cono o revolución). El relieve que no es de revolución va en dos
  // superficies B-spline cúbicas. Todo se parte en dos mitades (0-180-360°)
  // para no depender de aristas de costura, y los polos llevan un disquito.
  function step(p, liso) {
    const R0 = .5, { c, m } = pantalla({ ...p, rejilla: true, celda: 0, tope: 110000 }), redonda = !c.lados, exacta = redonda && (liso || !m.len && m.mh === 1);
    const F = c.ext ? m.fe : m.fi, tL = c.tLente, tS = c.tLisa, P = (t, s, h = 0) => { meri(c, t, s); return [Math.max(0, S.R + h * S.Dr), S.Z + h * S.Dz]; };
    const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
    const recta = v => { const a = v[0], b = v[v.length - 1], l = dist(a, b) || 1; return v.every(q => Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) / l < 2e-3) ? [a, b] : v; };
    // tramos lisos de a a b, partidos donde cambia la curvatura
    const lisos = (t, a, b) => { const q = [a, ...c.quiebres.filter(x => x > a + .05 && x < b - .05), b]; return b - a < 1e-6 ? [] : q.slice(1).map((x, i) => recta(lin(q[i], x, 33).map(s => P(t, s)))); };
    const dientes = () => {
      const o = []; let g = null; const s = F.map(f => f.s); for (let j = 1; j < s.length; j++) if (s[j] - s[j - 1] <= EPS * 1.01) s[j] = s[j - 1] = (s[j] + s[j - 1]) / 2;
      if (c.filete > 0) {                       // cada diente, con sus redondeos, de mitad a mitad de escalón
        const mete = q => { const u = g[g.length - 1]; if (!u || dist(u, q) > 1e-3) g.push(q); }; g = [];
        F.forEach((f, j) => { if (!f.h) return; const q = P(tL, F[j].s, f.h[0]); mete(q); if (f.medio) { o.push(recta(g)); g = [q]; } }); o.push(recta(g)); return o;
      }
      F.forEach((f, j) => { if (!f.h) return; const q = P(tL, s[j], f.h[0]); if (f.marca && !g) g = [q]; else { g.push(q); if (f.marca) { o.push(recta(g)); g = null; } } }); return o;
    };
    // relieve como rejilla de control: filas [s] x columnas
    const parche = (t, a, b, h) => {
      const n = m.len ? m.np : 4 * Math.ceil(PI2 * c.Rm / c.celda / 4), N = c.lados ? Math.ceil(n / (2 * c.lados)) * 2 * c.lados : n, x = PI2 / N, comp = redonda ? 3 / (2 + Math.cos(x)) : 1;
      let filas; const pa = a <= 1e-6 && c.poloA, pb = b >= c.S - 1e-6 && c.poloB, a1 = pa ? R0 : a, b1 = pb ? c.S - R0 : b;
      if (h && m.len) filas = [a1, ...c.CL.filas.filter(s => s > a1 + c.celda * .5 && s < b1 - c.celda * .5), b1]; else filas = h ? lin(a1, b1, Math.max(8, Math.ceil((b1 - a1) / c.celda))) : [a1, ...lisas(c, 0, c.S).filter(s => s > a1 + .05 && s < b1 - .05), b1];
      const FH = h ? F.filter(f => f.h) : null; let k = 0;
      return filas.map((s, j) => {
        let H = null; const punta = j === 0 || j === filas.length - 1;
        if (h && !(punta && !(j ? pb : pa))) {
          while (k < FH.length - 2 && FH[k + 1].s < s) k++; while (k > 0 && FH[k].s > s) k--;
          const u = clamp((s - FH[k].s) / (FH[k + 1].s - FH[k].s || 1), 0, 1), A = FH[k].h, B = FH[k + 1].h; let ic = 0; H = new Float64Array(N);
          for (let i = 0; i < N; i++) {
            let i0 = i, i1 = i, w = 0;
            if (!m.len) { const f0 = i * x; let f = f0; if (f < m.phis[0]) f += PI2; while (ic < m.np - 1 && m.phis[ic + 1] <= f) ic++; while (ic > 0 && m.phis[ic] > f) ic--; i0 = ic; i1 = (ic + 1) % m.np; const g1 = m.phis[i1] + (i1 ? 0 : PI2); w = clamp((f - m.phis[i0]) / (g1 - m.phis[i0]), 0, 1); }
            const q = V => V[i0] + (V[i1] - V[i0]) * w; H[i] = q(A) * (1 - u) + q(B) * u;
          }
          if (punta) H.fill(media([...H]));     // borde del polo: circular y plano
        }
        meri(c, t, s); const { R, Z, Dr, Dz } = S;
        return Array.from({ length: N }, (_, i) => { const d = H ? H[i] : 0, r = (R * factor(c, i * x) + d * Dr) * comp; return [r * Math.cos(i * x), r * Math.sin(i * x), Z + d * Dz]; });
      });
    };
    // cadena de tramos de una superficie, de abajo arriba: { pts } o { filas }
    const relieveEn = c.ext, cadena = (t, conRelieve) => {
      if (!redonda) return conRelieve && !liso ? [...(c.sA > .01 ? [{ filas: parche(t, 0, c.sA) }] : []), { filas: parche(t, c.sA, c.sB, true) }, ...(c.S - c.sB > .01 ? [{ filas: parche(t, c.sB, c.S) }] : [])] : [{ filas: parche(t, 0, c.S) }];
      if (!conRelieve || liso) return lisos(t, 0, c.S).map(pts => ({ pts }));
      const a = lisos(t, 0, c.sA).map(pts => ({ pts })), b = lisos(t, c.sB, c.S).map(pts => ({ pts }));
      return [...a, ...(exacta ? dientes().map(pts => ({ pts })) : [{ filas: parche(t, c.sA, c.sB, true) }]), ...b];
    };
    if (!liso && m.len) c.CL = { filas: F.filter(f => f.h).map(f => f.s) };
    const ext = cadena(c.ext ? tL : tS, relieveEn), int = cadena(c.ext ? tS : tL, !relieveEn);

    // --- escritura
    const L = []; let nid = 0; const e = t => { L.push(`#${++nid}=${t};`); return '#' + nid; };
    const f = x => { let s = (Math.abs(x) < 1e-9 ? 0 : x).toFixed(6).replace(/0+$/, ''); return s; }, f9 = x => { const s = (Math.abs(x) < 1e-12 ? 0 : x).toFixed(12).replace(/0+$/, ''); return s; };
    const pto = q => e(`CARTESIAN_POINT('',(${q.map(f).join(',')}))`), dir = q => e(`DIRECTION('',(${q.map(f9).join(',')}))`), ver = q => e(`VERTEX_POINT('',${pto(q)})`);
    const DZ = dir([0, 0, 1]), DZn = dir([0, 0, -1]), DX = dir([1, 0, 0]), eje = (z, up = true) => e(`AXIS2_PLACEMENT_3D('',${pto([0, 0, z])},${up ? DZ : DZn},${DX})`), EJE1 = e(`AXIS1_PLACEMENT('',${pto([0, 0, 0])},${DZ})`);
    const kn = v => `(${v.map(f9).join(',')})`, en = v => `(${v.join(',')})`;
    const spl = (g, ids, mu, ks) => e(`B_SPLINE_CURVE_WITH_KNOTS('',${g},${en(ids)},.UNSPECIFIED.,.F.,.F.,${en(mu)},${kn(ks)},.UNSPECIFIED.)`);
    const nudos = n => ({ mu: [4, ...Array(n - 1).fill(1), 4], ks: Array.from({ length: n + 1 }, (_, i) => i) });   // cúbica uniforme de n tramos
    const arista = (a, b, cur) => e(`EDGE_CURVE('',${a},${b},${cur},.T.)`), or = (a, s) => e(`ORIENTED_EDGE('',*,*,${a},${s ? '.T.' : '.F.'})`);
    const lazo = v => e(`EDGE_LOOP('',${en(v.map(q => or(...q)))})`), cara = (v, sup, s = true) => e(`ADVANCED_FACE('',(${e(`FACE_OUTER_BOUND('',${lazo(v)},.T.)`)}),${sup},${s ? '.T.' : '.F.'})`);

    // interpolación B-spline por puntos (r, z) con parámetro por longitud
    function interpola(v) {
      const n = v.length - 1, g = Math.min(3, n), u = [0]; for (let i = 1; i <= n; i++) u.push(u[i - 1] + dist(v[i], v[i - 1])); for (let i = 1; i <= n; i++) u[i] /= u[n] || 1; u[n] = 1;
      const T = [...Array(g + 1).fill(0)]; for (let j = 1; j <= n - g; j++) T.push(media(u.slice(j, j + g))); T.push(...Array(g + 1).fill(1));
      const A = u.map((x, i) => { const B = Array(n + 1).fill(0); let k = g; while (k < n && x >= T[k + 1]) k++; const N = [1]; for (let j = 1; j <= g; j++) { let sv = 0; for (let r = 0; r < j; r++) { const a = T[k + r + 1] - x, b = x - T[k + 1 - j + r], q = N[r] / (a + b || 1); N[r] = sv + a * q; sv = b * q; } N[j] = sv; } N.forEach((q, j) => { B[k - g + j] = q; }); return [...B, ...v[i]]; });
      for (let i = 0; i <= n; i++) { let q = i; for (let j = i + 1; j <= n; j++) if (Math.abs(A[j][i]) > Math.abs(A[q][i])) q = j; [A[i], A[q]] = [A[q], A[i]]; for (let j = 0; j <= n; j++) if (j !== i && A[j][i]) { const w = A[j][i] / A[i][i]; for (let k = i; k < n + 3; k++) A[j][k] -= w * A[i][k]; } }
      const ks = [...new Set(T)], mu = ks.map(k => T.filter(x => x === k).length); return { g, P: A.map((r, i) => [r[n + 1] / r[i], r[n + 2] / r[i]]), ks, mu };
    }
    // nodo: circunferencia (o contorno) compartida entre dos tramos
    const nodoC = (r, z) => { const v = [ver([r, 0, z]), ver([-r, 0, z])], k = e(`CIRCLE('',${eje(z)},${f(r)})`); return { r, z, v, a: [arista(v[0], v[1], k), arista(v[1], v[0], k)] }; };
    // de fila periódica a dos mitades sujetas en 0 y 180°
    const mitad = (q, h) => { const N = q.length, n = N / 2, o = h * n, w = i => q[(o + i + N) % N], mez = (...a) => [0, 1, 2].map(k => a.reduce((t, [v, x]) => t + v[k] * x, 0)); return [mez([w(-1), 1 / 6], [w(0), 4 / 6], [w(1), 1 / 6]), mez([w(0), 2 / 3], [w(1), 1 / 3]), ...Array.from({ length: n - 1 }, (_, i) => w(i + 1)), mez([w(n - 1), 1 / 3], [w(n), 2 / 3]), mez([w(n - 1), 1 / 6], [w(n), 4 / 6], [w(n + 1), 1 / 6])]; };
    const nodoB = q => { const h = [mitad(q, 0), mitad(q, 1)], v = [ver(h[0][0]), ver(h[1][0])], { mu, ks } = nudos(q.length / 2); return { q, r: Math.hypot(q[0][0], q[0][1]), z: q[0][2], v, a: h.map((x, i) => arista(v[i], v[1 - i], spl(3, x.map(pto), mu, ks))) }; };
    const lados2 = (A, B, m0, m1, h) => [[A.a[h], 1], [h ? m0 : m1, 1], [B.a[h], 0], [h ? m1 : m0, 0]];

    function tramo(A, B, t, caras) {
      if (t.filas) {
        let q = t.filas; const n = q.length - 1, mez = (a, b) => a.map((v, i) => v.map((x, k) => x + (b[i][k] - x) / 3)), filas = [q[0], mez(q[0], q[1]), ...q.slice(1, n), mez(q[n], q[n - 1]), q[n]], V = nudos(n), U = nudos(q[0].length / 2);
        const H = [0, 1].map(h => filas.map(x => mitad(x, h))), ids = H.map(x => x.map(r => r.map(pto))), k = [0, 1].map(h => arista(A.v[h], B.v[h], spl(3, ids[h].map(r => r[0]), V.mu, V.ks)));
        for (let h = 0; h < 2; h++) {
          const nu = ids[h][0].length, red = Array.from({ length: nu }, (_, i) => en(ids[h].map(r => r[i])));
          caras.push(cara(lados2(A, B, k[0], k[1], h), e(`B_SPLINE_SURFACE_WITH_KNOTS('Relieve',3,3,${en(red)},.UNSPECIFIED.,.F.,.F.,.F.,${en(U.mu)},${en(V.mu)},${kn(U.ks)},${kn(V.ks)},.UNSPECIFIED.)`)));
        }
        return;
      }
      const v = t.pts, a = v[0], b = v[v.length - 1], dr = b[0] - a[0], dz = b[1] - a[1], l = Math.hypot(dr, dz); let sup, sen = true, mer;
      if (v.length === 2) {
        mer = [1, -1].map((s, h) => arista(A.v[h], B.v[h], e(`LINE('',${pto([s * a[0], 0, a[1]])},${e(`VECTOR('',${dir([s * dr / l, 0, dz / l])},1.)`)})`)));
        if (Math.abs(dz) < 1e-6) sup = e(`PLANE('',${eje(a[1], dr < 0)})`);
        else if (Math.abs(dr) < 1e-6) { sup = e(`CYLINDRICAL_SURFACE('',${eje(a[1])},${f(a[0])})`); sen = dz > 0; }
        else { sup = e(`CONICAL_SURFACE('',${eje(a[1], dr / dz > 0)},${f9(a[0])},${f9(Math.atan(Math.abs(dr / dz)))})`); sen = dz > 0; }
      } else {
        const q = interpola(v), cur = [1, -1].map(s => spl(q.g, q.P.map(x => pto([s * x[0], 0, x[1]])), q.mu, q.ks));
        mer = [0, 1].map(h => arista(A.v[h], B.v[h], cur[h])); sup = e(`SURFACE_OF_REVOLUTION('',${cur[0]},${EJE1})`);
      }
      for (let h = 0; h < 2; h++) caras.push(cara(lados2(A, B, mer[0], mer[1], h), sup, sen));
    }
    const tapon = (A, arriba, caras) => caras.push(cara(arriba ? [[A.a[0], 1], [A.a[1], 1]] : [[A.a[1], 0], [A.a[0], 0]], e(`PLANE('',${eje(A.z, arriba)})`)));

    // recorta los polos: un tramo plano hasta el eje se convierte en disco
    const arregla = v => {
      v = v.slice(); const sin = (t, fin) => { let q = fin ? t.pts.slice().reverse() : t.pts.slice(); if (q.length === 2 && Math.abs(q[0][1] - q[1][1]) < 1e-3) return null; const k = q.findIndex(x => x[0] > R0), a = q[k - 1], b = q[k], u = (R0 - a[0]) / (b[0] - a[0]); q = [[R0, a[1] + u * (b[1] - a[1])], ...q.slice(k)]; if (q.length > 3 && dist(q[0], q[1]) < .05) q.splice(1, 1); return { pts: fin ? q.reverse() : q }; };
      if (c.poloA && v[0].pts) { const t = sin(v[0], false); t ? v[0] = t : v.shift(); } if (c.poloB && v[v.length - 1].pts) { const t = sin(v[v.length - 1], true); t ? v[v.length - 1] = t : v.pop(); } return v;
    };
    const cabo = (t, fin) => t.pts ? t.pts[fin ? t.pts.length - 1 : 0] : null, vuelta = v => v.slice().reverse().map(t => t.pts ? { pts: t.pts.slice().reverse() } : { filas: t.filas.slice().reverse() });
    const radioFila = q => { const n = q.length; return (Math.hypot(q[n - 1][0] + 4 * q[0][0] + q[1][0], q[n - 1][1] + 4 * q[0][1] + q[1][1])) / 6; };
    const nudo = (t, fin) => { if (t.pts) return nodoC(...cabo(t, fin)); const q = t.filas[fin ? t.filas.length - 1 : 0]; return redonda ? nodoC(radioFila(q), q[0][2]) : nodoB(q); };
    // recorre la cadena enlazando con escalones rectos donde hay salto
    function cose(v, A, caras, ultimo) {
      let N = A;
      v.forEach((t, i) => {
        const a = t.pts ? cabo(t, false) : [radioFila(t.filas[0]), t.filas[0][0][2]];
        if (redonda && Math.hypot(N.r - a[0], N.z - a[1]) > 1e-4) { const M = nodoC(...a); tramo(N, M, { pts: [[N.r, N.z], a] }, caras); N = M; } else if (t.pts) t = { pts: [[N.r, N.z], ...t.pts.slice(1)] };
        const fin = t.pts ? cabo(t, true) : null, B = i === v.length - 1 && ultimo ? ultimo : nudo(t, true); if (fin && ultimo === B && i === v.length - 1) t = { pts: [...t.pts.slice(0, -1), [B.r, B.z]] };
        tramo(N, B, t, caras); N = B;
      });
      return N;
    }
    const E1 = arregla(ext), I1 = vuelta(arregla(int)), une = (A, B, caras) => tramo(A, B, redonda ? { pts: [[A.r, A.z], [B.r, B.z]] } : { filas: [A.q, B.q] }, caras);
    const cascara = v => e(`CLOSED_SHELL('',${en(v)})`), n1 = nudo(E1[0], false), k1 = []; let solido;
    if (c.poloA) tapon(n1, false, k1);
    const n2 = cose(E1, n1, k1);
    if (c.poloA && c.poloB) {                   // cerrada del todo: el hueco es una cáscara interior
      tapon(n2, true, k1); const k2 = [], a = nudo(I1[0], false); tapon(a, false, k2); tapon(cose(I1, a, k2), true, k2);
      solido = e(`BREP_WITH_VOIDS('Pantalla Fresnel',${cascara(k1)},(${e(`ORIENTED_CLOSED_SHELL('',*,${cascara(k2)},.T.)`)}))`);
    } else {
      const a = nudo(I1[0], false); if (c.poloB) { tapon(n2, true, k1); tapon(a, false, k1); } else une(n2, a, k1);
      const b = cose(I1, a, k1); if (c.poloA) tapon(b, true, k1); else une(b, n1, k1);
      solido = e(`MANIFOLD_SOLID_BREP('Pantalla Fresnel',${cascara(k1)})`);
    }
    const mm = e('(LENGTH_UNIT() NAMED_UNIT(*) SI_UNIT(.MILLI.,.METRE.))'), ra = e('(NAMED_UNIT(*) PLANE_ANGLE_UNIT() SI_UNIT($,.RADIAN.))'), sr = e('(NAMED_UNIT(*) SI_UNIT($,.STERADIAN.) SOLID_ANGLE_UNIT())');
    const inc = e(`UNCERTAINTY_MEASURE_WITH_UNIT(LENGTH_MEASURE(1.E-3),${mm},'distance_accuracy_value','')`), ctx = e(`(GEOMETRIC_REPRESENTATION_CONTEXT(3) GLOBAL_UNCERTAINTY_ASSIGNED_CONTEXT((${inc})) GLOBAL_UNIT_ASSIGNED_CONTEXT((${mm},${ra},${sr})) REPRESENTATION_CONTEXT('',''))`);
    const rep = e(`ADVANCED_BREP_SHAPE_REPRESENTATION('Pantalla Fresnel',(${eje(0)},${solido}),${ctx})`), app = e("APPLICATION_CONTEXT('core data for automotive mechanical design processes')");
    e(`APPLICATION_PROTOCOL_DEFINITION('international standard','automotive_design',2000,${app})`);
    const pr = e(`PRODUCT('Pantalla Fresnel','Pantalla Fresnel','${p.codigo || ''}',(${e(`PRODUCT_CONTEXT('',${app},'mechanical')`)}))`); e(`PRODUCT_RELATED_PRODUCT_CATEGORY('part',$,(${pr}))`);
    const pd = e(`PRODUCT_DEFINITION('design','',${e(`PRODUCT_DEFINITION_FORMATION('','',${pr})`)},${e(`PRODUCT_DEFINITION_CONTEXT('part definition',${app},'design')`)})`);
    e(`SHAPE_DEFINITION_REPRESENTATION(${e(`PRODUCT_DEFINITION_SHAPE('','',${pd})`)},${rep})`);
    return { texto: `ISO-10303-21;\nHEADER;\nFILE_DESCRIPTION(('Pantalla Fresnel ${p.codigo || ''}'),'2;1');\nFILE_NAME('pantalla.step','${new Date().toISOString().slice(0, 19)}',(''),(''),'Pantallas Fresnel','','');\nFILE_SCHEMA(('AUTOMOTIVE_DESIGN { 1 0 10303 214 1 1 1 1 }'));\nENDSEC;\nDATA;\n${L.join('\n')}\nENDSEC;\nEND-ISO-10303-21;\n`, caras: L.filter(x => x.includes('=ADVANCED_FACE')).length, exacta, vol: m.info.vol };
  }

  function dxf(c) {                             // R12: lo abre cualquier CAD
    const m = construir(c, { solo: true }), i = m.mh >> 1;
    const perf = (F, t) => {
      const s = F.map(f => f.s); if (!(c.filete > 0)) for (let j = 1; j < s.length; j++) if (s[j] - s[j - 1] <= EPS * 1.01) s[j] = s[j - 1] = (s[j] + s[j - 1]) / 2;   // escalones exactos
      return F.map((f, j) => { meri(c, t, s[j]); const h = f.h ? f.h[i] : 0; return [Math.max(0, S.R + h * S.Dr), S.Z + h * S.Dz]; });
    };
    const pts = [...perf(m.fe, c.ext ? c.tLente : c.tLisa), ...perf(m.fi, c.ext ? c.tLisa : c.tLente).reverse()], f = x => x.toFixed(5), o = [];
    const g = (...a) => o.push(...a);
    g(0, 'SECTION', 2, 'HEADER', 9, '$ACADVER', 1, 'AC1009', 9, '$INSUNITS', 70, 4, 0, 'ENDSEC', 0, 'SECTION', 2, 'TABLES', 0, 'TABLE', 2, 'LAYER', 70, 3);
    for (const [n, k] of [['PERFIL', 7], ['EJE', 1], ['FOCO', 2]]) g(0, 'LAYER', 2, n, 70, 0, 62, k, 6, 'CONTINUOUS');
    g(0, 'ENDTAB', 0, 'ENDSEC', 0, 'SECTION', 2, 'ENTITIES', 0, 'POLYLINE', 8, 'PERFIL', 66, 1, 70, 1, 10, '0.0', 20, '0.0', 30, '0.0');
    for (const [x, y] of pts) g(0, 'VERTEX', 8, 'PERFIL', 10, f(x), 20, f(y), 30, '0.0');
    g(0, 'SEQEND', 8, 'PERFIL', 0, 'LINE', 8, 'EJE', 10, '0.0', 20, '-10.0', 30, '0.0', 11, '0.0', 21, f(c.H + 10), 31, '0.0');
    g(0, 'CIRCLE', 8, 'FOCO', 10, '0.0', 20, f(c.foco[2]), 30, '0.0', 40, f(Math.max(c.fd / 2, .5)), 0, 'ENDSEC', 0, 'EOF');
    return o.join('\r\n') + '\r\n';
  }

  // ---------------------------------------------------------- trazado de rayos
  function arbol({ pos, idx }) {                // BVH sobre los triángulos
    const n = idx.length / 3, ord = new Uint32Array(n), cen = new Float64Array(3 * n), bb = new Float64Array(6 * n);
    for (let i = 0; i < n; i++) {
      ord[i] = i;
      for (let k = 0; k < 3; k++) {
        const a = pos[3 * idx[3 * i] + k], b = pos[3 * idx[3 * i + 1] + k], d = pos[3 * idx[3 * i + 2] + k];
        const lo = Math.min(a, b, d), hi = Math.max(a, b, d);
        bb[6 * i + k] = lo; bb[6 * i + 3 + k] = hi; cen[3 * i + k] = (lo + hi) / 2;
      }
    }
    const caja = new Float64Array(12 * n + 6), hijo = new Int32Array(2 * n + 1), cta = new Int32Array(2 * n + 1);
    let nn = 1; const pila = [[0, 0, n]];
    while (pila.length) {
      const [id, a, b] = pila.pop(), lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9], cl = [1e9, 1e9, 1e9], ch = [-1e9, -1e9, -1e9];
      for (let i = a; i < b; i++) for (let k = 0, t = ord[i]; k < 3; k++) {
        const l = bb[6 * t + k], h = bb[6 * t + 3 + k], m = cen[3 * t + k];
        if (l < lo[k]) lo[k] = l; if (h > hi[k]) hi[k] = h; if (m < cl[k]) cl[k] = m; if (m > ch[k]) ch[k] = m;
      }
      for (let k = 0; k < 3; k++) { caja[6 * id + k] = lo[k] - 1e-7; caja[6 * id + 3 + k] = hi[k] + 1e-7; }
      if (b - a <= 4) { hijo[id] = a; cta[id] = b - a; continue; }
      let ax = 0; for (let k = 1; k < 3; k++) if (ch[k] - cl[k] > ch[ax] - cl[ax]) ax = k;
      const mid = (cl[ax] + ch[ax]) / 2; let i = a, j = b - 1;
      while (i <= j) { if (cen[3 * ord[i] + ax] < mid) i++; else { const t = ord[i]; ord[i] = ord[j]; ord[j--] = t; } }
      if (i === a || i === b) i = (a + b) >> 1;
      hijo[id] = nn; cta[id] = 0; pila.push([nn, a, i], [nn + 1, i, b]); nn += 2;
    }
    return { pos, idx, ord, caja, hijo, cta, st: new Int32Array(128) };
  }
  const H = { i: 0, t: 0, nx: 0, ny: 0, nz: 0 };
  function choque(T, ox, oy, oz, dx, dy, dz) {
    const { pos, idx, ord, caja, hijo, cta, st } = T, ix = 1 / dx, iy = 1 / dy, iz = 1 / dz;
    let best = Infinity, bi = -1, s = 0; st[s++] = 0;
    while (s) {
      const id = st[--s], q = 6 * id;
      let a = (caja[q] - ox) * ix, b = (caja[q + 3] - ox) * ix, t0 = Math.min(a, b), t1 = Math.max(a, b);
      a = (caja[q + 1] - oy) * iy; b = (caja[q + 4] - oy) * iy; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      a = (caja[q + 2] - oz) * iz; b = (caja[q + 5] - oz) * iz; t0 = Math.max(t0, Math.min(a, b)); t1 = Math.min(t1, Math.max(a, b));
      if (t1 < Math.max(t0, 0) || t0 > best) continue;
      if (!cta[id]) { st[s++] = hijo[id]; st[s++] = hijo[id] + 1; continue; }
      for (let k = hijo[id], f = k + cta[id]; k < f; k++) {
        const t = 3 * ord[k], A = 3 * idx[t], B = 3 * idx[t + 1], C = 3 * idx[t + 2];
        const ex = pos[B] - pos[A], ey = pos[B + 1] - pos[A + 1], ez = pos[B + 2] - pos[A + 2];
        const fx = pos[C] - pos[A], fy = pos[C + 1] - pos[A + 1], fz = pos[C + 2] - pos[A + 2];
        const px = dy * fz - dz * fy, py = dz * fx - dx * fz, pz = dx * fy - dy * fx, det = ex * px + ey * py + ez * pz;
        if (det > -1e-14 && det < 1e-14) continue;
        const inv = 1 / det, tx = ox - pos[A], ty = oy - pos[A + 1], tz = oz - pos[A + 2], u = (tx * px + ty * py + tz * pz) * inv;
        if (u < -1e-9 || u > 1 + 1e-9) continue;
        const qx = ty * ez - tz * ey, qy = tz * ex - tx * ez, qz = tx * ey - ty * ex, v = (dx * qx + dy * qy + dz * qz) * inv;
        if (v < -1e-9 || u + v > 1 + 1e-9) continue;
        const d = (fx * qx + fy * qy + fz * qz) * inv;
        if (d > 1e-6 && d < best) { best = d; bi = t; H.nx = ey * fz - ez * fy; H.ny = ez * fx - ex * fz; H.nz = ex * fy - ey * fx; }
      }
    }
    if (bi < 0) return false;
    const l = 1 / Math.hypot(H.nx, H.ny, H.nz); H.nx *= l; H.ny *= l; H.nz *= l; H.t = best; H.i = bi / 3; return true;
  }
  // rnd: reflexión/refracción al azar según Fresnel. Sin rnd: solo reflexión total.
  function rayo(T, n, o, d, rnd, camino) {
    let [ox, oy, oz] = o, [dx, dy, dz] = d, cruza = false, escapa = false, tri = -1;
    if (camino) camino.push(ox, oy, oz);
    for (let k = 0; k < 24; k++) {
      if (!choque(T, ox, oy, oz, dx, dy, dz)) { escapa = true; break; }
      const co = dx * H.nx + dy * H.ny + dz * H.nz, s = co < 0 ? 1 : -1, eta = co < 0 ? 1 / n : n, ci = Math.abs(co);
      const mx = s * H.nx, my = s * H.ny, mz = s * H.nz, q = 1 - eta * eta * (1 - ci * ci);
      let rebota = q < 0; const ct = Math.sqrt(Math.max(q, 0));
      if (!rebota && rnd) {
        const rs = (eta * ci - ct) / (eta * ci + ct), rp = (ci - eta * ct) / (ci + eta * ct);
        rebota = rnd() < (rs * rs + rp * rp) / 2;
      }
      const px = ox + H.t * dx, py = oy + H.t * dy, pz = oz + H.t * dz, f = rebota ? 1 : eta, g = rebota ? 2 * ci : eta * ci - ct;
      dx = f * dx + g * mx; dy = f * dy + g * my; dz = f * dz + g * mz;
      const l = 1 / Math.hypot(dx, dy, dz); dx *= l; dy *= l; dz *= l;
      ox = px + 1e-3 * dx; oy = py + 1e-3 * dy; oz = pz + 1e-3 * dz; cruza = true; tri = H.i;
      if (camino) camino.push(ox, oy, oz);
    }
    return { o: [ox, oy, oz], d: [dx, dy, dz], cruza, escapa, tri };
  }

  const NX = 84, NZ = 120;
  function simulador(c, m, semilla = 1) {
    const T = arbol(m), lado = m.lado || Math.max(m.info.diam / 2, 1) * 1.04, z0 = m.z0 ?? m.info.z0, zH = m.zH ?? m.info.alto;
    let s = semilla;
    const rnd = () => { s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const gau = () => Math.sqrt(-2 * Math.log(1 - rnd())) * Math.cos(PI2 * rnd());
    const a = { enl: 0, n: 0, pared: 0, bocas: 0, d15: 0, d30: 0, vert: new Float64Array(90), horiz: new Float64Array(90), img: new Float64Array(NX * NZ), nx: NX, nz: NZ, lado, z0, zH };
    const sg = Math.tan(rad(c.rugosidad)), r2 = c.fd / 2;
    const disco = r => { const q = r * Math.sqrt(rnd()), f = PI2 * rnd(); return [q * Math.cos(f), q * Math.sin(f)]; };
    const nace = { esfera: () => { const z = 2 * rnd() - 1, f = PI2 * rnd(), q = r2 * Math.cbrt(rnd()), k = Math.sqrt(1 - z * z); return [q * k * Math.cos(f), q * k * Math.sin(f), q * z]; },
      tubo: () => [...disco(r2), (rnd() - .5) * c.fl], tuboh: () => { const [x, y] = disco(r2); return [(rnd() - .5) * c.fl, x, y]; }, disco: () => [...disco(r2), 0],
      aro: () => { const f = PI2 * rnd(), [x, z] = disco(c.fg / 2), q = r2 + x; return [q * Math.cos(f), q * Math.sin(f), z]; }, caja: () => [(rnd() - .5) * c.fl, (rnd() - .5) * c.fa, (rnd() - .5) * c.fh] }[c.fuente];
    return {
      a, lote(n) {
        for (let i = 0; i < n; i++) {
          const o = nace(), f = PI2 * rnd(), u = rnd(); let d;
          if (c.emision === 'isotropa') { const z = 2 * u - 1, q = Math.sqrt(1 - z * z); d = [q * Math.cos(f), q * Math.sin(f), z]; }
          else {
            const z = Math.sqrt(u), q = Math.sqrt(1 - u), x = q * Math.cos(f), y = q * Math.sin(f);
            if (c.emision === 'fuera') { const l = Math.hypot(o[0], o[1]), e = l > 1e-6 ? [o[0] / l, o[1] / l] : [Math.cos(6.28 * u), Math.sin(6.28 * u)]; d = [z * e[0] - x * e[1], z * e[1] + x * e[0], y]; }
            else d = [x, y, c.emision === 'arriba' ? z : -z];
          }
          const r = rayo(T, c.n, [c.foco[0] + o[0], c.foco[1] + o[1], c.foco[2] + o[2]], d, rnd); a.n++;
          if (!r.escapa) continue;
          if (!r.cruza) { a.bocas++; continue; }
          if (r.tri >= m.nExt) continue;
          const [x, y, zz] = r.o; let [dx, dy, dz] = r.d; const ph = Math.atan2(y, x); a.pared++;
          if (sg) { dx += sg * gau(); dy += sg * gau(); dz += sg * gau(); const l = 1 / Math.hypot(dx, dy, dz); dx *= l; dy *= l; dz *= l; }
          const cp = Math.cos(ph), sp = Math.sin(ph); let dm = 0, hx = 0, hy = 1;
          // posición s del punto de salida, por coordenadas baricéntricas
          const t = 3 * r.tri, P = m.pos, A = 3 * m.idx[t], B = 3 * m.idx[t + 1], C = 3 * m.idx[t + 2], e0 = P[B] - P[A], e1 = P[B + 1] - P[A + 1], e2 = P[B + 2] - P[A + 2], f0 = P[C] - P[A], f1 = P[C + 1] - P[A + 1], f2 = P[C + 2] - P[A + 2], g0 = x - P[A], g1 = y - P[A + 1], g2 = zz - P[A + 2];
          const ee = e0 * e0 + e1 * e1 + e2 * e2, ef = e0 * f0 + e1 * f1 + e2 * f2, ff = f0 * f0 + f1 * f1 + f2 * f2, ge = g0 * e0 + g1 * e1 + g2 * e2, gf = g0 * f0 + g1 * f1 + g2 * f2, dt = ee * ff - ef * ef || 1, bu = clamp((ge * ff - gf * ef) / dt, 0, 1), bv = clamp((gf * ee - ge * ef) / dt, 0, 1), sq = clamp(m.vs[A / 3] * (1 - bu - bv) + m.vs[B / 3] * bu + m.vs[C / 3] * bv, 0, c.S);
          if (c.lentes) {                       // referencia: el eje de la lente más cercana
            let E; dm = Infinity; const pq = punto(c, sq, ph), Rq = S.R; for (const l of c.L.L) { const q = dist2(l, pq[0], pq[1], Rq, sq); if (q < dm) { dm = q; E = l.eje; } }
            S.a = E[0] * cp + E[1] * sp; S.b = E[1] * cp - E[0] * sp; S.c = E[2]; const l = Math.hypot(S.a, S.b); if (l > .05) { hx = -S.b / l; hy = S.a / l; }
          } else {                              // referencia: la normal de la pantalla en el punto de salida
            sup(c, c.ext ? c.tLente : c.tLisa, ph, sq); const l = Math.hypot(S.f, S.fp); hx = S.fp / l; hy = S.f / l;
          }
          const lr = dx * cp + dy * sp, lt = dy * cp - dx * sp, nn = lr * S.a + lt * S.b + dz * S.c, hh = lr * hx + lt * hy, vv = -S.c * hy * lr + S.c * hx * lt + (S.a * hy - S.b * hx) * dz;
          const des = Math.acos(clamp(nn, -1, 1)) * 180 / Math.PI, bin = v => clamp(Math.floor((v * 180 / Math.PI + 90) / 2), 0, 89);
          if (!c.lentes || dm < c.L.Rm * c.L.Rm) { a.enl++; if (des < 15) a.d15++; if (des < 30) a.d30++; a.vert[bin(Math.asin(clamp(vv, -1, 1)))]++; a.horiz[bin(Math.atan2(hh, nn))]++; }
          if (Math.abs(dz) < .09) {             // aspecto visto de frente, de lejos y a la altura de los ojos
            const az = Math.atan2(dy, dx);
            if (!c.simetrica || !c.luzSim) { const mcd = (a, b) => b ? mcd(b, a % b) : a, L = c.enEje && c.luzSim ? PI2 / (c.lentes ? mcd(c.nlen, c.lados) : c.lados) : PI2; if (Math.abs(az - Math.round(az / L) * L) > .17) continue; }
            const yy = -x * Math.sin(az) + y * Math.cos(az), bx = Math.floor((yy / lado + 1) / 2 * NX), bz = Math.floor((zz - z0) / zH * NZ);
            if (bx >= 0 && bx < NX && bz >= 0 && bz < NZ) a.img[bz * NX + bx]++;
          }
        }
        return a;
      },
      rayos(phi, nr, largo, en) {                   // caminos deterministas para dibujar
        const out = [], cp = Math.cos(phi), sp = Math.sin(phi);
        for (const s of en === undefined ? lin(1, c.S - 1, nr) : [1 + en * (c.S - 2)]) {
          sup(c, c.tInt, phi, s); const r = S.R * S.f, d = [r * cp - c.foco[0], r * sp - c.foco[1], S.Z - c.foco[2]], l = 1 / Math.hypot(...d), cam = [];
          if (c.emision === 'arriba' && d[2] <= 0 || c.emision === 'abajo' && d[2] >= 0) continue;
          const f = rayo(T, c.n, c.foco, d.map(v => v * l), null, cam);
          if (f.escapa) cam.push(...f.o.map((v, i) => v + largo * f.d[i]));
          out.push(cam);
        }
        return out;
      }
    };
  }
  return { preparar, construir, pantalla, resuelve, dxf, stl, step, suave, trama, contorno, lineas, simulador, Aviso };
})();

if (typeof module !== 'undefined') module.exports = Motor;
else if (typeof WorkerGlobalScope !== 'undefined' && self instanceof WorkerGlobalScope) {
  let turno = 0, ultimo = null;
  // rayos que se dibujan en 3D; d multiplica su número
  const haz = (c, A, largo, d = 1) => {
    const nl = c.lentes ? c.nlen : 1, nf = nl * Math.max(1, Math.round(Math.sqrt(d) * Math.max(3, Math.round(40 / nl)))), ns = Math.max(3, Math.round(Math.sqrt(d) * (c.lentes ? Math.max(15, 5 * c.filas + 1) : 20))), o = [];
    for (let i = 0; i < nf; i++) o.push(...A.rayos((i + .5) * 2 * Math.PI / nf, ns, largo)); return o;
  };
  const plano = (A, f, largo, d = 1) => A.rayos(f, Math.max(5, Math.round(55 * d)), largo);
  onmessage = ({ data }) => {
    if (data.dxf) return postMessage({ dxf: Motor.dxf(Motor.preparar(data.dxf)) });
    if (data.step) { try { const r = Motor.step(data.step, data.liso); return postMessage({ step: r.texto, caras: r.caras, exacta: r.exacta, liso: data.liso }); } catch (e) { return postMessage({ falloStep: e instanceof Motor.Aviso ? e.message : 'No se ha podido generar el STEP de esta combinación. Usa el STL.' }); } }
    if (data.stl) { try { const b = Motor.stl(data.stl); return postMessage({ stl: b }, [b]); } catch (e) { return postMessage({ falloStl: e.message }); } }
    if (data.haz) { const u = ultimo; if (u && u.A) postMessage({ haz: true, id: u.id, rayos: haz(u.c, u.A, u.largo, data.haz), plano: plano(u.A, u.m.cortes[0].phi, u.largo, data.haz) }); return; }
    if (data.estilo) {                          // geometría extra de las vistas de líneas y de malla
      if (!ultimo) return;
      if (data.estilo === 'lineas') { const v = Motor.lineas(ultimo.c, ultimo.m), P = Float32Array.from(ultimo.m.pos), n = Motor.contorno(ultimo.m), i = ultimo.m.idx.slice(); return postMessage({ extra: 'lineas', id: ultimo.id, v, P, n, i }, [v.buffer, P.buffer, n.buffer, i.buffer]); }
      const { v, k } = Motor.trama(ultimo.c, ultimo.m, data.dens); return postMessage({ extra: 'malla', id: ultimo.id, v, k }, [v.buffer, k.buffer]);
    }
    const yo = ++turno;
    try {
      const { c, m } = Motor.pantalla(data.p); ultimo = { c, m, p: data.p, id: data.id };
      const lisa = Motor.construir(c, { lisa: true }); lisa.lado = m.info.diam / 2 * 1.04; lisa.z0 = m.info.z0; lisa.zH = m.info.alto;
      const A = Motor.simulador(c, m), B = Motor.simulador(c, lisa, 7), largo = Math.max(40, m.info.diam * .45), f0 = m.cortes[0].phi, f1 = m.cortes[1].phi, r3 = haz(c, A, largo, data.dens);
      Object.assign(ultimo, { A, largo });
      const rc = [...A.rayos(f0, 37, largo), ...A.rayos(f1, 37, largo)];
      // reja de rayos para el dibujo: salida y dirección en 48 giros × 26 alturas (NaN = no sale limpio)
      const reja = { nf: 48, ns: 26, d: new Float32Array(48 * 26 * 6).fill(NaN) }; for (let a = 0; a < 48; a++) for (let s = 0; s < 26; s++) { const r = A.rayos(a * Math.PI / 24, 1, largo, (s + .5) / 26)[0]; if (r && r.length === 12) { const l = Math.hypot(r[9] - r[6], r[10] - r[7], r[11] - r[8]) || 1, o = 6 * (a * 26 + s); for (let k = 0; k < 3; k++) { reja.d[o + k] = r[6 + k]; reja.d[o + 3 + k] = (r[9 + k] - r[6 + k]) / l; } } }
      const malla = Motor.suave(m, c.lentes ? c.perfilA === 'onda' || c.filete > 0 ? 35 : 7 : 20);
      postMessage({ id: data.id, rapido: data.rapido, malla, info: m.info, cortes: m.cortes, reja, plano: plano(A, f0, largo, data.dens), rayos: r3, rayosCorte: rc }, [malla.pos.buffer, malla.nor.buffer, malla.col.buffer]);
      if (data.rapido) return;
      let k = 0;
      const sigue = () => {
        if (yo !== turno) return;
        A.lote(8000); if (k % 4 === 0) B.lote(8000); k++;
        if (k === 1 || k % 4 === 0) postMessage({ id: data.id, fresnel: A.a, lisa: B.a, fin: k >= 72 });
        if (k < 72) setTimeout(sigue, 0);
      };
      setTimeout(sigue, 0);
    } catch (e) {
      postMessage({ id: data.id, rapido: data.rapido, error: e instanceof Motor.Aviso ? e.message : 'No he podido calcular esta combinación: ' + e.message });
    }
  };
}

// Dibujo a dos tintas: calcula el tono de cada píxel a partir de los parámetros (sin malla, por eso es inmediato) y lo reparte en puntos.
let TIN;
function tintas() { const f = v => color(v).match(/\d+/g).map(Number); TIN = { bg: f('--bg'), ink: f('--ink'), luz: f('--luz') }; for (const k of ['bg', 'ink', 'luz']) TIN[k + 'C'] = `rgb(${TIN[k]})`; }

const enMm = (k, q) => enPc(k, q) ? q[k] * DEF[k][8].de(q) / 100 : q[k], sil = q => q.forma === 'barril' && enMm('radioMedio', q) < rb(q) ? 'cintura' : q.forma;
// medidas de la pantalla: radio exterior a cada altura (0 = base del cuerpo), cierres, centros de las lentes y ancho de anillo
function perfil(q) {
  const A = q.alto, R = rb(q), T = q.espesor, l = libre(q) ? ['l0', 'l1', 'l2', 'l3', 'l4'].map(k => enMm(k, q)) : null, sup = enMm('radioSup', q), med = enMm('radioMedio', q);
  const g = u => { if (q.forma === 'cono') return R + (sup - R) * u; if (q.forma === 'barril') return R + 4 * u * (1 - u) * (med - R); if (!l) return R;
    const x = Math.min(u * 4, 3.999999), i = x | 0, t = x - i, d = j => j <= 0 ? l[1] - l[0] : j >= 4 ? l[4] - l[3] : (l[j + 1] - l[j - 1]) / 2, a = l[i], b = l[i + 1], c = d(i), e = d(i + 1); return a + c * t + (3 * (b - a) - 2 * c - e) * t * t + (2 * (a - b) + c + e) * t * t * t; };
  const cap = (tipo, dom, ag, r0, m) => { if (tipo === 'abierta') return { h: 0 }; if (tipo === 'tapa') { const k = Math.min(q.canto, .45 * r0); return { h: k, r: z => r0 - k + Math.sqrt(Math.max(0, k * k - z * z)) }; } // la misma curva que la pieza: sale con la inclinación que trae el cuerpo y se cierra en el eje
      const H = (r0 - T) * dom / 100 + T, mm = Math.max(-1.5, Math.min(1.5, m)), a = Math.max(.15 * r0, r0 + mm * .5523 * H), b = Math.min(.5523 * r0, a), Y = t => H * t * (3 * .5523 * (1 - t) ** 2 + 3 * (1 - t) * t + t * t), X = t => (1 - t) ** 3 * r0 + 3 * (1 - t) ** 2 * t * a + 3 * (1 - t) * t * t * b;
      const bus = f => { let i = 0, j = 1; for (let k = 0; k < 24; k++) { const c = (i + j) / 2; f(c) ? i = c : j = c; } return i; }, hu = Math.min(ag / 2, .8 * r0);
      return { h: hu > 0 ? Y(bus(t => X(t) > hu)) : H, r: z => X(bus(t => Y(t) < z)) };
  };
  const ar = cap(q.cArr, q.domArr, q.agArr, g(1) + T, (g(1) - g(.998)) / (.002 * A)), ab = cap(q.cAba, q.domAba, q.agAba, g(0) + T, (g(0) - g(.002)) / (.002 * A)), H = A + ar.h + ab.h, off = q.u_fOff === '%' ? H * q.fOff / 100 : q.fOff, foco = { base: 0, centro: H / 2, arriba: H }[q.fRef] + (q.fRef === 'arriba' ? -off : off) - ab.h;
  let max = 0, min = 1e9; for (let i = 0; i <= 40; i++) { const r = g(i / 40) + T; max = Math.max(max, r); min = Math.min(min, r); }
  let tot = max; for (const [c, t] of [[ar, q.cArr], [ab, q.cAba]]) if (t === 'cupula') for (let i = 1; i < 20; i++) tot = Math.max(tot, c.r(c.h * i / 20));   // la cúpula puede ser más ancha que el cuerpo
  const N = q.nlen, M = q.filas, le = len(q), an = N > 1 ? 2 * min * Math.sin(Math.PI / N) : 2 * min, vec = Math.min(an, M > 1 ? A / M : an) / 2, diam = q.u_diamL === '%' ? 2 * vec * q.diamL / 100 : q.diamL, medio = diam > 0 ? diam / 2 : N * M === 1 ? .8 * min : vec;
  const paso = le ? (q.modoAn === 'ancho' ? q.anchoAn : medio / q.anl) : q.modoAn === 'ancho' ? q.anchoAn : H / q.anillos, ci = le ? (q.u_cint === '%' ? 2 * medio * q.cint / 100 : q.cint) / 2 : enMm('centro', q) / 2;
  const zr = { foco, base: 0, centro: A / 2, arriba: A }[q.cRef], C = !le ? [foco] : Array.from({ length: M }, (_, i) => Math.min(A, Math.max(0, (M === 1 ? zr : A * (i + .5) / M) + enMm('dzL', q)))), ext = q.cara === 'exterior';
  const pm = q.pmax || (le && q.perfilA === 'onda' ? .35 : 1.5) * paso;   // automático: el mismo tope que usa el motor
  return { z0: -ab.h, z1: A + ar.h, A, max: tot, vec, paso, ci: ci || paso, C, foco, lim: diam > 0 ? diam / 2 : 0, he: ext ? Math.min(pm, paso * 2) : 0, k: Math.min(2.1, pm / paso) * (ext ? 1 : .45), rM: (min + max) / 2,
    radio: z => z < 0 ? (z < -ab.h || !ab.h ? -1 : ab.r(-z)) : z > A ? (z > A + ar.h || !ar.h ? -1 : ar.r(z - A)) : g(z / A) + T };
}
const talla = q => { const f = perfil(q); return [2 * (f.max + f.he), f.z1 - f.z0]; };

// o: w, h (px CSS), q (densidad), rot (giro), margen, e (escala fija px/mm)
function pieza(cv, p, o = {}) {
  const w = o.w || cv.clientWidth, h = o.h || cv.clientHeight; if (!w || !h) return;
  const q = o.q || Math.min(2, devicePixelRatio || 1), W = Math.round(w * q), Hh = Math.round(h * q); if (cv && (cv.width !== W || cv.height !== Hh)) { cv.width = W; cv.height = Hh; }
  const f = perfil(p), { C, paso: ps, k, he, A } = f, g = cv?.getContext('2d'), mr = o.margen || .82, e = o.e || Math.min(w * mr / (2 * (f.max + he)), h * mr / (f.z1 - f.z0)), cx = w / 2, cy = h / 2, zm = (f.z0 + f.z1) / 2;
  const im = g?.createImageData(W, Hh), D = im?.data, le = len(p), N = p.nlen, rot = o.rot ?? .42, mz = f.vec * p.mezcla / 100 + .001, dos = Math.PI * 2, rw = f.rM, des = p.tres === 'si' ? .5 : 0, cl = Math.min(1, p.filete / ps * 2.5);
  const claro = TIN.ink[0] < 128, lo = claro ? TIN.ink : TIN.bg, hi = claro ? TIN.bg : TIN.ink, L = new Float32Array(7), CD = le ? 0 : p.caras, LD = p.lados;
  const fase_ = d => d < f.ci ? d / f.ci : (d - f.ci) / ps, fr = x => x - Math.floor(x);
  const lente = (th, z) => {                       // distancia y dirección a las dos lentes más cercanas
    if (!le) { const dz = z - C[0], d = Math.abs(dz) + 1e-6; L[0] = L[3] = d; L[1] = L[4] = 0; L[2] = L[5] = dz / d; L[6] = 1; if (CD) { const c = fr((th - rot) / dos * CD) - .5; L[1] = L[4] = c * 1.6; } return; }
    let b = 0; for (let i = 1; i < C.length; i++) if (Math.abs(z - C[i]) < Math.abs(z - C[b])) b = i;
    const t = (th - rot) / dos * N, a = t - (b % 2 ? des : 0), n0 = Math.round(a), da = (a - n0) / N * dos * rw, a2 = a > n0 ? n0 + 1 : n0 - 1, da2 = (a - a2) / N * dos * rw;
    const dz = z - C[b], d = Math.hypot(da, dz) + 1e-6, dd = N > 1 ? Math.hypot(da2, dz) : 1e9, c2 = b + (dz > 0 ? 1 : -1), hay = C[c2] !== undefined, dz3 = hay ? z - C[c2] : 1e9; let da3 = da; if (hay && des) { const x = t - (c2 % 2 ? des : 0); da3 = (x - Math.round(x)) / N * dos * rw; } const d3 = Math.hypot(da3, dz3);
    let m = dd, mx = da2, my = dz; if (d3 < dd) { m = d3; mx = da3; my = dz3; }
    const s = Math.min(1, Math.max(0, (m - d) / mz)); L[0] = d; L[1] = da / d; L[2] = dz / d; L[3] = m; L[4] = mx / m; L[5] = my / m; L[6] = .5 + .5 * s * s * (3 - 2 * s);
  };
  const alt = () => f.lim && L[0] > f.lim ? 0 : L[6] * (1 - fr(fase_(L[0]))) + (1 - L[6]) * (1 - fr(fase_(L[3])));
  let E = new Float32Array(W + 2), F = new Float32Array(W + 2), az = 7;
  for (let j = 0; j < Hh; j++) {
    const z = zm - (j / q - cy) / e, r = f.radio(z); F.fill(0); if (r <= 0) { [E, F] = [F, E]; E.fill(0); continue; }
    const a1 = f.radio(z + 1), a0 = f.radio(z - 1), dr = a1 > 0 && a0 > 0 ? (a1 - a0) / 2 : z > zm ? -3 : 3, nzB = Math.max(-4, Math.min(4, -dr)), enCap = z < 0 ? 'patAba' : z > A ? 'patArr' : null, pat = enCap ? p[enCap] : 'sigue', liso = pat === 'lisa', axial = le && pat === 'axial';
    const polo = axial ? (() => { const r0 = f.radio(z < 0 ? 0 : A), t = Math.min(1, r / r0); return r0 * Math.asin(t); })() : 0;
    const pon = th => { if (axial) { L[0] = L[3] = polo; L[1] = L[4] = 0; L[2] = L[5] = z < 0 ? 1 : -1; L[6] = 1; } else lente(th, z); };
    pon(Math.PI / 2); const der = r + (liso ? 0 : he * alt()); pon(-Math.PI / 2); const izq = r + (liso ? 0 : he * alt());
    const i0 = Math.max(0, Math.floor((cx - izq * e) * q)), i1 = Math.min(W - 1, Math.ceil((cx + der * e) * q));
    for (let i = i0; i <= i1; i++) {
      const x = (i / q - cx) / e, lim = x < 0 ? izq : der, s = Math.min(1, Math.max(-1, x / (lim + .3))), th = Math.asin(s); let c = Math.cos(th), sn = s, t, ar = 0;
      if (LD) { const u = (th - rot) / dos * LD, m = Math.round(u) / LD * dos + rot; sn = Math.sin(m) * .8 + s * .2; c = Math.cos(m) * .8 + c * .2; ar = Math.abs(u - Math.round(u)); }
      pon(th); const fuera = liso || f.lim && !axial && L[0] > f.lim; let gx = 0, gz = nzB, raya = 0;
      if (!fuera) { const ff = fr(fase_(L[0])), ff2 = fr(fase_(L[3])), a = ff > .84 ? -1.5 : .55, b = ff2 > .84 ? -1.5 : .55, m = L[6]; gx = k * .8 * (m * a * L[1] + (1 - m) * b * L[4]); gz += k * .8 * (m * a * L[2] + (1 - m) * b * L[5]); if (ff * m + ff2 * (1 - m) > .93) raya = .35 * (1 - .8 * cl); }
      let nx = sn + c * gx, ny = c - sn * gx, nz = gz; const n = Math.hypot(nx, ny, nz); nx /= n; ny /= n; nz /= n;
      t = .1 + .95 * Math.max(0, -.5 * nx + .62 * ny + .6 * nz) - raya - .25 * s * s * s * s; if (ar > .49) t -= .3;
      if (o.tono) { o.tono[j * W + i] = .5 + .5 * Math.min(1, Math.max(0, t)); continue; }   // solo el tono, para medir cuánto cambia la forma
      az = az * 16807 % 2147483647; const v = Math.min(1, Math.max(0, t)) + E[i + 1], on = v > .5 + (az / 2147483647 - .5) * .4, er = v - (on ? 1 : 0); E[i + 2] += er * .4375; F[i] += er * .1875; F[i + 1] += er * .3125; F[i + 2] += er * .0625;
      const Q = i === i0 || i === i1 ? TIN.ink : on ? hi : lo, n4 = 4 * (j * W + i); D[n4] = Q[0]; D[n4 + 1] = Q[1]; D[n4 + 2] = Q[2]; D[n4 + 3] = 255;
    }
    [E, F] = [F, E];
  }
  g?.putImageData(im, 0, 0); return { e, cx, cy, zm, rot, f };
}
// rayos de la simulación (reja de 48 giros × 26 alturas): por los lados, uno por altura; de frente, unos pocos
function flechas(g, v, reja, o = {}) {
  if (!reja) return; const { d, nf, ns } = reja, { e, cx, cy, zm, rot, f } = v, G = o.g || 1, cr = Math.cos(rot), sr = Math.sin(rot), R = o.largo, dz = f.z0; let s = 11; const al = () => (s = s * 16807 % 2147483647) / 2147483647;
  const una = (th, n, l) => { const a = ((Math.round((th - rot) / (2 * Math.PI) * nf) % nf) + nf) % nf, i = 6 * (a * ns + n); if (!(d[i + 3] || d[i + 4] || d[i + 5]) || Number.isNaN(d[i])) return;
    const x = cx + (d[i] * sr + d[i + 1] * cr) * e, y = cy - (d[i + 2] + dz - zm) * e, X = (d[i + 3] * sr + d[i + 4] * cr) * l, Y = -d[i + 5] * l + Math.max(0, d[i + 3] * cr - d[i + 4] * sr) * l * .16, m = Math.hypot(X, Y); if (m < 9 * G) return; const u = X / m, w = Y / m, x1 = x + X, y1 = y + Y;
    for (const [c, a] of [[TIN.bgC, 4], [TIN.luzC, 1.5]]) { g.strokeStyle = g.fillStyle = c; g.lineWidth = a * G; g.beginPath(); g.moveTo(x, y); g.lineTo(x1 - u * 4 * G, y1 - w * 4 * G); g.stroke(); g.beginPath(); g.moveTo(x1, y1); g.lineTo(x1 - (u * 8 + w * 3.4) * G, y1 - (w * 8 - u * 3.4) * G); g.lineTo(x1 - (u * 8 - w * 3.4) * G, y1 - (w * 8 + u * 3.4) * G); g.fill(); } };
  for (let i = 0; i < ns; i++) for (const lado of [-1, 1]) una(lado * (1.57 - al() * .5), i, R * (.4 + .6 * al()));
  for (let i = 0; i < 11; i++) una((al() - .5) * 2, Math.floor(ns * (.1 + .8 * al())), R * .8);
}
// mancha de luz punteada: marca la variante elegida
function mancha(cv, w, h) {
  const q = Math.min(2, devicePixelRatio || 1), W = Math.round(w * q), H = Math.round(h * q); cv.width = W; cv.height = H; const g = cv.getContext('2d'), im = g.createImageData(W, H), R = Math.min(W, H) / 2; let E = new Float32Array(W + 2), F = new Float32Array(W + 2), az = 9;
  for (let j = 0; j < H; j++) { F.fill(0); for (let i = 0; i < W; i++) { const r = Math.hypot(i - W / 2, j - H / 2) / R; if (r >= 1) continue; az = az * 16807 % 2147483647; const v = Math.min(1, (1 - r) * 2.4) + E[i + 1], on = v > .5 + (az / 2147483647 - .5) * .5, er = v - (on ? 1 : 0); E[i + 2] += er * .4375; F[i] += er * .1875; F[i + 1] += er * .3125; F[i + 2] += er * .0625; if (on) im.data.set([...TIN.luz, 255], 4 * (j * W + i)); } [E, F] = [F, E]; }
  g.putImageData(im, 0, 0);
}

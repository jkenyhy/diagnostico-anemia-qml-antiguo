/**
 * Motor de inferencia: reproduce en el navegador los seis modelos de la tesis.
 * Los parámetros vienen de src/data/modelos.json (scripts/exportar_modelos.py).
 * Clase 1 = con anemia, clase 0 = sin anemia. Orden de variables: HGB, RBC, MCH, MCHC.
 */

export type Vector4 = [number, number, number, number];
export type IdModelo = 'KNN' | 'SVM' | 'LDA' | 'NB' | 'QSVM' | 'Pegasos';

export interface Modelos {
  features: string[];
  muestra: {
    n: number; min: number[]; max: number[];
    media_sin_anemia: number[]; media_con_anemia: number[];
    de_sin_anemia: number[]; de_con_anemia: number[];
  };
  escaladores: {
    robust: { center: number[]; scale: number[] };
    standard: { mean: number[]; scale: number[] };
  };
  knn: { k: number; weights: 'uniform' | 'distance'; p: number; X: number[][]; y: number[] };
  svm: { C: number; gamma_param: string; gamma: number; class_weight: string; sv: number[][]; dual: number[]; b: number; probA: number; probB: number };
  lda: { solver: string; shrinkage: string; coef: number[]; b: number };
  nb: { var_smoothing: number; theta: number[][]; var: number[][]; prior: number[] };
  cuantico: {
    feature_map: string;
    angulos_X: number[][]; y: number[];
    qsvm: { C: number; sv_idx: number[]; dual: number[]; b: number; probA: number; probB: number };
    pegasos: { C: number; num_steps: number; idx: number[]; alpha: number[]; ymap: number[]; clase_si_positivo: number; signo_anemia: number };
    dif_kernel_media: number;
    concordancia_exacto_vs_tesis: { QSVM: number; Pegasos: number };
  };
}

export interface ResultadoModelo {
  id: IdModelo;
  clase: 0 | 1;
  /** Probabilidad estimada de anemia (null en Pegasos, que solo da una puntuación). */
  prob: number | null;
  /** Puntuación orientada a anemia (mayor = más compatible con anemia). */
  score: number;
}

export interface Similar { indice: number; fidelidad: number; clase: number; valores: Vector4 }

export interface ResultadoCuantico {
  angulos: Vector4;
  recortado: boolean[];
  similares: Similar[];
  mediciones: number | null;
}

const PI = Math.PI;

/* ------------------------------------------------------------------ utilidades */
const sigmoid = (z: number) => 1 / (1 + Math.exp(-z));

/** Probabilidad de clase 1 tal como la calcula la libsvm incluida en scikit-learn
 *  (Platt + multiclass_probability con k = 2). `raw` es decision_function de sklearn. */
export function plattLibsvm(raw: number, A: number, B: number): number {
  const fApB = -raw * A + B;
  let r01 = fApB >= 0 ? Math.exp(-fApB) / (1 + Math.exp(-fApB)) : 1 / (1 + Math.exp(fApB));
  r01 = Math.min(Math.max(r01, 1e-7), 1 - 1e-7);
  const r = [[0, r01], [1 - r01, 0]];
  const k = 2;
  const Q = [[0, 0], [0, 0]];
  const p = [0.5, 0.5];
  for (let t = 0; t < k; t++) {
    for (let j = 0; j < t; j++) { Q[t][t] += r[j][t] * r[j][t]; Q[t][j] = Q[j][t]; }
    for (let j = t + 1; j < k; j++) { Q[t][t] += r[j][t] * r[j][t]; Q[t][j] = -r[j][t] * r[t][j]; }
  }
  const eps = 0.005 / k;
  const Qp = [0, 0];
  for (let iter = 0; iter < 100; iter++) {
    let pQp = 0;
    for (let t = 0; t < k; t++) {
      Qp[t] = 0;
      for (let j = 0; j < k; j++) Qp[t] += Q[t][j] * p[j];
      pQp += p[t] * Qp[t];
    }
    let maxErr = 0;
    for (let t = 0; t < k; t++) maxErr = Math.max(maxErr, Math.abs(Qp[t] - pQp));
    if (maxErr < eps) break;
    for (let t = 0; t < k; t++) {
      const diff = (-Qp[t] + pQp) / Q[t][t];
      p[t] += diff;
      pQp = (pQp + diff * (diff * Q[t][t] + 2 * Qp[t])) / (1 + diff) / (1 + diff);
      for (let j = 0; j < k; j++) { Qp[j] = (Qp[j] + diff * Q[t][j]) / (1 + diff); p[j] /= 1 + diff; }
    }
  }
  return p[1];
}

const robust = (m: Modelos, x: Vector4) => x.map((v, i) => (v - m.escaladores.robust.center[i]) / m.escaladores.robust.scale[i]);
const standard = (m: Modelos, x: Vector4) => x.map((v, i) => (v - m.escaladores.standard.mean[i]) / m.escaladores.standard.scale[i]);

/* ------------------------------------------------------------------ modelos clásicos */
export function knn(m: Modelos, x: Vector4): ResultadoModelo {
  const q = robust(m, x);
  const { X, y, k, p, weights } = m.knn;
  const d = X.map((row, i) => {
    let s = 0;
    for (let j = 0; j < 4; j++) s += p === 1 ? Math.abs(row[j] - q[j]) : (row[j] - q[j]) ** 2;
    return { i, d: p === 1 ? s : Math.sqrt(s) };
  }).sort((a, b) => a.d - b.d).slice(0, k);
  let w1 = 0, wt = 0;
  const exactos = d.filter((v) => v.d === 0);
  const usados = weights === 'distance' && exactos.length ? exactos : d;
  for (const v of usados) {
    const w = weights === 'distance' && !exactos.length ? 1 / v.d : 1;
    wt += w; if (y[v.i] === 1) w1 += w;
  }
  const prob = w1 / wt;
  return { id: 'KNN', clase: prob > 0.5 ? 1 : 0, prob, score: prob };
}

export function svm(m: Modelos, x: Vector4): ResultadoModelo {
  const q = robust(m, x);
  const { sv, dual, b, gamma, probA, probB } = m.svm;
  let raw = b;
  for (let i = 0; i < sv.length; i++) {
    let s = 0;
    for (let j = 0; j < 4; j++) s += (sv[i][j] - q[j]) ** 2;
    raw += dual[i] * Math.exp(-gamma * s);
  }
  return { id: 'SVM', clase: raw > 0 ? 1 : 0, prob: plattLibsvm(raw, probA, probB), score: raw };
}

export function lda(m: Modelos, x: Vector4): ResultadoModelo {
  const q = standard(m, x);
  const z = q.reduce((s, v, j) => s + v * m.lda.coef[j], m.lda.b);
  return { id: 'LDA', clase: z > 0 ? 1 : 0, prob: sigmoid(z), score: z };
}

export function nb(m: Modelos, x: Vector4): ResultadoModelo {
  const q = standard(m, x);
  const jll = [0, 1].map((c) => {
    let s = Math.log(m.nb.prior[c]);
    for (let j = 0; j < 4; j++) {
      const v = m.nb.var[c][j];
      s += -0.5 * Math.log(2 * PI * v) - 0.5 * (q[j] - m.nb.theta[c][j]) ** 2 / v;
    }
    return s;
  });
  const mx = Math.max(jll[0], jll[1]);
  const e0 = Math.exp(jll[0] - mx), e1 = Math.exp(jll[1] - mx);
  const prob = e1 / (e0 + e1);
  return { id: 'NB', clase: jll[1] > jll[0] ? 1 : 0, prob, score: jll[1] - jll[0] };
}

/* ------------------------------------------------------------------ circuito cuántico */
/** Escalado angular de la tesis: regla de tres con el mínimo y el máximo de la muestra,
 *  llevada a [0, π] (RobustScaler + MinMaxScaler). Fuera del rango se recorta al borde. */
export function angulos(m: Modelos, x: Vector4): { a: Vector4; recortado: boolean[] } {
  const recortado: boolean[] = [];
  const a = x.map((v, i) => {
    const t = (v - m.muestra.min[i]) / (m.muestra.max[i] - m.muestra.min[i]);
    recortado.push(t < 0 || t > 1);
    return Math.min(Math.max(t, 0), 1) * PI;
  }) as Vector4;
  return { a, recortado };
}

const PARES: [number, number][] = [[0, 1], [1, 2], [2, 3]];

/** Fases de las 16 amplitudes del estado ZZFeatureMap(4, reps=1, linear)|0000⟩.
 *  Tras las compuertas H el circuito es diagonal: amplitud_b = e^{iθ_b}/4. */
export function fases(a: number[]): Float64Array {
  const th = new Float64Array(16);
  for (let b = 0; b < 16; b++) {
    let s = 0;
    for (let q = 0; q < 4; q++) if ((b >> q) & 1) s += 2 * a[q];
    for (const [i, j] of PARES) if (((b >> i) & 1) !== ((b >> j) & 1)) s += 2 * (PI - a[i]) * (PI - a[j]);
    th[b] = s;
  }
  return th;
}

/** Fidelidad |⟨ψ(a)|ψ(c)⟩|² entre dos estados dados por sus fases. */
export function fidelidad(t1: Float64Array, t2: Float64Array): number {
  let re = 0, im = 0;
  for (let b = 0; b < 16; b++) { const d = t2[b] - t1[b]; re += Math.cos(d); im += Math.sin(d); }
  return (re * re + im * im) / 256;
}

let cacheFases: Float64Array[] | null = null;
function fasesEntrenamiento(m: Modelos): Float64Array[] {
  if (!cacheFases || cacheFases.length !== m.cuantico.angulos_X.length) cacheFases = m.cuantico.angulos_X.map(fases);
  return cacheFases;
}

/** Estimación con un número finito de mediciones (como StatevectorSampler en la tesis):
 *  proporción de resultados |0000⟩ en `n` disparos ~ Binomial(n, F). */
function muestrear(F: number, n: number, rnd: () => number): number {
  let k = 0;
  for (let s = 0; s < n; s++) if (rnd() < F) k++;
  return k / n;
}

export function cuanticos(
  m: Modelos, x: Vector4, opciones: { mediciones?: number | null; rnd?: () => number } = {},
): { qsvm: ResultadoModelo; pegasos: ResultadoModelo; detalle: ResultadoCuantico } {
  const { a, recortado } = angulos(m, x);
  const tx = fases(a);
  const tr = fasesEntrenamiento(m);
  const n = opciones.mediciones ?? null;
  const rnd = opciones.rnd ?? Math.random;
  const K = new Float64Array(tr.length);
  for (let i = 0; i < tr.length; i++) {
    const F = fidelidad(tx, tr[i]);
    K[i] = n ? muestrear(F, n, rnd) : F;
  }
  // QSVM: SVC(kernel='precomputed', C=50)
  const qs = m.cuantico.qsvm;
  let raw = qs.b;
  qs.sv_idx.forEach((idx, i) => { raw += qs.dual[i] * K[idx]; });
  const qsvm: ResultadoModelo = { id: 'QSVM', clase: raw > 0 ? 1 : 0, prob: plattLibsvm(raw, qs.probA, qs.probB), score: raw };
  // Pegasos QSVC: suma de alfa · y · K sobre los índices con alfa > 0
  const pg = m.cuantico.pegasos;
  let val = 0;
  pg.idx.forEach((idx, i) => { val += pg.alpha[i] * pg.ymap[i] * K[idx]; });
  const clasePos = pg.clase_si_positivo as 0 | 1;
  const pegasos: ResultadoModelo = {
    id: 'Pegasos', clase: val > 0 ? clasePos : ((1 - clasePos) as 0 | 1), prob: null, score: pg.signo_anemia * val,
  };
  // registros más parecidos según el kernel
  const orden = Array.from(K.keys()).sort((i, j) => K[j] - K[i]).slice(0, 5);
  const similares: Similar[] = orden.map((i) => ({
    indice: i, fidelidad: K[i], clase: m.cuantico.y[i],
    valores: m.cuantico.angulos_X[i].map((ang, f) => m.muestra.min[f] + (ang / PI) * (m.muestra.max[f] - m.muestra.min[f])) as Vector4,
  }));
  return { qsvm, pegasos, detalle: { angulos: a, recortado, similares, mediciones: n } };
}

/* ------------------------------------------------------------------ todo junto */
export function clasificar(m: Modelos, x: Vector4, opciones: { mediciones?: number | null; rnd?: () => number } = {}) {
  const q = cuanticos(m, x, opciones);
  return {
    modelos: [knn(m, x), svm(m, x), lda(m, x), nb(m, x), q.qsvm, q.pegasos],
    cuantico: q.detalle,
  };
}

/* ------------------------------------------------------------------ ajuste por altitud (OMS 2024) */
/** Ajuste de hemoglobina por altitud de residencia, en g/dL, según la guía de la OMS (2024),
 *  Tabla 4: ajuste (g/L) = 0,0056384 × altitud + 0,0000003 × altitud²; se resta de la Hb observada.
 *  Por debajo de 500 m el ajuste es 0 (primera fila de la tabla). */
export function ajusteAltitud(altitud: number): number {
  if (!Number.isFinite(altitud) || altitud < 500) return 0;
  return (0.0056384 * altitud + 0.0000003 * altitud * altitud) / 10;
}

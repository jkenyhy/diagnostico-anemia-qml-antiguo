// Cifras tomadas de la versión final de la tesis (163 pp., Subsanacion2/Archivo Final).
import type { IdModelo } from '../lib/motor';

export const TESIS = {
  titulo: 'Análisis comparativo de modelos de aprendizaje automático clásicos y cuánticos para la clasificación de anemia',
  autor: 'Juan Kenyhy Hancco Quispe',
  asesor: 'M.Sc. Leonid Alemán Gonzales',
  universidad: 'Universidad Nacional del Altiplano',
  escuela: 'Escuela Profesional de Ingeniería Estadística e Informática',
  sustentacion: '25 de noviembre de 2026',
};

export type Paradigma = 'clasico' | 'cuantico';

export interface InfoModelo {
  id: IdModelo;
  sigla: string;
  nombre: string;
  paradigma: Paradigma;
  descripcion: string;
}

export const MODELOS: InfoModelo[] = [
  { id: 'KNN', sigla: 'KNN', nombre: 'K-Vecinos Más Cercanos', paradigma: 'clasico',
    descripcion: 'Compara el hemograma con los 15 registros más cercanos de la muestra y cuenta cuántos tienen anemia.' },
  { id: 'SVM', sigla: 'SVM', nombre: 'Máquina de Vectores de Soporte', paradigma: 'clasico',
    descripcion: 'Traza una frontera no lineal (kernel de base radial) entre ambas clases.' },
  { id: 'LDA', sigla: 'LDA', nombre: 'Análisis Discriminante Lineal', paradigma: 'clasico',
    descripcion: 'Separa las clases con una frontera lineal; fue el modelo más equilibrado del estudio.' },
  { id: 'NB', sigla: 'NB', nombre: 'Naive Bayes', paradigma: 'clasico',
    descripcion: 'Combina la probabilidad de cada variable por separado (Clasificador Bayesiano Ingenuo).' },
  { id: 'QSVM', sigla: 'QSVM', nombre: 'Máquina de Vectores de Soporte Cuántica', paradigma: 'cuantico',
    descripcion: 'SVM que mide la similitud entre hemogramas con un kernel de fidelidad de cuatro qubits.' },
  { id: 'Pegasos', sigla: 'Pegasos QSVC', nombre: 'Clasificador Cuántico Pegasos', paradigma: 'cuantico',
    descripcion: 'Usa el mismo kernel cuántico, optimizado por descenso de subgradiente. Da una puntuación, no una probabilidad.' },
];

type IC = [number, number, number]; // valor, límite inferior, límite superior

/** Tabla 10: métricas con IC 95 % sobre las 1 000 predicciones fuera de partición. */
export const TABLA10: Record<IdModelo, Record<'exactitud' | 'sensibilidad' | 'especificidad' | 'vpp' | 'vpn' | 'f1' | 'auc', IC>> = {
  KNN:     { exactitud: [0.931, 0.914, 0.945], sensibilidad: [0.912, 0.884, 0.934], especificidad: [0.950, 0.927, 0.966], vpp: [0.948, 0.924, 0.965], vpn: [0.915, 0.888, 0.936], f1: [0.930, 0.913, 0.946], auc: [0.981, 0.973, 0.990] },
  SVM:     { exactitud: [0.928, 0.910, 0.942], sensibilidad: [0.916, 0.888, 0.937], especificidad: [0.940, 0.916, 0.958], vpp: [0.939, 0.914, 0.957], vpn: [0.918, 0.891, 0.939], f1: [0.927, 0.910, 0.944], auc: [0.978, 0.969, 0.987] },
  LDA:     { exactitud: [0.919, 0.900, 0.934], sensibilidad: [0.920, 0.893, 0.941], especificidad: [0.918, 0.891, 0.939], vpp: [0.918, 0.891, 0.939], vpn: [0.920, 0.893, 0.941], f1: [0.919, 0.902, 0.937], auc: [0.981, 0.972, 0.989] },
  NB:      { exactitud: [0.918, 0.899, 0.933], sensibilidad: [0.908, 0.879, 0.930], especificidad: [0.928, 0.902, 0.948], vpp: [0.927, 0.900, 0.946], vpn: [0.910, 0.882, 0.932], f1: [0.917, 0.899, 0.935], auc: [0.978, 0.969, 0.987] },
  QSVM:    { exactitud: [0.876, 0.854, 0.895], sensibilidad: [0.860, 0.827, 0.888], especificidad: [0.892, 0.862, 0.916], vpp: [0.888, 0.857, 0.913], vpn: [0.864, 0.832, 0.891], f1: [0.874, 0.852, 0.896], auc: [0.945, 0.930, 0.960] },
  Pegasos: { exactitud: [0.894, 0.873, 0.912], sensibilidad: [0.896, 0.866, 0.920], especificidad: [0.892, 0.862, 0.916], vpp: [0.892, 0.862, 0.917], vpn: [0.896, 0.866, 0.919], f1: [0.894, 0.874, 0.914], auc: [0.954, 0.940, 0.967] },
};

/** Tabla 9: media ± DE sobre las cinco particiones. */
export const TABLA9: Record<IdModelo, Record<'exactitud' | 'precision' | 'sensibilidad' | 'f1' | 'auc', [number, number]>> = {
  KNN:     { exactitud: [0.931, 0.019], precision: [0.949, 0.031], sensibilidad: [0.912, 0.018], f1: [0.930, 0.018], auc: [0.982, 0.007] },
  SVM:     { exactitud: [0.928, 0.013], precision: [0.939, 0.030], sensibilidad: [0.916, 0.013], f1: [0.927, 0.012], auc: [0.977, 0.016] },
  LDA:     { exactitud: [0.919, 0.019], precision: [0.919, 0.032], sensibilidad: [0.920, 0.016], f1: [0.919, 0.019], auc: [0.981, 0.006] },
  NB:      { exactitud: [0.918, 0.016], precision: [0.927, 0.031], sensibilidad: [0.908, 0.018], f1: [0.917, 0.015], auc: [0.979, 0.008] },
  QSVM:    { exactitud: [0.876, 0.013], precision: [0.890, 0.037], sensibilidad: [0.860, 0.025], f1: [0.874, 0.010], auc: [0.947, 0.014] },
  Pegasos: { exactitud: [0.894, 0.019], precision: [0.895, 0.043], sensibilidad: [0.896, 0.021], f1: [0.895, 0.015], auc: [0.953, 0.013] },
};

/** Matrices de confusión consolidadas (Figuras 11–16 y 23): VN, FP, FN, VP. */
export const MATRICES: Record<IdModelo, [number, number, number, number]> = {
  KNN: [475, 25, 44, 456], SVM: [470, 30, 42, 458], LDA: [459, 41, 40, 460],
  NB: [464, 36, 46, 454], QSVM: [446, 54, 70, 430], Pegasos: [446, 54, 52, 448],
};

/** Tabla 7: información mutua (primeras posiciones). */
export const TABLA7 = [
  { v: 'HGB', nombre: 'Hemoglobina', mi: 0.5485, pct: 83.7, decision: 'Seleccionada' },
  { v: 'HCT', nombre: 'Hematocrito', mi: 0.4049, pct: 61.8, decision: 'Excluida por colinealidad con HGB (r = 0,952)' },
  { v: 'RBC', nombre: 'Recuento de eritrocitos', mi: 0.1721, pct: 26.3, decision: 'Seleccionada' },
  { v: 'MCH', nombre: 'Hemoglobina corpuscular media', mi: 0.1174, pct: 17.9, decision: 'Seleccionada' },
  { v: 'MCHC', nombre: 'Concentración de hemoglobina corpuscular media', mi: 0.1147, pct: 17.5, decision: 'Seleccionada' },
  { v: 'RDW', nombre: 'Amplitud de distribución eritrocitaria', mi: 0.1125, pct: 17.2, decision: 'No seleccionada' },
  { v: 'MCV', nombre: 'Volumen corpuscular medio', mi: 0.1004, pct: 15.3, decision: 'Excluida por colinealidad con MCH (r = 0,887)' },
];

/** Tabla 12: McNemar (cuántico frente a clásico). */
export const MCNEMAR = [
  { par: 'QSVM vs. KNN', q: 20, c: 75, chi2: 30.695, p: '< 0,001' },
  { par: 'QSVM vs. SVM', q: 18, c: 70, chi2: 29.557, p: '< 0,001' },
  { par: 'QSVM vs. LDA', q: 30, c: 73, chi2: 17.951, p: '< 0,001' },
  { par: 'QSVM vs. Naive Bayes', q: 32, c: 74, chi2: 16.642, p: '< 0,001' },
  { par: 'Pegasos QSVC vs. KNN', q: 13, c: 50, chi2: 20.571, p: '< 0,001' },
  { par: 'Pegasos QSVC vs. SVM', q: 13, c: 47, chi2: 18.150, p: '< 0,001' },
  { par: 'Pegasos QSVC vs. LDA', q: 23, c: 48, chi2: 8.113, p: '0,009' },
  { par: 'Pegasos QSVC vs. Naive Bayes', q: 24, c: 48, chi2: 7.347, p: '0,009' },
];

/** Tabla 13: DeLong. */
export const DELONG = [
  { par: 'QSVM vs. KNN', dif: -0.036, ic: [-0.047, -0.026], z: -6.708 },
  { par: 'QSVM vs. SVM', dif: -0.033, ic: [-0.043, -0.023], z: -6.571 },
  { par: 'QSVM vs. LDA', dif: -0.036, ic: [-0.046, -0.025], z: -6.553 },
  { par: 'QSVM vs. Naive Bayes', dif: -0.033, ic: [-0.044, -0.022], z: -5.903 },
  { par: 'Pegasos QSVC vs. KNN', dif: -0.028, ic: [-0.038, -0.018], z: -5.396 },
  { par: 'Pegasos QSVC vs. SVM', dif: -0.024, ic: [-0.034, -0.015], z: -5.236 },
  { par: 'Pegasos QSVC vs. LDA', dif: -0.027, ic: [-0.037, -0.017], z: -5.339 },
  { par: 'Pegasos QSVC vs. Naive Bayes', dif: -0.024, ic: [-0.034, -0.014], z: -4.812 },
];

/** Puntos de corte de hemoglobina (OMS, 2024, Tabla 2), en g/dL. */
export const CORTES_OMS = [
  { id: 'ninos-6-23', etiqueta: 'Niña o niño de 6 a 23 meses', corte: 10.5 },
  { id: 'ninos-24-59', etiqueta: 'Niña o niño de 24 a 59 meses', corte: 11.0 },
  { id: 'ninos-5-11', etiqueta: 'Niña o niño de 5 a 11 años', corte: 11.5 },
  { id: 'ninos-12-14', etiqueta: 'Adolescente de 12 a 14 años', corte: 12.0 },
  { id: 'mujer', etiqueta: 'Mujer de 15 a 65 años, no gestante', corte: 12.0 },
  { id: 'hombre', etiqueta: 'Hombre de 15 a 65 años', corte: 13.0 },
  { id: 'gest-1', etiqueta: 'Gestante, primer trimestre', corte: 11.0 },
  { id: 'gest-2', etiqueta: 'Gestante, segundo trimestre', corte: 10.5 },
  { id: 'gest-3', etiqueta: 'Gestante, tercer trimestre', corte: 11.0 },
] as const;

/** Formato con coma decimal, como en la tesis. */
export const fmt = (v: number, d = 3) => v.toFixed(d).replace('.', ',').replace('-', '−');

"""
Exporta los seis modelos de la tesis a JSON para ejecutarlos en el navegador.

Reproduce, sin modificar los notebooks, la construcción de la muestra de
Modelos_Cuanticos_jk.ipynb / Modelos_Clasicos.ipynb (semilla 42):
  - 4 variables (HGB, RBC, MCH, MCHC), sin duplicados, vallas de Tukey (k = 1,5) por clase,
    500 + 500 registros por sorteo con semilla fija.
  - Clásicos: mismas rejillas y misma búsqueda interna de 3 particiones; el modelo final se
    ajusta con los 1 000 registros (en la tesis se usó para estimar el desempeño por CV).
  - Cuánticos: el kernel de fidelidad K_full.npy calculado en la tesis (no se recalcula);
    QSVM C = 50 y Pegasos QSVC C = 100, 1 000 iteraciones, semilla 42, ajustados con los 1 000.

Uso:  python scripts/exportar_modelos.py   (desde la carpeta pagina-web)
"""
import json
import pathlib
from itertools import product

import numpy as np
import pandas as pd
from sklearn.discriminant_analysis import LinearDiscriminantAnalysis
from sklearn.metrics import accuracy_score
from sklearn.model_selection import StratifiedKFold
from sklearn.naive_bayes import GaussianNB
from sklearn.neighbors import KNeighborsClassifier
from sklearn.preprocessing import RobustScaler, StandardScaler
from sklearn.svm import SVC

RAIZ = pathlib.Path(__file__).resolve().parents[2]          # C:\JK\Subsanacion_Tesis
WEB = pathlib.Path(__file__).resolve().parents[1]           # pagina-web
CSV = RAIZ / 'SKILICARSLAN_Anemia_DataSet.csv'
K_PATH = RAIZ / 'models' / 'quantum_4var_1000' / 'K_full.npy'
SALIDA = WEB / 'src' / 'data' / 'modelos.json'
PRUEBAS = WEB / 'scripts' / 'vectores_prueba.json'

RANDOM_STATE = 42
FEATURES = ['HGB', 'RBC', 'MCH', 'MCHC']

# ---------------------------------------------------------------- muestra (idéntica al notebook)
df = pd.read_csv(CSV)
df['Anemia_Binary'] = (df['All_Class'] > 0).astype(int)


def remove_outliers_iqr(g, cols, k=1.5):
    mask = pd.Series(True, index=g.index)
    for c in cols:
        q1, q3 = g[c].quantile(0.25), g[c].quantile(0.75); iqr = q3 - q1
        mask &= g[c].between(q1 - k * iqr, q3 + k * iqr)
    return g[mask]


data = df[FEATURES + ['Anemia_Binary']].drop_duplicates().reset_index(drop=True)
data = (data.groupby('Anemia_Binary', group_keys=False)[FEATURES + ['Anemia_Binary']]
            .apply(lambda g: remove_outliers_iqr(g, FEATURES)).reset_index(drop=True))
dataset = (pd.concat([data[data.Anemia_Binary == c].sample(500, random_state=RANDOM_STATE) for c in [0, 1]])
             .sample(frac=1, random_state=RANDOM_STATE).reset_index(drop=True))
X = dataset[FEATURES].values.astype(float)
y = dataset['Anemia_Binary'].values.astype(int)
assert X.shape == (1000, 4) and (y == 1).sum() == 500
print('Muestra reconstruida: 1000 registros (500 + 500)')

# ---------------------------------------------------------------- kernel cuántico
PI = np.pi
xmin, xmax = X.min(0), X.max(0)
# RobustScaler seguido de MinMaxScaler(0, π) equivale a una regla de tres con el mín. y máx. de la muestra
ang = (X - xmin) / (xmax - xmin) * PI
PARES = [(0, 1), (1, 2), (2, 3)]            # entrelazamiento lineal
BITS = np.array([[(b >> q) & 1 for q in range(4)] for b in range(16)])


def fases(a):
    """Fase de cada amplitud del ZZFeatureMap(4, reps=1, linear) tras H⊗4: el circuito es diagonal."""
    th = 2 * (BITS * a).sum(1).astype(float)
    for i, j in PARES:
        th += 2 * (PI - a[i]) * (PI - a[j]) * (BITS[:, i] ^ BITS[:, j])
    return th


def estado(a):
    return np.exp(1j * fases(a)) / 4.0


S = np.array([estado(a) for a in ang])
K_exacto = np.abs(S.conj() @ S.T) ** 2

# verificación con Qiskit (vector de estado exacto) en 5 registros
from qiskit.circuit.library import ZZFeatureMap
from qiskit.quantum_info import Statevector

fm = ZZFeatureMap(feature_dimension=4, reps=1, entanglement='linear')
for k in range(5):
    sv = Statevector(fm.assign_parameters(ang[k])).data
    assert abs(abs(np.vdot(sv, S[k])) - 1) < 1e-9, 'el estado no coincide con Qiskit'
print('Estados del ZZFeatureMap verificados contra Qiskit')

K_full = np.load(K_PATH)
dif = np.abs(K_full - K_exacto)[np.triu_indices(1000, 1)]
print(f'K_full (tesis, 1 024 mediciones) frente a fidelidad exacta: '
      f'dif. media {dif.mean():.4f}, p99 {np.quantile(dif, .99):.4f}, máx. {dif.max():.4f}')
assert dif.mean() < 0.02, 'K_full no corresponde a este circuito'

# ---------------------------------------------------------------- clásicos: búsqueda + ajuste final
GRID_KNN = {'n_neighbors': [3, 5, 7, 9, 11, 15, 21, 25], 'weights': ['uniform', 'distance'], 'p': [1, 2]}
GRID_SVM = {'kernel': ['rbf'], 'C': [0.1, 0.5, 1, 2, 5, 10, 50, 100], 'gamma': ['scale', 'auto', 0.1, 0.5, 1.0],
            'class_weight': [None, 'balanced']}
GRID_NB = {'var_smoothing': [1e-9, 1e-8, 1e-6, 1e-4, 1e-2, 1e-1, 0.5]}
LDA_CANDS = [('svd', None)] + [('lsqr', s) for s in [None, 'auto', 0.1, 0.3, 0.5, 0.7, 0.9, 1.0]]


def scaler_of(kind):
    return RobustScaler() if kind == 'robust' else StandardScaler()


def grid_dicts(g):
    return [dict(zip(g, v)) for v in product(*g.values())]


def mejor(factory, candidatos, kind):
    inner = StratifiedKFold(n_splits=3, shuffle=True, random_state=RANDOM_STATE); best = None
    for combo in candidatos:
        acc = []
        for it, iv in inner.split(X, y):
            sc = scaler_of(kind).fit(X[it]); clf = factory(combo).fit(sc.transform(X[it]), y[it])
            acc.append(accuracy_score(y[iv], clf.predict(sc.transform(X[iv]))))
        key = round(float(np.mean(acc)), 4)
        if best is None or key > best[0]: best = (key, combo)
    return best[1]


fac_knn = lambda c: KNeighborsClassifier(**c)
fac_svm = lambda c: SVC(probability=True, random_state=RANDOM_STATE, **c)
fac_nb = lambda c: GaussianNB(**c)
fac_lda = lambda c: LinearDiscriminantAnalysis(solver=c[0], shrinkage=c[1])

hp = {
    'KNN': mejor(fac_knn, grid_dicts(GRID_KNN), 'robust'),
    'SVM': mejor(fac_svm, grid_dicts(GRID_SVM), 'robust'),
    'NB': mejor(fac_nb, grid_dicts(GRID_NB), 'standard'),
    'LDA': mejor(fac_lda, LDA_CANDS, 'standard'),
}
print('Hiperparámetros elegidos:', hp)

rob = RobustScaler().fit(X); std = StandardScaler().fit(X)
Xr, Xs = rob.transform(X), std.transform(X)
knn = fac_knn(hp['KNN']).fit(Xr, y)
svm = fac_svm(hp['SVM']).fit(Xr, y)
nb = fac_nb(hp['NB']).fit(Xs, y)
lda = fac_lda(hp['LDA']).fit(Xs, y)
gamma_svm = svm._gamma

# ---------------------------------------------------------------- cuánticos: ajuste final sobre K_full
from qiskit_machine_learning.algorithms import PegasosQSVC

qsvm = SVC(kernel='precomputed', C=50, probability=True, random_state=RANDOM_STATE).fit(K_full, y)
peg = PegasosQSVC(C=100.0, num_steps=1000, precomputed=True, seed=RANDOM_STATE); peg.fit(K_full, y)
s_tr = peg.decision_function(K_full)
peg_sign = 1.0 if s_tr[y == 1].mean() >= s_tr[y == 0].mean() else -1.0
peg_idx = np.array(list(peg._alphas.keys()), dtype=int)
peg_alpha = np.array(list(peg._alphas.values()), dtype=float)
peg_ymap = np.array([peg._label_map[v] for v in y[peg_idx]], dtype=float)
peg_pos = int(peg._label_pos)       # clase cuando la decisión es > 0
print(f'QSVM: {len(qsvm.support_)} vectores de soporte | Pegasos: {len(peg_idx)} índices con alfa > 0, '
      f'signo de calibración {peg_sign:+.0f}, clase si decisión > 0 = {peg_pos}')

# concordancia de los cuánticos al usar la fidelidad exacta (navegador) en vez de K_full (1 024 mediciones)
conc_q = (qsvm.predict(K_exacto) == qsvm.predict(K_full)).mean()
conc_p = (peg.predict(K_exacto) == peg.predict(K_full)).mean()
print(f'Concordancia K_exacto vs K_full en los 1 000 registros: QSVM {conc_q:.3f}, Pegasos {conc_p:.3f}')

# ---------------------------------------------------------------- JSON para el navegador
r = lambda a, d=10: np.round(np.asarray(a, dtype=float), d).tolist()
sv_idx = qsvm.support_.astype(int)
modelos = {
    'version': 1,
    'features': FEATURES,
    'muestra': {
        'n': 1000,
        'min': r(xmin, 4), 'max': r(xmax, 4),
        'media_sin_anemia': r(X[y == 0].mean(0), 3), 'media_con_anemia': r(X[y == 1].mean(0), 3),
        'de_sin_anemia': r(X[y == 0].std(0, ddof=1), 3), 'de_con_anemia': r(X[y == 1].std(0, ddof=1), 3),
    },
    'escaladores': {
        'robust': {'center': r(rob.center_), 'scale': r(rob.scale_)},
        'standard': {'mean': r(std.mean_), 'scale': r(std.scale_)},
    },
    'knn': {'k': int(hp['KNN']['n_neighbors']), 'weights': hp['KNN']['weights'], 'p': int(hp['KNN']['p']),
            'X': r(Xr, 8), 'y': y.tolist()},
    'svm': {'C': hp['SVM']['C'], 'gamma_param': str(hp['SVM']['gamma']), 'gamma': float(gamma_svm),
            'class_weight': str(hp['SVM']['class_weight']),
            'sv': r(svm.support_vectors_, 8), 'dual': r(svm.dual_coef_[0]),
            'b': float(svm.intercept_[0]), 'probA': float(svm.probA_[0]), 'probB': float(svm.probB_[0])},
    'lda': {'solver': hp['LDA'][0], 'shrinkage': str(hp['LDA'][1]),
            'coef': r(lda.coef_[0]), 'b': float(lda.intercept_[0])},
    'nb': {'var_smoothing': hp['NB']['var_smoothing'], 'theta': r(nb.theta_), 'var': r(nb.var_),
           'prior': r(nb.class_prior_)},
    'cuantico': {
        'feature_map': 'ZZFeatureMap(feature_dimension=4, reps=1, entanglement="linear")',
        'angulos_X': r(ang, 8), 'y': y.tolist(),
        'qsvm': {'C': 50, 'sv_idx': sv_idx.tolist(), 'dual': r(qsvm.dual_coef_[0]),
                 'b': float(qsvm.intercept_[0]), 'probA': float(qsvm.probA_[0]), 'probB': float(qsvm.probB_[0])},
        'pegasos': {'C': 100, 'num_steps': 1000, 'idx': peg_idx.tolist(), 'alpha': peg_alpha.tolist(),
                    'ymap': peg_ymap.tolist(), 'clase_si_positivo': peg_pos, 'signo_anemia': peg_sign},
        'dif_kernel_media': round(float(dif.mean()), 4),
        'concordancia_exacto_vs_tesis': {'QSVM': round(float(conc_q), 3), 'Pegasos': round(float(conc_p), 3)},
    },
}
SALIDA.parent.mkdir(parents=True, exist_ok=True)
SALIDA.write_text(json.dumps(modelos, separators=(',', ':')), encoding='utf-8')
print(f'Escrito {SALIDA} ({SALIDA.stat().st_size / 1024:.0f} KB)')

# ---------------------------------------------------------------- vectores de prueba (paridad JS)
rng = np.random.default_rng(7)
T = np.vstack([
    rng.uniform(xmin, xmax, size=(250, 4)),                    # dentro del rango de la muestra
    X[rng.choice(1000, 50, replace=False)] + rng.normal(0, 0.05, (50, 4)),  # cerca de registros reales
])
T = np.round(T, 3)
angT = np.clip((T - xmin) / (xmax - xmin), 0, 1) * PI
KT = np.abs(np.array([estado(a) for a in angT]).conj() @ S.T) ** 2
casos = []
for i, t in enumerate(T):
    tr_, ts_ = rob.transform(t[None]), std.transform(t[None])
    casos.append({
        'x': t.tolist(),
        'KNN': [int(knn.predict(tr_)[0]), float(knn.predict_proba(tr_)[0, 1])],
        'SVM': [int(svm.predict(tr_)[0]), float(svm.predict_proba(tr_)[0, 1])],
        'LDA': [int(lda.predict(ts_)[0]), float(lda.predict_proba(ts_)[0, 1])],
        'NB': [int(nb.predict(ts_)[0]), float(nb.predict_proba(ts_)[0, 1])],
        'QSVM': [int(qsvm.predict(KT[i:i + 1])[0]), float(qsvm.predict_proba(KT[i:i + 1])[0, 1])],
        'Pegasos': [int(peg.predict(KT[i:i + 1])[0]), float(peg_sign * peg.decision_function(KT[i:i + 1])[0])],
    })
PRUEBAS.write_text(json.dumps(casos), encoding='utf-8')
print(f'Escritos {len(casos)} vectores de prueba en {PRUEBAS.name}')

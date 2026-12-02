// Comprueba que src/lib/motor.ts reproduce las predicciones de scikit-learn / Qiskit
// sobre los vectores generados por exportar_modelos.py.  Uso: node scripts/paridad.mjs
import { readFileSync } from 'node:fs';
import { clasificar } from '../src/lib/motor.ts';

const m = JSON.parse(readFileSync(new URL('../src/data/modelos.json', import.meta.url), 'utf8'));
const casos = JSON.parse(readFileSync(new URL('./vectores_prueba.json', import.meta.url), 'utf8'));

const stats = {};
for (const c of casos) {
  const r = clasificar(m, c.x);
  for (const res of r.modelos) {
    const [claseEsp, valEsp] = c[res.id];
    const val = res.prob ?? res.score;
    const s = (stats[res.id] ??= { n: 0, difClase: 0, maxDif: 0 });
    s.n++;
    if (res.clase !== claseEsp) s.difClase++;
    s.maxDif = Math.max(s.maxDif, Math.abs(val - valEsp));
  }
}
let ok = true;
for (const [id, s] of Object.entries(stats)) {
  const pasa = s.difClase === 0 && s.maxDif < 1e-6;
  ok &&= pasa;
  console.log(`${pasa ? 'OK   ' : 'FALLA'} ${id.padEnd(8)} casos ${s.n}  clases distintas ${s.difClase}  máx |dif| ${s.maxDif.toExponential(2)}`);
}
process.exit(ok ? 0 : 1);

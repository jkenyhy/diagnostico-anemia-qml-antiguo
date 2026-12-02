import { useState } from 'react';
import { MODELOS, TABLA10, fmt } from '../data/tesis';
import { IcGrafico, IcTabla } from './Iconos';
import './diagnostico.css';

const METRICAS = [
  { k: 'exactitud', n: 'Exactitud' },
  { k: 'sensibilidad', n: 'Sensibilidad' },
  { k: 'especificidad', n: 'Especificidad' },
  { k: 'auc', n: 'AUC' },
] as const;
const TODAS = [...METRICAS.slice(0, 3), { k: 'vpp', n: 'VPP (precisión)' }, { k: 'vpn', n: 'VPN' }, { k: 'f1', n: 'Puntuación F1' }, METRICAS[3]] as const;

const W = 360, FILA = 30, M = { l: 104, r: 52, t: 8, b: 30 };
const X0 = 0.8, X1 = 1.0;
const sx = (v: number) => M.l + ((v - X0) / (X1 - X0)) * (W - M.l - M.r);

export default function MetricasIC() {
  const [tabla, setTabla] = useState(false);
  const [foco, setFoco] = useState<string | null>(null);
  const H = M.t + MODELOS.length * FILA + M.b;

  return (
    <div className="card viz">
      <div className="viz-head">
        <div>
          <h3 className="viz-title">Desempeño de los seis modelos con intervalo de confianza al 95 %</h3>
          <p className="viz-sub">Punto: valor sobre las 1 000 predicciones fuera de partición. Línea: intervalo de confianza al 95 %. El eje empieza en 0,80, el criterio de desempeño aceptable de la tesis.</p>
        </div>
      </div>
      <ul className="legend" aria-label="Leyenda">
        <li><span className="dot clasico" aria-hidden="true" />Modelos clásicos</li>
        <li><span className="dot cuantico" aria-hidden="true" />Modelos cuánticos</li>
      </ul>

      {!tabla ? (
        <div className="multiples">
          {METRICAS.map((m) => (
            <figure key={m.k} className="panel">
              <figcaption>{m.n}</figcaption>
              <div className="plot">
                <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-label={`${m.n} de los seis modelos con intervalo de confianza al 95 %`}>
                  {[0.8, 0.85, 0.9, 0.95, 1].map((t) => (
                    <g key={t}>
                      <line x1={sx(t)} x2={sx(t)} y1={M.t} y2={H - M.b} stroke="var(--line)" strokeWidth={1} />
                      <text x={sx(t)} y={H - M.b + 18} textAnchor="middle" className="tick">{fmt(t, 2)}</text>
                    </g>
                  ))}
                  {MODELOS.map((mod, i) => {
                    const [v, lo, hi] = TABLA10[mod.id][m.k];
                    const y = M.t + i * FILA + FILA / 2;
                    const color = mod.paradigma === 'clasico' ? 'var(--clasico)' : 'var(--cuantico)';
                    const id = `${m.k}-${mod.id}`;
                    return (
                      <g key={mod.id} tabIndex={0} role="img" className="fila-ic"
                        aria-label={`${mod.sigla}: ${m.n} ${fmt(v)}, IC 95 % de ${fmt(lo)} a ${fmt(hi)}`}
                        onPointerEnter={() => setFoco(id)} onPointerLeave={() => setFoco(null)}
                        onFocus={() => setFoco(id)} onBlur={() => setFoco(null)}>
                        <rect x={0} y={y - FILA / 2} width={W} height={FILA} fill={foco === id ? 'var(--surface-2)' : 'transparent'} />
                        <text x={M.l - 10} y={y + 4} textAnchor="end" className="lbl-mod">{mod.sigla}</text>
                        <line x1={sx(lo)} x2={sx(hi)} y1={y} y2={y} stroke={color} strokeWidth={2} strokeLinecap="round" />
                        <circle cx={sx(v)} cy={y} r={5} fill={color} stroke="var(--surface)" strokeWidth={2} />
                        <text x={W - M.r + 8} y={y + 4} className="lbl-val">{fmt(v)}</text>
                        {foco === id && (
                          <text x={sx(v)} y={y - 9} textAnchor="middle" className="lbl-ic">{fmt(lo)} – {fmt(hi)}</text>
                        )}
                      </g>
                    );
                  })}
                </svg>
              </div>
            </figure>
          ))}
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <caption>Tabla 10 de la tesis: métricas con intervalos de confianza al 95 %</caption>
            <thead><tr><th>Métrica</th>{MODELOS.map((m) => <th key={m.id} className="n">{m.sigla}</th>)}</tr></thead>
            <tbody>
              {TODAS.map((m) => (
                <tr key={m.k}>
                  <td>{m.n}</td>
                  {MODELOS.map((mod) => {
                    const [v, lo, hi] = TABLA10[mod.id][m.k];
                    return <td key={mod.id} className="n">{fmt(v)}<br /><small>{fmt(lo)}–{fmt(hi)}</small></td>;
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button type="button" className="link-btn" onClick={() => setTabla(!tabla)}>
        {tabla ? <><IcGrafico size={16} /> Ver como gráfico</> : <><IcTabla size={16} /> Ver como tabla (incluye VPP, VPN y F1)</>}
      </button>
      <p className="nota">Fuente: Tabla 10 de la tesis. Intervalos de Wilson (proporciones), método delta (F1) y Hanley y McNeil (AUC).</p>
    </div>
  );
}

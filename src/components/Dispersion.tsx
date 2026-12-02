import { useMemo, useRef, useState } from 'react';
import { IcGrafico, IcTabla } from './Iconos';
import { fmt } from '../data/tesis';

export interface Punto { v: [number, number, number, number]; y: number; i: number }

interface Props {
  puntos: Punto[];
  /** Valores que usan los modelos (HGB ya ajustada si corresponde). */
  paciente: [number, number, number, number];
  /** HGB medida antes del ajuste por altitud (solo si hubo ajuste). */
  hgbMedida: number | null;
  medias: { sin: number[]; con: number[]; deSin: number[]; deCon: number[] };
}

const VARS = [
  { i: 1, sigla: 'RBC', nombre: 'Recuento de eritrocitos', unidad: '× 10⁶/µL', d: 2 },
  { i: 2, sigla: 'MCH', nombre: 'Hemoglobina corpuscular media', unidad: 'pg', d: 1 },
  { i: 3, sigla: 'MCHC', nombre: 'Concentración de HGB corpuscular media', unidad: 'g/dL', d: 1 },
];
const W = 640, H = 400, M = { l: 54, r: 16, t: 14, b: 46 };

function ticks(lo: number, hi: number, n = 6) {
  const paso = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10].find((s) => (hi - lo) / s <= n) ?? 10;
  const out: number[] = [];
  for (let v = Math.ceil(lo / paso) * paso; v <= hi + 1e-9; v += paso) out.push(+v.toFixed(4));
  return out;
}

export default function Dispersion({ puntos, paciente, hgbMedida, medias }: Props) {
  const [eje, setEje] = useState(1);
  const [tabla, setTabla] = useState(false);
  const [hover, setHover] = useState<{ p: Punto; x: number; y: number } | null>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const v = VARS.find((x) => x.i === eje)!;

  const esc = useMemo(() => {
    const xs = puntos.map((p) => p.v[0]).concat([paciente[0], hgbMedida ?? paciente[0]]);
    const ys = puntos.map((p) => p.v[eje]).concat([paciente[eje]]);
    const pad = (a: number[], f: number) => { const lo = Math.min(...a), hi = Math.max(...a); const d = (hi - lo) * f; return [lo - d, hi + d]; };
    const [x0, x1] = pad(xs, 0.04), [y0, y1] = pad(ys, 0.06);
    const sx = (x: number) => M.l + ((x - x0) / (x1 - x0)) * (W - M.l - M.r);
    const sy = (y: number) => H - M.b - ((y - y0) / (y1 - y0)) * (H - M.t - M.b);
    return { x0, x1, y0, y1, sx, sy };
  }, [puntos, paciente, hgbMedida, eje]);

  const onMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const svg = svgRef.current; if (!svg) return;
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) / r.width) * W, py = ((e.clientY - r.top) / r.height) * H;
    let best: Punto | null = null, bd = 24 * 24 * (W / r.width) ** 2;
    for (const p of puntos) {
      const dx = esc.sx(p.v[0]) - px, dy = esc.sy(p.v[eje]) - py, d = dx * dx + dy * dy;
      if (d < bd) { bd = d; best = p; }
    }
    setHover(best ? { p: best, x: (esc.sx(best.v[0]) / W) * 100, y: (esc.sy(best.v[eje]) / H) * 100 } : null);
  };

  const px = esc.sx(paciente[0]), py = esc.sy(paciente[eje]);
  const titulo = `HGB frente a ${v.sigla} en los 1 000 registros de la muestra, con el hemograma ingresado`;

  return (
    <div className="viz">
      <div className="viz-head">
        <div>
          <h4 className="viz-title">¿Dónde se ubica el hemograma dentro de la muestra?</h4>
          <p className="viz-sub">Hemoglobina (eje horizontal) frente a otra variable. Cada punto es uno de los 1 000 registros con los que se ajustaron los modelos.</p>
        </div>
        <div className="seg" role="group" aria-label="Variable del eje vertical">
          {VARS.map((x) => (
            <button key={x.i} type="button" className="seg-btn" aria-pressed={eje === x.i} onClick={() => setEje(x.i)}>{x.sigla}</button>
          ))}
        </div>
      </div>

      <ul className="legend" aria-label="Leyenda">
        <li><svg width="14" height="14" aria-hidden="true"><circle cx="7" cy="7" r="5" fill="var(--sin-anemia)" /></svg>Sin anemia (500)</li>
        <li><svg width="14" height="14" aria-hidden="true"><rect x="2" y="2" width="10" height="10" fill="var(--con-anemia)" /></svg>Con anemia (500)</li>
        <li><svg width="18" height="18" aria-hidden="true"><circle cx="9" cy="9" r="6.5" fill="var(--paciente)" stroke="var(--surface)" strokeWidth="2" /></svg>Hemograma ingresado</li>
        {hgbMedida !== null && <li><svg width="18" height="18" aria-hidden="true"><circle cx="9" cy="9" r="6" fill="none" stroke="var(--paciente)" strokeWidth="2" /></svg>HGB medida (antes del ajuste)</li>}
      </ul>

      {!tabla ? (
        <div className="plot">
          <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} role="img" aria-label={titulo}
            onPointerMove={onMove} onPointerLeave={() => setHover(null)}>
            <rect x={M.l} y={M.t} width={W - M.l - M.r} height={H - M.t - M.b} fill="var(--surface)" />
            {ticks(esc.x0, esc.x1).map((t) => (
              <g key={'x' + t}>
                <line x1={esc.sx(t)} x2={esc.sx(t)} y1={M.t} y2={H - M.b} stroke="var(--line)" strokeWidth={1} />
                <text x={esc.sx(t)} y={H - M.b + 18} textAnchor="middle" className="tick">{fmt(t, Number.isInteger(t) ? 0 : 1)}</text>
              </g>
            ))}
            {ticks(esc.y0, esc.y1).map((t) => (
              <g key={'y' + t}>
                <line x1={M.l} x2={W - M.r} y1={esc.sy(t)} y2={esc.sy(t)} stroke="var(--line)" strokeWidth={1} />
                <text x={M.l - 8} y={esc.sy(t) + 4} textAnchor="end" className="tick">{fmt(t, Number.isInteger(t) ? 0 : (v.d === 2 ? 1 : 0))}</text>
              </g>
            ))}
            <line x1={M.l} x2={W - M.r} y1={H - M.b} y2={H - M.b} stroke="var(--axis)" strokeWidth={1} />
            {12 > esc.x0 && 12 < esc.x1 && (
              <g>
                <line x1={esc.sx(12)} x2={esc.sx(12)} y1={M.t} y2={H - M.b} stroke="var(--muted)" strokeWidth={1} opacity={0.7} />
                <text x={esc.sx(12) + 4} y={M.t + 12} className="tick">12 g/dL</text>
              </g>
            )}
            <g opacity={0.55}>
              {puntos.map((p) => p.y === 0
                ? <circle key={p.i} cx={esc.sx(p.v[0])} cy={esc.sy(p.v[eje])} r={3.2} fill="var(--sin-anemia)" />
                : <rect key={p.i} x={esc.sx(p.v[0]) - 3} y={esc.sy(p.v[eje]) - 3} width={6} height={6} fill="var(--con-anemia)" />)}
            </g>
            {hover && (
              <circle cx={esc.sx(hover.p.v[0])} cy={esc.sy(hover.p.v[eje])} r={6} fill="none" stroke="var(--ink)" strokeWidth={2} />
            )}
            {hgbMedida !== null && (
              <g>
                <line x1={esc.sx(hgbMedida)} x2={px} y1={py} y2={py} stroke="var(--paciente)" strokeWidth={2} />
                <circle cx={esc.sx(hgbMedida)} cy={py} r={6} fill="var(--surface)" stroke="var(--paciente)" strokeWidth={2} />
              </g>
            )}
            <circle cx={px} cy={py} r={8} fill="var(--paciente)" stroke="var(--surface)" strokeWidth={2.5} />
            <text x={px + (px > W - 140 ? -14 : 14)} y={py - 12} textAnchor={px > W - 140 ? 'end' : 'start'} className="lbl-pac">Hemograma ingresado</text>
            <text x={(M.l + W - M.r) / 2} y={H - 6} textAnchor="middle" className="ax-title">Hemoglobina, HGB (g/dL)</text>
            <text transform={`translate(14 ${(M.t + H - M.b) / 2}) rotate(-90)`} textAnchor="middle" className="ax-title">{v.sigla} ({v.unidad})</text>
          </svg>
          {hover && (
            <div className="tip" style={{ left: `${hover.x}%`, top: `${hover.y}%` }} role="status">
              <strong>{hover.p.y === 1 ? 'Con anemia' : 'Sin anemia'}</strong>
              <span>HGB {fmt(hover.p.v[0], 2)} · RBC {fmt(hover.p.v[1], 2)}</span>
              <span>MCH {fmt(hover.p.v[2], 1)} · MCHC {fmt(hover.p.v[3], 1)}</span>
            </div>
          )}
        </div>
      ) : (
        <div className="table-wrap">
          <table>
            <caption>Hemograma ingresado frente a la media ± DE de cada clase en la muestra</caption>
            <thead><tr><th>Variable</th><th className="n">Ingresado</th><th className="n">Sin anemia</th><th className="n">Con anemia</th></tr></thead>
            <tbody>
              {['HGB', 'RBC', 'MCH', 'MCHC'].map((s, i) => (
                <tr key={s}>
                  <td>{s}{i === 0 && hgbMedida !== null ? ' (ajustada)' : ''}</td>
                  <td className="n">{fmt(paciente[i], 2)}</td>
                  <td className="n">{fmt(medias.sin[i], 2)} ± {fmt(medias.deSin[i], 2)}</td>
                  <td className="n">{fmt(medias.con[i], 2)} ± {fmt(medias.deCon[i], 2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <button type="button" className="link-btn" onClick={() => setTabla(!tabla)}>
        {tabla ? <><IcGrafico size={16} /> Ver como gráfico</> : <><IcTabla size={16} /> Ver como tabla</>}
      </button>
    </div>
  );
}

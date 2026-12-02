import { useMemo, useRef, useState } from 'react';
import datos from '../data/modelos.json';
import { ajusteAltitud, clasificar, type Modelos, type ResultadoModelo, type Vector4 } from '../lib/motor';
import { CORTES_OMS, MODELOS, TABLA10, fmt } from '../data/tesis';
import Dispersion, { type Punto } from './Dispersion';
import { IcAlerta, IcAtomo, IcCheck, IcInfo, IcMontana, IcNeutro } from './Iconos';
import './diagnostico.css';

const M = datos as unknown as Modelos;
const PI = Math.PI;

const CAMPOS = [
  { id: 'HGB', nombre: 'Hemoglobina', unidad: 'g/dL', lim: [3, 25], d: 2 },
  { id: 'RBC', nombre: 'Recuento de eritrocitos', unidad: '× 10⁶/µL', lim: [1, 9], d: 2 },
  { id: 'MCH', nombre: 'Hemoglobina corpuscular media', unidad: 'pg', lim: [10, 50], d: 1 },
  { id: 'MCHC', nombre: 'Concentración de hemoglobina corpuscular media', unidad: 'g/dL', lim: [20, 45], d: 1 },
] as const;

type Valores = Record<(typeof CAMPOS)[number]['id'] | 'ALT', string>;
const VACIO: Valores = { HGB: '', RBC: '', MCH: '', MCHC: '', ALT: '0' };
const r2 = (v: number, d: number) => v.toFixed(d).replace('.', ',');
const entero = (v: number) => Math.round(v).toString().replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
// Medias de cada clase en la muestra y un registro real de la muestra (n.º 303) en la zona de solapamiento.
const EJEMPLOS = [
  { nombre: 'Ejemplo sin anemia', v: M.muestra.media_sin_anemia },
  { nombre: 'Ejemplo con anemia', v: M.muestra.media_con_anemia },
  { nombre: 'Caso en la frontera', v: [12.1, 4.48, 27.0, 33.4] },
];

const leer = (s: string) => { const t = s.trim().replace(',', '.'); return t === '' ? NaN : Number(t); };

function validar(v: Valores) {
  const e: Partial<Record<keyof Valores, string>> = {};
  CAMPOS.forEach((c) => {
    const x = leer(v[c.id]);
    if (Number.isNaN(x)) e[c.id] = `Ingresa el valor de ${c.id} en ${c.unidad}.`;
    else if (x < c.lim[0] || x > c.lim[1]) e[c.id] = `Revisa el valor: se esperan cifras entre ${fmt(c.lim[0], 0)} y ${fmt(c.lim[1], 0)} ${c.unidad}.`;
  });
  const alt = leer(v.ALT);
  if (v.ALT.trim() !== '' && (Number.isNaN(alt) || alt < 0 || alt > 5500)) e.ALT = 'Ingresa una altitud entre 0 y 5 500 m s. n. m.';
  return e;
}

const pct = (p: number) => (p > 0.995 ? '> 99 %' : p < 0.005 ? '< 1 %' : `${Math.round(p * 100)} %`);
const INFO = Object.fromEntries(MODELOS.map((m) => [m.id, m]));

function Estado({ clase, texto }: { clase: 0 | 1 | null; texto?: string }) {
  if (clase === null) return <span className="estado neutro"><IcNeutro size={18} />{texto ?? 'No concluyente'}</span>;
  return clase === 1
    ? <span className="estado anemia"><IcAlerta size={18} />{texto ?? 'Probable anemia'}</span>
    : <span className="estado sano"><IcCheck size={18} />{texto ?? 'Sin indicios de anemia'}</span>;
}

function TarjetaModelo({ r }: { r: ResultadoModelo }) {
  const info = INFO[r.id];
  const t = TABLA10[r.id];
  return (
    <article className={`modelo ${info.paradigma}`}>
      <header>
        <span className={`dot ${info.paradigma}`} aria-hidden="true" />
        <div>
          <h4>{info.sigla}</h4>
          <p className="modelo-nombre">{info.nombre}</p>
        </div>
      </header>
      <Estado clase={r.clase} />
      {r.prob !== null ? (
        <div className="medidor">
          <div className="medidor-fila">
            <span>Probabilidad estimada de anemia</span>
            <b className="num">{pct(r.prob)}</b>
          </div>
          <div className="pista" role="meter" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(r.prob * 100)}
            aria-label={`Probabilidad estimada de anemia según ${info.sigla}`}>
            <span className="relleno" style={{ width: `${Math.max(r.prob * 100, 1.5)}%` }} />
            <span className="umbral" title="Umbral de 50 %" />
          </div>
          {r.id === 'KNN' && <p className="modelo-nota">{Math.round(r.prob * M.knn.k)} de los {M.knn.k} registros más parecidos tienen anemia.</p>}
        </div>
      ) : (
        <div className="medidor">
          <div className="medidor-fila">
            <span>Puntuación de decisión</span>
            <b className="num">{r.score > 0 ? '+' : ''}{fmt(r.score, 1)}</b>
          </div>
          <p className="modelo-nota">Positiva = anemia; negativa = sin anemia. Pegasos no estima probabilidades.</p>
        </div>
      )}
      <p className="modelo-tesis">
        En la tesis: exactitud <b className="num">{fmt(t.exactitud[0])}</b> · sensibilidad <b className="num">{fmt(t.sensibilidad[0])}</b> · especificidad <b className="num">{fmt(t.especificidad[0])}</b>
      </p>
    </article>
  );
}

export default function Diagnostico() {
  const uid = 'dx';
  const [v, setV] = useState<Valores>(VACIO);
  const [tocado, setTocado] = useState<Partial<Record<keyof Valores, boolean>>>({});
  const [enviado, setEnviado] = useState(false);
  const [grupo, setGrupo] = useState('');
  const [mediciones, setMediciones] = useState(false);
  const [res, setRes] = useState<null | {
    x: Vector4; hgbMedida: number; ajuste: number; altitud: number; grupo: string; mediciones: boolean;
    salida: ReturnType<typeof clasificar>;
  }>(null);
  const resumenRef = useRef<HTMLDivElement>(null);
  const erroresRef = useRef<HTMLDivElement>(null);

  const errores = validar(v);
  const hayErrores = Object.keys(errores).length > 0;

  const puntos: Punto[] = useMemo(() => M.cuantico.angulos_X.map((a, i) => ({
    i, y: M.cuantico.y[i],
    v: a.map((ang, f) => M.muestra.min[f] + (ang / PI) * (M.muestra.max[f] - M.muestra.min[f])) as Punto['v'],
  })), []);

  const altNum = leer(v.ALT);
  const ajusteVivo = Number.isNaN(altNum) ? 0 : ajusteAltitud(altNum);

  const set = (k: keyof Valores) => (e: React.ChangeEvent<HTMLInputElement>) => setV({ ...v, [k]: e.target.value });
  const mostrarError = (k: keyof Valores) => (tocado[k] || enviado) && errores[k];

  function cargar(ej: number[]) {
    setV({ HGB: r2(ej[0], 2), RBC: r2(ej[1], 2), MCH: r2(ej[2], 2), MCHC: r2(ej[3], 2), ALT: v.ALT || '0' });
    setTocado({});
    setEnviado(false);
  }

  function enviar(e: React.SyntheticEvent<HTMLFormElement>) {
    e.preventDefault();
    setEnviado(true);
    if (hayErrores) { requestAnimationFrame(() => erroresRef.current?.focus()); return; }
    const hgbMedida = leer(v.HGB);
    const altitud = Number.isNaN(altNum) ? 0 : altNum;
    const ajuste = ajusteAltitud(altitud);
    const x: Vector4 = [hgbMedida - ajuste, leer(v.RBC), leer(v.MCH), leer(v.MCHC)];
    const salida = clasificar(M, x, { mediciones: mediciones ? 1024 : null });
    setRes({ x, hgbMedida, ajuste, altitud, grupo, mediciones, salida });
    requestAnimationFrame(() => resumenRef.current?.focus());
  }

  // resumen
  const clasicos = res?.salida.modelos.slice(0, 4) ?? [];
  const cuanticos = res?.salida.modelos.slice(4) ?? [];
  const nClas = clasicos.filter((r) => r.clase === 1).length;
  const nCuan = cuanticos.filter((r) => r.clase === 1).length;
  const veredicto: 0 | 1 | null = res ? (nClas >= 3 ? 1 : nClas <= 1 ? 0 : null) : null;
  const corte = CORTES_OMS.find((c) => c.id === res?.grupo);
  const fuera = res ? CAMPOS.filter((_, i) => res.x[i] < M.muestra.min[i] || res.x[i] > M.muestra.max[i]) : [];

  return (
    <div className="diag">
      <form className="card form" onSubmit={enviar} noValidate aria-describedby={`${uid}-ayuda`}>
        <h3>Datos del hemograma</h3>
        <p id={`${uid}-ayuda`} className="ayuda">Ingresa las cuatro variables que seleccionó la tesis. Puedes usar coma o punto decimal.</p>

        <div className="ejemplos" role="group" aria-label="Cargar valores de ejemplo">
          {EJEMPLOS.map((ej) => (
            <button key={ej.nombre} type="button" className="btn btn-ghost btn-sm" onClick={() => cargar(ej.v)}>{ej.nombre}</button>
          ))}
        </div>

        {enviado && hayErrores && (
          <div className="resumen-errores" role="alert" tabIndex={-1} ref={erroresRef} aria-labelledby={`${uid}-err`}>
            <p id={`${uid}-err`}><b>Revisa estos datos antes de clasificar:</b></p>
            <ul>{Object.entries(errores).map(([k, msg]) => <li key={k}><a href={`#${uid}-${k}`}>{msg}</a></li>)}</ul>
          </div>
        )}

        <div className="campos">
          {CAMPOS.map((c, i) => {
            const err = mostrarError(c.id);
            return (
              <div className={`campo ${err ? 'con-error' : ''}`} key={c.id}>
                <label htmlFor={`${uid}-${c.id}`}><b>{c.id}</b> · {c.nombre}</label>
                <div className="entrada">
                  <input id={`${uid}-${c.id}`} name={c.id} inputMode="decimal" autoComplete="off" value={v[c.id]}
                    onChange={set(c.id)} onBlur={() => setTocado({ ...tocado, [c.id]: true })}
                    aria-invalid={!!err} aria-describedby={`${uid}-${c.id}-h${err ? ` ${uid}-${c.id}-e` : ''}`} />
                  <span className="unidad">{c.unidad}</span>
                </div>
                <p className="hint" id={`${uid}-${c.id}-h`}>Rango en la muestra de la tesis: {fmt(M.muestra.min[i], c.d)} a {fmt(M.muestra.max[i], c.d)}</p>
                {err && <p className="error" id={`${uid}-${c.id}-e`}>{err}</p>}
              </div>
            );
          })}
        </div>

        <fieldset className="grupo-altitud">
          <legend><IcMontana size={18} /> Altitud de residencia</legend>
          <div className={`campo ${mostrarError('ALT') ? 'con-error' : ''}`}>
            <label htmlFor={`${uid}-ALT`}>Metros sobre el nivel del mar</label>
            <div className="entrada">
              <input id={`${uid}-ALT`} inputMode="numeric" value={v.ALT} onChange={set('ALT')}
                onBlur={() => setTocado({ ...tocado, ALT: true })} aria-invalid={!!mostrarError('ALT')}
                aria-describedby={`${uid}-ALT-h`} />
              <span className="unidad">m s. n. m.</span>
            </div>
            {mostrarError('ALT') && <p className="error">{errores.ALT}</p>}
            <p className="hint" id={`${uid}-ALT-h`}>
              {ajusteVivo > 0
                ? <>Se restarán <b>{fmt(ajusteVivo, 2)} g/dL</b> a la hemoglobina medida (OMS, 2024) antes de clasificar.</>
                : <>Desde 500 m, la hemoglobina se ajusta por altitud (OMS, 2024). La ciudad de Puno está a unos 3 800 m.</>}
            </p>
          </div>
          <div className="campo">
            <label htmlFor={`${uid}-grupo`}>Grupo poblacional (opcional, para el punto de corte de la OMS)</label>
            <select id={`${uid}-grupo`} value={grupo} onChange={(e) => setGrupo(e.target.value)}>
              <option value="">Sin especificar</option>
              {CORTES_OMS.map((c) => <option key={c.id} value={c.id}>{c.etiqueta}</option>)}
            </select>
          </div>
        </fieldset>

        <label className="check">
          <input type="checkbox" checked={mediciones} onChange={(e) => setMediciones(e.target.checked)} />
          <span>Estimar el kernel cuántico con 1 024 mediciones, como en la tesis (el resultado puede variar levemente entre ejecuciones)</span>
        </label>

        <button className="btn btn-primary btn-full" type="submit">Clasificar hemograma</button>
      </form>

      <div className="salida" aria-live="polite">
        {!res ? (
          <div className="card vacio">
            <IcInfo size={28} />
            <p><b>Los resultados aparecerán aquí.</b></p>
            <p>Los seis modelos se ejecutan en tu navegador: los datos que ingreses no se envían a ningún servidor.</p>
          </div>
        ) : (
          <>
            <div className={`card resumen ${veredicto === 1 ? 'anemia' : veredicto === 0 ? 'sano' : 'neutro'}`} tabIndex={-1} ref={resumenRef}>
              <p className="eyebrow">Resultado según los modelos clásicos</p>
              <h3 className="veredicto">
                {veredicto === 1 ? <IcAlerta size={28} /> : veredicto === 0 ? <IcCheck size={28} /> : <IcNeutro size={28} />}
                {veredicto === 1 ? 'Probable anemia' : veredicto === 0 ? 'Sin indicios de anemia' : 'Resultado no concluyente'}
              </h3>
              <p className="conteo">
                <b>{nClas} de 4</b> modelos clásicos y <b>{nCuan} de 2</b> modelos cuánticos clasifican este hemograma como anemia.
                {veredicto === null && ' Los modelos clásicos están divididos: el hemograma se encuentra cerca de la frontera entre ambas clases.'}
              </p>
              <p className="sutil">La tesis recomienda priorizar los modelos clásicos (Recomendación QUINTA): superaron a los cuánticos en las cinco métricas evaluadas.</p>
              {res.ajuste > 0 && (
                <p className="linea-dato"><IcMontana size={16} /><span>HGB usada por los modelos: <b className="num">{fmt(res.x[0], 2)} g/dL</b> (medida {fmt(res.hgbMedida, 2)} − ajuste {fmt(res.ajuste, 2)} por {entero(res.altitud)} m s. n. m.).</span></p>
              )}
              {corte && (
                <p className="linea-dato">
                  <IcInfo size={16} /><span>Punto de corte de la OMS (2024) para «{corte.etiqueta.toLowerCase()}»: anemia si la hemoglobina{res.ajuste > 0 ? ' ajustada' : ''} es menor que <b className="num">{fmt(corte.corte, 1)} g/dL</b>.
                  {' '}Este hemograma tiene <b className="num">{fmt(res.x[0], 2)} g/dL</b>: {res.x[0] < corte.corte ? 'está por debajo del punto de corte.' : 'no está por debajo del punto de corte.'}
                  {veredicto !== null && (res.x[0] < corte.corte ? 1 : 0) !== veredicto && ' El punto de corte y los modelos no coinciden: los modelos combinan las cuatro variables y aprendieron la clasificación del hospital de origen, por lo que este caso merece revisión por el personal de salud.'}
                </span></p>
              )}
              {fuera.length > 0 && (
                <div className="callout">
                  <IcAlerta size={18} />
                  <p>{fuera.map((c) => c.id).join(', ')} {fuera.length > 1 ? 'están' : 'está'} fuera del rango de la muestra. Los modelos extrapolan y su resultado es menos fiable; en los modelos cuánticos el valor se lleva al borde del rango.</p>
                </div>
              )}
            </div>

            <div className="grupo-modelos">
              <h4 className="grupo-titulo"><span className="dot clasico" aria-hidden="true" /> Modelos clásicos</h4>
              <div className="modelos">{clasicos.map((r) => <TarjetaModelo key={r.id} r={r} />)}</div>
            </div>
            <div className="grupo-modelos">
              <h4 className="grupo-titulo"><span className="dot cuantico" aria-hidden="true" /> Modelos cuánticos <span className="chip">simulados en tu navegador</span></h4>
              <div className="modelos">{cuanticos.map((r) => <TarjetaModelo key={r.id} r={r} />)}</div>
            </div>

            <div className="card">
              <Dispersion puntos={puntos} paciente={res.x} hgbMedida={res.ajuste > 0 ? res.hgbMedida : null}
                medias={{ sin: M.muestra.media_sin_anemia, con: M.muestra.media_con_anemia, deSin: M.muestra.de_sin_anemia, deCon: M.muestra.de_con_anemia }} />
            </div>

            <details className="acc">
              <summary><IcAtomo size={18} /> Qué ocurrió en el circuito cuántico</summary>
              <div className="acc-body">
                <p>Cada variable se convirtió en un ángulo entre 0 y π (una variable por qubit) y se codificó con el circuito ZZFeatureMap de cuatro qubits. Después se calculó la fidelidad entre el estado del hemograma ingresado y el de cada uno de los 1 000 registros: 1 significa estados idénticos y 0, completamente distintos.</p>
                <div className="table-wrap">
                  <table>
                    <caption>Ángulos de rotación del hemograma ingresado</caption>
                    <thead><tr><th>Qubit</th><th>Variable</th><th className="n">Valor</th><th className="n">Ángulo (rad)</th><th className="n">Fracción de π</th></tr></thead>
                    <tbody>
                      {res.salida.cuantico.angulos.map((a, i) => (
                        <tr key={i}>
                          <td>q{i}</td><td>{CAMPOS[i].id}{res.salida.cuantico.recortado[i] ? ' (fuera de rango)' : ''}</td>
                          <td className="n">{fmt(res.x[i], CAMPOS[i].d)}</td><td className="n">{fmt(a, 3)}</td><td className="n">{fmt(a / PI, 3)} π</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="table-wrap" style={{ marginTop: 16 }}>
                  <table>
                    <caption>Los cinco registros más parecidos según el kernel cuántico</caption>
                    <thead><tr><th>Registro</th><th>Clase</th><th className="n">Fidelidad</th><th className="n">HGB</th><th className="n">RBC</th><th className="n">MCH</th><th className="n">MCHC</th></tr></thead>
                    <tbody>
                      {res.salida.cuantico.similares.map((s) => (
                        <tr key={s.indice}>
                          <td className="num">n.º {s.indice + 1}</td>
                          <td>{s.clase === 1 ? 'Con anemia' : 'Sin anemia'}</td>
                          <td className="n">{fmt(s.fidelidad, 3)}</td>
                          <td className="n">{fmt(s.valores[0], 2)}</td><td className="n">{fmt(s.valores[1], 2)}</td>
                          <td className="n">{fmt(s.valores[2], 1)}</td><td className="n">{fmt(s.valores[3], 1)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <p className="nota">
                  {res.mediciones
                    ? 'Cada fidelidad se estimó con 1 024 mediciones simuladas, como en la tesis; por eso puede variar entre ejecuciones.'
                    : `Se usó la fidelidad exacta del vector de estado. En la tesis cada fidelidad se estimó con 1 024 mediciones; con la fidelidad exacta, la QSVM coincide con esas predicciones en el ${fmt(M.cuantico.concordancia_exacto_vs_tesis.QSVM * 100, 1)} % de los registros de la muestra y Pegasos, en el ${fmt(M.cuantico.concordancia_exacto_vs_tesis.Pegasos * 100, 1)} %.`}
                </p>
              </div>
            </details>
          </>
        )}
      </div>
    </div>
  );
}

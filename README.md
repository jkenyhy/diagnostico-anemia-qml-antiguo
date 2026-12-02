# Clasificador de anemia con modelos clásicos y cuánticos

Página web de apoyo derivada de la tesis *Análisis comparativo de modelos de aprendizaje automático clásicos y cuánticos para la clasificación de anemia* (Universidad Nacional del Altiplano, 2026).

**Sitio:** https://jkenyhy.github.io/diagnostico-anemia-qml/

Se ingresan cuatro parámetros del hemograma (HGB, RBC, MCH y MCHC) y la página ejecuta en el navegador los seis modelos de la tesis: KNN, SVM, LDA y Naive Bayes (clásicos) y QSVM y Pegasos QSVC (cuánticos, con el circuito ZZFeatureMap de cuatro qubits simulado en JavaScript). Antes de clasificar, la hemoglobina se ajusta por altitud de residencia según la guía de la OMS (2024).

> Herramienta académica de apoyo. No reemplaza el diagnóstico médico. Los modelos se entrenaron con hemogramas de un hospital de Turquía y no se han validado con hemogramas peruanos.

## Estructura

| Ruta | Contenido |
|---|---|
| `src/lib/motor.ts` | Inferencia de los seis modelos, simulación del circuito cuántico y ajuste por altitud |
| `src/data/modelos.json` | Parámetros exportados de los modelos finales |
| `src/data/tesis.ts` | Cifras de las Tablas 7 a 13 de la tesis |
| `src/components/` | Islas de React: formulario de diagnóstico y gráficos |
| `src/pages/index.astro` | Página principal |
| `scripts/exportar_modelos.py` | Reconstruye la muestra de la tesis y exporta los modelos a JSON |
| `scripts/paridad.mjs` | Comprueba que el motor en JavaScript reproduce a scikit-learn y Qiskit |

## Cómo se obtuvieron los modelos

Los notebooks de la tesis estiman el desempeño con validación cruzada y no guardan un modelo final. `scripts/exportar_modelos.py` reconstruye la misma muestra de 1 000 registros (semilla 42), elige los hiperparámetros de los modelos clásicos con la misma búsqueda interna de tres particiones y ajusta cada modelo con los 1 000 registros. Los modelos cuánticos reutilizan la matriz de fidelidad `K_full.npy` calculada en la tesis (QSVM con C = 50; Pegasos QSVC con C = 100 y 1 000 iteraciones). El script necesita, en la carpeta superior, `SKILICARSLAN_Anemia_DataSet.csv` y `models/quantum_4var_1000/K_full.npy`.

## Desarrollo

```bash
npm install
npm run dev              # servidor local
node scripts/paridad.mjs # prueba de paridad con Python (300 casos)
npm run build            # sitio estático en dist/
```

Cada envío a la rama `main` publica el sitio en GitHub Pages con `.github/workflows/deploy.yml`.

Hecho con Astro y React.

"""Generate the Spanish interview guide from the same database powering the site."""
from html import escape
from research import records
from audit import choose_threshold, confusion
from lender_model import evaluate


def render(db, metrics):
    data = records(db, "SELECT * FROM forecast_errors WHERE series='CreditAccess Grameen'")[0]
    ca = records(db,"""SELECT period,value FROM companies WHERE issuer='CreditAccess Grameen'
                      AND measure='Gross NPA ratio' ORDER BY period""")
    peak=max(ca,key=lambda r:r["value"])
    india=evaluate(records(db,"SELECT * FROM lender_forecasts ORDER BY period"))
    sector=records(db,"""SELECT * FROM sector_snapshot WHERE country='Spain' AND sector='Trade & repairs'
                          AND period='2025-12-31'""")[0]
    cr9=records(db,"SELECT * FROM pd_bands WHERE obligors=610549")[0]
    tests=[r for r in metrics if r["split"]=="test"]
    results=[]
    for m in tests:
        rows=records(db,"SELECT * FROM score_bins WHERE model=? AND dimension='all'",(m["model"],))
        t=choose_threshold([r for r in rows if r["split"]=="validation"])
        counts=confusion([r for r in rows if r["split"]=="test"],t)
        results.append(f"<li>{escape(m['model'])}: AUC {m['auc']:.3f}, Brier {m['brier']:.3f}, "
            f"umbral {t} %, {counts['reviews']} revisiones y {counts['fp']} falsas alertas "
            f"entre {counts['n']} cuentas de prueba.</li>")
    return f"""<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Guía de entrevista · Financial Risk &amp; Inclusion Lab</title><link rel="stylesheet" href="style.css">
<main class="reading"><a href="index.html">← Volver al laboratorio</a><p class="eyebrow">Cuaderno de investigación · Eduardo Paris González</p>
<h1>Cómo defender el laboratorio en una entrevista</h1>
<p>Reserva 90 segundos para enseñar una cifra observada, cambiar una hipótesis y explicar cómo medirías un error. Cada enlace abre la pantalla con el caso preparado.</p>
<h2>1. ¿Se puede anticipar la morosidad de un prestamista indio?</h2>
<p>Abre CreditAccess Grameen. La serie contiene {len(ca)} cierres trimestrales con un documento del emisor para cada fecha.
El máximo registrado fue {peak['value']:.2f} % en {peak['period']}. El último cierre, {ca[-1]['period']}, marca {ca[-1]['value']:.2f} %.
La morosidad es un saldo en una fecha. Una PD mide la probabilidad de entrar en impago durante un horizonte.</p>
<p>En cada trimestre reservé el siguiente dato y comparé dos predicciones calculadas con el pasado. Repetir el último dato produjo
{data['previous_mae_bp']:.2f} puntos básicos de error absoluto medio en {data['forecasts']} trimestres. La media de los cuatro anteriores dio {data['mean_mae_bp']:.2f}.
Son previsiones retrospectivas sobre una serie corta, con ventanas que se solapan y datos publicados con retraso.
<a href="index.html#portfolio?book=CreditAccess+Grameen">Abrir el histórico y sus previsiones</a>.</p>
<p>Al exigir ocho trimestres iniciales para ajustar una regresión ridge sobre el cambio de la mora, quedan siete trimestres comparables. La regresión dio {india['ridge']:.2f} puntos básicos de error, frente a {india['persistence']:.2f} con el último valor. Elegiría ese método sencillo para este histórico y revisaría la decisión al tener más datos. <a href="index.html#models?mode=india">Abrir el modelo indio y los siete resultados</a>.</p>
<h2>2. ¿Qué decisión cambia bajo estrés?</h2>
<p>Abre la cartera de referencia. Diez millones de euros dispuestos, sin saldo pendiente de disposición, con PD del 2 % y LGD del 40 % producen 80.000 € de pérdida esperada a un año. El escenario adverso suma 1,5 puntos a la PD y 10 a la LGD. La pérdida sube a 175.000 €, 25.000 € por encima del presupuesto de 150.000 €. Con severidad del 50 %, la PD común que agotaría el presupuesto es el 3 %. En una cartera con líneas sin disponer, el CCF también cambia la exposición.</p>
<p>La cartera de ejemplo y sus shocks son supuestos. El modelo omite descuento, migraciones y provisiones por etapas. Una cartera real exigiría vencimientos y recuperaciones observadas. <a href="index.html#stress?book=reference&amp;preset=Adverse">Abrir el estrés adverso</a>.</p>
<h2>3. ¿De qué sirve un modelo de IA si genera falsas alarmas?</h2>
<p>Comparé una regresión logística y árboles potenciados sobre un conjunto histórico de tarjetas de Taiwán. El objetivo es el impago del mes siguiente. Fijé en validación una capacidad de hasta 100 revisiones por mil y costes relativos de 5 por evento omitido y 1 por falsa alerta. Evalué esa regla en una partición de prueba independiente. El volumen observado en prueba puede diferir del límite fijado en validación.</p><ul>{''.join(results)}</ul>
<p>En la consola cambia sexo por tramo de edad y lee los denominadores y los intervalos Wilson. La brecha observada identifica una pregunta de validación. La cohorte procede de otro país y de una única ventana histórica, por lo que desplegaría un nuevo estudio con resultados locales antes de proponer una política de crédito. <a href="index.html#models?mode=benchmark">Abrir la auditoría y sus métricas</a>.</p>
<h2>Cómo contrastarlo con banca real</h2>
<p>En el informe Pilar 3 de Santander, la banda {escape(cr9['band'])} de {escape(cr9['portfolio'])} registra {cr9['defaults']:,} impagos de {cr9['obligors']:,} deudores, un {cr9['observed_rate']:.2f} % frente a una PD media del {cr9['average_pd']:.2f} %. Corresponde al grupo prudencial global y a un único año frente a calibraciones históricas. En España, comercio y reparaciones cierra 2025 con {sector['doubtful']:,.0f} M€ dudosos sobre {sector['credit']:,.0f} M€, un {sector['npl_pct']:.2f} %. Comercio está incluido en servicios. <a href="index.html#models?mode=santander">Ver el informe por bandas</a>.</p>
<h2>Inclusión y diseño del producto en Kolkata</h2>
<p>Global Findex describe a la población de 15 años o más. El experimento de Kolkata estudia a 845 prestatarias ya admitidas y asigna aleatoriamente 169 grupos a contratos con distintos períodos de gracia. A 24 semanas del vencimiento final, pasar de dos semanas a dos meses para empezar a pagar elevó el impago estimado en 6,96 puntos. El error estándar agrupado de 2,80 puntos da un intervalo aproximado del 95 % de 1,47 a 12,45 puntos. La página permite cambiar horizonte y especificación. Una encuesta de acceso, un experimento de contrato y un modelo de mora tienen denominadores distintos.</p>
<p><a href="index.html#inclusion?study=kolkata&amp;weeks=24">Abrir el experimento</a> · <a href="index.html#inclusion?study=findex&amp;indicator=borrowed_formally">Ver la cobertura de Findex</a>.</p>
<h2>Reproducir y explicar el código</h2>
<ol><li>Descarga y descomprime el repositorio. Ejecuta <code>python prepare.py</code> para regenerar los CSV normalizados.</li>
<li>Ejecuta <code>python build.py</code> y <code>python -m unittest discover -s tests -v</code>. El README explica cómo reentrenar los modelos y verificar las fuentes.</li>
<li>Ejecuta <code>python query.py forecast</code> para repetir los errores en puntos básicos y <code>python query.py sector</code> para inspeccionar las últimas ratios.</li>
<li>Abre <code>python -m http.server 8000 --directory docs</code> y visita <code>http://localhost:8000</code>. Puedes consultar <code>docs/research.sqlite</code> en cualquier cliente SQLite.</li></ol>
<p><a class="inkbtn" href="source.zip" download>Descargar proyecto completo</a> <a class="btn" href="index.html#sources">Ver fuentes primarias</a></p>
</main></html>"""

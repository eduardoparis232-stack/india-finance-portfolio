# Datos sectoriales de riesgo y exposición

Extracción verificada el 1 de diciembre de 2026. El registro `sources.csv` enlaza cada observación con el documento y el gráfico o cuadro del emisor. Los importes y porcentajes de origen conservan sus unidades.

## India · calidad crediticia

El RBI presenta el porcentaje de préstamos morosos brutos (GNPA) sobre el crédito bruto de cada sector en la actividad doméstica de los bancos incluidos. `india_gnpa.csv` reproduce cifras impresas en el gráfico 2.3a de cinco informes semestrales. La edición que sustenta cada dato aparece en cada fila. Las cifras de la leyenda entre paréntesis indican la distribución del saldo total de GNPA y tienen otro denominador. Cada sector tiene doce cierres semestrales entre septiembre de 2020 y marzo de 2026. El dato de marzo de 2026 era provisional cuando se redactó el informe.

Las notas de las ediciones de junio de 2023 y junio de 2024 enumeran bancos públicos, privados y extranjeros. La de junio de 2025 incorpora también a los pequeños bancos de financiación (small finance banks). Las observaciones de esta extracción a partir de septiembre de 2023 proceden de informes con esa cobertura ampliada. La fecha representa la unión de las ediciones empleadas. Cuando dos gráficos daban cifras distintas por redondeo, revisión o perímetro, se eligió el mismo gráfico para los cuatro sectores de ese periodo. [Nota 1, junio de 2024](https://www.rbi.org.in/Scripts/PublicationReportDetails.aspx?ID=1270) · [Notas 1 y 2, junio de 2025](https://www.rbi.org.in/Scripts/PublicationReportDetails.aspx?ID=1300) · [Marzo de 2026, gráfico 2.3a](https://www.rbi.org.in/scripts/images/C2Financial_300626_27.jpg)

## India · crédito en rupias

`india_sector_credit.csv` contiene saldos de crédito sectorial no alimentario de la tabla 15 del RBI Bulletin. Cada importe se expresa en crore de INR (10 millones de rupias). Los bancos de la muestra del formulario SIBC representan aproximadamente el 95 % del crédito no alimentario de los bancos comerciales programados. Se conservó la fecha exacta de observación. En diciembre de 2025 cambió la fecha de cierre de la última quincena de referencia. Los datos se publican como provisionales y la edición de octubre de 2026 incorpora revisiones de marzo de 2026.

El universo SIBC es distinto del de los informes de estabilidad financiera. El producto no estima importes morosos aplicando sus ratios GNPA a estos saldos. La serie contiene diciembre de 2025 a agosto de 2026 y una observación anterior de referencia, el 21 de marzo de 2025. [Tabla 15 y notas](https://www.rbi.org.in/Scripts/BS_ViewBulletin.aspx?Id=24464)

## España · crédito dudoso sobre financiación productiva

El cuadro 4.18 abarca entidades de crédito y establecimientos financieros de crédito. Clasifica el crédito para actividades productivas según la actividad principal de las empresas y los empresarios individuales residentes. Se conservaron los importes de las columnas 1 a 6 y 12 a 17 en millones de euros. La tasa de cada fila es 100 × crédito dudoso de la rama / crédito total de la misma rama. Los importes publicados están redondeados al millón, lo que explica pequeñas diferencias entre el total publicado y la suma de las ramas. Las cifras de 2026T2 figuran como provisionales en el boletín de octubre de 2026.

Las cuatro ramas principales son agricultura, industria excepto construcción, construcción y servicios. Comercio y reparaciones forma parte de servicios. El agregado `all_productive` corresponde al total publicado. Las series incluyen 38 cierres consecutivos desde 2017T1 hasta 2026T2. El cierre de 2025T4 ofrece una comprobación para comercio y reparaciones: 4.303 / 83.028 millones de euros, equivalente al 5,182589 %. El saldo dudoso incorpora créditos con dudas razonables sobre su cobro, incluidos los morosos según la definición de la institución. [Ámbito y cuadro activo](https://www.bde.es/webbe/es/estadisticas/otras-clasificaciones/publicaciones/boletin-estadistico/capitulo-4.html) · [Definición oficial de préstamo dudoso](https://www.bde.es/webbe/es/estadisticas/recursos/glosario/conceptos/prestamos-dudosos.html)

Se procesaron las celdas trimestrales de tres ediciones fijas del boletín. Se escogió la edición más reciente entre las tres cuando existía un solapamiento. Las dos primeras ediciones compartían cuatro trimestres y coincidieron sus totales de crédito y dudosos. El cuadro PDF de actualización continua permitió contrastar las últimas observaciones. El CSV oficial también está disponible para actualizar la serie desde un entorno con acceso al Banco de España. Esta extracción en particular procede de las tablas PDF. [CSV oficial](https://www.bde.es/webbe/es/estadisticas/compartido/datos/csv/be0418.csv) · [PDF oficial del cuadro activo](https://www.bde.es/webbe/es/estadisticas/compartido/datos/pdf/a0418.pdf)

Un ejercicio retrospectivo con estas ediciones mide la capacidad de anticipar tendencias usando las observaciones históricas que se conservaron. Las revisiones significan que el dato utilizado en un trimestre histórico pudo diferir del disponible en su fecha original.

## Atribución y uso

Para las tasas españolas, el Banco de España indica la siguiente atribución: «Fuente: Elaboración propia con datos extraídos del sitio web del Banco de España (www.bde.es)». Para saldos originales indica «Fuente: Sitio web del Banco de España (www.bde.es)». Su política requiere indicar la última actualización disponible, respetar el sentido de los datos y conservar sus avisos aplicables. Las estadísticas empleadas son agregadas y públicas. [Condiciones del Banco de España](https://www.bde.es/wbe/es/estadisticas/recursos/terminos/terminos-de-uso.html)

Identificar «Fuente: Reserve Bank of India, Financial Stability Report, gráfico 2.3a» y «Fuente: Reserve Bank of India, RBI Bulletin, tabla 15» según la serie. El RBI permite reproducir fielmente sus cifras con reconocimiento de la fuente. Las transformaciones, interpretaciones y predicciones son las del proyecto. [Condiciones del RBI](https://rbi.org.in/scripts/Disclaimer.aspx)

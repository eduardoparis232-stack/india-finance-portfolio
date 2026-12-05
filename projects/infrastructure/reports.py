"""Write standalone memos and a Spanish walkthrough from the same published SQL views."""
from html import escape

from pipeline import records
from valuation import THRESHOLD_UNITS


def threshold_text(case, value):
    return f"INR {value:,.0f} per society / year" if case == "pacs" else f"{value:.1%}"


def memo_markdown(db, memo):
    case = memo["memo_id"]
    lines = [f"# {memo['title']}", "", memo["lens"] + " · India · research snapshot " +
             db.execute("SELECT as_of FROM snapshot").fetchone()[0], "", "## Decision question", "",
             memo["question"], "", memo["thesis"], "", "## Scenario results", "",
             "Unstressed exchange rate and on-time operation. Values are model outputs.", "",
             "| Scenario | NPV (INR crore) | IRR | Break-even |", "|---|---:|---:|---:|"]
    cases = records(db, """SELECT * FROM valuations WHERE memo_id=? AND delay_years=0 AND fx_shock=0
                         ORDER BY CASE scenario WHEN 'Downside' THEN 1 WHEN 'Base' THEN 2 ELSE 3 END""", (case,))
    for row in cases:
        irr = "Not used" if row["irr"] is None else f"{row['irr']:.1%}"
        lines.append(f"| {row['scenario']} | {row['npv_cr']:,.1f} | {irr} | {threshold_text(case,row['threshold'])} |")
    lines += ["", "Break-even driver: " + THRESHOLD_UNITS[case] + ".", "",
              "## Documented figures", ""]
    for fact in records(db, """SELECT f.*,s.url,s.publisher FROM facts f JOIN sources s USING(source_id)
                             WHERE memo_id=? ORDER BY f.rowid""", (case,)):
        lines += [f"- {fact['label']}: {format(fact['value'], ',.4f').rstrip('0').rstrip('.')} {fact['unit']} ({fact['period']}). "
                  f"{fact['locator']} [{fact['publisher']}]({fact['url']})"]
    lines += ["", "## Model assumptions", "", "| Input | Unit | Downside | Base | Upside | Evidence / rationale |",
              "|---|---|---:|---:|---:|---|"]
    for a in records(db, """SELECT a.*,s.url,s.publisher FROM assumptions a LEFT JOIN sources s USING(source_id)
                         WHERE memo_id=? ORDER BY a.rowid""", (case,)):
        basis = a["basis"] + (f" [{a['publisher']}]({a['url']})" if a["url"] else " Analyst assumption.")
        lines.append(f"| {a['label']} | {a['unit']} | {a['downside']:g} | {a['base']:g} | {a['upside']:g} | {basis} |")
    lines += ["", "## Diligence before commitment", "", memo["diligence"], "",
              "## Impact to measure", "", memo["impact"], "", "## Limits", "", memo["limitation"], "",
              "## Annual cash flow, base scenario", "", "Amounts in INR crore. A negative working capital cost means cash is released.", "",
              "| Year | Receipts / value | Operating costs | Investment | Working capital | Net | Discounted |",
              "|---:|---:|---:|---:|---:|---:|---:|---:|"]
    cash = records(db, """SELECT * FROM cash_flows WHERE memo_id=? AND scenario='Base' AND delay_years=0
                           AND fx_shock=0 ORDER BY year""", (case,))
    for r in cash:
        amounts = [r[k] for k in ("benefit_cr","operating_cost_cr","investment_cr","working_capital_cr","net_cr","present_cr")]
        lines.append("| " + str(r["year"]) + " | " + " | ".join(f"{v:,.2f}" for v in amounts) + " |")
    return "\n".join(lines) + "\n"


def es(value, places=0):
    return f"{value:,.{places}f}".replace(",", "_").replace(".", ",").replace("_", ".")


def defence(db):
    base = {r["memo_id"]: r for r in records(db, "SELECT * FROM base_case")}
    ratio = {r["ratio"]: r["value"] for r in records(db, "SELECT * FROM reference_ratios")}
    facts = {r["fact_id"]: r["value"] for r in records(db, "SELECT * FROM facts")}
    stressed = db.execute("""SELECT npv_cr FROM valuations WHERE memo_id='cms'
                             AND scenario='Base' AND delay_years=1 AND fx_shock=10""").fetchone()[0]
    cutoff = db.execute("SELECT as_of FROM snapshot").fetchone()[0]
    count = db.execute("SELECT COUNT(*) FROM projects WHERE category='Pipeline'").fetchone()[0]
    sections = [
        ("Una presentación de 90 segundos", [
            f"El proyecto estudia {count} mandatos y proyectos de infraestructura digital en India, con un corte documental a {cutoff}. Mi pregunta para la entrevista es dónde puede aportar valor una empresa española y qué evidencia justificaría dedicar recursos a estudiarlo.",
            "Abre el mandato de Indian Bank para peajes. Enseña el pliego, el plazo y la capacidad publicada de SICE. Conseguir la homologación sólo permite competir por encargos posteriores. Antes de poner ingresos en el modelo, pide el volumen y la probabilidad de adjudicación.",
            f"Abre el caso de CMS. El comunicado estima {es(facts['cms_headline'])} crore de rupias de contrato y {es(facts['cms_incremental'])} crore incrementales. El modelo usa los segundos. Un margen operativo de caja del {es(100*base['cms']['threshold'],1)} % cubre los costes supuestos en el caso base. El dato prioritario que pediría es el margen real del contrato."
        ]),
        ("Haz un cambio delante del entrevistador", [
            f"En Memos abre SBI ATM cash services. Con Base, On time y 0% el VAN es {es(base['cms']['npv_cr'],2)} crore INR. Cambia a un año de retraso y +10% INR/EUR. Debe pasar a {es(stressed,2)} crore INR. Explica la pérdida del primer año de cobros y el encarecimiento de la parte importada de la inversión inicial.",
            "En tu copia, abre data/assumptions.csv y localiza cms,setup_per_atm. Cambia únicamente el valor base de 55.000 a 60.000 INR por cajero. Sobre 5.000 cajeros son 2,50 crore más de inversión inicial. Sin choque cambiario el VAN cae exactamente 2,50 crore. Ejecuta python build.py y python query.py base para comprobarlo. Restaura 55.000 al terminar."
        ]),
        ("Tres decisiones financieras que conviene dominar", [
            f"Sify. El préstamo de IFC no mide el coste completo de construcción. Con las referencias de mercado y un horizonte de 20 años sin valor residual, la ocupación de equilibrio es del {es(100*base['sify']['threshold'],1)} %. Supera la capacidad física. Eso cuestiona el conjunto de supuestos. Pide rentas firmadas, calendario de construcción, costes energéticos y valor residual antes de decidir.",
            f"CMS. La división declaró un margen contable del {es(100*ratio['cms_segment_margin'],2)} %. El modelo lo emplea como aproximación al margen de caja. El valor bruto implícito es de {es(ratio['cms_gross_atm_month'])} INR por cajero y mes e incluye negocio previo. Compara liquidaciones netas, costes de ruta y abonos por disponibilidad para validar la rentabilidad incremental.",
            f"PACS. El presupuesto aprobado equivale a {es(ratio['pacs_cost_per_approved'])} INR por cooperativa aprobada. La pregunta de impacto es distinta: con el grupo e-PACS de julio, el modelo exige {es(base['pacs']['threshold'])} INR de beneficio anual por cooperativa activa. Mediría tiempos ahorrados y viajes evitados con un grupo comparable."
        ]),
        ("Cómo seguir una cifra hasta su origen", [
            "En Memos despliega Published figures para ver el dato, la unidad, la fecha y la fuente. Model assumptions conserva el motivo y el rango de cada hipótesis. Cash flow muestra cobros o beneficios, inversión, costes y circulante por año.",
            "data/facts.csv alimenta las magnitudes documentadas. valuation.py construye los flujos en rupias. sql/analysis.sql suma los valores presentes y comprueba la cabecera de cada escenario. python query.py audit debería mostrar una diferencia redondeada de cero en los tres casos."
        ]),
        ("Preguntas probables", [
            "¿Por qué hay tres modelos? Un propietario de un activo cobra alquileres, un proveedor gana margen sobre ingresos adicionales y un programa público genera beneficios sociales. Cada uno requiere una magnitud de equilibrio diferente.",
            "¿Qué cuenta como oportunidad? Un registro exige una iniciativa atribuida, una fuente fechada, una vía comercial española y una comprobación pendiente. Los casos ya financiados o adjudicados usados para valorar se presentan por separado. La muestra depende de las publicaciones localizadas.",
            "¿Cómo actúa la divisa? Un euro más caro afecta al gasto importado sin cobertura y también a la traducción de rupias a euros. En PACS se ha supuesto exposición importada cero. Su VAN en rupias se mantiene y su equivalente en euros varía.",
            "¿Dónde entran los impuestos o la deuda? Los casos privados son ejercicios preliminares antes de impuestos y financiación. Un comité necesitaría deuda, impuestos, calendario real, caja disponible para servicio de deuda y rendimientos para el accionista.",
            "¿Qué se puede atribuir a los datos? Existen pliegos, cuentas y comunicaciones públicas. Las valoraciones son propias del modelo. La investigación documental y la implementación inicial tuvieron asistencia de IA. Describe las verificaciones y cambios que hayas hecho tú al preparar la entrevista."
        ])
    ]
    parts = ['<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">',
             '<title>Guía para la entrevista · Digital Infrastructure Investment Pipeline</title><link rel="stylesheet" href="style.css">',
             '<body class="reading"><main><a href="./#memos/cms">Volver a los casos</a><p class="eyebrow">Eduardo Paris González · Guía de trabajo</p><h1>Defender el proyecto en una entrevista</h1>']
    for title, paragraphs in sections:
        parts.append("<section><h2>" + escape(title) + "</h2>" + "".join("<p>"+escape(t)+"</p>" for t in paragraphs) + "</section>")
    parts.append('<p><a href="source.zip" download>Descargar el proyecto completo</a></p></main></body></html>')
    return "\n".join(parts)

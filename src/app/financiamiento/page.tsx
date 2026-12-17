import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { EDITORIAL_ROUTE_DELAYS_MS } from "@/lib/reveal-logic";

const PAYMENT_OPTIONS = [
  {
    title: "Pago Al Contado",
    description:
      "Modalidad estructurada por hitos de avance de obra (reserva de ingeniería, recepción de equipamiento en domicilio y puesta en marcha certificada), permitiendo optimizar el costo financiero total del proyecto.",
  },
  {
    title: "Crédito y Cuotas",
    description:
      "Alternativas de pago mediante tarjeta de crédito o evaluación de financiamiento verde para viviendas, permitiendo que el ahorro mensual en tu cuenta de luz ayude a amortizar la cuota en pesos chilenos.",
  },
  {
    title: "Transferencia Bancaria",
    description:
      "Pago electrónico directo y transparente contra factura electrónica emitida por Panelios, con respaldo contractual de plazos de instalación y garantías de equipamiento.",
  },
];

export default function FinanciamientoPage() {
  return (
    <div className="subpage-shell has-site-footer">
      <Navbar variant="subpage" />

      <main className="subpage-container">
        <header className="subpage-header">
          <RevealText
            as="h1"
            className="subpage-title"
            immediate
            baseDelayMs={EDITORIAL_ROUTE_DELAYS_MS.heading}
            text="Opciones de Financiamiento para tu Proyecto Solar Residencial"
          />
          <ScrollReveal
            as="p"
            className="subpage-lead"
            variant="text"
            immediate
            delayMs={EDITORIAL_ROUTE_DELAYS_MS.subtitle}
          >
            Facilitamos la transición energética de tu casa con alternativas de
            pago claras en pesos chilenos. En el cotizador puedes elegir tu
            preferencia o mantener la opción por defecto (&quot;Sin preferencia&quot;)
            para evaluarla junto a nuestro especialista.
          </ScrollReveal>
        </header>

        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(300px, 1fr))",
            gap: "24px",
          }}
          aria-label="Modalidades de pago"
        >
          {PAYMENT_OPTIONS.map((opt, index) => (
            <ScrollReveal
              key={opt.title}
              as="article"
              className="cotizador-card"
              variant="card"
              immediate
              delayMs={EDITORIAL_ROUTE_DELAYS_MS.cards}
              scrollDelayMs={0}
              staggerIndex={index}
            >
              <h2 className="form-section-title">{opt.title}</h2>
              <p style={{ margin: 0, color: "var(--ink-secondary)", lineHeight: 1.65 }}>
                {opt.description}
              </p>
            </ScrollReveal>
          ))}
        </section>
      </main>

      <Footer />
    </div>
  );
}

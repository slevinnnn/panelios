import fs from "node:fs";
import path from "node:path";
import React from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import FinanciamientoPage, {
  metadata as financiamientoMetadata,
} from "@/app/financiamiento/page";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

const mockFinPush = vi.fn();

vi.mock("next/navigation", () => ({
  usePathname: () => "/financiamiento",
  useRouter: () => ({
    push: mockFinPush,
    refresh: vi.fn(),
  }),
}));

vi.mock("next/link", () => ({
  default: ({
    href,
    children,
    ...rest
  }: React.AnchorHTMLAttributes<HTMLAnchorElement> & { href: string }) => (
    <a href={href} {...rest}>
      {children}
    </a>
  ),
}));

describe("FinanciamientoPage (/financiamiento)", () => {
  it("renderiza Hero split (Openbrief) con imagen y 3 cifras (10 %, 48, 24), 3 tarjetas de pago arriba del simulador, Autopago solar con foto, FAQ y Footer", () => {
    expect(financiamientoMetadata.title).toContain("Financiamiento");
    expect(financiamientoMetadata.description).toContain("48 cuotas");

    const { container } = render(<FinanciamientoPage />);

    expect(container.querySelector("header")).toBeInTheDocument();
    expect(container.querySelector("h1")).toBeInTheDocument();
    expect(container.querySelector("main")).toBeInTheDocument();
    expect(container.querySelector("footer")).toBeInTheDocument();

    const sections = Array.from(
      container.querySelectorAll<HTMLElement>("[data-financiamiento-section]"),
    ).map((el) => el.getAttribute("data-financiamiento-section"));
    expect(sections).toEqual(["hero", "plans", "self-pay", "simulator", "faq"]);

    // Estado inicial compacto: solo muestra la Pregunta 1 (gasto mensual + botón Siguiente deshabilitado)
    // y NO muestra todavía la Pregunta 2, ni opciones de pago, ni slider de "Valor estimado del proyecto"
    expect(screen.getByTestId("financing-bill-manual-input")).toBeInTheDocument();
    expect(screen.getByTestId("financing-bill-slider")).toBeInTheDocument();
    expect(screen.getByTestId("financing-step-1-next")).toBeDisabled();
    expect(screen.queryByTestId("financing-solution-on-grid")).toBeNull();
    expect(screen.queryByLabelText(/Pie inicial/i)).toBeNull();
    expect(screen.queryByLabelText(/Valor estimado del proyecto/i)).toBeNull();

    // Hero split: imagen derecha, badge limpio y 3 cifras (10 %, 48, 24)
    const heroImg = container.querySelector<HTMLImageElement>(".sw-fin-hero-img");
    expect(heroImg).toHaveAttribute("src", "/assets/plates/pillar-1-ahorro.jpg");
    const heroPill = container.querySelector<HTMLElement>(".sw-fin-hero-pill");
    expect(heroPill?.textContent?.trim()).toBe("Financiamiento residencial");
    const heroText =
      container.querySelector('[data-financiamiento-section="hero"]')
        ?.textContent ?? "";
    expect(heroText).toContain("10 %");
    expect(heroText).toContain("48");
    expect(heroText).toContain("Cuotas con convenio");
    expect(heroText).toContain("24");

    // 3 tarjetas de pago: título actualizado y hitos 75 % / 25 % en Tarjeta 1
    const plansHeading = container.querySelector<HTMLElement>(
      '[data-financiamiento-section="plans"] h2',
    );
    expect(plansHeading).toHaveAttribute(
      "aria-label",
      "3 formas de pagar tu solución solar",
    );
    const planCards = Array.from(
      container.querySelectorAll<HTMLElement>("article.sw-fin-plan-card"),
    );
    expect(planCards).toHaveLength(3);
    expect(planCards[0].textContent).toContain("La que más ahorra");
    expect(planCards[0].textContent).toContain("10 % de descuento");
    expect(planCards[0].textContent).not.toContain("Transferencia bancaria · 50 % / 50 %");
    const card0Items = Array.from(
      planCards[0].querySelectorAll<HTMLLIElement>("li"),
    ).map((li) => li.textContent?.trim());
    expect(card0Items).toEqual([
      "10 % de descuento directo sobre el total de tu proyecto.",
      "Pagas el 75 % al iniciar la instalación.",
      "Pagas el 25 % restante al finalizar la instalación en tu casa.",
    ]);
    expect(
      planCards[0].querySelector('[data-plan-icon="savings"]'),
    ).toBeInTheDocument();
    expect(planCards[1].textContent).toContain("La más flexible");
    expect(planCards[1].textContent).toContain("48 cuotas sin interés");
    expect(
      planCards[1].querySelector('[data-plan-icon="flexible"]'),
    ).toBeInTheDocument();
    expect(planCards[2].textContent).toContain("Con pago inicial");
    expect(planCards[2].textContent).toContain("24 cuotas sin interés");
    expect(
      planCards[2].querySelector('[data-plan-icon="downpayment"]'),
    ).toBeInTheDocument();
    expect(container.querySelector(".sw-fin-transfer-banner")).toBeNull();

    // Autopago solar con foto del proyecto y palabra «generan» acentuada en color de marca
    const accentWord = container.querySelector<HTMLElement>(
      '[data-financiamiento-section="self-pay"] .sw-fin-accent-word',
    );
    expect(accentWord).not.toBeNull();
    expect(accentWord?.textContent?.trim()).toBe("generan");
    const aboutImg = container.querySelector<HTMLImageElement>(
      ".sw-fin-about-img",
    );
    expect(aboutImg).toHaveAttribute(
      "src",
      "/assets/postventa/monitoreo-uso.jpg",
    );
    expect(container.querySelector(".sw-fin-steps-grid")).toBeNull();
  });

  it("avanza Paso 1 (con Enter o Siguiente, bloqueado en 0) → Paso 2 (solución sola) → expande formulario completo con animación pop y desbloquea la simulación", () => {
    const { container } = render(<FinanciamientoPage />);

    // Estado inicial vacío: tarjeta izquierda en etapa "bill", derecha en "—" y botón deshabilitado
    const controlsCard = container.querySelector<HTMLElement>(
      ".sw-fin-controls-card",
    );
    expect(controlsCard).toHaveAttribute("data-wizard-stage", "bill");
    expect(screen.getByTestId("financing-net-payable")).toHaveTextContent("—");
    expect(screen.getByTestId("financing-project-amount")).toHaveTextContent(
      "—",
    );
    expect(
      screen.getByTestId("financing-monthly-installment"),
    ).toHaveTextContent("—");
    expect(screen.getByTestId("financing-coverage-pct")).toHaveTextContent("—");
    expect(screen.getByTestId("financing-pending-checklist")).toBeInTheDocument();
    expect(
      screen.getByTestId("financing-cotizador-cta-disabled"),
    ).toBeDisabled();
    expect(screen.queryByTestId("financing-cotizador-cta")).toBeNull();

    // Presionar Enter con valor 0 NO avanza al Paso 2; barra de progreso muestra Paso 1 de 2 · 50 %
    const progressEl = screen.getByTestId("financing-wizard-progress");
    expect(progressEl).toHaveTextContent("Paso 1 de 2");
    expect(progressEl).toHaveTextContent("50 %");
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "50",
    );

    const manualInputStep1 = screen.getByTestId("financing-bill-manual-input");
    const nextBtn = screen.getByTestId("financing-step-1-next");
    expect(nextBtn).toBeDisabled();
    fireEvent.keyDown(manualInputStep1, { key: "Enter" });
    expect(controlsCard).toHaveAttribute("data-wizard-stage", "bill");

    // Paso 1: ingresar gasto manual de $110.000 CLP y avanzar con Enter
    fireEvent.change(manualInputStep1, { target: { value: "110000" } });
    expect(manualInputStep1).toHaveValue("110.000");
    expect(nextBtn).not.toBeDisabled();
    fireEvent.keyDown(manualInputStep1, { key: "Enter" });

    // Ahora está en Paso 2 (solo la pregunta de solución visible, barra en Paso 2 de 2 · 100 %, precios dinámicos y animación pop)
    expect(controlsCard).toHaveAttribute("data-wizard-stage", "solution");
    const progressStep2 = screen.getByTestId("financing-wizard-progress");
    expect(progressStep2).toHaveTextContent("Paso 2 de 2");
    expect(progressStep2).toHaveTextContent("100 %");
    expect(screen.getByRole("progressbar")).toHaveAttribute(
      "aria-valuenow",
      "100",
    );
    expect(screen.queryByTestId("financing-bill-manual-input")).toBeNull();
    expect(screen.queryByLabelText(/Pie inicial/i)).toBeNull();
    expect(
      screen.getByTestId("financing-solution-price-on-grid"),
    ).toHaveTextContent("$5.100.000");
    expect(
      screen.getByTestId("financing-solution-price-hibrido").textContent,
    ).toMatch(/^\$/);
    expect(
      screen.getByTestId("financing-solution-price-off-grid").textContent,
    ).toMatch(/^\$/);
    expect(screen.getByTestId("financing-solution-on-grid")).toHaveClass(
      "sw-fin-pop-item",
    );

    // Aún falta elegir solución -> derecha sigue mostrando "—"
    expect(screen.getByTestId("financing-net-payable")).toHaveTextContent("—");

    // Paso 2: elegir On-Grid -> expande el formulario completo, desaparece la barra de progreso y desbloquea la simulación
    fireEvent.click(screen.getByTestId("financing-solution-on-grid"));
    expect(controlsCard).toHaveAttribute("data-wizard-stage", "expanded");
    expect(screen.queryByTestId("financing-wizard-progress")).toBeNull();
    expect(screen.getByTestId("financing-bill-manual-input")).toHaveValue(
      "110.000",
    );

    // On-Grid ($110.000 Enel -> 6 paneles * $850.000 = $5.100.000), Santander, 48 cuotas, pie 0 %, cuenta $110.000
    // 1er tercio: Cuota mensual (izq.) + Valor del proyecto (der.) preceden al 2do tercio (Valor neto en Aqua Splash)
    const installmentEl = screen.getByTestId("financing-monthly-installment");
    const projectEl = screen.getByTestId("financing-project-amount");
    const netEl = screen.getByTestId("financing-net-payable");
    expect(
      Boolean(
        installmentEl.compareDocumentPosition(netEl) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
    expect(
      Boolean(
        projectEl.compareDocumentPosition(netEl) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);
    expect(netEl).toHaveClass("sw-fin-metric-amount", "sw-fin-metric-amount--aqua");
    expect(projectEl).toHaveTextContent("$5.100.000 CLP");
    expect(netEl).toHaveTextContent("$0");
    expect(screen.getByTestId("financing-coverage-badge")).toHaveTextContent(
      "+$3.750 a favor / mes · 100 % cubierto por tus paneles",
    );
    expect(installmentEl).toHaveTextContent("$106.250 / mes");
    expect(screen.getByTestId("financing-coverage-pct")).toHaveTextContent(
      "100 %",
    );

    // El resumen derecho NO debe repetir Pie inicial ni Interés total
    const resultCardText =
      container.querySelector("aside.sw-fin-result-card")?.textContent ?? "";
    expect(resultCardText).not.toContain("Pie inicial");
    expect(resultCardText).not.toContain("Interés total");

    // Subir pie inicial a 25 % y cambiar a Otros bancos (24 cuotas)
    const downPaymentSlider = screen.getByLabelText(/Pie inicial/i);
    fireEvent.change(downPaymentSlider, { target: { value: "25" } });
    expect(
      screen.getByTestId("financing-down-payment-readout"),
    ).toHaveTextContent("25 % ($1.275.000)");

    fireEvent.click(
      screen.getByRole("button", { name: /Otros bancos\s*Hasta 24 cuotas/i }),
    );
    // Cuota = ($5.100.000 - $1.275.000) / 24 = $159.375 -> Neto = $159.375 - $110.000 = $49.375
    expect(screen.getByTestId("financing-net-payable")).toHaveTextContent(
      "$49.375",
    );
    expect(screen.getByTestId("financing-monthly-installment")).toHaveTextContent(
      "$159.375 / mes",
    );
    expect(screen.getByTestId("financing-coverage-badge")).toHaveTextContent(
      "69 % cubierto por tus paneles",
    );
    expect(screen.getByTestId("financing-cotizador-cta")).toHaveAttribute(
      "href",
      "/cotizador?sistema=On-Grid&boleta=110000&pago=cuotas&banco=otros-bancos&cuotas=24&pie=25",
    );

    // Al volver de Otros bancos (24) a Itaú o Santander, restaura automáticamente a 48 cuotas y recalcula el neto
    fireEvent.click(
      screen.getByRole("button", { name: /Itaú\s*Hasta 48 cuotas/i }),
    );
    // Cuota = ($5.100.000 - $1.275.000) / 48 = $79.688 -> Neto = $0 / mes (+$30.312 a favor)
    expect(screen.getByTestId("financing-monthly-installment")).toHaveTextContent(
      "$79.688 / mes",
    );
    expect(screen.getByTestId("financing-net-payable")).toHaveTextContent("$0");
    expect(screen.getByTestId("financing-cotizador-cta")).toHaveAttribute(
      "href",
      "/cotizador?sistema=On-Grid&boleta=110000&pago=cuotas&banco=itau&cuotas=48&pie=25",
    );

    // Cambiar a Transferencia 75/25 (-10 %)
    fireEvent.click(
      screen.getByRole("tab", { name: /Transferencia 75\/25/i }),
    );
    expect(screen.getByTestId("financing-transfer-total")).toHaveTextContent(
      "$4.590.000",
    );
    expect(screen.getByTestId("financing-cotizador-cta")).toHaveAttribute(
      "href",
      "/cotizador?sistema=On-Grid&boleta=110000&pago=transferencia&descuento=10",
    );

    // Permite ingreso manual sobre el máximo del slider ($500.000) hasta $1.000.000 y cambio a modo kWh en modo expandido
    const manualInput = screen.getByTestId("financing-bill-manual-input");
    fireEvent.change(manualInput, { target: { value: "650000" } });
    expect(manualInput).toHaveValue("650.000");
    fireEvent.change(manualInput, { target: { value: "1500000" } });
    expect(manualInput).toHaveValue("1.000.000");

    fireEvent.click(screen.getByRole("button", { name: /Consumo en kWh/i }));
    fireEvent.change(manualInput, { target: { value: "500" } });
    expect(manualInput).toHaveValue("500");
    expect(screen.getByTestId("financing-bill-equiv").textContent).toContain(
      "$",
    );

    // Sin origen=cotizador no aparece el segundo botón "Volver al cotizador"
    expect(screen.queryByTestId("financing-back-to-cotizador")).toBeNull();
  });

  it("precarga sistema, monto exacto del proyecto y boleta mensual cuando llega con query params", () => {
    window.history.replaceState(
      {},
      "",
      "/financiamiento?sistema=H%C3%ADbrido&proyecto=6550000&boleta=90000&banco=santander&cuotas=48#simulador-financiamiento",
    );

    render(<FinanciamientoPage />);

    expect(screen.getByTestId("financing-prefill-badge")).toHaveTextContent(
      "Valores cargados desde tu cotización · Sistema Híbrido",
    );
    expect(screen.getByTestId("financing-project-amount")).toHaveTextContent(
      "$6.550.000 CLP",
    );
    // Cuota = Math.round(6.550.000 / 48) = $136.458 -> Neto = $136.458 - $90.000 = $46.458
    expect(screen.getByTestId("financing-monthly-installment")).toHaveTextContent(
      "$136.458 / mes",
    );
    expect(screen.getByTestId("financing-net-payable")).toHaveTextContent(
      "$46.458",
    );
    expect(screen.getByTestId("financing-coverage-badge")).toHaveTextContent(
      "66 % cubierto por tus paneles",
    );

    // Restaurar URL limpia para otros tests
    window.history.replaceState({}, "", "/financiamiento");
  });

  it("respeta 100 % la paleta oficial Platino & Aqua Splash y cero text-transform uppercase en financiamiento.css", () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/financiamiento.css"),
      "utf-8",
    );
    expect(findRetiredPaletteMatches(css)).toEqual([]);
    expect(css).not.toMatch(/text-transform:\s*uppercase/i);
  });
});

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

    // Slider de cuenta de luz ubicado arriba del slider de pie inicial
    const billSlider = screen.getByLabelText(/Tu cuenta de luz mensual actual/i);
    const downPaymentSliderEl = screen.getByLabelText(/Pie inicial/i);
    expect(
      Boolean(
        billSlider.compareDocumentPosition(downPaymentSliderEl) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ).toBe(true);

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

  it("muestra valor neto a pagar en grande, elimina Pie inicial e Interés total del resumen, actualiza cuota, % cubierto y modo transferencia 75/25", () => {
    const { container } = render(<FinanciamientoPage />);

    // Por defecto (calculado en vivo desde precios Super Admin):
    // On-Grid ($110.000 Enel -> 6 paneles * $850.000 = $5.100.000), Santander, 48 cuotas, pie 0 %, cuenta $110.000
    // Cuota = $106.250 -> Valor neto = $0 / mes y +$3.750 a favor / mes · 100 % cubierto
    expect(screen.getByTestId("financing-net-payable")).toHaveTextContent("$0");
    expect(screen.getByTestId("financing-coverage-badge")).toHaveTextContent(
      "+$3.750 a favor / mes · 100 % cubierto por tus paneles",
    );
    expect(screen.getByTestId("financing-monthly-installment")).toHaveTextContent(
      "$106.250 / mes",
    );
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
    // Sin origen=cotizador no aparece el segundo botón "Volver al cotizador"
    expect(screen.queryByTestId("financing-back-to-cotizador")).toBeNull();
  });

  it("precarga sistema, monto exacto del proyecto y boleta mensual cuando llega desde /cotizador, muestra Volver al cotizador y alerta si cambió sistema/boleta/proyecto", () => {
    mockFinPush.mockReset();
    window.history.replaceState(
      {},
      "",
      "/financiamiento?sistema=H%C3%ADbrido&proyecto=6550000&boleta=90000&banco=santander&cuotas=48&origen=cotizador#simulador-financiamiento",
    );

    render(<FinanciamientoPage />);

    expect(screen.getByTestId("financing-prefill-badge")).toHaveTextContent(
      "Valores cargados desde tu cotización · Sistema Híbrido",
    );
    expect(screen.getByTestId("financing-back-to-cotizador")).toHaveAttribute(
      "href",
      "/cotizador?restaurar=1",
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

    // 1) Si solo cambia pie inicial (sin tocar sistema, boleta ni proyecto), vuelve directo sin modal
    fireEvent.change(screen.getByLabelText(/Pie inicial/i), {
      target: { value: "20" },
    });
    fireEvent.click(screen.getByTestId("financing-cotizador-cta"));
    expect(screen.queryByTestId("financing-changes-modal")).toBeNull();
    expect(mockFinPush).toHaveBeenCalledWith(
      "/cotizador?sistema=H%C3%ADbrido&boleta=90000&pago=cuotas&banco=santander&cuotas=48&pie=20&restaurar=1",
    );

    // 2) Si cambia la boleta mensual, muestra el aviso de cambios antes de volver
    mockFinPush.mockReset();
    fireEvent.change(screen.getByLabelText(/Tu cuenta de luz mensual actual/i), {
      target: { value: "150000" },
    });
    fireEvent.click(screen.getByTestId("financing-cotizador-cta"));
    const modal = screen.getByTestId("financing-changes-modal");
    expect(modal).toHaveTextContent("Cuenta de luz mensual: $90.000 → $150.000");

    fireEvent.click(screen.getByTestId("financing-confirm-apply-changes"));
    expect(mockFinPush).toHaveBeenCalledWith(
      "/cotizador?sistema=H%C3%ADbrido&boleta=150000&pago=cuotas&banco=santander&cuotas=48&pie=20&restaurar=1",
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

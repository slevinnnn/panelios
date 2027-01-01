import fs from "node:fs";
import path from "node:path";
import React from "react";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AssistantProvider } from "@/components/AssistantContext";
import { AssistantTriggerButton } from "@/components/AssistantTriggerButton";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

const mockUsePathname = vi.fn<() => string>(() => "/");

vi.mock("next/navigation", () => ({
  usePathname: () => mockUsePathname(),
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

describe("Asesor Panelios UI (botón MetallicPaint + AssistantDrawer)", () => {
  beforeEach(() => {
    mockUsePathname.mockReturnValue("/");
    window.sessionStorage.clear();
  });

  it("muestra estado hero-match en inicio sin scroll y estado #a7f0f3 metálico al animar; se oculta en /ingresar y /administrador", () => {
    const { rerender } = render(
      <AssistantProvider>
        <AssistantTriggerButton animated={false} />
      </AssistantProvider>,
    );

    const heroBtn = screen.getByTestId("assistant-trigger-btn");
    expect(heroBtn).toHaveAttribute("data-metallic-active", "false");
    expect(heroBtn).toHaveClass("is-hero-match");
    expect(heroBtn).toHaveTextContent("Asesor IA");

    rerender(
      <AssistantProvider>
        <AssistantTriggerButton animated={true} />
      </AssistantProvider>,
    );
    const metallicBtn = screen.getByTestId("assistant-trigger-btn");
    expect(metallicBtn).toHaveAttribute("data-metallic-active", "true");
    expect(metallicBtn).toHaveClass("is-metallic");

    mockUsePathname.mockReturnValue("/ingresar");
    rerender(
      <AssistantProvider>
        <AssistantTriggerButton animated={true} />
      </AssistantProvider>,
    );
    expect(screen.queryByTestId("assistant-trigger-btn")).toBeNull();

    mockUsePathname.mockReturnValue("/administrador");
    rerender(
      <AssistantProvider>
        <AssistantTriggerButton animated={true} />
      </AssistantProvider>,
    );
    expect(screen.queryByTestId("assistant-trigger-btn")).toBeNull();
  });

  it("abre el drawer, envía consulta a /api/asistente y renderiza botones deterministas de cierre comercial", async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      ok: true,
      status: 200,
      json: async () => ({
        ok: true,
        reply:
          "Para $120.000/mes te recomiendo un sistema Híbrido con respaldo ante cortes.",
        actions: [
          {
            id: "quote-with-data",
            label: "Cotizar con estos datos",
            href: "/cotizador?sistema=H%C3%ADbrido&boleta=120000",
            variant: "primary",
          },
          {
            id: "whatsapp-handoff",
            label: "Hablar por WhatsApp",
            href: "https://wa.me/56965919089?text=Hola",
            variant: "whatsapp",
            external: true,
          },
        ],
      }),
    });
    globalThis.fetch = fetchMock as unknown as typeof globalThis.fetch;

    mockUsePathname.mockReturnValue("/financiamiento");
    render(
      <AssistantProvider>
        <AssistantTriggerButton animated={true} />
      </AssistantProvider>,
    );

    fireEvent.click(screen.getByTestId("assistant-trigger-btn"));
    expect(screen.getByTestId("assistant-drawer")).toBeInTheDocument();

    const input = screen.getByTestId("assistant-input");
    fireEvent.change(input, {
      target: { value: "Pago $120.000 de luz, ¿me conviene Híbrido?" },
    });
    fireEvent.click(screen.getByTestId("assistant-send-btn"));

    await waitFor(() => {
      expect(
        screen.getByText(/te recomiendo un sistema Híbrido/i),
      ).toBeInTheDocument();
    });

    expect(
      screen.getByRole("link", { name: /Cotizar con estos datos/i }),
    ).toHaveAttribute("href", "/cotizador?sistema=H%C3%ADbrido&boleta=120000");
    expect(
      screen.getByRole("link", { name: /Hablar por WhatsApp/i }),
    ).toHaveAttribute("href", "https://wa.me/56965919089?text=Hola");
  });

  it("respeta 100 % la paleta oficial Platino & Aqua Splash y cero text-transform uppercase en assistant.css", () => {
    const css = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/assistant.css"),
      "utf-8",
    );
    expect(findRetiredPaletteMatches(css)).toEqual([]);
    expect(css).not.toMatch(/text-transform:\s*uppercase/i);
  });
});

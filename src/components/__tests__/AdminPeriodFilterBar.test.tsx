import fs from "node:fs";
import path from "node:path";
import React from "react";
import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { AdminPeriodFilterBar } from "@/components/AdminPeriodFilterBar";
import { SPANISH_MONTH_OPTIONS } from "@/lib/admin-quotes-logic";
import { findRetiredPaletteMatches } from "@/lib/palette-audit";

describe("AdminPeriodFilterBar (Spec 014 — T3)", () => {
  it("renderiza región semántica, labels explícitos, opciones completas y oculta el botón de reset en histórico completo", () => {
    render(
      <AdminPeriodFilterBar
        period={{ year: "all", month: "all" }}
        availableYears={[2026, 2025, 2024]}
        onYearChange={vi.fn()}
        onMonthChange={vi.fn()}
        onReset={vi.fn()}
      />
    );

    const region = screen.getByRole("region", { name: "Filtro por período" });
    expect(region.tagName).toBe("SECTION");

    const yearSelect = within(region).getByLabelText("Año") as HTMLSelectElement;
    const monthSelect = within(region).getByLabelText("Mes") as HTMLSelectElement;

    expect(yearSelect.value).toBe("all");
    expect(monthSelect.value).toBe("all");

    const yearOptions = Array.from(yearSelect.options).map((opt) => ({
      value: opt.value,
      label: opt.textContent,
    }));
    expect(yearOptions).toEqual([
      { value: "all", label: "Todos los años" },
      { value: "2026", label: "2026" },
      { value: "2025", label: "2025" },
      { value: "2024", label: "2024" },
    ]);

    const monthOptions = Array.from(monthSelect.options).map((opt) => ({
      value: opt.value,
      label: opt.textContent,
    }));
    expect(monthOptions).toEqual([
      { value: "all", label: "Todos los meses" },
      ...SPANISH_MONTH_OPTIONS.map((m) => ({
        value: String(m.value),
        label: m.label,
      })),
    ]);

    const badge = within(region).getByText("Histórico completo");
    expect(badge.className).toContain("tabular-num");
    expect(badge.className).not.toContain("is-active");

    expect(
      within(region).queryByRole("button", { name: "Ver todo el histórico" })
    ).toBeNull();
  });

  it("muestra insignia activa y botón de restablecimiento cuando hay año seleccionado", () => {
    render(
      <AdminPeriodFilterBar
        period={{ year: 2026, month: "all" }}
        availableYears={[2026, 2025]}
        onYearChange={vi.fn()}
        onMonthChange={vi.fn()}
        onReset={vi.fn()}
      />
    );

    const badge = screen.getByText("Año 2026");
    expect(badge.className).toContain("is-active");
    expect(badge.className).toContain("tabular-num");

    expect(
      screen.getByRole("button", { name: "Ver todo el histórico" })
    ).toBeTruthy();
  });

  it("muestra insignia de mes y año cuando ambos están activos", () => {
    render(
      <AdminPeriodFilterBar
        period={{ year: 2026, month: 4 }}
        availableYears={[2026, 2025]}
        onYearChange={vi.fn()}
        onMonthChange={vi.fn()}
        onReset={vi.fn()}
      />
    );

    const badge = screen.getByText("Abril 2026");
    expect(badge.className).toContain("is-active");
    expect(
      (screen.getByLabelText("Año") as HTMLSelectElement).value
    ).toBe("2026");
    expect(
      (screen.getByLabelText("Mes") as HTMLSelectElement).value
    ).toBe("4");
  });

  it("dispara onYearChange, onMonthChange y onReset con los valores tipados correctos", async () => {
    const user = userEvent.setup();
    const onYearChange = vi.fn();
    const onMonthChange = vi.fn();
    const onReset = vi.fn();

    const { rerender } = render(
      <AdminPeriodFilterBar
        period={{ year: "all", month: "all" }}
        availableYears={[2026, 2025]}
        onYearChange={onYearChange}
        onMonthChange={onMonthChange}
        onReset={onReset}
      />
    );

    const yearSelect = screen.getByLabelText("Año");
    const monthSelect = screen.getByLabelText("Mes");

    // Selección directa de mes desde histórico completo (CL-1)
    await user.selectOptions(monthSelect, "3");
    expect(onMonthChange).toHaveBeenCalledWith(3);

    // Selección de año específico
    await user.selectOptions(yearSelect, "2025");
    expect(onYearChange).toHaveBeenCalledWith(2025);

    // Re-render con período activo para probar retorno a "all" y botón reset (CL-2, RF-8)
    rerender(
      <AdminPeriodFilterBar
        period={{ year: 2026, month: 4 }}
        availableYears={[2026, 2025]}
        onYearChange={onYearChange}
        onMonthChange={onMonthChange}
        onReset={onReset}
      />
    );

    await user.selectOptions(screen.getByLabelText("Año"), "all");
    expect(onYearChange).toHaveBeenCalledWith("all");

    await user.selectOptions(screen.getByLabelText("Mes"), "all");
    expect(onMonthChange).toHaveBeenCalledWith("all");

    await user.click(
      screen.getByRole("button", { name: "Ver todo el histórico" })
    );
    expect(onReset).toHaveBeenCalledTimes(1);
  });

  it("define estilos .pnl-period-bar en admin-panel.css con Platino & Aqua Splash, min-height 44px y cero uppercase", () => {
    const cssPath = path.resolve(__dirname, "../admin-panel.css");
    const css = fs.readFileSync(cssPath, "utf8");

    const startIdx = css.indexOf(".pnl-period-bar");
    expect(startIdx).toBeGreaterThan(-1);

    const periodCssBlock = css.slice(startIdx);

    expect(periodCssBlock).toContain(".pnl-period-bar-badge");
    expect(periodCssBlock).toContain(".pnl-period-bar-select");
    expect(periodCssBlock).toContain(".pnl-period-bar-reset");
    expect(periodCssBlock).toContain("min-height: 44px");
    expect(periodCssBlock).toContain("tabular-nums");
    expect(periodCssBlock).not.toMatch(/text-transform\s*:\s*uppercase/i);
    expect(findRetiredPaletteMatches(periodCssBlock)).toEqual([]);
  });
});

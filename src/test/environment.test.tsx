import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { Navbar } from "@/components/Navbar";

describe("entorno de pruebas Vitest + jsdom + alias @/*", () => {
  it("renderiza JSX en jsdom con matchers de jest-dom y mocks base", () => {
    render(<div data-testid="smoke">Panelios Test Ready</div>);

    const node = screen.getByTestId("smoke");
    expect(node).toBeInTheDocument();
    expect(node).toHaveTextContent("Panelios Test Ready");
    expect(typeof window.matchMedia).toBe("function");
    expect(window.matchMedia("(prefers-reduced-motion: reduce)").matches).toBe(false);
    expect(typeof node.scrollIntoView).toBe("function");
  });

  it("resuelve el alias @/* hacia ./src/*", () => {
    expect(typeof Navbar).toBe("function");
  });
});

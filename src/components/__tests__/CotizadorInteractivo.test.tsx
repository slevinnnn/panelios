import React from "react";
import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CotizadorInteractivo } from "@/components/CotizadorInteractivo";
import {
  PLATFORM_CONFIG_UPDATED_EVENT,
  PanelWattsProvider,
} from "@/components/PanelWattsContext";
import { createDefaultPlatformConfig } from "@/lib/admin-config-logic";
import { COMUNAS_SANTIAGO } from "@/lib/cotizador-logic";

let capturedLeafletOnLoad: (() => void) | undefined;

vi.mock("next/script", () => ({
  default: ({
    src,
    strategy,
    onLoad,
  }: {
    src?: string;
    strategy?: string;
    onLoad?: () => void;
  }) => {
    capturedLeafletOnLoad = onLoad;
    return (
      <div
        data-testid="next-script"
        data-src={src}
        data-strategy={strategy}
        hidden
      />
    );
  },
}));

interface MockLeafletHandles {
  mapInstance: {
    setView: ReturnType<typeof vi.fn>;
    flyTo: ReturnType<typeof vi.fn>;
    invalidateSize: ReturnType<typeof vi.fn>;
    on: ReturnType<typeof vi.fn>;
    remove: ReturnType<typeof vi.fn>;
    triggerClick: (lat: number, lng: number) => void;
  };
  markerInstance: {
    addTo: ReturnType<typeof vi.fn>;
    setLatLng: ReturnType<typeof vi.fn>;
    getLatLng: ReturnType<typeof vi.fn>;
    on: ReturnType<typeof vi.fn>;
    triggerDragEnd: (lat: number, lng: number) => void;
  };
  L: {
    map: ReturnType<typeof vi.fn>;
    tileLayer: ReturnType<typeof vi.fn>;
    divIcon: ReturnType<typeof vi.fn>;
    marker: ReturnType<typeof vi.fn>;
  };
}

function createMockLeaflet(): MockLeafletHandles {
  let mapClickHandler:
    | ((e: { latlng: { lat: number; lng: number } }) => void)
    | undefined;
  let markerDragHandler: (() => void) | undefined;
  let currentMarkerLatLng = { lat: -33.5227, lng: -70.5983 };

  const mapInstance = {
    setView: vi.fn(),
    flyTo: vi.fn(),
    invalidateSize: vi.fn(),
    on: vi.fn(
      (
        event: string,
        handler: (e: { latlng: { lat: number; lng: number } }) => void
      ) => {
        if (event === "click") mapClickHandler = handler;
      }
    ),
    remove: vi.fn(),
    triggerClick(lat: number, lng: number) {
      mapClickHandler?.({ latlng: { lat, lng } });
    },
  };
  mapInstance.setView.mockReturnValue(mapInstance);

  const markerInstance = {
    addTo: vi.fn(),
    setLatLng: vi.fn((coords: [number, number] | { lat: number; lng: number }) => {
      if (Array.isArray(coords)) {
        currentMarkerLatLng = { lat: coords[0], lng: coords[1] };
      } else {
        currentMarkerLatLng = { lat: coords.lat, lng: coords.lng };
      }
    }),
    getLatLng: vi.fn(() => currentMarkerLatLng),
    on: vi.fn((event: string, handler: () => void) => {
      if (event === "dragend") markerDragHandler = handler;
    }),
    triggerDragEnd(lat: number, lng: number) {
      currentMarkerLatLng = { lat, lng };
      markerDragHandler?.();
    },
  };
  markerInstance.addTo.mockReturnValue(markerInstance);

  const tileLayerInstance = {
    addTo: vi.fn(),
  };

  const L = {
    map: vi.fn(() => mapInstance),
    tileLayer: vi.fn(() => tileLayerInstance),
    divIcon: vi.fn((opts: unknown) => opts),
    marker: vi.fn(() => markerInstance),
  };

  return { mapInstance, markerInstance, L };
}

function advanceToStep(
  container: HTMLElement,
  targetStep: number,
  options?: {
    roof?: string;
    billClp?: number;
    system?: "On-Grid" | "Híbrido" | "Off-Grid";
    comuna?: string;
    utilityName?: string;
  }
) {
  const nextBtn = container.querySelector<HTMLButtonElement>("#nextBtn")!;

  if (targetStep >= 2) {
    fireEvent.click(container.querySelector('[data-owner="owner"]')!);
    fireEvent.click(nextBtn);
  }

  if (targetStep >= 3) {
    if (options?.comuna) {
      const input = container.querySelector<HTMLInputElement>("#comunaInput")!;
      fireEvent.focus(input);
      const optBtn = Array.from(
        container.querySelectorAll<HTMLButtonElement>(".comuna-option")
      ).find((b) => b.textContent === options.comuna);
      if (optBtn) fireEvent.click(optBtn);
      if (options.utilityName) {
        const chip = Array.from(
          container.querySelectorAll<HTMLButtonElement>(".utility-chip-btn")
        ).find((b) => b.textContent === options.utilityName);
        if (chip) fireEvent.click(chip);
      }
    }
    const confirmPin = container.querySelector<HTMLInputElement>(
      "#confirmPinCheckbox"
    );
    if (confirmPin && !confirmPin.checked) {
      fireEvent.click(confirmPin);
    }
    fireEvent.click(nextBtn);
  }

  if (targetStep >= 4) {
    const roof = options?.roof ?? "teja-asfaltica";
    fireEvent.click(container.querySelector(`[data-roof="${roof}"]`)!);
    fireEvent.click(nextBtn);
  }

  if (targetStep >= 5) {
    const slider = container.querySelector<HTMLInputElement>("#billSlider")!;
    fireEvent.change(slider, {
      target: { value: String(options?.billClp ?? 80000) },
    });
    fireEvent.click(nextBtn);
  }

  if (targetStep >= 6) {
    const sys = options?.system ?? "On-Grid";
    fireEvent.click(container.querySelector(`[data-system="${sys}"]`)!);
    fireEvent.click(nextBtn);
  }

  if (targetStep >= 7) {
    fireEvent.click(nextBtn);
  }
}

describe("CotizadorInteractivo (Spec 007 T4: RF-2 a RF-14, RNF-1 a RNF-4, CL-1 a CL-9)", () => {
  let originalGetContext: typeof HTMLCanvasElement.prototype.getContext;
  let originalFetch: typeof globalThis.fetch;

  beforeEach(() => {
    capturedLeafletOnLoad = undefined;
    window.history.replaceState({}, "", "/cotizador");
    originalGetContext = HTMLCanvasElement.prototype.getContext;
    originalFetch = globalThis.fetch;
    HTMLCanvasElement.prototype.getContext = vi.fn(() => null);
    delete (window as unknown as { L?: unknown }).L;
  });

  afterEach(() => {
    vi.useRealTimers();
    vi.restoreAllMocks();
    HTMLCanvasElement.prototype.getContext = originalGetContext;
    globalThis.fetch = originalFetch;
    delete (window as unknown as { L?: unknown }).L;
  });

  it("renderiza estructura 1:1 en .panelios-cotizador-root sin Navbar/Footer, con ambos lockups PANELIOS a '/', progreso inicial y #stageLegendTooltip con los 3 SVG isométricos (RF-2, RF-3, RF-4)", () => {
    const { container } = render(<CotizadorInteractivo />);

    expect(container.querySelector(".panelios-cotizador-root")).not.toBeNull();
    expect(container.querySelector("nav")).toBeNull();
    expect(container.querySelector("footer")).toBeNull();

    const brandLinks = Array.from(
      container.querySelectorAll<HTMLAnchorElement>("a.brand-lockup")
    );
    expect(brandLinks).toHaveLength(2);
    for (const link of brandLinks) {
      expect(link.getAttribute("href")).toBe("/");
      expect(link.getAttribute("aria-label")).toBe("Panelios — Volver al inicio");
      expect(link.querySelector(".brand-name")?.textContent).toBe("PANELIOS");
      const svg = link.querySelector("svg.brand-mark");
      expect(svg).not.toBeNull();
      expect(svg?.querySelectorAll("polygon")).toHaveLength(11);
    }

    expect(container.querySelector("#stageStatus")?.textContent).toBe(
      "Casa base lista"
    );
    expect(container.querySelector("#stepCounter")?.textContent).toBe(
      "Paso 1 de 7"
    );
    expect(container.querySelector("#stepPct")?.textContent).toBe("14%");
    expect(container.querySelector("#mobileMiniSummary")?.textContent).toBe(
      "Paso 1/7"
    );
    expect(container.querySelector("#specSys")?.textContent).toBe("Por definir");
    expect(container.querySelector("#specRoof")?.textContent).toBe("Base");
    expect(container.querySelector("#specPanels")?.textContent).toBe("—");
    expect(container.querySelector("#specGen")?.textContent).toBe("—");

    // Tooltip de leyenda del escenario con los 3 SVG isométricos exactos
    const legend = container.querySelector("#stageLegendTooltip");
    expect(legend).not.toBeNull();
    expect(legend?.querySelector(".tt-title")?.textContent).toBe(
      "Elementos de tu casa solar"
    );
    expect(legend?.querySelectorAll(".tt-thumb svg")).toHaveLength(3);
    expect(legend?.querySelector("#ttPanelPoly")?.getAttribute("fill")).toBe(
      "#12325c"
    );
    expect(legend?.querySelector("#ttPanelDesc")?.textContent).toBe(
      "Monocristalino Tier 1 585W+ · 585W+ por panel"
    );
    expect(legend?.querySelector("#ttInvDesc")?.textContent).toBe(
      "Convierte la energía solar en electricidad utilizable para tu hogar."
    );
    expect(legend?.querySelector("#ttBatDesc")?.textContent).toBe(
      "Almacenamiento en muro para respaldo ante cortes en sistemas Híbrido y Off-Grid."
    );

    // Único H1 de la página en Paso 1
    const h1s = container.querySelectorAll("h1");
    expect(h1s).toHaveLength(1);
    expect(h1s[0].textContent).toBe("¿Cuál es tu relación con la propiedad?");

    // Leaflet script afterInteractive
    const scriptEl = screen.getByTestId("next-script");
    expect(scriptEl).toHaveAttribute(
      "data-src",
      "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"
    );
    expect(scriptEl).toHaveAttribute("data-strategy", "afterInteractive");
  });

  it("Paso 1: bloquea a arrendatarios y desbloquea al cambiar a tercero o dueño (RF-7, CL-1)", () => {
    const { container } = render(<CotizadorInteractivo />);
    const backBtn = container.querySelector<HTMLButtonElement>("#backBtn")!;
    const nextBtn = container.querySelector<HTMLButtonElement>("#nextBtn")!;
    const tenantNotice = container.querySelector("#tenantNotice")!;

    expect(backBtn.disabled).toBe(true);
    expect(nextBtn.disabled).toBe(true);
    expect(tenantNotice.classList.contains("visible")).toBe(false);

    // Selecciona arrendatario -> bloquea
    fireEvent.click(container.querySelector('[data-owner="tenant"]')!);
    expect(tenantNotice.classList.contains("visible")).toBe(true);
    expect(tenantNotice.textContent).toContain(
      "Por el momento no contamos con instalación directa para arrendatarios"
    );
    expect(container.querySelector("#stageStatus")?.textContent).toBe(
      "Requiere autorización del dueño"
    );
    expect(nextBtn.disabled).toBe(true);

    // Cambia a tercero -> desbloquea
    fireEvent.click(container.querySelector('[data-owner="third"]')!);
    expect(tenantNotice.classList.contains("visible")).toBe(false);
    expect(container.querySelector("#stageStatus")?.textContent).toBe(
      "Propiedad verificada"
    );
    expect(nextBtn.disabled).toBe(false);
  });

  it("Paso 2: combobox de 37 comunas con debounce de 300 ms sin tildes, cierre fuera y 4 comunas multi-distribuidora (RF-8, CL-2)", () => {
    vi.useFakeTimers();
    const { container } = render(<CotizadorInteractivo />);
    advanceToStep(container, 2);

    const comunaInput = container.querySelector<HTMLInputElement>("#comunaInput")!;
    const dropdown = container.querySelector("#comunaDropdown")!;
    const toggleBtn = container.querySelector<HTMLButtonElement>("#comunaToggleBtn")!;
    const nextBtn = container.querySelector<HTMLButtonElement>("#nextBtn")!;

    const confirmPin = container.querySelector<HTMLInputElement>(
      "#confirmPinCheckbox"
    )!;
    expect(comunaInput.value).toBe("La Florida");
    // Paso 2 exige confirmar el pin sobre la casa para habilitar Siguiente
    expect(confirmPin.checked).toBe(false);
    expect(nextBtn.disabled).toBe(true);
    fireEvent.click(confirmPin);
    expect(nextBtn.disabled).toBe(false);

    // Abrir por botón muestra las 37 comunas
    fireEvent.click(toggleBtn);
    expect(dropdown.classList.contains("open")).toBe(true);
    expect(dropdown.querySelectorAll(".comuna-option")).toHaveLength(
      COMUNAS_SANTIAGO.length
    );

    // Filtrar sin tilde con debounce de 300 ms ("nunoa" -> Ñuñoa)
    fireEvent.change(comunaInput, { target: { value: "nunoa" } });
    act(() => {
      vi.advanceTimersByTime(250);
    });
    // Antes de 300 ms aún no ha filtrado
    expect(dropdown.querySelectorAll(".comuna-option")).toHaveLength(37);

    act(() => {
      vi.advanceTimersByTime(60);
    });
    const nunoaOptions = dropdown.querySelectorAll(".comuna-option");
    expect(nunoaOptions).toHaveLength(1);
    expect(nunoaOptions[0].textContent).toBe("Ñuñoa");

    // Sin resultados
    fireEvent.change(comunaInput, { target: { value: "comuna-inexistente" } });
    act(() => {
      vi.advanceTimersByTime(300);
    });
    expect(dropdown.querySelector(".comuna-empty")?.textContent).toBe(
      "No se encontraron comunas"
    );

    // Clic fuera cierra dropdown
    fireEvent.click(document.body);
    expect(dropdown.classList.contains("open")).toBe(false);

    // Seleccionar comuna multi-distribuidora (Puente Alto) -> utility null y bloquea Siguiente
    fireEvent.focus(comunaInput);
    const puenteAltoBtn = Array.from(
      dropdown.querySelectorAll<HTMLButtonElement>(".comuna-option")
    ).find((b) => b.textContent === "Puente Alto")!;
    fireEvent.click(puenteAltoBtn);

    expect(dropdown.classList.contains("open")).toBe(false);
    expect(container.querySelector("#coordsText")?.textContent).toBe(
      "-33.6117, -70.5758"
    );
    expect(
      container.querySelector("#comunaUtilityWrap")?.classList.contains("visible")
    ).toBe(true);
    expect(container.querySelector("#comunaUtilityPrompt")?.textContent).toBe(
      "Puente Alto tiene más de una distribuidora eléctrica. Elige cuál aparece en tu boleta:"
    );
    const chips = Array.from(
      container.querySelectorAll<HTMLButtonElement>(".utility-chip-btn")
    );
    expect(chips.map((c) => c.textContent)).toEqual(["CGE", "EEPA"]);
    expect(nextBtn.disabled).toBe(true);

    // Al elegir EEPA sigue bloqueado hasta confirmar el pin (al cambiar de comuna se reinició)
    fireEvent.click(chips[1]);
    expect(confirmPin.checked).toBe(false);
    expect(nextBtn.disabled).toBe(true);
    fireEvent.click(confirmPin);
    expect(nextBtn.disabled).toBe(false);

    // CL-2: cambiar de El Bosque (CGE) a Maipú (Enel/CGE) mantiene CGE válida y reinicia confirmación de pin
    fireEvent.focus(comunaInput);
    fireEvent.click(
      Array.from(
        dropdown.querySelectorAll<HTMLButtonElement>(".comuna-option")
      ).find((b) => b.textContent === "El Bosque")!
    );
    expect(confirmPin.checked).toBe(false);
    expect(nextBtn.disabled).toBe(true);
    fireEvent.focus(comunaInput);
    fireEvent.click(
      Array.from(
        dropdown.querySelectorAll<HTMLButtonElement>(".comuna-option")
      ).find((b) => b.textContent === "Maipú")!
    );
    fireEvent.click(confirmPin);
    expect(nextBtn.disabled).toBe(false);
    const selectedChip = container.querySelector(".utility-chip-btn.selected");
    expect(selectedChip?.textContent).toBe("CGE");
  });

  it("Paso 2: geocodificación Nominatim cubre dirección vacía, éxito (zoom 18 y 5 decimales), sin resultados y error de red (RF-8.3, CL-3)", async () => {
    const fetchMock = vi.fn();
    globalThis.fetch = fetchMock as unknown as typeof globalThis.fetch;

    const { container } = render(<CotizadorInteractivo />);
    advanceToStep(container, 2);

    const addrInput = container.querySelector<HTMLInputElement>("#addressInput")!;
    const searchBtn = container.querySelector<HTMLButtonElement>("#searchAddrBtn")!;
    const addrStatus = container.querySelector<HTMLElement>("#addrStatus")!;

    // 1. Dirección vacía
    fireEvent.click(searchBtn);
    expect(addrStatus.textContent).toBe(
      "Escribe una dirección (ej. calle y número) para buscarla en el mapa."
    );

    // 2. Éxito vía Enter
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => [{ lat: "-33.523456", lon: "-70.598765" }],
    });
    fireEvent.change(addrInput, { target: { value: "Av. Vicuña Mackenna 8420" } });
    await act(async () => {
      fireEvent.keyDown(addrInput, { key: "Enter" });
    });
    expect(fetchMock).toHaveBeenCalledWith(
      expect.stringContaining("countrycodes=cl"),
      expect.objectContaining({ headers: { Accept: "application/json" } })
    );
    expect(addrStatus.textContent).toBe(
      "✓ Dirección ubicada. Ajusta el pin exactamente sobre tu techo."
    );
    expect(container.querySelector("#coordsText")?.textContent).toBe(
      "-33.52346, -70.59877"
    );

    // 3. Sin resultados
    fetchMock.mockResolvedValueOnce({
      ok: true,
      json: async () => [],
    });
    await act(async () => {
      fireEvent.click(searchBtn);
    });
    expect(addrStatus.textContent).toBe(
      "No encontramos esa dirección exacta; prueba agregando la calle o mueve el pin manualmente."
    );

    // 4. Error de red / HTTP 500
    fetchMock.mockRejectedValueOnce(new Error("Network down"));
    await act(async () => {
      fireEvent.click(searchBtn);
    });
    expect(addrStatus.textContent).toBe(
      "No se pudo consultar el buscador automático; puedes mover el pin directo en el mapa."
    );
  });

  it("Paso 2: soporta carga diferida de Leaflet (onLoad invoca initMap en Paso 2), interacción con pin/clic y fallback seguro sin window.L (RF-8.4, CL-4)", () => {
    vi.useFakeTimers();
    const { container } = render(<CotizadorInteractivo />);
    advanceToStep(container, 2);

    // Aún sin window.L -> no lanza errores al ejecutar timer de 80 ms
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(container.querySelector("#coordsText")?.textContent).toBe(
      "-33.5227, -70.5983"
    );

    // Llega Leaflet después y dispara onLoad del Script
    const leaflet = createMockLeaflet();
    (window as unknown as { L: typeof leaflet.L }).L = leaflet.L;

    act(() => {
      capturedLeafletOnLoad?.();
    });

    expect(leaflet.L.map).toHaveBeenCalledWith("roofMap", { zoomControl: true });
    expect(leaflet.L.tileLayer).toHaveBeenCalledWith(
      expect.stringContaining("World_Imagery"),
      expect.objectContaining({ attribution: "Esri World Imagery", maxZoom: 19 })
    );
    expect(leaflet.L.marker).toHaveBeenCalledWith(
      [-33.5227, -70.5983],
      expect.objectContaining({ draggable: true })
    );

    // Clic en el mapa mueve pin y actualiza coordenadas
    act(() => {
      leaflet.mapInstance.triggerClick(-33.5101, -70.6012);
    });
    expect(leaflet.markerInstance.setLatLng).toHaveBeenCalledWith({
      lat: -33.5101,
      lng: -70.6012,
    });
    expect(container.querySelector("#coordsText")?.textContent).toBe(
      "-33.5101, -70.6012"
    );

    // Dragend actualiza coordenadas
    act(() => {
      leaflet.markerInstance.triggerDragEnd(-33.5155, -70.6099);
    });
    expect(container.querySelector("#coordsText")?.textContent).toBe(
      "-33.5155, -70.6099"
    );
  });

  it("Paso 3: muestra los 6 techos, usa 'Zinc metálico' en specs/estado y muestra aviso técnico ámbar sin bloquear en Pizarreño (RF-9)", () => {
    const { container } = render(<CotizadorInteractivo />);
    advanceToStep(container, 3);

    const nextBtn = container.querySelector<HTMLButtonElement>("#nextBtn")!;
    expect(nextBtn.disabled).toBe(true);
    expect(container.querySelectorAll("[data-roof]")).toHaveLength(6);

    fireEvent.click(container.querySelector('[data-roof="zinc"]')!);
    expect(container.querySelector("#specRoof")?.textContent).toBe(
      "Zinc metálico"
    );
    expect(container.querySelector("#stageStatus")?.textContent).toBe(
      "Instalando techo de zinc metálico"
    );
    expect(
      container.querySelector("#pizarrenoNotice")?.classList.contains("visible")
    ).toBe(false);
    expect(nextBtn.disabled).toBe(false);

    fireEvent.click(container.querySelector('[data-roof="pizarreno"]')!);
    expect(
      container.querySelector("#pizarrenoNotice")?.classList.contains("visible")
    ).toBe(true);
    expect(container.querySelector("#stageStatus")?.textContent).toBe(
      "Instalando techo de pizarreño"
    );
    expect(nextBtn.disabled).toBe(false);
  });

  it("Paso 4: retardo de 500 ms con cancelación, conversión CLP↔kWh preservando billClp y regreso a $0 (RF-10, CL-5)", () => {
    vi.useFakeTimers();
    const { container } = render(<CotizadorInteractivo />);
    advanceToStep(container, 4);

    const slider = container.querySelector<HTMLInputElement>("#billSlider")!;
    const nextBtn = container.querySelector<HTMLButtonElement>("#nextBtn")!;
    const stageStatus = container.querySelector("#stageStatus")!;

    expect(stageStatus.textContent).toBe(
      "Mueve la barra de gasto mensual para instalar paneles"
    );
    expect(slider.max).toBe("350000");
    expect(nextBtn.disabled).toBe(true);

    // Arrastre con puntero: mientras está presionado no dispara la caída; al soltar cuenta 500 ms
    fireEvent.pointerDown(slider);
    fireEvent.change(slider, { target: { value: "50000" } });
    act(() => {
      vi.advanceTimersByTime(700);
    });
    expect(stageStatus.textContent).toBe(
      "Mueve la barra de gasto mensual para instalar paneles"
    );
    fireEvent.pointerUp(slider);
    expect(stageStatus.textContent).toBe("Calculando 3 paneles...");
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(stageStatus.textContent).toBe("3 paneles (585W+) en tu techo");

    // Primer movimiento a $60.000 -> 4 paneles (585W, Enel BT1 246.51)
    fireEvent.change(slider, { target: { value: "60000" } });
    expect(stageStatus.textContent).toBe("Calculando 4 paneles...");
    expect(nextBtn.disabled).toBe(false);

    // Antes de 500 ms mueve de nuevo a $100.000 -> 6 paneles (cancela timer previo)
    act(() => {
      vi.advanceTimersByTime(300);
    });
    fireEvent.change(slider, { target: { value: "100000" } });
    expect(stageStatus.textContent).toBe("Calculando 6 paneles...");

    act(() => {
      vi.advanceTimersByTime(499);
    });
    expect(stageStatus.textContent).toBe("Calculando 6 paneles...");

    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(stageStatus.textContent).toBe("6 paneles (585W+) en tu techo");

    // Cambiar a kWh, mover a 300 kWh y volver a CLP preserva billClp exacto (300 * 246.51 = 73953)
    fireEvent.click(container.querySelector("#modeKwhBtn")!);
    expect(slider.max).toBe("1600");
    expect(slider.step).toBe("25");
    fireEvent.change(slider, { target: { value: "300" } });
    expect(container.querySelector("#billDisplay")?.textContent).toBe(
      "300 kWh / mes"
    );
    fireEvent.click(container.querySelector("#modeClpBtn")!);
    expect(container.querySelector("#billDisplay")?.textContent).toBe(
      "$73.953 / mes"
    );

    // Regreso a $0 deshabilita Siguiente y tras 500 ms indica Sin paneles asignados
    fireEvent.change(slider, { target: { value: "0" } });
    expect(nextBtn.disabled).toBe(true);
    expect(stageStatus.textContent).toBe(
      "Ajusta tu gasto mensual para ver paneles"
    );
    act(() => {
      vi.advanceTimersByTime(500);
    });
    expect(stageStatus.textContent).toBe("Sin paneles asignados");
  });

  it("Paso 4 y Paso 2: toggle Sin conexión preselecciona Off-Grid, deshabilita On-Grid, conserva Off-Grid al desactivar y se desactiva al pulsar chip en Paso 2 (RF-8.2, RF-10.4, CL-7)", () => {
    const { container } = render(<CotizadorInteractivo />);
    advanceToStep(container, 4, { comuna: "Puente Alto", utilityName: "EEPA" });

    const toggleBtn = container.querySelector<HTMLButtonElement>(
      "#noGridToggleBtn"
    )!;
    const toggleTag = container.querySelector("#noGridToggleTag")!;
    const notice = container.querySelector("#offgridAutoNotice")!;
    const sysOnGrid = container.querySelector<HTMLButtonElement>("#sysOnGrid")!;
    const backBtn = container.querySelector<HTMLButtonElement>("#backBtn")!;

    // Activar Sin conexión
    fireEvent.click(toggleBtn);
    expect(toggleBtn.classList.contains("active")).toBe(true);
    expect(toggleTag.textContent).toBe("Sí · Off-Grid");
    expect(notice.classList.contains("visible")).toBe(true);
    expect(sysOnGrid.disabled).toBe(true);
    expect(container.querySelector("#specSys")?.textContent).toBe("Off-Grid");
    expect(container.querySelector("#stageStatus")?.textContent).toBe(
      "Inversor Off-Grid + batería instalados"
    );

    // Desactivar Sin conexión en comuna multi-distribuidora (Puente Alto) -> resuelve CGE y conserva Off-Grid
    fireEvent.click(toggleBtn);
    expect(toggleBtn.classList.contains("active")).toBe(false);
    expect(toggleTag.textContent).toBe("No");
    expect(notice.classList.contains("visible")).toBe(false);
    expect(sysOnGrid.disabled).toBe(false);
    expect(container.querySelector("#specSys")?.textContent).toBe("Off-Grid");

    // Volver a activar Sin conexión, volver a Paso 2 y pulsar chip EEPA -> desactiva Sin conexión y rehabilita On-Grid
    fireEvent.click(toggleBtn);
    expect(sysOnGrid.disabled).toBe(true);
    fireEvent.click(backBtn); // Paso 3
    fireEvent.click(backBtn); // Paso 2
    const eepaChip = Array.from(
      container.querySelectorAll<HTMLButtonElement>(".utility-chip-btn")
    ).find((b) => b.textContent === "EEPA")!;
    fireEvent.click(eepaChip);

    expect(toggleBtn.classList.contains("active")).toBe(false);
    expect(toggleTag.textContent).toBe("No");
    expect(notice.classList.contains("visible")).toBe(false);
    expect(sysOnGrid.disabled).toBe(false);
  });

  it("Paso 5 y Paso 6: actualiza estados de sistema, registra preferencia estética 1-10 sin animar ni cambiar paneles ni mostrar #aesInfo/#aesBadge", () => {
    const { container } = render(<CotizadorInteractivo />);
    advanceToStep(container, 5, { roof: "teja-asfaltica", billClp: 260000 });

    // Paso 5: On-Grid y Híbrido
    fireEvent.click(container.querySelector('[data-system="On-Grid"]')!);
    expect(container.querySelector("#stageStatus")?.textContent).toBe(
      "Inversor On-Grid añadido al muro"
    );
    fireEvent.click(container.querySelector('[data-system="Híbrido"]')!);
    expect(container.querySelector("#stageStatus")?.textContent).toBe(
      "Inversor Híbrido + batería instalados"
    );
    fireEvent.click(container.querySelector("#nextBtn")!);

    // Paso 6: sin #aesInfo ni #aesBadge
    expect(container.querySelector("#aesDisplay")?.textContent).toBe("5 / 10");
    expect(container.querySelector("#aesBadge")).toBeNull();
    expect(container.querySelector("#aesInfo")).toBeNull();

    // Seleccionar 8/10 actualiza únicamente el puntaje estético (no cambia paneles ni stageStatus ni color del panel)
    const statusBefore = container.querySelector("#stageStatus")?.textContent;
    fireEvent.click(container.querySelector('[data-aes="8"]')!);
    expect(container.querySelector("#aesDisplay")?.textContent).toBe("8 / 10");
    expect(container.querySelector("#stageStatus")?.textContent).toBe(
      statusBefore
    );
    expect(container.querySelector("#specPanels")?.textContent).toBe(
      "14 (585W+)"
    );
    expect(container.querySelector("#ttPanelPoly")?.getAttribute("fill")).toBe(
      "#12325c"
    );
  });

  it("Paso 7: muestra resumen completo, tooltip de ahorro (Net Billing y Off-Grid), recalcula al regresar, y envía un único POST /api/cotizaciones idempotente y no bloqueante (RF-13, RF-14, CL-8, CL-9)", async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error("Simulated offline"));
    globalThis.fetch = fetchMock as unknown as typeof globalThis.fetch;

    const { container } = render(<CotizadorInteractivo />);
    advanceToStep(container, 7, {
      roof: "teja-asfaltica",
      billClp: 80000,
      system: "Híbrido",
    });

    const nextBtn = container.querySelector<HTMLButtonElement>("#nextBtn")!;
    const backBtn = container.querySelector<HTMLButtonElement>("#backBtn")!;

    expect(container.querySelector("#stepCounter")?.textContent).toBe(
      "Resumen final"
    );
    expect(container.querySelector("#stepPct")?.textContent).toBe("100%");
    expect(nextBtn.style.display).toBe("none");
    expect(backBtn.disabled).toBe(false);
    expect(container.querySelector("#stageStatus")?.textContent).toBe(
      "Tu casa Panelios configurada"
    );
    expect(container.querySelector("#mobileHouseCanvas")).not.toBeNull();

    // Banner + 4 tarjetas (80.000 CLP Enel -> 325 kWh -> 5 paneles 585W = 2.925 kWp, Híbrido 3 kW + 1 batería 6 kWp)
    // Total = 5 * $920.000 + $1.300.000 = $5.900.000 CLP
    expect(container.querySelector("#sumCostDetail")?.textContent).toBe(
      "Sistema Híbrido"
    );
    expect(container.querySelector("#sumTotalCost")?.textContent).toBe(
      "$5.900.000 CLP"
    );
    expect(container.querySelector("#sumTechList")?.textContent).toContain(
      "5 paneles solares (585W+)"
    );
    expect(container.querySelector("#sumTechList")?.textContent).toContain(
      "Inversor Híbrido 3 kW"
    );
    expect(container.querySelector("#sumTechList")?.textContent).toContain(
      "1 batería (6 kWp)"
    );
    expect(container.querySelector("#sumPanelType")).toBeNull();
    // Esquina superior derecha: Ahorro mensual + saldo a favor; abajo izquierda: Ahorro anual solo
    const sumCards = Array.from(container.querySelectorAll(".summary-grid .sum-card"));
    expect(sumCards[1]?.querySelector(".sum-lbl")?.textContent).toBe("Ahorro mensual");
    expect(sumCards[1]?.querySelector("#sumMonthlySave")?.textContent).toContain("/ mes");
    expect(sumCards[1]?.querySelector(".sum-surplus-pill")?.textContent).toContain(
      "/ mes a favor"
    );
    expect(sumCards[2]?.querySelector(".sum-lbl")?.textContent).toBe("Ahorro anual");
    expect(sumCards[2]?.querySelector("#sumAnnualSave")?.textContent).toContain("/ año");
    expect(sumCards[2]?.querySelector(".sum-surplus-pill")).toBeNull();
    expect(
      container.querySelector("#savingsCalcTooltip")?.textContent
    ).toContain("Saldo a favor mensual");

    // CL-9: volver atrás, cambiar a Off-Grid y regresar -> recalcula sin saldo a favor
    fireEvent.click(backBtn); // Paso 6
    fireEvent.click(backBtn); // Paso 5
    fireEvent.click(container.querySelector('[data-system="Off-Grid"]')!);
    fireEvent.click(nextBtn); // Paso 6
    fireEvent.click(nextBtn); // Paso 7

    expect(container.querySelector("#sumCostDetail")?.textContent).toBe(
      "Sistema Off-Grid"
    );
    expect(container.querySelector(".sum-surplus-pill")).toBeNull();
    expect(
      container.querySelector("#savingsCalcTooltip")?.textContent
    ).toContain("Sistema Off-Grid autónomo (sin inyección a la red).");

    // Envío de #finalForm -> muestra confirmación inmediata aunque fetch rechace (CL-8)
    fireEvent.change(container.querySelector("#cName")!, {
      target: { value: "Francisca Soto" },
    });
    fireEvent.change(container.querySelector("#cPhone")!, {
      target: { value: "+56 9 1234 5678" },
    });
    fireEvent.change(container.querySelector("#cEmail")!, {
      target: { value: "francisca@ejemplo.cl" },
    });

    const form = container.querySelector<HTMLFormElement>("#finalForm")!;
    await act(async () => {
      fireEvent.submit(form);
    });

    expect(
      container.querySelector("#sentBanner")?.classList.contains("visible")
    ).toBe(true);
    expect(container.querySelector("#submitQuoteBtn")?.textContent).toBe(
      "✓ Solicitud enviada"
    );
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("/api/cotizaciones");
    expect(init.method).toBe("POST");
    const payload = JSON.parse(String(init.body));
    expect(payload).toMatchObject({
      source: "cotizador-interactivo-panelios",
      owner: "owner",
      ubicacion: {
        comuna: "La Florida",
        utility: "Enel",
      },
      consumo: {
        billMode: "clp",
        billClp: 80000,
      },
      sistema: "Off-Grid",
      techo: "teja-asfaltica",
      estetica: 5,
      calculo: {
        panels: 5,
        panelWatts: 585,
        panelType: "Monocristalino Tier 1 585W+",
        batteryCount: 1,
        batteryKwh: 6,
        totalCostClp: 5900000,
        surplusClpMonth: 0,
      },
      contacto: {
        nombre: "Francisca Soto",
        telefono: "+56 9 1234 5678",
        email: "francisca@ejemplo.cl",
      },
    });

    // Doble submit NO dispara una segunda llamada a /api/cotizaciones (CL-8)
    await act(async () => {
      fireEvent.submit(form);
    });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(
      container.querySelector("#sentBanner")?.classList.contains("visible")
    ).toBe(true);
  });

  it("limpia requestAnimationFrame, timers, listeners globales e instancia Leaflet al desmontar (RNF-4)", () => {
    vi.useFakeTimers();
    const leaflet = createMockLeaflet();
    (window as unknown as { L: typeof leaflet.L }).L = leaflet.L;

    const rafSpy = vi
      .spyOn(window, "requestAnimationFrame")
      .mockImplementation(() => 42);
    const cancelRafSpy = vi
      .spyOn(window, "cancelAnimationFrame")
      .mockImplementation(() => {});
    const removeWindowSpy = vi.spyOn(window, "removeEventListener");
    const removeDocSpy = vi.spyOn(document, "removeEventListener");

    const { container, unmount } = render(<CotizadorInteractivo />);
    advanceToStep(container, 2);
    act(() => {
      vi.advanceTimersByTime(100);
    });
    expect(leaflet.L.map).toHaveBeenCalledTimes(1);
    expect(rafSpy).toHaveBeenCalled();

    unmount();

    expect(cancelRafSpy).toHaveBeenCalledWith(42);
    expect(removeWindowSpy).toHaveBeenCalledWith("resize", expect.any(Function));
    expect(removeDocSpy).toHaveBeenCalledWith("click", expect.any(Function));
    expect(leaflet.mapInstance.remove).toHaveBeenCalledTimes(1);
  });

  describe("Sincronización en vivo con configuración de plataforma (Spec 009 T5: RF-28, RF-29, CL-6, CL-7)", () => {
    it("cuando cotizadorActive es false muestra pantalla de pausa Panelios con enlace a '/' e impide iniciar cotizaciones (RF-29.1)", () => {
      const config = createDefaultPlatformConfig();
      config.switches.cotizadorActive = false;

      const { container } = render(
        <CotizadorInteractivo initialConfig={config} />
      );

      expect(
        container.querySelector('[data-maintenance-screen="cotizador-paused"]')
      ).not.toBeNull();
      expect(container.querySelector(".app-shell")).toBeNull();
      expect(container.querySelector("#finalForm")).toBeNull();
      expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(
        /pausado/i
      );
      expect(
        screen.getByRole("link", { name: /Volver al inicio/i })
      ).toHaveAttribute("href", "/");
    });

    it("cuando maintenanceMode es true y cotizadorActive es false prioriza la pantalla de Modo mantención (CL-6)", () => {
      const config = createDefaultPlatformConfig();
      config.switches.maintenanceMode = true;
      config.switches.cotizadorActive = false;

      const { container } = render(
        <CotizadorInteractivo initialConfig={config} />
      );

      expect(
        container.querySelector('[data-maintenance-screen="maintenance"]')
      ).not.toBeNull();
      expect(container.querySelector(".app-shell")).toBeNull();
    });

    it("cuando showPricesToClient es false oculta únicamente la inversión en CLP y 'Retorno de inversión', conservando ahorro mensual CLP, datos técnicos y envío completo al servidor (RF-29.2, CL-7)", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, quote: { id: "PNL-TEST-HIDDEN" } }),
      });
      globalThis.fetch = fetchMock as unknown as typeof globalThis.fetch;

      const config = createDefaultPlatformConfig();
      config.switches.showPricesToClient = false;

      const { container } = render(
        <CotizadorInteractivo initialConfig={config} />
      );
      advanceToStep(container, 7, {
        roof: "teja-asfaltica",
        billClp: 80000,
        system: "Híbrido",
      });

      // Oculta exclusivamente monto de inversión CLP, tarjeta Retorno de inversión y franja de financiamiento
      expect(container.querySelector("#sumTotalCost")).toBeNull();
      expect(container.querySelector("#sumPaybackBig")).toBeNull();
      expect(
        container.querySelector('[data-testid="cotizador-financing-banner"]')
      ).toBeNull();
      expect(container.textContent).not.toContain("Retorno de inversión");
      expect(container.textContent).not.toContain("$5.900.000");
      expect(container.textContent).toMatch(/revisión del especialista/i);

      // Conserva visibles ahorro mensual CLP, ahorro anual, datos técnicos (paneles, kWp, baterías, tecnología) y formulario
      expect(container.querySelector("#sumMonthlySave")?.textContent).toMatch(
        /\$[\d.]+\s*\/\s*mes/
      );
      expect(container.querySelector("#sumAnnualSave")?.textContent).toMatch(
        /\$[\d.]+\s*\/\s*año/
      );
      expect(container.querySelector("#sumTechList")?.textContent).toContain(
        "5 paneles solares (585W+)"
      );
      expect(container.querySelector("#sumTechList")?.textContent).toContain(
        "1 batería (6 kWp)"
      );
      expect(container.textContent).toContain("2.92 kWp");

      // Al enviar, el payload interno conserva totalCostClp y paybackYears completos para /administrador (CL-7)
      fireEvent.change(container.querySelector("#cName")!, {
        target: { value: "Andrea Morales" },
      });
      fireEvent.change(container.querySelector("#cPhone")!, {
        target: { value: "+56 9 5555 4444" },
      });
      fireEvent.change(container.querySelector("#cEmail")!, {
        target: { value: "andrea@ejemplo.cl" },
      });

      await act(async () => {
        fireEvent.submit(container.querySelector<HTMLFormElement>("#finalForm")!);
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      const payload = JSON.parse(String(init.body));
      expect(payload.calculo.totalCostClp).toBe(5900000);
      expect(payload.calculo.paybackYears).toBeGreaterThan(0);
    });

    it("recalcula en vivo paneles, inversión CLP y ahorro Net Billing usando los precios y tarifas personalizados configurados por Super Admin (RF-28)", () => {
      const config = createDefaultPlatformConfig();
      config.pricing = {
        onGridPricePerKwp: 950000,
        hybridOffGridPricePerKwp: 1010000,
        batteryPriceClp: 1500000,
        clpPerWatt: 17.6,
        kwhPerKwpMonth: 130,
        panelWatts: 625,
      };
      config.tariffs.Enel = {
        name: "Enel Distribución",
        buyRate: 246.51,
        injectRate: 200,
      };

      const { container } = render(
        <CotizadorInteractivo initialConfig={config} />
      );
      // billClp = 90000, Enel 246.51 -> 365.1 kWh -> ceil(365.1 / 81.25) = 5 paneles (625W+) = 3.125 kWp
      // Híbrido: 5 * 1.010.000 + 1.500.000 = 6.550.000 CLP
      // Excedente: (3.125 * 130 - 365.09675) * 200 = round(41.15325 * 200) = 8.231 CLP -> ahorro mensual 98.231 CLP
      advanceToStep(container, 7, {
        roof: "teja-asfaltica",
        billClp: 90000,
        system: "Híbrido",
      });

      expect(container.querySelector("#sumTechList")?.textContent).toContain(
        "5 paneles solares (625W+)"
      );
      expect(container.querySelector("#sumTotalCost")?.textContent).toBe(
        "$6.550.000 CLP"
      );
      expect(container.querySelector("#sumMonthlySave")?.textContent).toBe(
        "$98.231 / mes"
      );

      // Franja de financiamiento en Paso 7: $6.550.000 / 48 = $136.458 - $90.000 = $46.458 / mes
      const financingBanner = container.querySelector(
        '[data-testid="cotizador-financing-banner"]'
      );
      expect(financingBanner).not.toBeNull();
      expect(
        container.querySelector('[data-testid="cotizador-financing-net"]')
          ?.textContent
      ).toBe("Bajaría a solo $46.458 / mes");
      const financingBtn = container.querySelector<HTMLButtonElement>(
        '[data-testid="cotizador-financing-cta"]'
      );
      expect(financingBtn?.textContent).toBe("Simular financiamiento →");

      // Al hacer clic en "Simular cuotas →" abre el modal cerrado dentro del Paso 7 sin enlaces externos
      fireEvent.click(financingBtn!);
      const modal = container.querySelector(
        '[data-testid="cotizador-financing-modal"]'
      );
      expect(modal).not.toBeNull();
      expect(modal?.querySelector("a")).toBeNull();
      expect(
        modal?.querySelector('[data-testid="cotizador-modal-net-payable"]')
          ?.textContent
      ).toBe("$46.458");
    });

    it("permite simular banco, cuotas, pie y transferencia en el modal del Paso 7, aplica el plan en vivo y lo envía en POST /api/cotizaciones", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: true,
        status: 200,
        json: async () => ({ ok: true, quote: { id: "PNL-FIN-MODAL" } }),
      });
      globalThis.fetch = fetchMock as unknown as typeof globalThis.fetch;

      const config = createDefaultPlatformConfig();
      config.pricing = {
        onGridPricePerKwp: 950000,
        hybridOffGridPricePerKwp: 1010000,
        batteryPriceClp: 1500000,
        clpPerWatt: 17.6,
        kwhPerKwpMonth: 130,
        panelWatts: 625,
      };

      const { container } = render(
        <CotizadorInteractivo initialConfig={config} />
      );
      advanceToStep(container, 7, {
        roof: "teja-cemento",
        billClp: 90000,
        system: "Híbrido",
      });

      // Abre modal desde Paso 7
      fireEvent.click(
        container.querySelector('[data-testid="cotizador-financing-cta"]')!
      );
      expect(
        screen.getByTestId("cotizador-financing-modal")
      ).toBeInTheDocument();

      // Cambia a Itaú, 36 cuotas y pie 20 %
      fireEvent.click(screen.getByRole("button", { name: /Itaú/i }));
      fireEvent.click(screen.getByRole("button", { name: /36\s*cuotas/i }));
      fireEvent.change(screen.getByLabelText(/Pie inicial/i), {
        target: { value: "20" },
      });

      // Cuota = Math.round((6.550.000 * 0.8) / 36) = $145.556 -> Neto = $55.556
      const modalInstallment = screen.getByTestId("cotizador-modal-installment");
      const modalNet = screen.getByTestId("cotizador-modal-net-payable");
      expect(modalInstallment).toHaveTextContent("$145.556");
      expect(modalInstallment).toHaveClass("fin-modal-metric-num");
      expect(modalNet).toHaveTextContent("$55.556");
      expect(modalNet).toHaveClass(
        "fin-modal-metric-num",
        "fin-modal-metric-num--aqua"
      );
      expect(screen.getByTestId("cotizador-modal-coverage")).toHaveTextContent(
        "62 % cubierto por tus paneles"
      );
      expect(screen.getByTestId("cotizador-modal-net-note")).toHaveTextContent(
        /Pago neto = cuota mensual \(\$145\.556\) menos ahorro estimado de tus paneles \(\$90\.000 \/ mes\)/
      );
      expect(screen.getByTestId("cotizador-modal-back")).toHaveTextContent(
        "Volver al cotizador"
      );
      expect(screen.getByTestId("cotizador-modal-apply")).toHaveTextContent(
        "Guardar preferencias"
      );
      expect(
        screen.getByTestId("cotizador-modal-apply-tooltip")
      ).toHaveTextContent(/solo referencial/i);

      // Guardar preferencias cierra modal y actualiza franja del Paso 7 sin abandonar el formulario
      fireEvent.click(screen.getByTestId("cotizador-modal-apply"));
      expect(
        screen.queryByTestId("cotizador-financing-modal")
      ).toBeNull();
      expect(
        container.querySelector('[data-testid="cotizador-financing-banner"]')
          ?.textContent
      ).toContain("Preferencia de pago · Banco Itaú · 36 cuotas sin interés · pie 20 %");
      expect(
        container.querySelector('[data-testid="cotizador-financing-net"]')
          ?.textContent
      ).toBe("Bajaría a solo $55.556 / mes");
      expect(
        container.querySelector('[data-testid="cotizador-financing-cta"]')
          ?.textContent
      ).toBe("Cambiar preferencia →");

      // Envía el formulario y verifica que incluye financiamiento en POST /api/cotizaciones
      fireEvent.change(container.querySelector("#cName")!, {
        target: { value: "Daniel" },
      });
      fireEvent.change(container.querySelector("#cPhone")!, {
        target: { value: "+56912345678" },
      });
      fireEvent.change(container.querySelector("#cEmail")!, {
        target: { value: "daniel@panelios.cl" },
      });
      await act(async () => {
        fireEvent.submit(container.querySelector<HTMLFormElement>("#finalForm")!);
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      const payload = JSON.parse(String(init.body));
      expect(payload.financiamiento).toEqual({
        paymentMode: "cuotas",
        bankId: "itau",
        installments: 36,
        downPaymentPct: 20,
      });
    });

    it("si el usuario viene desde /financiamiento desde 0 parte en Paso 1 pero precarga boleta mensual (Paso 4) y sistema (Paso 5)", () => {
      window.history.replaceState(
        {},
        "",
        "/cotizador?sistema=H%C3%ADbrido&boleta=135000&pago=cuotas&banco=santander&cuotas=48&pie=10"
      );

      const { container } = render(<CotizadorInteractivo />);

      // Arranca desde 0 (Paso 1) para que el usuario confirme cada etapa
      expect(container.querySelector("#stepCounter")?.textContent).toBe(
        "Paso 1 de 7"
      );
      expect(
        container.querySelector('[data-testid="cotizador-financing-plan"]')
          ?.textContent
      ).toContain("Banco Santander · 48 cuotas sin interés · pie 10 %");

      // Avanza por Paso 1 -> 2 -> 3 -> 4 (boleta ya precargada en $135.000) -> 5 (Híbrido ya preseleccionado)
      const nextBtn = container.querySelector<HTMLButtonElement>("#nextBtn")!;
      fireEvent.click(container.querySelector('[data-owner="owner"]')!);
      fireEvent.click(nextBtn);
      fireEvent.click(container.querySelector("#confirmPinCheckbox")!);
      fireEvent.click(nextBtn);
      fireEvent.click(container.querySelector('[data-roof="teja-cemento"]')!);
      fireEvent.click(nextBtn);

      expect(container.querySelector("#billDisplay")?.textContent).toBe(
        "$135.000 / mes"
      );
      expect(nextBtn.disabled).toBe(false);
      fireEvent.click(nextBtn);

      expect(
        container
          .querySelector('[data-system="Híbrido"]')
          ?.classList.contains("selected")
      ).toBe(true);
      expect(nextBtn.disabled).toBe(false);
    });

    it("destaca 'Desde $0 / mes' cuando los paneles cubren el 100 % de la cuota en 48 cuotas sin interés", () => {
      const config = createDefaultPlatformConfig();
      config.pricing = {
        onGridPricePerKwp: 950000,
        hybridOffGridPricePerKwp: 1010000,
        batteryPriceClp: 1500000,
        clpPerWatt: 17.6,
        kwhPerKwpMonth: 130,
        panelWatts: 625,
      };

      const { container } = render(
        <CotizadorInteractivo initialConfig={config} />
      );
      // $180.000 Enel -> 9 paneles On-Grid = $8.550.000 -> cuota 48 = $178.125 <= $180.000 -> $0 / mes
      advanceToStep(container, 7, {
        roof: "teja-asfaltica",
        billClp: 180000,
        system: "On-Grid",
      });

      expect(
        container.querySelector('[data-testid="cotizador-financing-net"]')
          ?.textContent
      ).toBe("Desde $0 / mes");
      expect(
        container.querySelector('[data-testid="cotizador-financing-banner"]')
          ?.textContent
      ).toContain("100 % de la cuota");
    });

    it("propaga en vivo cambios guardados en Super Admin al cotizador montado dentro de PanelWattsProvider sin recargar", () => {
      const initial = createDefaultPlatformConfig();
      initial.updatedAt = "2026-12-28T10:00:00.000Z";

      const { container } = render(
        <PanelWattsProvider initialConfig={initial}>
          <CotizadorInteractivo initialConfig={initial} />
        </PanelWattsProvider>
      );

      advanceToStep(container, 7, {
        roof: "teja-asfaltica",
        billClp: 90000,
        system: "Híbrido",
      });

      // Con default (585W, 920.000/panel, batería 1.300.000): 90000 / 246.51 = 365.1 kWh -> 5 paneles -> 5*920k + 1.3M = $5.900.000
      expect(container.querySelector("#sumTotalCost")?.textContent).toBe(
        "$5.900.000 CLP"
      );

      const updated = createDefaultPlatformConfig();
      updated.pricing = {
        ...updated.pricing,
        hybridOffGridPricePerKwp: 1010000,
        batteryPriceClp: 1500000,
        panelWatts: 625,
      };
      updated.updatedAt = "2026-12-28T10:05:00.000Z";

      act(() => {
        window.dispatchEvent(
          new CustomEvent(PLATFORM_CONFIG_UPDATED_EVENT, {
            detail: { config: updated },
          })
        );
      });

      // Con nueva config (625W, 1.010.000/panel, batería 1.500.000): 5*1.01M + 1.5M = $6.550.000
      expect(container.querySelector("#sumTotalCost")?.textContent).toBe(
        "$6.550.000 CLP"
      );
      expect(container.querySelector("#sumTechList")?.textContent).toContain(
        "5 paneles solares (625W+)"
      );
    });

    it("si POST /api/cotizaciones responde 503 revierte la confirmación y muestra aviso claro de indisponibilidad temporal (CL-6)", async () => {
      const fetchMock = vi.fn().mockResolvedValue({
        ok: false,
        status: 503,
        json: async () => ({
          ok: false,
          error: "El cotizador no se encuentra disponible temporalmente.",
        }),
      });
      globalThis.fetch = fetchMock as unknown as typeof globalThis.fetch;

      const { container } = render(<CotizadorInteractivo />);
      advanceToStep(container, 7, {
        roof: "teja-asfaltica",
        billClp: 80000,
        system: "On-Grid",
      });

      fireEvent.change(container.querySelector("#cName")!, {
        target: { value: "Carlos Vega" },
      });
      fireEvent.change(container.querySelector("#cPhone")!, {
        target: { value: "+56 9 9999 8888" },
      });
      fireEvent.change(container.querySelector("#cEmail")!, {
        target: { value: "carlos@ejemplo.cl" },
      });

      await act(async () => {
        fireEvent.submit(container.querySelector<HTMLFormElement>("#finalForm")!);
      });

      expect(
        container.querySelector("#sentBanner")?.classList.contains("visible")
      ).toBe(false);
      const alert = screen.getByRole("alert");
      expect(alert.textContent).toContain(
        "El cotizador no se encuentra disponible temporalmente."
      );
    });
  });
});

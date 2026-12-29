import { describe, expect, it } from "vitest";
import { UTILITY_TARIFFS } from "@/lib/cotizador-logic";
import {
  DEFAULT_EDITABLE_UTILITY_TARIFFS,
  DEFAULT_PLATFORM_CONFIG,
  DEFAULT_PLATFORM_SWITCHES,
  DEFAULT_PRICING_CONFIG,
  buildCotizadorRuntimePricing,
  buildEffectiveUtilityTariffs,
  createDefaultPlatformConfig,
  normalizePlatformConfig,
  resolvePublicSiteAccess,
  validatePricingAndTariffs,
} from "@/lib/admin-config-logic";

describe("admin-config-logic — valores base oficiales Nov 2026 (RF-26)", () => {
  it("define los 4 parámetros comerciales base, las 4 tarifas Nov 2026 y los 3 interruptores por defecto", () => {
    expect(DEFAULT_PRICING_CONFIG).toEqual({
      onGridPricePerKwp: 850000,
      hybridOffGridPricePerKwp: 920000,
      batteryPriceClp: 1300000,
      clpPerWatt: 17.6,
      kwhPerKwpMonth: 130,
      panelWatts: 585,
    });

    expect(DEFAULT_EDITABLE_UTILITY_TARIFFS).toEqual({
      Enel: { name: "Enel Distribución", buyRate: 246.51, injectRate: 110.46 },
      CGE: { name: "CGE", buyRate: 248.38, injectRate: 107.24 },
      EEPA: { name: "EEPA", buyRate: 273.44, injectRate: 100.05 },
      "Luz Andes": { name: "Luz Andes", buyRate: 240.62, injectRate: 110.46 },
    });

    expect(DEFAULT_PLATFORM_SWITCHES).toEqual({
      cotizadorActive: true,
      showPricesToClient: true,
      maintenanceMode: false,
      notifyQuotesByEmail: true,
      notifyQuotesByWhatsapp: true,
    });

    expect(DEFAULT_PLATFORM_CONFIG).toEqual({
      pricing: DEFAULT_PRICING_CONFIG,
      tariffs: DEFAULT_EDITABLE_UTILITY_TARIFFS,
      switches: DEFAULT_PLATFORM_SWITCHES,
    });
  });

  it("createDefaultPlatformConfig devuelve una copia independiente sin mutar los defaults", () => {
    const copy = createDefaultPlatformConfig();
    copy.pricing.onGridPricePerKwp = 999999;
    copy.tariffs.Enel.buyRate = 300;
    copy.switches.maintenanceMode = true;

    expect(DEFAULT_PLATFORM_CONFIG.pricing.onGridPricePerKwp).toBe(850000);
    expect(DEFAULT_PLATFORM_CONFIG.tariffs.Enel.buyRate).toBe(246.51);
    expect(DEFAULT_PLATFORM_CONFIG.switches.maintenanceMode).toBe(false);
  });
});

describe("admin-config-logic — derivación automática de 'Sin conexión' (RF-26)", () => {
  it("coincide exactamente con UTILITY_TARIFFS para los valores base Nov 2026", () => {
    const effective = buildEffectiveUtilityTariffs(
      DEFAULT_EDITABLE_UTILITY_TARIFFS
    );
    expect(effective).toEqual(UTILITY_TARIFFS);
  });

  it("hereda automáticamente la tarifa de compra BT1 vigente de Enel con inyección 0", () => {
    const customTariffs = {
      Enel: { name: "Enel Distribución", buyRate: 289.75, injectRate: 125.1 },
      CGE: { name: "CGE", buyRate: 260.0, injectRate: 105.0 },
      EEPA: { name: "EEPA", buyRate: 280.0, injectRate: 99.5 },
      "Luz Andes": { name: "Luz Andes", buyRate: 255.2, injectRate: 115.0 },
    };

    const effective = buildEffectiveUtilityTariffs(customTariffs);

    expect(effective["Sin conexión"]).toEqual({
      name: "Sin conexión eléctrica",
      buyRate: 289.75,
      injectRate: 0,
    });
    expect(effective.Enel.buyRate).toBe(289.75);
    expect(effective.Enel.injectRate).toBe(125.1);
    expect(effective.CGE.buyRate).toBe(260.0);
    expect(effective.EEPA.buyRate).toBe(280.0);
    expect(effective["Luz Andes"].buyRate).toBe(255.2);
  });

  it("buildCotizadorRuntimePricing empaqueta precios comerciales y tarifas efectivas incluyendo Sin conexión", () => {
    const customConfig = createDefaultPlatformConfig();
    customConfig.pricing.onGridPricePerKwp = 910000;
    customConfig.pricing.clpPerWatt = 18.2;
    customConfig.tariffs.Enel.buyRate = 270.4;

    const runtime = buildCotizadorRuntimePricing(customConfig);

    expect(runtime.onGridPricePerKwp).toBe(910000);
    expect(runtime.hybridOffGridPricePerKwp).toBe(920000);
    expect(runtime.batteryPriceClp).toBe(1300000);
    expect(runtime.clpPerWatt).toBe(18.2);
    expect(runtime.tariffs?.["Sin conexión"]).toEqual({
      name: "Sin conexión eléctrica",
      buyRate: 270.4,
      injectRate: 0,
    });
  });
});

describe("admin-config-logic — validación numérica estricta de precios y tarifas (RF-27, CL-5)", () => {
  it("acepta valores válidos incluyendo tarifas de inyección iguales a 0", () => {
    const result = validatePricingAndTariffs({
      pricing: {
        onGridPricePerKwp: 880000,
        hybridOffGridPricePerKwp: 950000,
        batteryPriceClp: 1400000,
        clpPerWatt: 18.5,
      },
      tariffs: {
        Enel: { name: "Enel Distribución", buyRate: 250.5, injectRate: 0 },
        CGE: { name: "CGE", buyRate: 252.1, injectRate: 108.5 },
        EEPA: { name: "EEPA", buyRate: 275.0, injectRate: 0 },
        "Luz Andes": { name: "Luz Andes", buyRate: 245.0, injectRate: 112.0 },
      },
    });

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.pricing.onGridPricePerKwp).toBe(880000);
      expect(result.tariffs.Enel.injectRate).toBe(0);
      expect(result.tariffs.EEPA.injectRate).toBe(0);
    }
  });

  it("restaura nombre oficial de distribuidora si se omite o viene vacío en un payload válido", () => {
    const result = validatePricingAndTariffs({
      pricing: { ...DEFAULT_PRICING_CONFIG },
      tariffs: {
        Enel: { buyRate: 246.51, injectRate: 110.46 },
        CGE: { name: "   ", buyRate: 248.38, injectRate: 107.24 },
        EEPA: { name: "EEPA", buyRate: 273.44, injectRate: 100.05 },
        "Luz Andes": { name: "Luz Andes", buyRate: 240.62, injectRate: 110.46 },
      },
    });

    expect(result.valid).toBe(true);
    if (result.valid) {
      expect(result.tariffs.Enel.name).toBe("Enel Distribución");
      expect(result.tariffs.CGE.name).toBe("CGE");
    }
  });

  it("rechaza payload nulo, primitivo o sin bloques pricing/tariffs", () => {
    expect(validatePricingAndTariffs(null).valid).toBe(false);
    expect(validatePricingAndTariffs(undefined).valid).toBe(false);
    expect(validatePricingAndTariffs("invalido").valid).toBe(false);
    expect(validatePricingAndTariffs({}).valid).toBe(false);
  });

  it("rechaza cero, negativos, NaN, Infinity, vacíos y no numéricos en parámetros comerciales", () => {
    const invalidValues: unknown[] = [
      0,
      -1,
      -850000,
      Number.NaN,
      Number.POSITIVE_INFINITY,
      Number.NEGATIVE_INFINITY,
      "",
      "850000",
      "abc",
      null,
      undefined,
      true,
    ];

    const pricingFields = [
      "onGridPricePerKwp",
      "hybridOffGridPricePerKwp",
      "batteryPriceClp",
    ] as const;

    for (const field of pricingFields) {
      for (const bad of invalidValues) {
        const res = validatePricingAndTariffs({
          pricing: {
            ...DEFAULT_PRICING_CONFIG,
            [field]: bad,
          },
          tariffs: createDefaultPlatformConfig().tariffs,
        });
        expect(res.valid).toBe(false);
        if (!res.valid) {
          expect(res.errors[`pricing.${field}`]).toBeTruthy();
        }
      }
    }

    // kwhPerKwpMonth fuera de rango [50..300] es rechazado
    for (const badKwh of [0, 49, 301, -10, Number.NaN, "130"]) {
      const res = validatePricingAndTariffs({
        pricing: {
          ...DEFAULT_PRICING_CONFIG,
          kwhPerKwpMonth: badKwh,
        },
        tariffs: createDefaultPlatformConfig().tariffs,
      });
      expect(res.valid).toBe(false);
      if (!res.valid) {
        expect(res.errors["pricing.kwhPerKwpMonth"]).toBeTruthy();
      }
    }
  });

  it("rechaza compra BT1 <= 0 o no numérica e inyección < 0 o no numérica en cualquier distribuidora", () => {
    const base = createDefaultPlatformConfig();

    const zeroBuy = validatePricingAndTariffs({
      pricing: base.pricing,
      tariffs: {
        ...base.tariffs,
        Enel: { ...base.tariffs.Enel, buyRate: 0 },
      },
    });
    expect(zeroBuy.valid).toBe(false);
    if (!zeroBuy.valid) {
      expect(zeroBuy.errors["tariffs.Enel.buyRate"]).toBeTruthy();
    }

    const negBuy = validatePricingAndTariffs({
      pricing: base.pricing,
      tariffs: {
        ...base.tariffs,
        CGE: { ...base.tariffs.CGE, buyRate: -10 },
      },
    });
    expect(negBuy.valid).toBe(false);
    if (!negBuy.valid) {
      expect(negBuy.errors["tariffs.CGE.buyRate"]).toBeTruthy();
    }

    const negInject = validatePricingAndTariffs({
      pricing: base.pricing,
      tariffs: {
        ...base.tariffs,
        EEPA: { ...base.tariffs.EEPA, injectRate: -0.01 },
      },
    });
    expect(negInject.valid).toBe(false);
    if (!negInject.valid) {
      expect(negInject.errors["tariffs.EEPA.injectRate"]).toBeTruthy();
    }

    const nonNumInject = validatePricingAndTariffs({
      pricing: base.pricing,
      tariffs: {
        ...base.tariffs,
        "Luz Andes": {
          ...base.tariffs["Luz Andes"],
          injectRate: "" as unknown as number,
        },
      },
    });
    expect(nonNumInject.valid).toBe(false);
    if (!nonNumInject.valid) {
      expect(nonNumInject.errors["tariffs.Luz Andes.injectRate"]).toBeTruthy();
    }

    const missingUtility = validatePricingAndTariffs({
      pricing: base.pricing,
      tariffs: {
        Enel: base.tariffs.Enel,
        CGE: base.tariffs.CGE,
        EEPA: base.tariffs.EEPA,
      },
    });
    expect(missingUtility.valid).toBe(false);
    if (!missingUtility.valid) {
      expect(missingUtility.errors["tariffs.Luz Andes"]).toBeTruthy();
    }
  });
});

describe("admin-config-logic — normalizePlatformConfig", () => {
  it("normaliza entradas parciales o corruptas cayendo con seguridad a valores por defecto", () => {
    expect(normalizePlatformConfig(null)).toEqual(DEFAULT_PLATFORM_CONFIG);
    expect(normalizePlatformConfig("broken")).toEqual(DEFAULT_PLATFORM_CONFIG);

    const partial = normalizePlatformConfig({
      pricing: {
        onGridPricePerKwp: 900000,
        batteryPriceClp: -50, // inválido -> fallback default
      },
      tariffs: {
        Enel: { buyRate: 260, injectRate: 0 },
        CGE: { buyRate: 0, injectRate: -1 }, // inválido -> fallback default
      },
      switches: {
        maintenanceMode: true,
        showPricesToClient: false,
      },
      updatedAt: "2026-12-08T10:00:00.000Z",
    });

    expect(partial.pricing).toEqual({
      onGridPricePerKwp: 900000,
      hybridOffGridPricePerKwp: 920000,
      batteryPriceClp: 1300000,
      clpPerWatt: 17.6,
      kwhPerKwpMonth: 130,
      panelWatts: 585,
    });
    expect(partial.tariffs.Enel).toEqual({
      name: "Enel Distribución",
      buyRate: 260,
      injectRate: 0,
    });
    expect(partial.tariffs.CGE).toEqual(DEFAULT_EDITABLE_UTILITY_TARIFFS.CGE);
    expect(partial.switches).toEqual({
      cotizadorActive: true,
      showPricesToClient: false,
      maintenanceMode: true,
      notifyQuotesByEmail: true,
      notifyQuotesByWhatsapp: true,
    });
    expect(partial.updatedAt).toBe("2026-12-08T10:00:00.000Z");
  });

  it("valida y normaliza panelWatts como entero estricto entre 300 y 1000 W", () => {
    const valid = validatePricingAndTariffs({
      pricing: { ...DEFAULT_PRICING_CONFIG, panelWatts: 620 },
      tariffs: DEFAULT_EDITABLE_UTILITY_TARIFFS,
    });
    expect(valid.valid).toBe(true);
    if (valid.valid) {
      expect(valid.pricing.panelWatts).toBe(620);
    }

    for (const invalidWatts of [299, 1001, 585.5, 0, -500, Number.NaN]) {
      const res = validatePricingAndTariffs({
        pricing: { ...DEFAULT_PRICING_CONFIG, panelWatts: invalidWatts },
        tariffs: DEFAULT_EDITABLE_UTILITY_TARIFFS,
      });
      expect(res.valid).toBe(false);
      if (!res.valid) {
        expect(res.errors["pricing.panelWatts"]).toBeTruthy();
      }
    }

    const normalized = normalizePlatformConfig({
      pricing: { panelWatts: 620 },
    });
    expect(normalized.pricing.panelWatts).toBe(620);
  });
});

describe("admin-config-logic — resolvePublicSiteAccess y prioridad de interruptores (RF-29, CL-6)", () => {
  it("permite todas las rutas cuando la configuración está en valores por defecto", () => {
    const routes = [
      "/",
      "/soluciones",
      "/soluciones/hibrido",
      "/financiamiento",
      "/nosotros",
      "/cotizador",
      "/ingresar",
      "/administrador",
      "/admin",
    ];

    for (const route of routes) {
      expect(resolvePublicSiteAccess(route, DEFAULT_PLATFORM_CONFIG)).toBe(
        "allow"
      );
    }
  });

  it("pausa únicamente /cotizador cuando cotizadorActive es false y maintenanceMode es false", () => {
    const config = {
      switches: {
        cotizadorActive: false,
        showPricesToClient: true,
        maintenanceMode: false,
      },
    };

    expect(resolvePublicSiteAccess("/cotizador", config)).toBe(
      "cotizador-paused"
    );
    expect(resolvePublicSiteAccess("/cotizador/", config)).toBe(
      "cotizador-paused"
    );
    expect(resolvePublicSiteAccess("/cotizador?paso=2", config)).toBe(
      "cotizador-paused"
    );

    expect(resolvePublicSiteAccess("/", config)).toBe("allow");
    expect(resolvePublicSiteAccess("/soluciones", config)).toBe("allow");
    expect(resolvePublicSiteAccess("/soluciones/on-grid", config)).toBe(
      "allow"
    );
    expect(resolvePublicSiteAccess("/financiamiento", config)).toBe("allow");
    expect(resolvePublicSiteAccess("/nosotros", config)).toBe("allow");
    expect(resolvePublicSiteAccess("/ingresar", config)).toBe("allow");
    expect(resolvePublicSiteAccess("/administrador", config)).toBe("allow");
    expect(resolvePublicSiteAccess("/admin", config)).toBe("allow");
  });

  it("pausa todo el sitio público bajo maintenanceMode pero deja abiertos /ingresar, /administrador* y /admin*", () => {
    const config = {
      switches: {
        cotizadorActive: true,
        showPricesToClient: true,
        maintenanceMode: true,
      },
    };

    const pausedPublicRoutes = [
      "/",
      "/soluciones",
      "/soluciones/on-grid",
      "/soluciones/hibrido",
      "/soluciones/off-grid",
      "/financiamiento",
      "/nosotros",
      "/cotizador",
      "/administracion",
      "/ingresar-otro",
    ];

    for (const route of pausedPublicRoutes) {
      expect(resolvePublicSiteAccess(route, config)).toBe("maintenance");
    }

    const alwaysAllowedRoutes = [
      "/ingresar",
      "/ingresar/",
      "/administrador",
      "/administrador/",
      "/administrador/cotizaciones",
      "/admin",
      "/admin/",
      "/admin/panel",
    ];

    for (const route of alwaysAllowedRoutes) {
      expect(resolvePublicSiteAccess(route, config)).toBe("allow");
    }
  });

  it("aplica prioridad estricta Modo mantención > Cotizador público activo (CL-6)", () => {
    const bothBlocking = {
      switches: {
        cotizadorActive: false,
        showPricesToClient: false,
        maintenanceMode: true,
      },
    };

    expect(resolvePublicSiteAccess("/cotizador", bothBlocking)).toBe(
      "maintenance"
    );
    expect(resolvePublicSiteAccess("/", bothBlocking)).toBe("maintenance");
    expect(resolvePublicSiteAccess("/soluciones", bothBlocking)).toBe(
      "maintenance"
    );
    expect(resolvePublicSiteAccess("/ingresar", bothBlocking)).toBe("allow");
    expect(resolvePublicSiteAccess("/administrador", bothBlocking)).toBe(
      "allow"
    );
    expect(resolvePublicSiteAccess("/admin", bothBlocking)).toBe("allow");
    expect(resolvePublicSiteAccess("/admin/cualquier-ruta", bothBlocking)).toBe(
      "allow"
    );
  });
});

import {
  DEFAULT_BATTERY_PRICE_CLP,
  DEFAULT_CLP_PER_WATT,
  DEFAULT_HYBRID_OFF_GRID_PRICE_PER_KWP,
  DEFAULT_KWH_PER_KWP_MONTH,
  DEFAULT_ON_GRID_PRICE_PER_KWP,
  DEFAULT_PANEL_WATTS,
  KWH_PER_KWP_MAX,
  KWH_PER_KWP_MIN,
  PANEL_WATTS_MAX,
  PANEL_WATTS_MIN,
  UTILITY_TARIFFS,
  type CotizadorRuntimePricing,
  type UtilityKey,
  type UtilityTariff,
} from "@/lib/cotizador-logic";
import {
  EDITABLE_UTILITY_KEYS,
  type EditableUtilityKey,
  type EditableUtilityTariff,
  type EditableUtilityTariffs,
  type PlatformConfig,
  type PlatformSwitches,
  type PricingConfig,
} from "@/lib/admin-types";

export const DEFAULT_PRICING_CONFIG: Readonly<PricingConfig> = Object.freeze({
  onGridPricePerKwp: DEFAULT_ON_GRID_PRICE_PER_KWP,
  hybridOffGridPricePerKwp: DEFAULT_HYBRID_OFF_GRID_PRICE_PER_KWP,
  batteryPriceClp: DEFAULT_BATTERY_PRICE_CLP,
  clpPerWatt: DEFAULT_CLP_PER_WATT,
  kwhPerKwpMonth: DEFAULT_KWH_PER_KWP_MONTH,
  panelWatts: DEFAULT_PANEL_WATTS,
});

// Tarifas reguladas vigentes Nov 2026 (Gran Santiago):
// Compra BT1 ($/kWh c/IVA) e Inyección Net Billing BT ($/kWh neto)
export const DEFAULT_EDITABLE_UTILITY_TARIFFS: Readonly<EditableUtilityTariffs> =
  Object.freeze({
    Enel: Object.freeze({
      name: UTILITY_TARIFFS.Enel.name,
      buyRate: UTILITY_TARIFFS.Enel.buyRate,
      injectRate: UTILITY_TARIFFS.Enel.injectRate,
    }),
    CGE: Object.freeze({
      name: UTILITY_TARIFFS.CGE.name,
      buyRate: UTILITY_TARIFFS.CGE.buyRate,
      injectRate: UTILITY_TARIFFS.CGE.injectRate,
    }),
    EEPA: Object.freeze({
      name: UTILITY_TARIFFS.EEPA.name,
      buyRate: UTILITY_TARIFFS.EEPA.buyRate,
      injectRate: UTILITY_TARIFFS.EEPA.injectRate,
    }),
    "Luz Andes": Object.freeze({
      name: UTILITY_TARIFFS["Luz Andes"].name,
      buyRate: UTILITY_TARIFFS["Luz Andes"].buyRate,
      injectRate: UTILITY_TARIFFS["Luz Andes"].injectRate,
    }),
  });

export const DEFAULT_PLATFORM_SWITCHES: Readonly<PlatformSwitches> =
  Object.freeze({
    cotizadorActive: true,
    showPricesToClient: true,
    maintenanceMode: false,
    notifyQuotesByEmail: true,
    notifyQuotesByWhatsapp: true,
  });

export const DEFAULT_PLATFORM_CONFIG: Readonly<PlatformConfig> = Object.freeze({
  pricing: DEFAULT_PRICING_CONFIG,
  tariffs: DEFAULT_EDITABLE_UTILITY_TARIFFS,
  switches: DEFAULT_PLATFORM_SWITCHES,
});

export type PublicSiteAccess = "allow" | "maintenance" | "cotizador-paused";

export type PricingAndTariffsValidationResult =
  | {
      valid: true;
      pricing: PricingConfig;
      tariffs: EditableUtilityTariffs;
      errors: Record<string, string>;
    }
  | {
      valid: false;
      errors: Record<string, string>;
      message: string;
    };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isStrictPositiveNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value > 0;
}

function isNonNegativeNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value) && value >= 0;
}

function resolveTariffDisplayName(
  key: EditableUtilityKey,
  rawName: unknown
): string {
  if (typeof rawName === "string" && rawName.trim().length > 0) {
    return rawName.trim();
  }
  return DEFAULT_EDITABLE_UTILITY_TARIFFS[key].name;
}

export function createDefaultPlatformConfig(): PlatformConfig {
  return {
    pricing: { ...DEFAULT_PRICING_CONFIG },
    tariffs: {
      Enel: { ...DEFAULT_EDITABLE_UTILITY_TARIFFS.Enel },
      CGE: { ...DEFAULT_EDITABLE_UTILITY_TARIFFS.CGE },
      EEPA: { ...DEFAULT_EDITABLE_UTILITY_TARIFFS.EEPA },
      "Luz Andes": { ...DEFAULT_EDITABLE_UTILITY_TARIFFS["Luz Andes"] },
    },
    switches: { ...DEFAULT_PLATFORM_SWITCHES },
  };
}

export function validatePricingAndTariffs(
  input: unknown
): PricingAndTariffsValidationResult {
  if (!isRecord(input)) {
    return {
      valid: false,
      errors: { root: "Configuración de precios y tarifas inválida." },
      message: "Configuración de precios y tarifas inválida.",
    };
  }

  const errors: Record<string, string> = {};
  const rawPricing = isRecord(input.pricing) ? input.pricing : null;
  const rawTariffs = isRecord(input.tariffs) ? input.tariffs : null;

  if (!rawPricing) {
    errors.pricing = "Faltan los parámetros comerciales.";
  }
  if (!rawTariffs) {
    errors.tariffs = "Falta la tabla de tarifas eléctricas.";
  }

  const pricingLabels: Readonly<
    Record<
      "onGridPricePerKwp" | "hybridOffGridPricePerKwp" | "batteryPriceClp",
      string
    >
  > = {
    onGridPricePerKwp: "On-Grid (CLP / panel)",
    hybridOffGridPricePerKwp: "Híbrido / Off-Grid (CLP / panel)",
    batteryPriceClp: "Precio batería 6 kWp (CLP)",
  };

  const validatedPricing: PricingConfig = { ...DEFAULT_PRICING_CONFIG };

  if (rawPricing) {
    for (const field of Object.keys(pricingLabels) as Array<
      "onGridPricePerKwp" | "hybridOffGridPricePerKwp" | "batteryPriceClp"
    >) {
      const value = rawPricing[field];
      if (!isStrictPositiveNumber(value)) {
        errors[`pricing.${field}`] =
          `${pricingLabels[field]} debe ser un número mayor que 0.`;
      } else {
        validatedPricing[field] = value;
      }
    }

    if (rawPricing.clpPerWatt !== undefined) {
      if (!isStrictPositiveNumber(rawPricing.clpPerWatt)) {
        errors["pricing.clpPerWatt"] =
          "Factor CLP por Watt debe ser un número mayor que 0.";
      } else {
        validatedPricing.clpPerWatt = rawPricing.clpPerWatt;
      }
    }

    if (rawPricing.kwhPerKwpMonth !== undefined) {
      const kwhFactor = rawPricing.kwhPerKwpMonth;
      if (
        typeof kwhFactor !== "number" ||
        !Number.isFinite(kwhFactor) ||
        kwhFactor < KWH_PER_KWP_MIN ||
        kwhFactor > KWH_PER_KWP_MAX
      ) {
        errors["pricing.kwhPerKwpMonth"] =
          `Generación mensual por kWp (kWh/kWp·mes) debe estar entre ${KWH_PER_KWP_MIN} y ${KWH_PER_KWP_MAX}.`;
      } else {
        validatedPricing.kwhPerKwpMonth = kwhFactor;
      }
    }

    if (rawPricing.panelWatts !== undefined) {
      const watts = rawPricing.panelWatts;
      if (
        typeof watts !== "number" ||
        !Number.isFinite(watts) ||
        !Number.isInteger(watts) ||
        watts < PANEL_WATTS_MIN ||
        watts > PANEL_WATTS_MAX
      ) {
        errors["pricing.panelWatts"] =
          `Potencia de paneles (W) debe ser un número entero entre ${PANEL_WATTS_MIN} y ${PANEL_WATTS_MAX} W.`;
      } else {
        validatedPricing.panelWatts = watts;
      }
    }
  }

  const validatedTariffs = {} as Record<
    EditableUtilityKey,
    EditableUtilityTariff
  >;

  if (rawTariffs) {
    for (const key of EDITABLE_UTILITY_KEYS) {
      const entry = rawTariffs[key];
      if (!isRecord(entry)) {
        errors[`tariffs.${key}`] =
          `Faltan las tarifas vigentes para ${DEFAULT_EDITABLE_UTILITY_TARIFFS[key].name}.`;
        continue;
      }

      const buyRate = entry.buyRate;
      const injectRate = entry.injectRate;

      if (!isStrictPositiveNumber(buyRate)) {
        errors[`tariffs.${key}.buyRate`] =
          `La tarifa de compra BT1 de ${DEFAULT_EDITABLE_UTILITY_TARIFFS[key].name} debe ser un número mayor que 0.`;
      }

      if (!isNonNegativeNumber(injectRate)) {
        errors[`tariffs.${key}.injectRate`] =
          `La tarifa de inyección Net Billing de ${DEFAULT_EDITABLE_UTILITY_TARIFFS[key].name} debe ser un número mayor o igual a 0.`;
      }

      if (isStrictPositiveNumber(buyRate) && isNonNegativeNumber(injectRate)) {
        validatedTariffs[key] = {
          name: resolveTariffDisplayName(key, entry.name),
          buyRate,
          injectRate,
        };
      }
    }
  }

  const firstError = Object.values(errors)[0];
  if (firstError) {
    return {
      valid: false,
      errors,
      message: firstError,
    };
  }

  return {
    valid: true,
    pricing: validatedPricing,
    tariffs: validatedTariffs,
    errors: {},
  };
}

export function buildEffectiveUtilityTariffs(
  tariffs: EditableUtilityTariffs
): Readonly<Record<UtilityKey, UtilityTariff>> {
  return {
    Enel: {
      name: resolveTariffDisplayName("Enel", tariffs.Enel.name),
      buyRate: tariffs.Enel.buyRate,
      injectRate: tariffs.Enel.injectRate,
    },
    CGE: {
      name: resolveTariffDisplayName("CGE", tariffs.CGE.name),
      buyRate: tariffs.CGE.buyRate,
      injectRate: tariffs.CGE.injectRate,
    },
    EEPA: {
      name: resolveTariffDisplayName("EEPA", tariffs.EEPA.name),
      buyRate: tariffs.EEPA.buyRate,
      injectRate: tariffs.EEPA.injectRate,
    },
    "Luz Andes": {
      name: resolveTariffDisplayName("Luz Andes", tariffs["Luz Andes"].name),
      buyRate: tariffs["Luz Andes"].buyRate,
      injectRate: tariffs["Luz Andes"].injectRate,
    },
    "Sin conexión": {
      name: UTILITY_TARIFFS["Sin conexión"].name,
      buyRate: tariffs.Enel.buyRate,
      injectRate: 0,
    },
  };
}

export function buildCotizadorRuntimePricing(
  config: Pick<PlatformConfig, "pricing" | "tariffs">
): CotizadorRuntimePricing {
  return {
    onGridPricePerKwp: config.pricing.onGridPricePerKwp,
    hybridOffGridPricePerKwp: config.pricing.hybridOffGridPricePerKwp,
    batteryPriceClp: config.pricing.batteryPriceClp,
    clpPerWatt: config.pricing.clpPerWatt,
    kwhPerKwpMonth: config.pricing.kwhPerKwpMonth,
    panelWatts: config.pricing.panelWatts,
    tariffs: buildEffectiveUtilityTariffs(config.tariffs),
  };
}

export function normalizePlatformConfig(raw: unknown): PlatformConfig {
  const base = createDefaultPlatformConfig();
  if (!isRecord(raw)) return base;

  if (isRecord(raw.pricing)) {
    if (isStrictPositiveNumber(raw.pricing.onGridPricePerKwp)) {
      base.pricing.onGridPricePerKwp = raw.pricing.onGridPricePerKwp;
    }
    if (isStrictPositiveNumber(raw.pricing.hybridOffGridPricePerKwp)) {
      base.pricing.hybridOffGridPricePerKwp =
        raw.pricing.hybridOffGridPricePerKwp;
    }
    if (isStrictPositiveNumber(raw.pricing.batteryPriceClp)) {
      base.pricing.batteryPriceClp = raw.pricing.batteryPriceClp;
    }
    if (isStrictPositiveNumber(raw.pricing.clpPerWatt)) {
      base.pricing.clpPerWatt = raw.pricing.clpPerWatt;
    }
    if (
      typeof raw.pricing.kwhPerKwpMonth === "number" &&
      Number.isFinite(raw.pricing.kwhPerKwpMonth) &&
      raw.pricing.kwhPerKwpMonth >= KWH_PER_KWP_MIN &&
      raw.pricing.kwhPerKwpMonth <= KWH_PER_KWP_MAX
    ) {
      base.pricing.kwhPerKwpMonth = raw.pricing.kwhPerKwpMonth;
    }
    if (
      typeof raw.pricing.panelWatts === "number" &&
      Number.isFinite(raw.pricing.panelWatts) &&
      Number.isInteger(raw.pricing.panelWatts) &&
      raw.pricing.panelWatts >= PANEL_WATTS_MIN &&
      raw.pricing.panelWatts <= PANEL_WATTS_MAX
    ) {
      base.pricing.panelWatts = raw.pricing.panelWatts;
    }
  }

  if (isRecord(raw.tariffs)) {
    for (const key of EDITABLE_UTILITY_KEYS) {
      const entry = raw.tariffs[key];
      if (!isRecord(entry)) continue;
      const buyRate = isStrictPositiveNumber(entry.buyRate)
        ? entry.buyRate
        : base.tariffs[key].buyRate;
      const injectRate = isNonNegativeNumber(entry.injectRate)
        ? entry.injectRate
        : base.tariffs[key].injectRate;
      base.tariffs[key] = {
        name: resolveTariffDisplayName(key, entry.name),
        buyRate,
        injectRate,
      };
    }
  }

  if (isRecord(raw.switches)) {
    if (typeof raw.switches.cotizadorActive === "boolean") {
      base.switches.cotizadorActive = raw.switches.cotizadorActive;
    }
    if (typeof raw.switches.showPricesToClient === "boolean") {
      base.switches.showPricesToClient = raw.switches.showPricesToClient;
    }
    if (typeof raw.switches.maintenanceMode === "boolean") {
      base.switches.maintenanceMode = raw.switches.maintenanceMode;
    }
    if (typeof raw.switches.notifyQuotesByEmail === "boolean") {
      base.switches.notifyQuotesByEmail = raw.switches.notifyQuotesByEmail;
    }
    if (typeof raw.switches.notifyQuotesByWhatsapp === "boolean") {
      base.switches.notifyQuotesByWhatsapp =
        raw.switches.notifyQuotesByWhatsapp;
    }
  }

  if (typeof raw.updatedAt === "string" && raw.updatedAt.trim().length > 0) {
    base.updatedAt = raw.updatedAt.trim();
  }

  return base;
}

function normalizeRoutePathname(pathname: string): string {
  const cleaned = (pathname ?? "").trim().split(/[?#]/)[0] ?? "";
  if (!cleaned || cleaned === "/") return "/";
  const withLeadingSlash = cleaned.startsWith("/") ? cleaned : `/${cleaned}`;
  const withoutTrailing = withLeadingSlash.replace(/\/+$/, "");
  return withoutTrailing || "/";
}

function isAlwaysAccessibleAdminPath(normalizedPath: string): boolean {
  return (
    normalizedPath === "/ingresar" ||
    normalizedPath === "/administrador" ||
    normalizedPath.startsWith("/administrador/") ||
    normalizedPath === "/admin" ||
    normalizedPath.startsWith("/admin/")
  );
}

export function resolvePublicSiteAccess(
  pathname: string,
  config: Pick<PlatformConfig, "switches">
): PublicSiteAccess {
  const normalized = normalizeRoutePathname(pathname);

  if (isAlwaysAccessibleAdminPath(normalized)) {
    return "allow";
  }

  // Prioridad estricta (CL-6): Modo mantención > Cotizador público activo
  if (config.switches.maintenanceMode) {
    return "maintenance";
  }

  if (
    (normalized === "/cotizador" || normalized.startsWith("/cotizador/")) &&
    !config.switches.cotizadorActive
  ) {
    return "cotizador-paused";
  }

  return "allow";
}

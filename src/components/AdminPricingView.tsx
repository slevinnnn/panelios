"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Info,
  RotateCcw,
  Save,
} from "lucide-react";
import {
  buildEffectiveUtilityTariffs,
  validatePricingAndTariffs,
} from "@/lib/admin-config-logic";
import {
  EDITABLE_UTILITY_KEYS,
  type EditableUtilityKey,
  type EditableUtilityTariffs,
  type PlatformConfig,
  type PricingConfig,
} from "@/lib/admin-types";
import { computeQuote } from "@/lib/cotizador-logic";

export interface PricingSaveResult {
  ok: boolean;
  config?: PlatformConfig;
  error?: string;
  errors?: Record<string, string>;
}

export interface AdminPricingViewProps {
  config: PlatformConfig;
  onSavePricingAndTariffs: (payload: {
    pricing: PricingConfig;
    tariffs: EditableUtilityTariffs;
  }) => Promise<PricingSaveResult>;
  onRestoreDefaults: () => Promise<PricingSaveResult>;
}

interface PricingFormStrings {
  onGridPricePerKwp: string;
  hybridOffGridPricePerKwp: string;
  batteryPriceClp: string;
  kwhPerKwpMonth: string;
  panelWatts: string;
}

type TariffFormStrings = Record<
  EditableUtilityKey,
  {
    name: string;
    buyRate: string;
    injectRate: string;
  }
>;

const STRICT_NUMERIC_RE = /^-?\d+(?:[.,]\d+)?$/;

function toPricingStrings(pricing: PricingConfig): PricingFormStrings {
  return {
    onGridPricePerKwp: String(pricing.onGridPricePerKwp),
    hybridOffGridPricePerKwp: String(pricing.hybridOffGridPricePerKwp),
    batteryPriceClp: String(pricing.batteryPriceClp),
    kwhPerKwpMonth: String(pricing.kwhPerKwpMonth),
    panelWatts: String(pricing.panelWatts),
  };
}

function toTariffStrings(tariffs: EditableUtilityTariffs): TariffFormStrings {
  return {
    Enel: {
      name: tariffs.Enel.name,
      buyRate: String(tariffs.Enel.buyRate),
      injectRate: String(tariffs.Enel.injectRate),
    },
    CGE: {
      name: tariffs.CGE.name,
      buyRate: String(tariffs.CGE.buyRate),
      injectRate: String(tariffs.CGE.injectRate),
    },
    EEPA: {
      name: tariffs.EEPA.name,
      buyRate: String(tariffs.EEPA.buyRate),
      injectRate: String(tariffs.EEPA.injectRate),
    },
    "Luz Andes": {
      name: tariffs["Luz Andes"].name,
      buyRate: String(tariffs["Luz Andes"].buyRate),
      injectRate: String(tariffs["Luz Andes"].injectRate),
    },
  };
}

function parseStrictDecimal(raw: string): number {
  const trimmed = raw.trim();
  if (!trimmed || !STRICT_NUMERIC_RE.test(trimmed)) {
    return Number.NaN;
  }
  const parsed = Number(trimmed.replace(",", "."));
  return Number.isFinite(parsed) ? parsed : Number.NaN;
}

function formatRateCl(raw: string, fallback: number): string {
  const parsed = parseStrictDecimal(raw);
  const value = Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
  return new Intl.NumberFormat("es-CL", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
}

export function AdminPricingView({
  config,
  onSavePricingAndTariffs,
  onRestoreDefaults,
}: AdminPricingViewProps) {
  const [pricingFields, setPricingFields] = useState<PricingFormStrings>(() =>
    toPricingStrings(config.pricing),
  );
  const [tariffFields, setTariffFields] = useState<TariffFormStrings>(() =>
    toTariffStrings(config.tariffs),
  );

  const [isSaving, setIsSaving] = useState(false);
  const [isRestoring, setIsRestoring] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    setPricingFields(toPricingStrings(config.pricing));
    setTariffFields(toTariffStrings(config.tariffs));
  }, [config]);

  function clearFieldError(errorKey: string) {
    if (fieldErrors[errorKey]) {
      setFieldErrors((prev) => {
        const next = { ...prev };
        delete next[errorKey];
        return next;
      });
    }
    if (errorMessage) setErrorMessage(null);
    if (statusMessage) setStatusMessage(null);
  }

  function handlePricingChange(field: keyof PricingFormStrings, value: string) {
    setPricingFields((prev) => ({
      ...prev,
      [field]: value,
    }));
    clearFieldError(`pricing.${field}`);
  }

  function handleTariffChange(
    key: EditableUtilityKey,
    field: "buyRate" | "injectRate",
    value: string,
  ) {
    setTariffFields((prev) => ({
      ...prev,
      [key]: {
        ...prev[key],
        [field]: value,
      },
    }));
    clearFieldError(`tariffs.${key}.${field}`);
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (isSaving || isRestoring) return;

    const candidatePayload = {
      pricing: {
        onGridPricePerKwp: parseStrictDecimal(pricingFields.onGridPricePerKwp),
        hybridOffGridPricePerKwp: parseStrictDecimal(
          pricingFields.hybridOffGridPricePerKwp,
        ),
        batteryPriceClp: parseStrictDecimal(pricingFields.batteryPriceClp),
        clpPerWatt: config.pricing.clpPerWatt,
        kwhPerKwpMonth: parseStrictDecimal(pricingFields.kwhPerKwpMonth),
        panelWatts: parseStrictDecimal(pricingFields.panelWatts),
      },
      tariffs: {
        Enel: {
          name: tariffFields.Enel.name,
          buyRate: parseStrictDecimal(tariffFields.Enel.buyRate),
          injectRate: parseStrictDecimal(tariffFields.Enel.injectRate),
        },
        CGE: {
          name: tariffFields.CGE.name,
          buyRate: parseStrictDecimal(tariffFields.CGE.buyRate),
          injectRate: parseStrictDecimal(tariffFields.CGE.injectRate),
        },
        EEPA: {
          name: tariffFields.EEPA.name,
          buyRate: parseStrictDecimal(tariffFields.EEPA.buyRate),
          injectRate: parseStrictDecimal(tariffFields.EEPA.injectRate),
        },
        "Luz Andes": {
          name: tariffFields["Luz Andes"].name,
          buyRate: parseStrictDecimal(tariffFields["Luz Andes"].buyRate),
          injectRate: parseStrictDecimal(tariffFields["Luz Andes"].injectRate),
        },
      },
    };

    const validation = validatePricingAndTariffs(candidatePayload);
    if (!validation.valid) {
      setFieldErrors(validation.errors);
      setErrorMessage(validation.message);
      setStatusMessage(null);
      return;
    }

    setFieldErrors({});
    setErrorMessage(null);
    setStatusMessage(null);
    setIsSaving(true);

    try {
      const result = await onSavePricingAndTariffs({
        pricing: validation.pricing,
        tariffs: validation.tariffs,
      });

      if (!result.ok) {
        if (result.errors) {
          setFieldErrors(result.errors);
        }
        setErrorMessage(
          result.error ??
            "No fue posible guardar los precios y tarifas. Tus cambios siguen en pantalla.",
        );
        return;
      }

      if (result.config) {
        setPricingFields(toPricingStrings(result.config.pricing));
        setTariffFields(toTariffStrings(result.config.tariffs));
      }
      setFieldErrors({});
      setErrorMessage(null);
      setStatusMessage(
        "Precios comerciales y tarifas eléctricas guardados correctamente.",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleRestore() {
    if (isSaving || isRestoring) return;
    setErrorMessage(null);
    setStatusMessage(null);
    setFieldErrors({});
    setIsRestoring(true);

    try {
      const result = await onRestoreDefaults();
      if (!result.ok) {
        setErrorMessage(
          result.error ??
            "No fue posible restaurar los valores por defecto. Inténtalo nuevamente.",
        );
        return;
      }

      if (result.config) {
        setPricingFields(toPricingStrings(result.config.pricing));
        setTariffFields(toTariffStrings(result.config.tariffs));
      }
      setStatusMessage(
        "Valores oficiales por defecto (Nov 2026) restaurados correctamente.",
      );
    } finally {
      setIsRestoring(false);
    }
  }

  const isBusy = isSaving || isRestoring;

  const livePreview = useMemo(() => {
    const enelBuy = parseStrictDecimal(tariffFields.Enel.buyRate);
    const enelInject = parseStrictDecimal(tariffFields.Enel.injectRate);
    const previewTariffs = buildEffectiveUtilityTariffs({
      ...config.tariffs,
      Enel: {
        name: config.tariffs.Enel.name,
        buyRate:
          Number.isFinite(enelBuy) && enelBuy > 0
            ? enelBuy
            : config.tariffs.Enel.buyRate,
        injectRate:
          Number.isFinite(enelInject) && enelInject >= 0
            ? enelInject
            : config.tariffs.Enel.injectRate,
      },
    });
    const runtime = {
      onGridPricePerKwp: parseStrictDecimal(pricingFields.onGridPricePerKwp),
      hybridOffGridPricePerKwp: parseStrictDecimal(
        pricingFields.hybridOffGridPricePerKwp,
      ),
      batteryPriceClp: parseStrictDecimal(pricingFields.batteryPriceClp),
      kwhPerKwpMonth: parseStrictDecimal(pricingFields.kwhPerKwpMonth),
      panelWatts: parseStrictDecimal(pricingFields.panelWatts),
      tariffs: previewTariffs,
    };
    const sampleBase = {
      billClp: 90000,
      aesthetics: 5,
      roof: "teja-chilena" as const,
      comuna: "La Florida",
      utility: "Enel" as const,
    };
    return {
      onGrid: computeQuote({ ...sampleBase, system: "On-Grid" }, runtime),
      hybrid: computeQuote({ ...sampleBase, system: "Híbrido" }, runtime),
    };
  }, [config.tariffs, pricingFields, tariffFields.Enel.buyRate, tariffFields.Enel.injectRate]);

  return (
    <form
      className="pnl-super-stack"
      data-admin-view="pricing"
      onSubmit={handleSubmit}
      noValidate
    >
      {errorMessage && (
        <div
          className="pnl-admin-feedback is-error"
          role="alert"
          aria-live="assertive"
        >
          <span className="pnl-inline-feedback-text">
            <AlertCircle size={17} aria-hidden="true" />
            <span>{errorMessage}</span>
          </span>
        </div>
      )}

      {statusMessage && (
        <div
          className="pnl-admin-feedback is-info"
          role="status"
          aria-live="polite"
        >
          <span className="pnl-inline-feedback-text">
            <CheckCircle2 size={17} aria-hidden="true" />
            <span>{statusMessage}</span>
          </span>
        </div>
      )}

      {/* Parámetros comerciales base (RF-26) */}
      <section
        className="pnl-super-card"
        aria-labelledby="pnl-pricing-params-heading"
      >
        <div className="pnl-super-card-head">
          <h2 id="pnl-pricing-params-heading" className="pnl-super-card-title">
            Parámetros comerciales del cotizador
          </h2>
          <p className="pnl-super-card-desc">
            Valores base en pesos chilenos (CLP) aplicados en vivo al calcular
            cotizaciones en /cotizador, /financiamiento y todo el sitio. Todos
            los parámetros deben ser mayores que 0.
          </p>
        </div>

        <div className="pnl-pricing-grid">
          <div className="pnl-form-field">
            <label htmlFor="pnl-pricing-ongrid" className="pnl-filter-label">
              On-Grid (CLP / panel)
            </label>
            <input
              id="pnl-pricing-ongrid"
              name="onGridPricePerKwp"
              type="text"
              inputMode="decimal"
              className="pnl-text-input tabular-num"
              value={pricingFields.onGridPricePerKwp}
              disabled={isBusy}
              aria-invalid={Boolean(fieldErrors["pricing.onGridPricePerKwp"])}
              aria-describedby={
                fieldErrors["pricing.onGridPricePerKwp"]
                  ? "pnl-pricing-ongrid-error"
                  : undefined
              }
              onChange={(event) =>
                handlePricingChange("onGridPricePerKwp", event.target.value)
              }
            />
            {fieldErrors["pricing.onGridPricePerKwp"] && (
              <p id="pnl-pricing-ongrid-error" className="pnl-field-error">
                {fieldErrors["pricing.onGridPricePerKwp"]}
              </p>
            )}
          </div>

          <div className="pnl-form-field">
            <label htmlFor="pnl-pricing-hybrid" className="pnl-filter-label">
              Híbrido / Off-Grid (CLP / panel)
            </label>
            <input
              id="pnl-pricing-hybrid"
              name="hybridOffGridPricePerKwp"
              type="text"
              inputMode="decimal"
              className="pnl-text-input tabular-num"
              value={pricingFields.hybridOffGridPricePerKwp}
              disabled={isBusy}
              aria-invalid={Boolean(
                fieldErrors["pricing.hybridOffGridPricePerKwp"],
              )}
              aria-describedby={
                fieldErrors["pricing.hybridOffGridPricePerKwp"]
                  ? "pnl-pricing-hybrid-error"
                  : undefined
              }
              onChange={(event) =>
                handlePricingChange(
                  "hybridOffGridPricePerKwp",
                  event.target.value,
                )
              }
            />
            {fieldErrors["pricing.hybridOffGridPricePerKwp"] && (
              <p id="pnl-pricing-hybrid-error" className="pnl-field-error">
                {fieldErrors["pricing.hybridOffGridPricePerKwp"]}
              </p>
            )}
          </div>

          <div className="pnl-form-field">
            <label htmlFor="pnl-pricing-battery" className="pnl-filter-label">
              Precio batería 6 kWp (CLP)
            </label>
            <input
              id="pnl-pricing-battery"
              name="batteryPriceClp"
              type="text"
              inputMode="decimal"
              className="pnl-text-input tabular-num"
              value={pricingFields.batteryPriceClp}
              disabled={isBusy}
              aria-invalid={Boolean(fieldErrors["pricing.batteryPriceClp"])}
              aria-describedby={
                fieldErrors["pricing.batteryPriceClp"]
                  ? "pnl-pricing-battery-error"
                  : undefined
              }
              onChange={(event) =>
                handlePricingChange("batteryPriceClp", event.target.value)
              }
            />
            {fieldErrors["pricing.batteryPriceClp"] && (
              <p id="pnl-pricing-battery-error" className="pnl-field-error">
                {fieldErrors["pricing.batteryPriceClp"]}
              </p>
            )}
          </div>

          <div className="pnl-form-field">
            <label htmlFor="pnl-pricing-kwhperkwp" className="pnl-filter-label">
              Generación mensual por kWp (kWh/kWp·mes)
            </label>
            <input
              id="pnl-pricing-kwhperkwp"
              name="kwhPerKwpMonth"
              type="text"
              inputMode="decimal"
              className="pnl-text-input tabular-num"
              value={pricingFields.kwhPerKwpMonth}
              disabled={isBusy}
              aria-invalid={Boolean(fieldErrors["pricing.kwhPerKwpMonth"])}
              aria-describedby={
                fieldErrors["pricing.kwhPerKwpMonth"]
                  ? "pnl-pricing-kwhperkwp-error"
                  : "pnl-pricing-kwhperkwp-hint"
              }
              onChange={(event) =>
                handlePricingChange("kwhPerKwpMonth", event.target.value)
              }
            />
            <p
              id="pnl-pricing-kwhperkwp-hint"
              className="pnl-super-card-desc"
              style={{ marginTop: 4, fontSize: "0.78rem" }}
            >
              Entre 50 y 300 (estándar Santiago: 130). Define cuántos paneles se
              requieren según los kWh mensuales de la boleta.
            </p>
            {fieldErrors["pricing.kwhPerKwpMonth"] && (
              <p id="pnl-pricing-kwhperkwp-error" className="pnl-field-error">
                {fieldErrors["pricing.kwhPerKwpMonth"]}
              </p>
            )}
          </div>

          <div className="pnl-form-field">
            <label htmlFor="pnl-pricing-panelwatts" className="pnl-filter-label">
              Potencia de paneles (W)
            </label>
            <input
              id="pnl-pricing-panelwatts"
              name="panelWatts"
              type="text"
              inputMode="numeric"
              className="pnl-text-input tabular-num"
              value={pricingFields.panelWatts}
              disabled={isBusy}
              aria-invalid={Boolean(fieldErrors["pricing.panelWatts"])}
              aria-describedby={
                fieldErrors["pricing.panelWatts"]
                  ? "pnl-pricing-panelwatts-error"
                  : "pnl-pricing-panelwatts-hint"
              }
              onChange={(event) =>
                handlePricingChange("panelWatts", event.target.value)
              }
            />
            <p
              id="pnl-pricing-panelwatts-hint"
              className="pnl-super-card-desc"
              style={{ marginTop: 4, fontSize: "0.78rem" }}
            >
              Entero entre 300 y 1.000 W. Se aplica en vivo como{" "}
              <strong className="tabular-num">
                {Number.isInteger(parseStrictDecimal(pricingFields.panelWatts)) &&
                parseStrictDecimal(pricingFields.panelWatts) >= 300 &&
                parseStrictDecimal(pricingFields.panelWatts) <= 1000
                  ? `${parseStrictDecimal(pricingFields.panelWatts)}W+`
                  : "585W+"}
              </strong>{" "}
              en Soluciones, Tecnologías, Financiamiento y Cotizador.
            </p>
            {fieldErrors["pricing.panelWatts"] && (
              <p id="pnl-pricing-panelwatts-error" className="pnl-field-error">
                {fieldErrors["pricing.panelWatts"]}
              </p>
            )}
          </div>
        </div>

        <div className="pnl-pricing-note-wrap" style={{ marginTop: 14 }}>
          <div className="pnl-pricing-note" data-testid="pricing-live-preview">
            <Info
              size={18}
              className="pnl-pricing-note-icon"
              aria-hidden="true"
            />
            <p className="pnl-pricing-note-text tabular-num">
              <strong>Ejemplo en vivo (Enel · boleta $90.000/mes):</strong>{" "}
              {Math.round(livePreview.hybrid.kwhNeededMonth)} kWh/mes →{" "}
              <strong>
                {livePreview.hybrid.panels} paneles ({livePreview.hybrid.panelWatts}W+)
              </strong>{" "}
              · On-Grid{" "}
              <strong>
                ${livePreview.onGrid.totalCostClp.toLocaleString("es-CL")} CLP
              </strong>{" "}
              · Híbrido{" "}
              <strong>
                ${livePreview.hybrid.totalCostClp.toLocaleString("es-CL")} CLP
              </strong>{" "}
              (incl. {livePreview.hybrid.batteryCount}{" "}
              {livePreview.hybrid.batteryCount === 1 ? "batería" : "baterías"}).
            </p>
          </div>
        </div>
      </section>

      {/* Tabla editable de tarifas eléctricas Nov 2026 (RF-26) */}
      <section
        className="pnl-table-card"
        aria-labelledby="pnl-tariffs-table-heading"
      >
        <div className="pnl-table-card-head">
          <div>
            <h2 id="pnl-tariffs-table-heading" className="pnl-super-card-title">
              Tarifas eléctricas vigentes por distribuidora (Nov 2026)
            </h2>
            <p className="pnl-super-card-desc">
              Tarifa de compra BT1 estrictamente mayor que 0 ($/kWh c/IVA) e
              inyección Net Billing mayor o igual a 0 ($/kWh neto).
            </p>
          </div>
        </div>

        <div className="pnl-table-scroll">
          <table
            className="pnl-super-table pnl-tariffs-table"
            aria-label="Tarifas eléctricas por distribuidora"
          >
            <thead>
              <tr>
                <th scope="col">Distribuidora</th>
                <th scope="col">Compra BT1 ($/kWh c/IVA)</th>
                <th scope="col">Inyección Net Billing ($/kWh neto)</th>
              </tr>
            </thead>
            <tbody>
              {EDITABLE_UTILITY_KEYS.map((utilityKey) => {
                const entry = tariffFields[utilityKey];
                const buyErrorKey = `tariffs.${utilityKey}.buyRate`;
                const injectErrorKey = `tariffs.${utilityKey}.injectRate`;

                return (
                  <tr key={utilityKey}>
                    <td>
                      <div className="pnl-cell-stack">
                        <span className="pnl-cell-primary">{entry.name}</span>
                        <span className="pnl-cell-sub">{utilityKey}</span>
                      </div>
                    </td>

                    <td>
                      <div className="pnl-form-field">
                        <input
                          type="text"
                          inputMode="decimal"
                          className="pnl-text-input pnl-tariff-input tabular-num"
                          aria-label={`Compra BT1 ${entry.name}`}
                          value={entry.buyRate}
                          disabled={isBusy}
                          aria-invalid={Boolean(fieldErrors[buyErrorKey])}
                          onChange={(event) =>
                            handleTariffChange(
                              utilityKey,
                              "buyRate",
                              event.target.value,
                            )
                          }
                        />
                        {fieldErrors[buyErrorKey] && (
                          <p className="pnl-field-error">
                            {fieldErrors[buyErrorKey]}
                          </p>
                        )}
                      </div>
                    </td>

                    <td>
                      <div className="pnl-form-field">
                        <input
                          type="text"
                          inputMode="decimal"
                          className="pnl-text-input pnl-tariff-input tabular-num"
                          aria-label={`Inyección Net Billing ${entry.name}`}
                          value={entry.injectRate}
                          disabled={isBusy}
                          aria-invalid={Boolean(fieldErrors[injectErrorKey])}
                          onChange={(event) =>
                            handleTariffChange(
                              utilityKey,
                              "injectRate",
                              event.target.value,
                            )
                          }
                        />
                        {fieldErrors[injectErrorKey] && (
                          <p className="pnl-field-error">
                            {fieldErrors[injectErrorKey]}
                          </p>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="pnl-pricing-note-wrap">
          <div className="pnl-pricing-note">
            <Info
              size={18}
              className="pnl-pricing-note-icon"
              aria-hidden="true"
            />
            <p className="pnl-pricing-note-text tabular-num">
              La referencia interna <strong>&ldquo;Sin conexión&rdquo;</strong>{" "}
              (proyectos Off-Grid sin red) hereda automáticamente la tarifa de
              compra BT1 vigente de <strong>Enel Distribución</strong> (
              {formatRateCl(
                tariffFields.Enel.buyRate,
                config.tariffs.Enel.buyRate,
              )}{" "}
              $/kWh) con tarifa de inyección igual a <strong>0 $/kWh</strong>.
            </p>
          </div>
        </div>
      </section>

      {/* Botones de guardado y restauración (RF-27) */}
      <div className="pnl-pricing-actions">
        <button
          type="button"
          className="pnl-admin-secondary-btn"
          disabled={isBusy}
          aria-busy={isRestoring}
          onClick={() => void handleRestore()}
        >
          <RotateCcw size={16} aria-hidden="true" />
          <span>
            {isRestoring
              ? "Restaurando valores..."
              : "Restaurar valores por defecto"}
          </span>
        </button>

        <button
          type="submit"
          className="pnl-admin-primary-btn"
          disabled={isBusy}
          aria-busy={isSaving}
        >
          <Save size={16} aria-hidden="true" />
          <span>
            {isSaving ? "Guardando cambios..." : "Guardar precios y tarifas"}
          </span>
        </button>
      </div>
    </form>
  );
}

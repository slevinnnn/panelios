"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Navbar } from "@/components/Navbar";
import { Footer } from "@/components/Footer";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { EDITORIAL_ROUTE_DELAYS_MS } from "@/lib/reveal-logic";
import { SOLUTION_KEYS, SOLUTIONS_CATALOG } from "@/lib/solutions-data";
import "./soluciones.css";

type PanelModelKey = "tier1" | "jinko";

interface PanelModelSpec {
  id: PanelModelKey;
  name: string;
  power: string;
  warranty: string;
  degradation: string;
  imageSrc: string;
  imageAlt: string;
}

const PANEL_MODELS: PanelModelSpec[] = [
  {
    id: "tier1",
    name: "Panel Solar Monocristalino Bifacial 585W Renesola Tier 1",
    power: "580+ W (585 W)",
    warranty: "25 años de garantía",
    degradation: "0.55% de degradación anual",
    imageSrc: "/assets/panels/renesola-585w.webp",
    imageAlt:
      "Fotografía real del Panel Solar Monocristalino Bifacial 585W Renesola Tier 1 azul oscuro",
  },
  {
    id: "jinko",
    name: "Panel Solar Jinko All Black 445W",
    power: "445+ W",
    warranty: "25 años de garantía",
    degradation: "0.4% de degradación anual",
    imageSrc: "/assets/panels/jinko-445w-all-black.png",
    imageAlt: "Fotografía real del Panel Solar Jinko All Black 445W",
  },
];

export default function SolucionesPage() {
  const [panelIndex, setPanelIndex] = useState<number>(0);
  const [slideDirection, setSlideDirection] = useState<"ltr" | "rtl">("ltr");
  const [slideKey, setSlideKey] = useState<number>(0);

  const currentPanel = PANEL_MODELS[panelIndex];

  // Auto-switch solar panel model every 15 seconds (resets whenever panelIndex or slideKey changes)
  useEffect(() => {
    const timer = setTimeout(() => {
      setSlideDirection("ltr");
      setPanelIndex((prev) => (prev + 1) % PANEL_MODELS.length);
      setSlideKey((k) => k + 1);
    }, 15000);
    return () => clearTimeout(timer);
  }, [panelIndex, slideKey]);

  const handleLeftArrowPanel = () => {
    setSlideDirection("rtl");
    setPanelIndex(
      (prev) => (prev - 1 + PANEL_MODELS.length) % PANEL_MODELS.length,
    );
    setSlideKey((k) => k + 1);
  };

  const handleRightArrowPanel = () => {
    setSlideDirection("ltr");
    setPanelIndex((prev) => (prev + 1) % PANEL_MODELS.length);
    setSlideKey((k) => k + 1);
  };

  return (
    <div className="soluciones-white-shell has-site-footer">
      <Navbar variant="subpage" />

      <main className="subpage-container">
        {/* Top Split: Title on Left + Fixed-Size Solar Panel Card */}
        <section
          className="soluciones-hero-split"
          aria-labelledby="soluciones-heading"
        >
          <div>
            <RevealText
              as="h1"
              id="soluciones-heading"
              className="soluciones-main-title"
              immediate
              baseDelayMs={EDITORIAL_ROUTE_DELAYS_MS.heading}
              text="Soluciones y Tecnologías Solares para Casas Residenciales"
            />
          </div>

          {/* Solar Panel Card with External Mid-Height Side Arrows & Directional Slide Transition */}
          <ScrollReveal
            as="div"
            className="panel-card-carousel-wrap"
            variant="card"
            immediate
            delayMs={EDITORIAL_ROUTE_DELAYS_MS.solucionesPanelCard}
            scrollDelayMs={0}
          >
            <button
              type="button"
              className="panel-side-arrow arrow-left"
              onClick={handleLeftArrowPanel}
              aria-label="Cambiar de panel solar (anterior)"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                aria-hidden="true"
              >
                <path d="M15 18l-6-6 6-6" />
              </svg>
            </button>

            <div
              className="panel-showcase-stage"
              aria-label={`Ficha técnica de ${currentPanel.name}`}
            >
              <div
                key={slideKey}
                className={`panel-Showcase-inner ${
                  slideDirection === "ltr" ? "slide-ltr" : "slide-rtl"
                }`}
              >
                <div className="panel-visual-frame">
                  <img
                    src={currentPanel.imageSrc}
                    alt={currentPanel.imageAlt}
                    className="panel-real-img"
                  />
                </div>

                <div className="panel-metrics-list">
                  <h2 className="panel-model-fixed-title">
                    {currentPanel.name}
                  </h2>

                  <div className="panel-metric-box">
                    <div style={{ fontSize: "0.82rem", color: "#cbd5e1" }}>
                      Potencia
                    </div>
                    <strong
                      className="tabular-num"
                      style={{ fontSize: "1.35rem", color: "#85ced1" }}
                    >
                      {currentPanel.power}
                    </strong>
                  </div>

                  <div className="panel-metric-box">
                    <div style={{ fontSize: "0.82rem", color: "#cbd5e1" }}>
                      Años de garantía
                    </div>
                    <strong
                      className="tabular-num"
                      style={{ fontSize: "1.15rem", color: "#f8fafc" }}
                    >
                      {currentPanel.warranty}
                    </strong>
                  </div>

                  <div className="panel-metric-box">
                    <div style={{ fontSize: "0.82rem", color: "#cbd5e1" }}>
                      Tasa de degradación anual
                    </div>
                    <strong
                      className="tabular-num"
                      style={{ fontSize: "1.15rem", color: "#f8fafc" }}
                    >
                      {currentPanel.degradation}
                    </strong>
                  </div>
                </div>
              </div>
            </div>

            <button
              type="button"
              className="panel-side-arrow arrow-right"
              onClick={handleRightArrowPanel}
              aria-label="Cambiar de panel solar (siguiente)"
            >
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.4"
                aria-hidden="true"
              >
                <path d="M9 18l6-6-6-6" />
              </svg>
            </button>
          </ScrollReveal>
        </section>

        {/* 3 Solution Cards linking directly to each dedicated solution route */}
        <section aria-label="Soluciones solares residenciales">
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(310px, 1fr))",
              gap: "24px",
            }}
          >
            {SOLUTION_KEYS.map((solKey, index) => {
              const sol = SOLUTIONS_CATALOG[solKey];
              return (
                <ScrollReveal
                  key={sol.id}
                  variant="card"
                  immediate
                  delayMs={EDITORIAL_ROUTE_DELAYS_MS.solucionesCards}
                  scrollDelayMs={0}
                  staggerIndex={index}
                  className="solution-card-reveal"
                >
                  <Link
                    href={sol.href}
                    className="solution-selectable-card"
                  >
                    <div>
                      <h2 className="form-section-title">{sol.title}</h2>
                      <p
                        style={{
                          color: "#cbd5e1",
                          lineHeight: 1.6,
                          marginBottom: "20px",
                        }}
                      >
                        {sol.summary}
                      </p>
                      <ul
                        style={{
                          margin: "0 0 24px",
                          paddingLeft: "18px",
                          color: "#f8fafc",
                          lineHeight: 1.6,
                          display: "flex",
                          flexDirection: "column",
                          gap: "10px",
                        }}
                      >
                        {sol.highlights.map((item) => (
                          <li key={item}>{item}</li>
                        ))}
                      </ul>
                    </div>

                    <div
                      style={{
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingTop: "14px",
                        borderTop: "1px solid rgba(182, 194, 204, 0.35)",
                        color: "#85ced1",
                        fontWeight: 600,
                        fontSize: "0.94rem",
                      }}
                    >
                      <span>Explorar solución</span>
                      <svg
                        width="18"
                        height="18"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2"
                        aria-hidden="true"
                      >
                        <path d="M5 12h14M13 5l7 7-7 7" />
                      </svg>
                    </div>
                  </Link>
                </ScrollReveal>
              );
            })}
          </div>
        </section>
      </main>

      <Footer />
    </div>
  );
}

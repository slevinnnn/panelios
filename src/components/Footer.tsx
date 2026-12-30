"use client";

import React, { useState } from "react";
import Link from "next/link";
import { PaneliosLogo } from "@/components/PaneliosLogo";
import { RevealText } from "@/components/RevealText";
import { ScrollReveal } from "@/components/ScrollReveal";
import { SECTION_CASCADE_DELAYS_MS } from "@/lib/reveal-logic";
import {
  FOOTER_BRAND,
  FOOTER_CONTACT,
  FOOTER_CTA,
  FOOTER_NAV_LINKS,
  FOOTER_SOCIAL_ITEMS,
  FOOTER_SOLUTION_LINKS,
  type FooterSocialItem,
  getFooterCopyrightParts,
} from "@/lib/footer-data";
import "./footer.css";

export interface FooterProps {
  now?: Date;
}

function renderSocialIcon(id: FooterSocialItem["id"]) {
  switch (id) {
    case "instagram":
      return (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <rect x="3" y="3" width="18" height="18" rx="5" />
          <circle cx="12" cy="12" r="4" />
          <circle cx="17.5" cy="6.5" r="1" fill="currentColor" stroke="none" />
        </svg>
      );
    case "linkedin":
      return (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-4 0v7h-4v-7a6 6 0 0 1 6-6z" />
          <rect x="2" y="9" width="4" height="12" />
          <circle cx="4" cy="4" r="2" />
        </svg>
      );
    case "facebook":
      return (
        <svg
          width="18"
          height="18"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          strokeLinecap="round"
          strokeLinejoin="round"
          aria-hidden="true"
        >
          <path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" />
        </svg>
      );
  }
}

export function Footer({ now }: FooterProps) {
  const [bgImageFailed, setBgImageFailed] = useState(false);
  const copyright = getFooterCopyrightParts(now ?? new Date());

  const handleInactiveSocialClick = (
    event: React.MouseEvent<HTMLButtonElement>,
  ) => {
    event.preventDefault();
  };

  return (
    <footer
      className="sw-footer"
      data-navbar-dark-section="true"
      aria-label="Pie de página de Panelios"
    >
      <div
        className={`sw-footer-surface${
          bgImageFailed ? " sw-footer-surface--fallback" : ""
        }`}
      >
        {!bgImageFailed ? (
          <img
            src={FOOTER_CTA.backgroundImageSrc}
            alt={FOOTER_CTA.backgroundImageAlt}
            aria-hidden="true"
            className="sw-footer-bg-img"
            loading="lazy"
            decoding="async"
            onError={() => setBgImageFailed(true)}
          />
        ) : null}

        <div className="sw-footer-veil" aria-hidden="true" />

        <div className="sw-footer-inner">
          <div className="sw-footer-cta">
            <ScrollReveal
              as="p"
              className="sw-footer-cta-pill"
              variant="pill"
              delayMs={SECTION_CASCADE_DELAYS_MS.eyebrow}
            >
              <span className="sw-footer-cta-pill-dot" aria-hidden="true" />
              <span>{FOOTER_CTA.badge}</span>
            </ScrollReveal>

            <RevealText
              as="h2"
              className="sw-footer-cta-heading"
              baseDelayMs={SECTION_CASCADE_DELAYS_MS.heading}
              segments={[
                {
                  text: FOOTER_CTA.headingLines[0],
                  className: "sw-footer-cta-line-primary",
                },
                { text: " " },
                {
                  text: FOOTER_CTA.headingLines[1],
                  className: "sw-footer-cta-line-secondary",
                  atomic: true,
                },
              ]}
            />

            <ScrollReveal
              as="p"
              className="sw-footer-cta-subtitle"
              variant="text"
              delayMs={SECTION_CASCADE_DELAYS_MS.subtitle}
            >
              {FOOTER_CTA.subtitle}
            </ScrollReveal>

            <ScrollReveal
              as="div"
              className="sw-footer-cta-actions"
              variant="cta"
              delayMs={SECTION_CASCADE_DELAYS_MS.cta}
            >
              <Link
                href={FOOTER_CTA.primaryCta.href}
                className="sw-footer-cta-primary"
              >
                <span>{FOOTER_CTA.primaryCta.label}</span>
                <span className="sw-footer-cta-arrow" aria-hidden="true">
                  ↗
                </span>
              </Link>
            </ScrollReveal>
          </div>

          <ScrollReveal
            as="div"
            className="sw-footer-glass"
            variant="card"
            delayMs={SECTION_CASCADE_DELAYS_MS.cards}
          >
            <div className="sw-footer-meta-bar">
              <span className="sw-footer-copyright-left">{copyright.left}</span>
              <span
                className="sw-footer-copyright-divider"
                aria-hidden="true"
              />
              <span className="sw-footer-copyright-right">
                {copyright.right}
              </span>
            </div>

            <div className="sw-footer-grid">
              <div className="sw-footer-brand-col">
                <Link
                  href="/"
                  className="sw-footer-brand-link"
                  aria-label="Panelios — Inicio"
                >
                  <PaneliosLogo
                    width={34}
                    height={21}
                    className="sw-footer-brand-icon"
                  />
                  <span className="sw-footer-brand-name">
                    {FOOTER_BRAND.name}
                  </span>
                </Link>
              </div>

              <div className="sw-footer-col">
                <h3 className="sw-footer-heading">Empresa</h3>
                <nav
                  className="sw-footer-nav"
                  aria-label="Empresa en el pie de página"
                >
                  <ul className="sw-footer-nav-list">
                    {FOOTER_NAV_LINKS.map((item) => (
                      <li key={item.key}>
                        <Link href={item.href} className="sw-footer-nav-link">
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>

              <div className="sw-footer-col">
                <h3 className="sw-footer-heading">Soluciones</h3>
                <nav
                  className="sw-footer-nav"
                  aria-label="Soluciones solares en el pie de página"
                >
                  <ul className="sw-footer-nav-list">
                    {FOOTER_SOLUTION_LINKS.map((item) => (
                      <li key={item.key}>
                        <Link href={item.href} className="sw-footer-nav-link">
                          {item.label}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </nav>
              </div>

              <div className="sw-footer-col">
                <h3 className="sw-footer-heading">Contacto</h3>
                <div className="sw-footer-contact-actions">
                  <a
                    href={FOOTER_CONTACT.whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="sw-footer-contact-btn sw-footer-contact-btn--wsp"
                    aria-label="Contactar a Panelios por WhatsApp"
                  >
                    <svg
                      className="sw-footer-contact-icon"
                      width="17"
                      height="17"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z" />
                    </svg>
                    <span>WhatsApp</span>
                  </a>

                  <a
                    href={FOOTER_CONTACT.emailHref}
                    className="sw-footer-contact-btn sw-footer-contact-btn--gmail"
                    aria-label="Escribir a Panelios por correo"
                  >
                    <svg
                      className="sw-footer-contact-icon"
                      width="17"
                      height="17"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      aria-hidden="true"
                    >
                      <rect x="2" y="4" width="20" height="16" rx="2" />
                      <path d="m22 7-10 6L2 7" />
                    </svg>
                    <span>Correo</span>
                  </a>
                </div>

                <p className="sw-footer-schedule">
                  <svg
                    className="sw-footer-contact-icon"
                    width="16"
                    height="16"
                    viewBox="0 0 24 24"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.8"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 7v5l3 2" />
                  </svg>
                  <span>{FOOTER_CONTACT.schedule}</span>
                </p>

                <div
                  className="sw-footer-social-group"
                  role="group"
                  aria-label="Redes sociales de Panelios (próximamente)"
                >
                  {FOOTER_SOCIAL_ITEMS.map((social) => (
                    <button
                      key={social.id}
                      type="button"
                      className="sw-footer-social-btn"
                      aria-label={social.ariaLabel}
                      aria-disabled="true"
                      title={social.ariaLabel}
                      onClick={handleInactiveSocialClick}
                    >
                      {renderSocialIcon(social.id)}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="sw-footer-wordmark" aria-hidden="true">
              {FOOTER_BRAND.wordmark}
            </div>
          </ScrollReveal>
        </div>
      </div>
    </footer>
  );
}

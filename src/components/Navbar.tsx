"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { AssistantTriggerButton } from "@/components/AssistantTriggerButton";
import { PaneliosLogo } from "@/components/PaneliosLogo";
import {
  DEFAULT_NAVBAR_BOTTOM_OFFSET_PX,
  INITIAL_NAVBAR_MENU_STATE,
  NAVBAR_BREAKPOINT_PX,
  NAVBAR_CTA_ITEM,
  NAVBAR_LOGIN_ITEM,
  NavbarMenuState,
  NavbarSurface,
  PRIMARY_NAV_ITEMS,
  SOLUTIONS_SUBMENU_ITEMS,
  closeAllNavbarMenus,
  didCrossViewportBreakpoint,
  getActiveNavKey,
  isHeroRoute,
  isSolutionsSubmenuItemActive,
  resolveNavbarSurface,
  shouldShowAdminLoginInNavbar,
} from "@/lib/navbar-logic";
import "./navbar.css";

export interface NavbarProps {
  variant?: "hero" | "subpage";
}

function computeInitialSurface(pathname: string): NavbarSurface {
  return resolveNavbarSurface({
    pathname,
    scrollY: 0,
    heroHeight: isHeroRoute(pathname) ? 800 : 0,
    navbarBottomOffset: DEFAULT_NAVBAR_BOTTOM_OFFSET_PX,
    isOverDarkSection: false,
  });
}

export function Navbar({ variant: _variant }: NavbarProps) {
  const pathname = usePathname() ?? "";
  const activeKey = getActiveNavKey(pathname);
  const isCotizadorActive = activeKey === "cotizador";
  const showAdminLogin = shouldShowAdminLoginInNavbar(pathname);

  const [surface, setSurface] = useState<NavbarSurface>(() =>
    computeInitialSurface(pathname),
  );
  const [menuState, setMenuState] = useState<NavbarMenuState>(
    INITIAL_NAVBAR_MENU_STATE,
  );

  const headerRef = useRef<HTMLElement | null>(null);
  const solutionsGroupRef = useRef<HTMLLIElement | null>(null);
  const solutionsLinkRef = useRef<HTMLAnchorElement | null>(null);
  const firstSubmenuLinkRef = useRef<HTMLAnchorElement | null>(null);
  const mobileToggleRef = useRef<HTMLButtonElement | null>(null);
  const suppressFocusOpenRef = useRef<boolean>(false);
  const focusFirstSubmenuRef = useRef<boolean>(false);
  const lastWidthRef = useRef<number>(
    typeof window !== "undefined" ? window.innerWidth : 1280,
  );

  const closeMenus = useCallback(() => {
    focusFirstSubmenuRef.current = false;
    setMenuState(closeAllNavbarMenus());
  }, []);

  const updateSurface = useCallback(() => {
    if (typeof window === "undefined" || typeof document === "undefined") {
      return;
    }

    const heroEl = document.querySelector<HTMLElement>("[data-navbar-hero]");
    const heroHeight = heroEl ? heroEl.getBoundingClientRect().height : 0;

    const darkSections = document.querySelectorAll<HTMLElement>(
      "[data-navbar-dark-section]",
    );
    let isOverDarkSection = false;
    for (const section of darkSections) {
      const rect = section.getBoundingClientRect();
      if (rect.top <= DEFAULT_NAVBAR_BOTTOM_OFFSET_PX && rect.bottom >= 16) {
        isOverDarkSection = true;
        break;
      }
    }

    const nextSurface = resolveNavbarSurface({
      pathname,
      scrollY: window.scrollY,
      heroHeight,
      navbarBottomOffset: DEFAULT_NAVBAR_BOTTOM_OFFSET_PX,
      isOverDarkSection,
    });

    setSurface(nextSurface);
  }, [pathname]);

  // Sincroniza la superficie de contraste y morph al montar, cambiar ruta, hacer scroll o redimensionar (RF-8, RF-9, CL-6, CL-7)
  useEffect(() => {
    updateSurface();

    const handleScroll = () => {
      updateSurface();
    };

    const handleResize = () => {
      updateSurface();
      const nextWidth = window.innerWidth;
      if (
        didCrossViewportBreakpoint(
          lastWidthRef.current,
          nextWidth,
          NAVBAR_BREAKPOINT_PX,
        )
      ) {
        closeMenus();
      }
      lastWidthRef.current = nextWidth;
    };

    lastWidthRef.current = window.innerWidth;
    window.addEventListener("scroll", handleScroll, { passive: true });
    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("scroll", handleScroll);
      window.removeEventListener("resize", handleResize);
    };
  }, [updateSurface, closeMenus]);

  // Cierra submenú y drawer móvil al cambiar de ruta (RF-12)
  useEffect(() => {
    closeMenus();
  }, [pathname, closeMenus]);

  // Enfoca el primer ítem del submenú cuando se abre mediante ArrowDown (RF-10, RNF-1)
  useEffect(() => {
    if (menuState.isSolutionsOpen && focusFirstSubmenuRef.current) {
      focusFirstSubmenuRef.current = false;
      firstSubmenuLinkRef.current?.focus();
    }
  }, [menuState.isSolutionsOpen]);

  // Cierra menús al hacer clic fuera o presionar Escape devolviendo foco al disparador (RF-10, RF-12)
  useEffect(() => {
    if (!menuState.isSolutionsOpen && !menuState.isMobileMenuOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (
        headerRef.current &&
        !headerRef.current.contains(event.target as Node)
      ) {
        closeMenus();
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape") {
        return;
      }

      const wasSolutionsOpen = menuState.isSolutionsOpen;
      const wasMobileOpen = menuState.isMobileMenuOpen;

      closeMenus();

      if (wasSolutionsOpen) {
        if (document.activeElement !== solutionsLinkRef.current) {
          suppressFocusOpenRef.current = true;
        }
        solutionsLinkRef.current?.focus();
      } else if (wasMobileOpen) {
        mobileToggleRef.current?.focus();
      }
    };

    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);

    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [menuState.isSolutionsOpen, menuState.isMobileMenuOpen, closeMenus]);

  const handleSolutionsFocus = () => {
    if (suppressFocusOpenRef.current) {
      suppressFocusOpenRef.current = false;
      return;
    }

    setMenuState((prev) =>
      prev.isSolutionsOpen ? prev : { ...prev, isSolutionsOpen: true },
    );
  };

  const handleSolutionsBlur = (event: React.FocusEvent<HTMLLIElement>) => {
    if (
      event.relatedTarget &&
      solutionsGroupRef.current &&
      solutionsGroupRef.current.contains(event.relatedTarget as Node)
    ) {
      return;
    }

    suppressFocusOpenRef.current = false;
    focusFirstSubmenuRef.current = false;
    setMenuState((prev) =>
      prev.isSolutionsOpen ? { ...prev, isSolutionsOpen: false } : prev,
    );
  };

  const handleSolutionsKeyDown = (
    event: React.KeyboardEvent<HTMLAnchorElement>,
  ) => {
    if (event.key === "ArrowDown") {
      event.preventDefault();
      suppressFocusOpenRef.current = false;
      if (menuState.isSolutionsOpen) {
        firstSubmenuLinkRef.current?.focus();
      } else {
        focusFirstSubmenuRef.current = true;
        setMenuState((prev) => ({ ...prev, isSolutionsOpen: true }));
      }
    }
  };

  const isPill = surface !== "hero-overlay";

  return (
    <header
      ref={headerRef}
      className="sw-navbar"
      data-surface={surface}
      data-pill={isPill ? "true" : "false"}
    >
      <div className="sw-navbar-pill">
        <Link
          href="/"
          className="sw-navbar-brand brand-link"
          aria-label="Panelios — Inicio"
          onClick={closeMenus}
        >
          <PaneliosLogo
            width={38}
            height={24}
            className="sw-navbar-brand-icon brand-mark"
          />
          <span className="sw-navbar-brand-name brand-name brand-wordmark">
            PANELIOS
          </span>
        </Link>

        <nav
          className="sw-navbar-desktop-nav"
          aria-label="Navegación principal"
        >
          <ul className="nav-links">
            {PRIMARY_NAV_ITEMS.map((item) => {
              const isActive = activeKey === item.key;

              if (item.hasSubmenu) {
                return (
                  <li
                    key={item.key}
                    ref={solutionsGroupRef}
                    className={`nav-dropdown nav-item-dropdown${
                      menuState.isSolutionsOpen ? " is-open" : ""
                    }`}
                    onMouseEnter={() =>
                      setMenuState((prev) => ({
                        ...prev,
                        isSolutionsOpen: true,
                      }))
                    }
                    onMouseLeave={() =>
                      setMenuState((prev) => ({
                        ...prev,
                        isSolutionsOpen: false,
                      }))
                    }
                    onFocus={handleSolutionsFocus}
                    onBlur={handleSolutionsBlur}
                  >
                    <Link
                      ref={solutionsLinkRef}
                      href={item.href}
                      className={`nav-dropdown-trigger${
                        isActive ? " is-active" : ""
                      }`}
                      aria-current={isActive ? "page" : undefined}
                      aria-expanded={menuState.isSolutionsOpen}
                      aria-haspopup="true"
                      aria-controls="sw-solutions-submenu"
                      onClick={closeMenus}
                      onKeyDown={handleSolutionsKeyDown}
                    >
                      <span>{item.label}</span>
                      <svg
                        className="nav-chevron"
                        viewBox="0 0 24 24"
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="2.2"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        aria-hidden="true"
                        focusable="false"
                      >
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </Link>

                    {menuState.isSolutionsOpen && (
                      <ul
                        id="sw-solutions-submenu"
                        className="dropdown-menu"
                        aria-label="Submenú de Soluciones"
                      >
                        {SOLUTIONS_SUBMENU_ITEMS.map((subItem, index) => {
                          const isSubActive = isSolutionsSubmenuItemActive(
                            pathname,
                            subItem.href,
                          );

                          return (
                            <li key={subItem.id}>
                              <Link
                                ref={
                                  index === 0 ? firstSubmenuLinkRef : undefined
                                }
                                href={subItem.href}
                                className={`dropdown-item${
                                  isSubActive ? " is-active" : ""
                                }`}
                                aria-current={isSubActive ? "page" : undefined}
                                onClick={closeMenus}
                              >
                                <span className="dropdown-item-title">
                                  {subItem.label}
                                </span>
                                <span className="dropdown-item-desc">
                                  {subItem.description}
                                </span>
                              </Link>
                            </li>
                          );
                        })}
                      </ul>
                    )}
                  </li>
                );
              }

              return (
                <li key={item.key}>
                  <Link
                    href={item.href}
                    className={isActive ? "is-active" : undefined}
                    aria-current={isActive ? "page" : undefined}
                    onClick={closeMenus}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="sw-navbar-actions nav-actions">
          {showAdminLogin && (
            <Link
              href={NAVBAR_LOGIN_ITEM.href}
              className="sw-navbar-login nav-login-btn"
              onClick={closeMenus}
            >
              {NAVBAR_LOGIN_ITEM.label}
            </Link>
          )}

          <AssistantTriggerButton
            animated={isPill}
            onBeforeOpen={closeMenus}
          />

          <Link
            href={NAVBAR_CTA_ITEM.href}
            className={`sw-navbar-cta nav-cta${
              isCotizadorActive ? " is-active" : ""
            }`}
            aria-current={isCotizadorActive ? "page" : undefined}
            onClick={closeMenus}
          >
            {NAVBAR_CTA_ITEM.label}
          </Link>

          <button
            ref={mobileToggleRef}
            type="button"
            className="sw-navbar-mobile-toggle menu-toggle"
            aria-label={
              menuState.isMobileMenuOpen
                ? "Cerrar menú de navegación"
                : "Abrir menú de navegación"
            }
            aria-expanded={menuState.isMobileMenuOpen}
            aria-controls="sw-mobile-menu"
            onClick={() =>
              setMenuState((prev) => ({
                isSolutionsOpen: false,
                isMobileMenuOpen: !prev.isMobileMenuOpen,
              }))
            }
          >
            {menuState.isMobileMenuOpen ? (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
                focusable="false"
              >
                <line x1="6" y1="6" x2="18" y2="18" />
                <line x1="18" y1="6" x2="6" y2="18" />
              </svg>
            ) : (
              <svg
                width="18"
                height="18"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                aria-hidden="true"
                focusable="false"
              >
                <line x1="4" y1="7" x2="20" y2="7" />
                <line x1="4" y1="12" x2="20" y2="12" />
                <line x1="4" y1="17" x2="20" y2="17" />
              </svg>
            )}
          </button>
        </div>
      </div>

      {menuState.isMobileMenuOpen && (
        <nav
          id="sw-mobile-menu"
          className="sw-navbar-mobile-panel mobile-drawer open"
          aria-label="Menú móvil"
        >
          {PRIMARY_NAV_ITEMS.map((item) => {
            const isActive = activeKey === item.key;

            return (
              <React.Fragment key={item.key}>
                <Link
                  href={item.href}
                  className={isActive ? "is-active" : undefined}
                  aria-current={isActive ? "page" : undefined}
                  onClick={closeMenus}
                >
                  {item.label}
                </Link>

                {item.hasSubmenu && (
                  <div
                    className="mobile-sublinks"
                    role="group"
                    aria-label="Opciones de Soluciones"
                  >
                    {SOLUTIONS_SUBMENU_ITEMS.map((subItem) => {
                      const isSubActive = isSolutionsSubmenuItemActive(
                        pathname,
                        subItem.href,
                      );

                      return (
                        <Link
                          key={subItem.id}
                          href={subItem.href}
                          className={isSubActive ? "is-active" : undefined}
                          aria-current={isSubActive ? "page" : undefined}
                          onClick={closeMenus}
                        >
                          {subItem.label}
                        </Link>
                      );
                    })}
                  </div>
                )}
              </React.Fragment>
            );
          })}

          {showAdminLogin && (
            <Link
              href={NAVBAR_LOGIN_ITEM.href}
              className="mobile-drawer-login"
              onClick={closeMenus}
            >
              {NAVBAR_LOGIN_ITEM.label}
            </Link>
          )}
        </nav>
      )}
    </header>
  );
}

"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { AssistantDrawer } from "@/components/AssistantDrawer";
import type { AssistantLiveContext } from "@/lib/assistant-logic";
import "./assistant.css";

const LIVE_CONTEXT_STORAGE_KEY = "panelios_assistant_live_ctx_v1";

interface AssistantContextValue {
  readonly isOpen: boolean;
  readonly isHiddenRoute: boolean;
  readonly liveContext: AssistantLiveContext | null;
  readonly openAssistant: () => void;
  readonly closeAssistant: () => void;
  readonly toggleAssistant: () => void;
  readonly setLiveContext: (ctx: AssistantLiveContext | null) => void;
}

const DEFAULT_CONTEXT: AssistantContextValue = {
  isOpen: false,
  isHiddenRoute: false,
  liveContext: null,
  openAssistant: () => {},
  closeAssistant: () => {},
  toggleAssistant: () => {},
  setLiveContext: () => {},
};

const AssistantContext = createContext<AssistantContextValue>(DEFAULT_CONTEXT);

export function isAssistantHiddenRoute(pathname: string): boolean {
  const clean = pathname.trim().toLowerCase();
  return (
    clean.startsWith("/ingresar") ||
    clean.startsWith("/administrador") ||
    clean.startsWith("/admin")
  );
}

export function AssistantProvider({
  children,
}: {
  readonly children: React.ReactNode;
}) {
  const pathname = usePathname() ?? "/";
  const isHiddenRoute = isAssistantHiddenRoute(pathname);
  const [isOpen, setIsOpen] = useState(false);
  const [liveContext, setLiveContextState] =
    useState<AssistantLiveContext | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    try {
      const raw = window.sessionStorage.getItem(LIVE_CONTEXT_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw) as AssistantLiveContext;
      if (parsed && typeof parsed === "object" && parsed.projectAmountClp > 0) {
        setLiveContextState(parsed);
      }
    } catch {
      // sessionStorage bloqueado
    }
  }, []);

  const setLiveContext = useCallback((ctx: AssistantLiveContext | null) => {
    setLiveContextState(ctx);
    if (typeof window === "undefined") return;
    try {
      if (ctx) {
        window.sessionStorage.setItem(
          LIVE_CONTEXT_STORAGE_KEY,
          JSON.stringify(ctx),
        );
      } else {
        window.sessionStorage.removeItem(LIVE_CONTEXT_STORAGE_KEY);
      }
    } catch {
      // noop
    }
  }, []);

  useEffect(() => {
    if (isHiddenRoute && isOpen) {
      setIsOpen(false);
    }
  }, [isHiddenRoute, isOpen]);

  const openAssistant = useCallback(() => {
    if (!isHiddenRoute) setIsOpen(true);
  }, [isHiddenRoute]);

  const closeAssistant = useCallback(() => {
    setIsOpen(false);
  }, []);

  const toggleAssistant = useCallback(() => {
    if (!isHiddenRoute) setIsOpen((prev) => !prev);
  }, [isHiddenRoute]);

  const value = useMemo<AssistantContextValue>(
    () => ({
      isOpen,
      isHiddenRoute,
      liveContext,
      openAssistant,
      closeAssistant,
      toggleAssistant,
      setLiveContext,
    }),
    [
      isOpen,
      isHiddenRoute,
      liveContext,
      openAssistant,
      closeAssistant,
      toggleAssistant,
      setLiveContext,
    ],
  );

  return (
    <AssistantContext.Provider value={value}>
      {children}
      {!isHiddenRoute ? (
        <AssistantDrawer
          open={isOpen}
          onClose={closeAssistant}
          liveContext={liveContext}
        />
      ) : null}
    </AssistantContext.Provider>
  );
}

export function useAssistant(): AssistantContextValue {
  return useContext(AssistantContext);
}

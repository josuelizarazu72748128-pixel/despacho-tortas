"use client";

import { createContext, useContext, useState, type ReactNode } from "react";

interface TopBarOverrideContextValue {
  override: ReactNode | null;
  setOverride: (node: ReactNode | null) => void;
}

const TopBarOverrideContext = createContext<TopBarOverrideContextValue | null>(null);

// Permite que una pagina (ej. /despacho al bajar) reemplace temporalmente el
// contenido de la barra superior fija de NavBar (solo tablet/escritorio) sin
// acoplar NavBar a cada pagina. Al volver arriba o salir de la pagina, se
// limpia el override y NavBar vuelve a mostrar sus pestañas normales.
export function TopBarOverrideProvider({ children }: { children: ReactNode }) {
  const [override, setOverride] = useState<ReactNode | null>(null);
  return (
    <TopBarOverrideContext.Provider value={{ override, setOverride }}>
      {children}
    </TopBarOverrideContext.Provider>
  );
}

export function useTopBarOverride() {
  const ctx = useContext(TopBarOverrideContext);
  if (!ctx) throw new Error("useTopBarOverride debe usarse dentro de TopBarOverrideProvider");
  return ctx;
}

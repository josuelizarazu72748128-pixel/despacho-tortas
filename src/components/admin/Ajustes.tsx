"use client";

import { useEffect, useState } from "react";
import Toggle from "./Toggle";
import Toast, { type ToastData } from "@/components/Toast";

interface Configuracion {
  pinDespachadorActivo: boolean;
  pinChoferActivo: boolean;
}

export default function Ajustes() {
  const [config, setConfig] = useState<Configuracion | null>(null);
  const [cambiando, setCambiando] = useState<"despachador" | "chofer" | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);

  function cargar() {
    fetch("/api/admin/configuracion")
      .then((r) => r.json())
      .then(setConfig);
  }

  useEffect(() => {
    cargar();
  }, []);

  async function guardar(cambios: Partial<Configuracion>, cual: "despachador" | "chofer") {
    if (!config) return;
    setCambiando(cual);
    try {
      const res = await fetch("/api/admin/configuracion", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(cambios),
      });
      const data = await res.json();
      if (!res.ok) {
        setToast({ message: data.error || "No se pudo guardar el cambio" });
        return;
      }
      setConfig(data);
      setToast({ message: "Guardado" });
    } finally {
      setCambiando(null);
    }
  }

  if (!config) {
    return <p className="text-brown-soft">Cargando…</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-semibold text-brown-soft">
        Estos interruptores controlan qué PIN se pide al finalizar un despacho.
      </p>

      <Toggle
        checked={config.pinDespachadorActivo}
        onChange={() => guardar({ pinDespachadorActivo: !config.pinDespachadorActivo }, "despachador")}
        disabled={cambiando === "despachador"}
        label="PIN obligatorio del despachador"
        description="Al finalizar un despacho, siempre pide el PIN del despachador. Apágalo solo en emergencias."
      />

      <Toggle
        checked={config.pinChoferActivo}
        onChange={() => guardar({ pinChoferActivo: !config.pinChoferActivo }, "chofer")}
        disabled={cambiando === "chofer"}
        label="Pedir PIN al chofer"
        description="Si está encendido, después del PIN del despachador también pide el PIN del chofer para confirmar que recibió la carga. Por defecto va apagado."
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import Toggle from "./Toggle";
import Toast, { type ToastData } from "@/components/Toast";
import { guardarOptimista, useGuardando } from "@/lib/optimisticSave";

interface Configuracion {
  pinDespachadorActivo: boolean;
  pinChoferActivo: boolean;
}

export default function Ajustes() {
  const [config, setConfig] = useState<Configuracion | null>(null);
  const { estaGuardando, marcarGuardando } = useGuardando();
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
    if (!config || estaGuardando(cual)) return;
    const anterior = config;
    marcarGuardando(cual, true);
    await guardarOptimista({
      aplicar: () => setConfig((prev) => (prev ? { ...prev, ...cambios } : prev)),
      revertir: () => setConfig(anterior),
      guardar: () =>
        fetch("/api/admin/configuracion", {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(cambios),
        }),
      onError: (mensaje) => setToast({ message: mensaje }),
    });
    marcarGuardando(cual, false);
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
        disabled={estaGuardando("despachador")}
        label="PIN obligatorio del despachador"
        description="Al finalizar un despacho, siempre pide el PIN del despachador. Apágalo solo en emergencias."
      />

      <Toggle
        checked={config.pinChoferActivo}
        onChange={() => guardar({ pinChoferActivo: !config.pinChoferActivo }, "chofer")}
        disabled={estaGuardando("chofer")}
        label="Pedir PIN al chofer"
        description="Si está encendido, después del PIN del despachador también pide el PIN del chofer para confirmar que recibió la carga. Por defecto va apagado."
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

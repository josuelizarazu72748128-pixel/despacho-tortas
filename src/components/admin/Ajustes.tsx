"use client";

import { useEffect, useState } from "react";
import Toggle from "./Toggle";
import Toast, { type ToastData } from "@/components/Toast";
import { guardarOptimista, useGuardando } from "@/lib/optimisticSave";

interface Configuracion {
  pinDespachadorActivo: boolean;
  pinChoferActivo: boolean;
  permitirCargaFechaAnterior: boolean;
  reiniciarNumeracionMensual: boolean;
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

  async function guardar(
    cambios: Partial<Configuracion>,
    cual: "despachador" | "chofer" | "cargaAnterior" | "numeracion"
  ) {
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

      <div className="border-t border-dashed border-border-soft pt-4">
        <Toggle
          checked={config.reiniciarNumeracionMensual}
          onChange={() =>
            guardar({ reiniciarNumeracionMensual: !config.reiniciarNumeracionMensual }, "numeracion")
          }
          disabled={estaGuardando("numeracion")}
          label="Reiniciar numeración cada mes"
          description={
            config.reiniciarNumeracionMensual
              ? "Cada destino numera sus despachos así: PREFIJO-AAMM-000 (ej. RIL-2612-001), y vuelve a 001 el primer día de cada mes."
              : "Apagado: la numeración es anual, PREFIJO-AA-000 (ej. RIL-26-001), y se reinicia solo el 1 de enero."
          }
        />
      </div>

      <div className="border-t border-dashed border-border-soft pt-4">
        <p className="mb-3 text-sm font-semibold text-brown-soft">
          Temporal, para este mes de prueba: permite cargar despachos de días anteriores desde el panel.
        </p>
        <Toggle
          checked={config.permitirCargaFechaAnterior}
          onChange={() =>
            guardar({ permitirCargaFechaAnterior: !config.permitirCargaFechaAnterior }, "cargaAnterior")
          }
          disabled={estaGuardando("cargaAnterior")}
          label="Permitir cargar con fecha anterior"
          description="Al apagarlo, esa pantalla deja de funcionar por completo, incluso para el administrador."
        />
        {config.permitirCargaFechaAnterior && (
          <button
            type="button"
            onClick={() => window.open("/despacho?admin=1", "_blank")}
            className="gradient-btn mt-3 flex h-[52px] w-full items-center justify-center rounded-2xl text-base font-bold text-white shadow-btn active:scale-95"
          >
            Cargar despacho con fecha anterior
          </button>
        )}
        <p className="mt-2 text-xs font-semibold text-brown-soft">
          Se abre en una pestaña nueva. No cierres ni recargues esta pestaña del panel mientras tanto.
        </p>
      </div>

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { X, ClipboardCheck } from "lucide-react";
import type { ItemSeleccionado } from "@/lib/types";
import { formatBs } from "@/lib/format";
import { agruparPorOrigen } from "@/lib/agruparOrigen";

interface DispatchSummaryModalProps {
  open: boolean;
  placeName: string;
  despachadorNombre: string;
  choferNombre: string;
  pedirPinDespachador: boolean;
  pedirPinChofer: boolean;
  items: ItemSeleccionado[];
  total: number | null;
  extra: { monto: number; nota: string } | null;
  porciones: { cantidad: number; monto: number } | null;
  guardando: boolean;
  error: string | null;
  onConfirm: (despachadorPin: string, choferPin: string) => void;
  onClose: () => void;
}

function soloDigitos4(valor: string) {
  return valor.replace(/\D/g, "").slice(0, 4);
}

export default function DispatchSummaryModal({
  open,
  placeName,
  despachadorNombre,
  choferNombre,
  pedirPinDespachador,
  pedirPinChofer,
  items,
  total,
  extra,
  porciones,
  guardando,
  error,
  onConfirm,
  onClose,
}: DispatchSummaryModalProps) {
  const [despachadorPin, setDespachadorPin] = useState("");
  const [choferPin, setChoferPin] = useState("");

  useEffect(() => {
    if (open) {
      setDespachadorPin("");
      setChoferPin("");
    }
  }, [open]);

  if (!open) return null;

  const unidades = items.reduce((acc, it) => acc + it.cantidad, 0);
  const grupos = agruparPorOrigen(items);
  const pinesListos =
    (!pedirPinDespachador || despachadorPin.length === 4) && (!pedirPinChofer || choferPin.length === 4);

  return (
    <div className="fixed inset-0 z-[150] flex items-start justify-center overflow-y-auto bg-brown/40 px-4 py-6 animate-fade-in">
      <div className="w-full max-w-md rounded-[20px] bg-white p-6 shadow-card-hover animate-pop-in">
        <div className="mb-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 items-center justify-center rounded-full bg-peach-soft text-orange-700">
              <ClipboardCheck size={20} />
            </div>
            <div>
              <p className="font-heading text-base font-bold text-brown-strong">Resumen del despacho</p>
              <p className="text-xs font-bold text-brown-soft">Revisa antes de guardar</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-peach-soft text-brown-strong active:scale-90"
          >
            <X size={20} />
          </button>
        </div>

        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="font-bold text-brown-soft">Lugar</dt>
            <dd className="text-right font-extrabold text-brown-strong">{placeName}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="font-bold text-brown-soft">Despachador</dt>
            <dd className="text-right font-extrabold text-brown-strong">{despachadorNombre}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="font-bold text-brown-soft">Chofer</dt>
            <dd className="text-right font-extrabold text-brown-strong">{choferNombre}</dd>
          </div>
        </dl>

        <div className="mt-4 max-h-[36vh] space-y-3 overflow-y-auto border-t border-dashed border-border-soft pt-3">
          {grupos.map((grupo) => (
            <div key={grupo.origen}>
              {grupos.length > 1 && (
                <p className="mb-1 text-xs font-extrabold uppercase tracking-wide text-orange-700">
                  {grupo.label}
                </p>
              )}
              <div className="space-y-1.5">
                {grupo.items.map((item) => (
                  <div key={item.productoId} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 flex-1 text-brown">
                      {item.cantidad} × {item.nombre}
                    </span>
                    <span className="shrink-0 font-bold text-terracotta">{formatBs(item.subtotal)}</span>
                  </div>
                ))}
              </div>
              {grupos.length > 1 && (
                <div className="mt-1 flex justify-between gap-3 text-xs font-bold text-brown-soft">
                  <span>Subtotal {grupo.label}</span>
                  <span>{grupo.subtotal !== null ? formatBs(grupo.subtotal) : "—"}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        {(extra || porciones) && (
          <div className="mt-3 space-y-1 border-t border-dashed border-border-soft pt-3 text-sm">
            {extra && (
              <div className="flex items-center justify-between gap-3">
                <span className="min-w-0 flex-1 truncate text-brown">Extra: {extra.nota}</span>
                <span className="shrink-0 font-bold text-terracotta">{formatBs(extra.monto)}</span>
              </div>
            )}
            {porciones && (
              <div className="flex items-center justify-between gap-3">
                <span className="text-brown">Porciones ({porciones.cantidad})</span>
                <span className="shrink-0 font-bold text-terracotta">{formatBs(porciones.monto)}</span>
              </div>
            )}
          </div>
        )}

        <div className="mt-4 flex items-center justify-between rounded-2xl bg-peach-soft px-4 py-3">
          <span className="font-heading text-sm font-bold text-terracotta-dark">
            {total !== null ? "Total" : "Total de unidades"}
          </span>
          <span className="font-heading text-xl font-extrabold text-terracotta-dark">
            {total !== null ? formatBs(total) : unidades}
          </span>
        </div>

        {(pedirPinDespachador || pedirPinChofer) && (
          <div className="mt-4 space-y-3 border-t border-dashed border-border-soft pt-3">
            <p className="text-xs font-bold text-brown-soft">
              Para guardar, confirma con PIN{pedirPinChofer ? " el despachador y el chofer" : " el despachador"}.
            </p>
            {pedirPinDespachador && (
              <div>
                <label className="mb-1 block text-sm font-bold text-brown-strong">
                  PIN del despachador ({despachadorNombre})
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={despachadorPin}
                  onChange={(e) => setDespachadorPin(soloDigitos4(e.target.value))}
                  placeholder="PIN (4 dígitos)"
                  className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-4 text-center text-lg font-bold tracking-[0.4em] focus:border-orange-700 focus:outline-none"
                />
              </div>
            )}
            {pedirPinChofer && (
              <div>
                <label className="mb-1 block text-sm font-bold text-brown-strong">
                  PIN del chofer ({choferNombre})
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={4}
                  value={choferPin}
                  onChange={(e) => setChoferPin(soloDigitos4(e.target.value))}
                  placeholder="PIN (4 dígitos)"
                  className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-4 text-center text-lg font-bold tracking-[0.4em] focus:border-orange-700 focus:outline-none"
                />
              </div>
            )}
          </div>
        )}

        {error && <p className="mt-3 text-sm font-bold text-danger-text">{error}</p>}

        <div className="mt-5 flex flex-col gap-2">
          <button
            type="button"
            onClick={() => onConfirm(despachadorPin, choferPin)}
            disabled={guardando || !pinesListos}
            className="gradient-btn flex h-[52px] items-center justify-center rounded-2xl text-base font-bold text-white shadow-btn active:scale-95 disabled:opacity-60"
          >
            {guardando ? "Guardando…" : "Confirmar y guardar"}
          </button>
          <button
            type="button"
            onClick={onClose}
            disabled={guardando}
            className="flex h-[52px] items-center justify-center rounded-2xl bg-peach-soft text-base font-bold text-brown-strong active:scale-95 disabled:opacity-60"
          >
            Seguir editando
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";

import { Minus } from "lucide-react";
import { formatBs } from "@/lib/format";
import { nombreCorto } from "@/lib/nombreCorto";
import { tapFeedback } from "@/lib/haptics";
import type { ProductoCatalogo } from "@/lib/types";

// Tarjeta cuadrada estilo punto de venta: tocar el cuerpo suma 1, el "−"
// resta 1, y tocar el numero de cantidad abre el teclado para escribirla
// directo. Cambia de color cuando tiene cantidad > 0.
export default function ProductCard({
  producto,
  cantidad,
  esInterno,
  onChange,
  onOpenKeypad,
}: {
  producto: ProductoCatalogo;
  cantidad: number;
  esInterno: boolean;
  onChange: (valor: number) => void;
  onOpenKeypad: () => void;
}) {
  const activa = cantidad > 0;
  const nombre = nombreCorto(producto);

  function incrementar() {
    tapFeedback();
    onChange(cantidad + 1);
  }

  function decrementar() {
    tapFeedback();
    onChange(Math.max(0, cantidad - 1));
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={incrementar}
      onKeyDown={(e) => {
        if (e.key === "Enter" || e.key === " ") {
          e.preventDefault();
          incrementar();
        }
      }}
      className={`relative flex aspect-square min-h-[128px] cursor-pointer select-none flex-col justify-between rounded-2xl p-3 pr-14 text-left shadow-card transition-colors duration-150 active:scale-[0.97] ${
        activa ? "bg-peach-soft" : "bg-white"
      }`}
    >
      <p className="line-clamp-3 font-bold text-brown-strong">{nombre}</p>
      {!esInterno && <p className="text-xs font-bold text-terracotta">{formatBs(producto.precio)}</p>}

      <button
        type="button"
        aria-label={`Escribir cantidad de ${nombre}`}
        onClick={(e) => {
          e.stopPropagation();
          onOpenKeypad();
        }}
        className={`absolute right-2 top-2 flex h-12 min-w-12 items-center justify-center rounded-full px-2 text-lg font-extrabold transition-colors duration-150 active:scale-90 ${
          activa ? "bg-terracotta-dark text-white" : "bg-peach-light text-brown-soft"
        }`}
      >
        {cantidad}
      </button>

      {activa && (
        <button
          type="button"
          aria-label={`Restar ${nombre}`}
          onClick={(e) => {
            e.stopPropagation();
            decrementar();
          }}
          className="absolute bottom-2 right-2 flex h-12 w-12 items-center justify-center rounded-full bg-white text-terracotta-dark shadow-card active:scale-90"
        >
          <Minus size={20} strokeWidth={2.75} />
        </button>
      )}
    </div>
  );
}

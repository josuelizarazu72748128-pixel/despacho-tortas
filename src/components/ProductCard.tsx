"use client";

import { useState } from "react";
import { Minus } from "lucide-react";
import { formatBs } from "@/lib/format";
import { nombreBoton } from "@/lib/nombreCorto";
import { tapFeedback } from "@/lib/haptics";
import type { ProductoCatalogo } from "@/lib/types";

// Boton rectangular bajito estilo punto de venta (pedido del 16 dic: ~56px
// de alto, nombre a la izquierda y cantidad a la derecha, texto siempre en
// cafe chocolate oscuro): tocar el cuerpo suma 1, el "−" resta 1, y tocar el
// numero (la franja de la derecha, a todo el alto) abre el teclado para
// escribirla directo. En reposo el boton es blanco; con cantidad > 0 se
// pinta con el color intenso de su grupo (pasado desde la seccion que lo
// contiene, ver categoryColors.ts) y le sale un borde grueso, para que se
// note de lejos que ya se cargo. Da un "flash" instantaneo al tocar para que
// quede claro que se registro el toque. La franja de cantidad ocupa el mismo
// ancho este activa o no, para que el texto del nombre nunca "salte".
export default function ProductCard({
  producto,
  cantidad,
  esInterno,
  colorIntense = "bg-peach-strong",
  onChange,
  onOpenKeypad,
}: {
  producto: ProductoCatalogo;
  cantidad: number;
  esInterno: boolean;
  colorIntense?: string;
  onChange: (valor: number) => void;
  onOpenKeypad: () => void;
}) {
  const activa = cantidad > 0;
  const nombre = nombreBoton(producto);
  const [flash, setFlash] = useState(false);
  const porGramo = producto.vendidoPorGramo;

  function destellar() {
    setFlash(true);
    window.setTimeout(() => setFlash(false), 140);
  }

  function incrementar() {
    tapFeedback();
    destellar();
    // "Crema batida" se anota en gramos: tocar el cuerpo abre el teclado en
    // vez de sumar de a 1 (sumar un gramo por toque no tendria sentido).
    if (porGramo) {
      onOpenKeypad();
      return;
    }
    onChange(cantidad + 1);
  }

  function decrementar() {
    tapFeedback();
    destellar();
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
      className={`relative flex min-h-14 cursor-pointer select-none items-center overflow-hidden rounded-2xl border-[3px] pl-2 pr-10 py-1.5 text-left shadow-card transition-[background-color,transform,border-color] duration-150 active:scale-[0.96] ${
        activa ? `border-choco-dark ${colorIntense}` : "border-transparent bg-white"
      } ${flash ? "brightness-90" : ""}`}
    >
      <div className="min-w-0 flex-1">
        <p className="break-words text-[12px] font-bold leading-tight text-choco-dark">{nombre}</p>
        {!esInterno && producto.precio !== null && (
          <p className="truncate text-[10px] font-semibold leading-tight text-choco-dark opacity-80">
            {porGramo ? `${formatBs(producto.precio)}/g` : formatBs(producto.precio)}
          </p>
        )}
      </div>

      <button
        type="button"
        aria-label={`Escribir cantidad de ${nombre}`}
        onClick={(e) => {
          e.stopPropagation();
          onOpenKeypad();
        }}
        className={`absolute right-0 top-0 flex h-full w-10 items-center justify-center text-lg font-extrabold text-choco-dark transition-[filter] duration-150 active:brightness-90 ${
          activa ? `${colorIntense} brightness-90` : "bg-peach-light"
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
          className="absolute right-10 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-white text-choco-dark shadow-card active:scale-90"
        >
          <Minus size={12} strokeWidth={3.25} />
        </button>
      )}
    </div>
  );
}

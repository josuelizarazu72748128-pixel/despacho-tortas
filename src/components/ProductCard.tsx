"use client";

import { useState } from "react";
import { Minus } from "lucide-react";
import { formatBs } from "@/lib/format";
import { nombreBoton } from "@/lib/nombreCorto";
import { tapFeedback } from "@/lib/haptics";
import type { ProductoCatalogo } from "@/lib/types";

export type ColorGrupo = "normales" | "semi" | "especiales" | "neutro";

// Fondo/texto por grupo (A4): el boton en reposo es blanco (igual en los 4
// grupos, para que destaque sobre el fondo tenue de su columna - ver
// TierColumnSection), y al tener cantidad > 0 se pinta con el color propio
// de su grupo, cada vez mas fuerte: asi se reconoce de un vistazo incluso
// sin ver el titulo de la columna.
const COLORES_GRUPO: Record<ColorGrupo, { base: string; activa: string; texto: string; textoActiva: string }> = {
  normales: { base: "bg-white", activa: "bg-peach-light", texto: "text-brown-strong", textoActiva: "text-brown-strong" },
  semi: { base: "bg-white", activa: "bg-peach-strong", texto: "text-brown-strong", textoActiva: "text-brown-strong" },
  especiales: { base: "bg-white", activa: "bg-terracotta-dark", texto: "text-brown-strong", textoActiva: "text-white" },
  neutro: { base: "bg-white", activa: "bg-peach-soft", texto: "text-brown-strong", textoActiva: "text-brown-strong" },
};

// Boton rectangular bajito estilo punto de venta: tocar el cuerpo suma 1, el
// "−" resta 1, y tocar el numero (la franja de la derecha, a todo el alto)
// abre el teclado para escribirla directo. Cambia de color (mas fuerte
// dentro de su mismo grupo) cuando tiene cantidad > 0, y da un "flash"
// instantaneo al tocar para que quede claro que se registro el toque. La
// franja de cantidad ocupa el mismo ancho este activa o no, para que el
// texto del nombre nunca cambie de ancho ni "salte" al sumar/restar.
export default function ProductCard({
  producto,
  cantidad,
  esInterno,
  grupo = "neutro",
  onChange,
  onOpenKeypad,
}: {
  producto: ProductoCatalogo;
  cantidad: number;
  esInterno: boolean;
  grupo?: ColorGrupo;
  onChange: (valor: number) => void;
  onOpenKeypad: () => void;
}) {
  const activa = cantidad > 0;
  const nombre = nombreBoton(producto);
  const colores = COLORES_GRUPO[grupo];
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
      className={`relative flex h-14 min-h-14 cursor-pointer select-none items-center overflow-hidden rounded-2xl pl-1.5 pr-9 text-left shadow-card transition-[background-color,transform] duration-150 active:scale-[0.96] ${
        activa ? colores.activa : colores.base
      } ${flash ? "brightness-90" : ""}`}
    >
      <div className="min-w-0 flex-1">
        <p className={`truncate text-[11px] font-bold leading-tight ${activa ? colores.textoActiva : colores.texto}`}>
          {nombre}
        </p>
        {!esInterno && producto.precio !== null && (
          <p
            className={`truncate text-[10px] font-semibold leading-tight ${activa ? colores.textoActiva : colores.texto} opacity-80`}
          >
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
        className={`absolute right-0 top-0 flex h-full w-9 items-center justify-center text-base font-extrabold transition-colors duration-150 active:brightness-90 ${
          activa ? "bg-terracotta-dark text-white" : "bg-peach-light text-brown-strong"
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
          className="absolute right-9 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded-full bg-white text-terracotta-dark shadow-card active:scale-90"
        >
          <Minus size={12} strokeWidth={3.25} />
        </button>
      )}
    </div>
  );
}

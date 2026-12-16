"use client";

import { useEffect, useRef, useState } from "react";

// Teclado numerico para escribir la cantidad directo (en vez de tocar "+" 14
// veces). El input dispara el teclado numerico nativo del celular; texto de
// 16px+ a proposito, para que el celular no haga zoom solo al enfocarlo.
export default function CantidadModal({
  open,
  nombre,
  value,
  etiqueta = "Escribe la cantidad",
  onConfirm,
  onClose,
}: {
  open: boolean;
  nombre: string;
  value: number;
  etiqueta?: string;
  onConfirm: (valor: number) => void;
  onClose: () => void;
}) {
  const [texto, setTexto] = useState(String(value));
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    setTexto(String(value));
    const id = requestAnimationFrame(() => {
      inputRef.current?.focus();
      inputRef.current?.select();
    });
    return () => cancelAnimationFrame(id);
  }, [open, value]);

  if (!open) return null;

  function confirmar() {
    const n = parseInt(texto, 10);
    onConfirm(Number.isFinite(n) ? Math.max(0, n) : 0);
  }

  return (
    <div
      className="fixed inset-0 z-[150] flex items-center justify-center bg-brown/40 px-4 animate-fade-in"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xs rounded-[20px] bg-white p-6 shadow-card-hover animate-pop-in"
        onClick={(e) => e.stopPropagation()}
      >
        <p className="truncate font-heading text-base font-bold text-brown-strong">{nombre}</p>
        <p className="mt-0.5 text-xs font-semibold text-brown-soft">{etiqueta}</p>
        <input
          ref={inputRef}
          type="text"
          inputMode="numeric"
          pattern="[0-9]*"
          value={texto}
          onChange={(e) => setTexto(e.target.value.replace(/[^0-9]/g, ""))}
          onFocus={(e) => e.target.select()}
          onKeyDown={(e) => {
            if (e.key === "Enter") confirmar();
          }}
          className="mt-3 h-16 w-full rounded-2xl border-2 border-border-soft bg-white text-center text-[28px] font-extrabold text-foreground focus:border-orange-700 focus:outline-none"
        />
        <div className="mt-5 flex gap-2">
          <button
            type="button"
            onClick={() => setTexto("0")}
            className="h-[52px] flex-1 rounded-2xl bg-peach-soft text-base font-bold text-brown-strong active:scale-95"
          >
            Poner 0
          </button>
          <button
            type="button"
            onClick={confirmar}
            className="gradient-btn h-[52px] flex-1 rounded-2xl text-base font-bold text-white shadow-btn active:scale-95"
          >
            Listo
          </button>
        </div>
      </div>
    </div>
  );
}

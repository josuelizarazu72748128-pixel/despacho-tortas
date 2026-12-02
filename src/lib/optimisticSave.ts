"use client";

import { useCallback, useRef, useState } from "react";

// Guarda que claves (ej. "destinoId:activo") tienen un guardado en vuelo.
// OJO: usa un ref, NO solo useState, porque dos toques en el mismo tick (un
// doble-toque rapido, o un .click() disparado dos veces seguidas) llaman al
// handler antes de que React aplique el setState anterior — con un Set en
// useState, ambos toques leerian el mismo estado "libre" desde su closure y
// se colarian igual. El ref se lee y se marca de forma sincrona dentro del
// mismo handler, asi que el segundo toque siempre ve el cambio del primero.
export function useGuardando() {
  const ref = useRef<Set<string>>(new Set());
  const [, forzarRender] = useState(0);

  const estaGuardando = useCallback((key: string) => ref.current.has(key), []);
  const marcarGuardando = useCallback((key: string, activo: boolean) => {
    if (activo) ref.current.add(key);
    else ref.current.delete(key);
    forzarRender((t) => t + 1); // solo para que el `disabled` visual se actualice
  }, []);

  return { estaGuardando, marcarGuardando };
}

// Patron comun para los interruptores/botones de "activo" del panel admin:
// responder AL PRIMER toque (cambio visual inmediato), bloquear otro toque
// mientras se guarda, y si el PATCH falla, volver al valor anterior y avisar.
// Antes, cada pantalla esperaba la respuesta del servidor (y a veces volvia a
// pedir toda la lista) antes de reflejar el cambio, asi que un segundo toque
// durante esa espera terminaba pisando el primero.
export async function guardarOptimista(opts: {
  aplicar: () => void;
  revertir: () => void;
  guardar: () => Promise<Response>;
  onError: (mensaje: string) => void;
}): Promise<void> {
  opts.aplicar();
  try {
    const res = await opts.guardar();
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      opts.revertir();
      opts.onError(data.error || "No se pudo guardar el cambio");
    }
  } catch {
    opts.revertir();
    opts.onError("No se pudo guardar el cambio. Revisa tu conexión.");
  }
}

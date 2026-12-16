"use client";

import { useEffect, useMemo, useState } from "react";
import { Save } from "lucide-react";
import Toast, { type ToastData } from "@/components/Toast";
import { formatBs } from "@/lib/format";
import { ORIGENES, ORIGEN_LABEL, type OrigenProducto } from "@/lib/types";

interface Categoria {
  id: string;
  nombre: string;
  orden: number;
  origen: OrigenProducto;
}
interface ProductoAdmin {
  id: string;
  nombre: string;
  origen: OrigenProducto;
  categoriaId: string;
  precios: { listaPrecioId: string; precio: number | null }[];
}
interface DestinoAdmin {
  id: string;
  nombre: string;
  grupo: "EXTERNO" | "INTERNO";
  listaPrecioId: string | null;
}

type Modo = "FIJO" | "SUMA_BS" | "SUMA_PCT";

interface FilaPreview {
  productoId: string;
  productoNombre: string;
  destinoId: string;
  destinoNombre: string;
  listaPrecioId: string;
  antes: number | null;
  despues: number | null;
}

function redondear(n: number): number {
  return Math.round(n * 100) / 100;
}

export default function CambiosMasivos({
  categorias,
  productos,
  onAplicado,
}: {
  categorias: Categoria[];
  productos: ProductoAdmin[];
  onAplicado: () => void;
}) {
  const [origenFiltro, setOrigenFiltro] = useState<OrigenProducto>("REPOSTERIA");
  const [destinos, setDestinos] = useState<DestinoAdmin[]>([]);
  const [productoIds, setProductoIds] = useState<Set<string>>(new Set());
  const [destinoIds, setDestinoIds] = useState<Set<string>>(new Set());
  const [modo, setModo] = useState<Modo>("FIJO");
  const [valor, setValor] = useState("");
  const [preview, setPreview] = useState<FilaPreview[] | null>(null);
  const [guardando, setGuardando] = useState(false);
  const [toast, setToast] = useState<ToastData | null>(null);

  useEffect(() => {
    fetch("/api/admin/destinos")
      .then((r) => r.json())
      .then((d: DestinoAdmin[]) => setDestinos(d.filter((x) => x.grupo === "EXTERNO" && x.listaPrecioId)));
  }, []);

  const productosDelOrigen = useMemo(() => productos.filter((p) => p.origen === origenFiltro), [productos, origenFiltro]);
  const categoriasDelOrigen = useMemo(
    () => categorias.filter((c) => c.origen === origenFiltro).sort((a, b) => a.orden - b.orden),
    [categorias, origenFiltro]
  );

  function alternarProducto(id: string) {
    setPreview(null);
    setProductoIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function alternarDestino(id: string) {
    setPreview(null);
    setDestinoIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function todosLosProductosDelOrigenMarcados() {
    return productosDelOrigen.length > 0 && productosDelOrigen.every((p) => productoIds.has(p.id));
  }

  function alternarTodosLosProductos() {
    setPreview(null);
    const todos = todosLosProductosDelOrigenMarcados();
    setProductoIds((prev) => {
      const next = new Set(prev);
      for (const p of productosDelOrigen) {
        if (todos) next.delete(p.id);
        else next.add(p.id);
      }
      return next;
    });
  }

  function alternarTodosLosDestinos() {
    setPreview(null);
    const todos = destinos.length > 0 && destinos.every((d) => destinoIds.has(d.id));
    setDestinoIds((prev) => {
      const next = new Set(prev);
      for (const d of destinos) {
        if (todos) next.delete(d.id);
        else next.add(d.id);
      }
      return next;
    });
  }

  const valorNumerico = Number(valor.replace(",", "."));
  const valorValido = valor.trim() !== "" && Number.isFinite(valorNumerico);

  function calcularPreview() {
    const filas: FilaPreview[] = [];
    for (const productoId of productoIds) {
      const producto = productos.find((p) => p.id === productoId);
      if (!producto) continue;
      for (const destinoId of destinoIds) {
        const destino = destinos.find((d) => d.id === destinoId);
        if (!destino || !destino.listaPrecioId) continue;
        const entrada = producto.precios.find((pr) => pr.listaPrecioId === destino.listaPrecioId);
        const antes = entrada?.precio ?? null;
        let despues: number | null;
        if (modo === "FIJO") despues = valorNumerico;
        else if (antes === null) despues = null;
        else if (modo === "SUMA_BS") despues = redondear(antes + valorNumerico);
        else despues = redondear(antes * (1 + valorNumerico / 100));
        if (despues !== null && despues < 0) despues = 0;
        filas.push({
          productoId,
          productoNombre: producto.nombre,
          destinoId,
          destinoNombre: destino.nombre,
          listaPrecioId: destino.listaPrecioId,
          antes,
          despues,
        });
      }
    }
    filas.sort((a, b) => a.productoNombre.localeCompare(b.productoNombre) || a.destinoNombre.localeCompare(b.destinoNombre));
    setPreview(filas);
  }

  async function confirmarYGuardar() {
    if (!preview || preview.length === 0) return;
    setGuardando(true);
    try {
      const porLista = new Map<string, { productoId: string; precio: number | null }[]>();
      for (const fila of preview) {
        if (fila.despues === null) continue; // sin precio antes y no es modo fijo: no hay nada que cambiar
        const lista = porLista.get(fila.listaPrecioId) ?? [];
        lista.push({ productoId: fila.productoId, precio: fila.despues });
        porLista.set(fila.listaPrecioId, lista);
      }
      await Promise.all(
        Array.from(porLista.entries()).map(([listaPrecioId, cambios]) =>
          fetch("/api/admin/precios/bulk", {
            method: "PUT",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ listaPrecioId, cambios }),
          })
        )
      );
      setToast({ message: `Precios actualizados en ${destinoIds.size} destino(s)` });
      setPreview(null);
      onAplicado();
    } catch {
      setToast({ message: "No se pudieron guardar algunos cambios" });
    } finally {
      setGuardando(false);
    }
  }

  const puedeVerPreview = productoIds.size > 0 && destinoIds.size > 0 && valorValido;

  return (
    <section className="rounded-2xl border-2 border-dashed border-orange-700 bg-peach-light/40 p-4">
      <h2 className="mb-3 font-bold text-brown-strong">Cambiar precios en varios destinos a la vez</h2>

      <div className="mb-3 flex flex-wrap gap-2">
        {ORIGENES.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => setOrigenFiltro(o)}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${
              origenFiltro === o ? "bg-orange-700 text-white" : "bg-white text-brown-strong"
            }`}
          >
            {ORIGEN_LABEL[o]}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-white p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-brown-strong">Productos ({productoIds.size})</p>
            <button type="button" onClick={alternarTodosLosProductos} className="text-xs font-bold text-orange-700">
              {todosLosProductosDelOrigenMarcados() ? "Ninguno" : "Todos"}
            </button>
          </div>
          <div className="max-h-56 space-y-2 overflow-y-auto">
            {categoriasDelOrigen.map((cat) => {
              const prods = productosDelOrigen.filter((p) => p.categoriaId === cat.id);
              if (prods.length === 0) return null;
              return (
                <div key={cat.id}>
                  <p className="text-xs font-extrabold uppercase text-brown-soft">{cat.nombre}</p>
                  {prods.map((p) => (
                    <label key={p.id} className="flex items-center gap-2 py-0.5 text-sm font-semibold text-brown-strong">
                      <input
                        type="checkbox"
                        checked={productoIds.has(p.id)}
                        onChange={() => alternarProducto(p.id)}
                        className="h-4 w-4 accent-orange-700"
                      />
                      {p.nombre}
                    </label>
                  ))}
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl bg-white p-3">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-brown-strong">Destinos ({destinoIds.size})</p>
            <button type="button" onClick={alternarTodosLosDestinos} className="text-xs font-bold text-orange-700">
              {destinos.length > 0 && destinos.every((d) => destinoIds.has(d.id)) ? "Ninguno" : "Todos"}
            </button>
          </div>
          <div className="max-h-56 space-y-0.5 overflow-y-auto">
            {destinos.map((d) => (
              <label key={d.id} className="flex items-center gap-2 py-0.5 text-sm font-semibold text-brown-strong">
                <input
                  type="checkbox"
                  checked={destinoIds.has(d.id)}
                  onChange={() => alternarDestino(d.id)}
                  className="h-4 w-4 accent-orange-700"
                />
                {d.nombre}
              </label>
            ))}
          </div>
        </div>
      </div>

      <div className="mt-4 flex flex-col gap-3 rounded-xl bg-white p-3 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label className="mb-1 block text-sm font-bold text-brown-soft">Tipo de cambio</label>
          <select
            value={modo}
            onChange={(e) => {
              setModo(e.target.value as Modo);
              setPreview(null);
            }}
            className="h-12 w-full rounded-xl border-2 border-border-soft bg-white px-3 text-sm font-semibold focus:border-orange-700 focus:outline-none"
          >
            <option value="FIJO">Precio nuevo (fijo)</option>
            <option value="SUMA_BS">Aumento en Bs (+)</option>
            <option value="SUMA_PCT">Aumento en % (+)</option>
          </select>
        </div>
        <div className="flex-1">
          <label className="mb-1 block text-sm font-bold text-brown-soft">
            {modo === "FIJO" ? "Precio nuevo (Bs)" : modo === "SUMA_BS" ? "Aumento (Bs)" : "Aumento (%)"}
          </label>
          <input
            type="text"
            inputMode="decimal"
            value={valor}
            onChange={(e) => {
              setValor(e.target.value);
              setPreview(null);
            }}
            placeholder={modo === "SUMA_BS" ? "ej. 2" : modo === "SUMA_PCT" ? "ej. 5" : "ej. 30"}
            className="h-12 w-full rounded-xl border-2 border-border-soft bg-white px-3 text-sm font-semibold focus:border-orange-700 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={calcularPreview}
          disabled={!puedeVerPreview}
          className="h-12 shrink-0 rounded-xl bg-peach-soft px-4 text-sm font-bold text-brown-strong disabled:opacity-40"
        >
          Ver vista previa
        </button>
      </div>

      {preview && (
        <div className="mt-4 rounded-xl bg-white p-3">
          <p className="mb-2 text-sm font-bold text-brown-strong">
            Vista previa ({preview.length} cambio{preview.length === 1 ? "" : "s"})
          </p>
          {preview.length === 0 ? (
            <p className="text-sm font-semibold text-brown-soft">No hay nada que cambiar con esta combinación.</p>
          ) : (
            <div className="max-h-72 overflow-y-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="text-left text-xs font-extrabold uppercase text-brown-soft">
                    <th className="py-1">Producto</th>
                    <th className="py-1">Destino</th>
                    <th className="py-1 text-right">Antes</th>
                    <th className="py-1 text-right">Después</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.map((f, i) => (
                    <tr key={`${f.productoId}-${f.destinoId}-${i}`} className="border-t border-border-soft">
                      <td className="py-1 font-semibold text-brown-strong">{f.productoNombre}</td>
                      <td className="py-1 text-brown-soft">{f.destinoNombre}</td>
                      <td className="py-1 text-right text-brown-soft">{f.antes !== null ? formatBs(f.antes) : "—"}</td>
                      <td
                        className={`py-1 text-right font-bold ${
                          f.despues === null ? "text-brown-soft" : "text-terracotta"
                        }`}
                      >
                        {f.despues !== null ? formatBs(f.despues) : "sin cambio"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <button
            type="button"
            onClick={confirmarYGuardar}
            disabled={guardando || preview.length === 0}
            className="gradient-btn mt-3 flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl text-base font-bold text-white shadow-btn active:scale-95 disabled:opacity-40"
          >
            <Save size={18} />
            {guardando ? "Guardando…" : "Confirmar y guardar"}
          </button>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </section>
  );
}

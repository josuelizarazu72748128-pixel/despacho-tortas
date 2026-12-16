"use client";

import { useEffect, useMemo, useState } from "react";
import { Save, Wand2 } from "lucide-react";
import Toast, { type ToastData } from "@/components/Toast";
import { getCategoryIcon } from "@/lib/categoryIcons";
import { ORIGENES, ORIGEN_LABEL, type OrigenProducto } from "@/lib/types";
import CambiosMasivos from "@/components/admin/CambiosMasivos";

interface ListaPrecio {
  id: string;
  nombre: string;
  protegida: boolean;
}
interface Categoria {
  id: string;
  nombre: string;
  orden: number;
  origen: OrigenProducto;
}
interface ProductoAdmin {
  id: string;
  codigo: string;
  nombre: string;
  origen: OrigenProducto;
  categoriaId: string;
  categoriaNombre: string;
  tamanio: string | null;
  activo: boolean;
  precios: { listaPrecioId: string; precio: number | null; incluido: boolean }[];
}

interface Edicion {
  texto: string;
  incluido: boolean;
}

export default function Precios() {
  const [listas, setListas] = useState<ListaPrecio[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [productos, setProductos] = useState<ProductoAdmin[]>([]);
  const [cargando, setCargando] = useState(true);
  const [listaId, setListaId] = useState("");
  const [origenFiltro, setOrigenFiltro] = useState<OrigenProducto | "TODOS">("REPOSTERIA");
  const [toast, setToast] = useState<ToastData | null>(null);

  // Ediciones pendientes de la lista actual: productoId -> {texto, incluido} (sin guardar todavia)
  const [ediciones, setEdiciones] = useState<Record<string, Edicion>>({});
  const [guardando, setGuardando] = useState(false);

  const [newCodigo, setNewCodigo] = useState("");
  const [newNombre, setNewNombre] = useState("");
  const [newCategoriaId, setNewCategoriaId] = useState("");
  const [newPrecio, setNewPrecio] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function cargar() {
    setCargando(true);
    Promise.all([
      fetch("/api/admin/listas").then((r) => r.json()),
      fetch("/api/admin/categorias").then((r) => r.json()),
      fetch("/api/admin/productos").then((r) => r.json()),
    ])
      .then(([l, c, p]: [ListaPrecio[], Categoria[], ProductoAdmin[]]) => {
        const cOrdenadas = [...c].sort((a, b) => a.orden - b.orden);
        setListas(l);
        setCategorias(cOrdenadas);
        setProductos(p);
        if (!listaId && l.length > 0) setListaId(l[0].id);
        if (!newCategoriaId && cOrdenadas.length > 0) setNewCategoriaId(cOrdenadas[0].id);
      })
      .finally(() => setCargando(false));
  }

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Al cambiar de lista, se descartan las ediciones pendientes de la lista anterior.
  useEffect(() => {
    setEdiciones({});
  }, [listaId]);

  function elegirOrigenFiltro(o: OrigenProducto | "TODOS") {
    setOrigenFiltro(o);
    if (o === "TODOS") return;
    const primera = categorias.find((c) => c.origen === o);
    if (primera) setNewCategoriaId(primera.id);
  }

  const categoriasFiltradas = useMemo(
    () => (origenFiltro === "TODOS" ? categorias : categorias.filter((c) => c.origen === origenFiltro)),
    [categorias, origenFiltro]
  );

  const groups = useMemo(() => {
    return categoriasFiltradas
      .map((cat) => ({ cat, productos: productos.filter((p) => p.categoriaId === cat.id) }))
      .filter((g) => g.productos.length > 0);
  }, [categoriasFiltradas, productos]);

  const [masivoAbierto, setMasivoAbierto] = useState(false);

  function alternarCategoriaCompleta(prods: ProductoAdmin[]) {
    const todosIncluidos = prods.every((p) => valorMostrado(p).incluido);
    const nuevoIncluido = !todosIncluidos;
    setEdiciones((prev) => {
      const siguiente = { ...prev };
      for (const p of prods) {
        const actual = siguiente[p.id] ?? valorMostrado(p);
        siguiente[p.id] = { ...actual, incluido: nuevoIncluido };
      }
      return siguiente;
    });
  }

  function precioDeLista(p: ProductoAdmin) {
    return p.precios.find((pr) => pr.listaPrecioId === listaId) ?? null;
  }

  function valorMostrado(p: ProductoAdmin): Edicion {
    if (ediciones[p.id] !== undefined) return ediciones[p.id];
    const pr = precioDeLista(p);
    return { texto: pr?.precio === null || pr?.precio === undefined ? "" : String(pr.precio), incluido: pr?.incluido ?? true };
  }

  const hayPendientes = Object.keys(ediciones).length > 0;

  async function guardarCambios() {
    setGuardando(true);
    try {
      const cambios = Object.entries(ediciones).map(([productoId, edicion]) => {
        const limpio = edicion.texto.trim();
        const precio = limpio === "" ? null : Number(limpio.replace(",", "."));
        return { productoId, precio, incluido: edicion.incluido };
      });

      const res = await fetch("/api/admin/precios/bulk", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ listaPrecioId: listaId, cambios }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudieron guardar los precios");
      }
      setToast({ message: `${cambios.length} producto(s) actualizados` });
      setEdiciones({});
      cargar();
    } catch (e) {
      setToast({ message: e instanceof Error ? e.message : "Error al guardar" });
    } finally {
      setGuardando(false);
    }
  }

  async function handleAddProduct() {
    setError(null);
    const precioInicial = newPrecio.trim() === "" ? null : Number(newPrecio.replace(",", "."));
    if (!newCodigo.trim() || !newNombre.trim() || !newCategoriaId) {
      setError("Completa código, nombre y categoría");
      return;
    }
    if (newPrecio.trim() !== "" && (!Number.isFinite(precioInicial) || (precioInicial as number) < 0)) {
      setError("El precio no es válido");
      return;
    }
    setEnviando(true);
    try {
      const res = await fetch("/api/admin/productos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codigo: newCodigo.trim(),
          nombre: newNombre.trim(),
          categoriaId: newCategoriaId,
          precioInicial,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo agregar el producto");
      }
      setToast({ message: `"${newNombre.trim()}" agregado a todas las listas` });
      setNewCodigo("");
      setNewNombre("");
      setNewPrecio("");
      cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setEnviando(false);
    }
  }

  if (!cargando && listas.length === 0) {
    return <p className="text-center font-semibold text-brown-soft">No hay listas de precios todavía.</p>;
  }

  return (
    <div className="flex flex-col gap-6 pb-20">
      <button
        type="button"
        onClick={() => setMasivoAbierto((v) => !v)}
        className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl border-2 border-dashed border-orange-700 bg-white text-base font-bold text-orange-700 active:scale-95"
      >
        <Wand2 size={18} />
        {masivoAbierto ? "Cerrar cambios masivos" : "Cambiar precios en varios destinos a la vez"}
      </button>
      {masivoAbierto && (
        <CambiosMasivos categorias={categorias} productos={productos} onAplicado={cargar} />
      )}

      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => elegirOrigenFiltro("TODOS")}
          className={`rounded-full px-4 py-2 text-sm font-bold ${
            origenFiltro === "TODOS" ? "bg-orange-700 text-white" : "bg-peach-soft text-brown-strong"
          }`}
        >
          Todos
        </button>
        {ORIGENES.map((o) => (
          <button
            key={o}
            type="button"
            onClick={() => elegirOrigenFiltro(o)}
            className={`rounded-full px-4 py-2 text-sm font-bold ${
              origenFiltro === o ? "bg-orange-700 text-white" : "bg-peach-soft text-brown-strong"
            }`}
          >
            {ORIGEN_LABEL[o]}
          </button>
        ))}
      </div>

      <section className="rounded-2xl border border-border-soft bg-white p-4">
        <label className="mb-1.5 block text-sm font-bold text-brown-soft">Lista de precios</label>
        <select
          value={listaId}
          onChange={(e) => setListaId(e.target.value)}
          className="h-[52px] w-full rounded-2xl border-2 border-border-soft bg-white px-4 text-base font-bold text-brown-strong focus:border-orange-700 focus:outline-none"
        >
          {listas.map((l) => (
            <option key={l.id} value={l.id}>
              {l.nombre}
              {l.protegida ? " (referencia)" : ""}
            </option>
          ))}
        </select>
      </section>

      {cargando ? (
        <p className="text-sm font-semibold text-brown-soft">Cargando…</p>
      ) : (
        <section className="space-y-4">
          {groups.map(({ cat, productos: prods }) => {
            const Icon = getCategoryIcon(cat.nombre);
            const todosIncluidos = prods.every((p) => valorMostrado(p).incluido);
            const algunoIncluido = prods.some((p) => valorMostrado(p).incluido);
            return (
              <div key={cat.id} className="rounded-2xl border border-border-soft bg-white p-4">
                <div className="mb-2 flex items-center justify-between gap-2 px-1">
                  <h2 className="flex items-center gap-2 font-bold text-brown-strong">
                    <Icon size={16} className="text-orange-700" />
                    {cat.nombre}
                  </h2>
                  <label className="flex items-center gap-1.5 text-xs font-bold text-brown-soft">
                    <input
                      type="checkbox"
                      checked={todosIncluidos}
                      ref={(el) => {
                        if (el) el.indeterminate = !todosIncluidos && algunoIncluido;
                      }}
                      onChange={() => alternarCategoriaCompleta(prods)}
                      className="h-4 w-4 accent-orange-700"
                    />
                    Marcar todo el grupo
                  </label>
                </div>
                <div className="space-y-2">
                  {prods.map((p) => {
                    const valor = valorMostrado(p);
                    const editado = ediciones[p.id] !== undefined;
                    return (
                      <PriceRow
                        key={p.id}
                        nombre={p.nombre}
                        valor={valor}
                        editado={editado}
                        onChange={(nuevo) => setEdiciones((prev) => ({ ...prev, [p.id]: nuevo }))}
                      />
                    );
                  })}
                </div>
              </div>
            );
          })}
          {groups.length === 0 && (
            <p className="text-center text-sm font-semibold text-brown-soft">
              Todavía no hay productos. Agrega uno abajo.
            </p>
          )}
        </section>
      )}

      <section className="rounded-2xl border border-border-soft bg-white p-4">
        <h2 className="mb-3 font-bold text-brown-strong">Agregar producto</h2>
        <div className="space-y-3">
          <input
            type="text"
            placeholder="Código (ej. REP-NUEVO)"
            value={newCodigo}
            onChange={(e) => setNewCodigo(e.target.value)}
            className="h-[52px] w-full rounded-2xl border-2 border-border-soft bg-white px-4 text-base font-semibold focus:border-orange-700 focus:outline-none"
          />
          <input
            type="text"
            placeholder="Nombre del producto"
            value={newNombre}
            onChange={(e) => setNewNombre(e.target.value)}
            className="h-[52px] w-full rounded-2xl border-2 border-border-soft bg-white px-4 text-base font-semibold focus:border-orange-700 focus:outline-none"
          />
          <select
            value={newCategoriaId}
            onChange={(e) => setNewCategoriaId(e.target.value)}
            className="h-[52px] w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
          >
            {categoriasFiltradas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
          <div className="flex gap-2">
            <div className="flex h-[52px] flex-1 items-center rounded-2xl border-2 border-border-soft bg-white px-4">
              <span className="mr-1 text-sm font-bold text-brown-soft">Bs</span>
              <input
                type="text"
                inputMode="decimal"
                placeholder="0.00 (opcional)"
                value={newPrecio}
                onChange={(e) => setNewPrecio(e.target.value)}
                className="w-full text-base font-semibold focus:outline-none"
              />
            </div>
            <button
              type="button"
              onClick={handleAddProduct}
              disabled={!newNombre.trim() || !newCodigo.trim() || enviando}
              className="gradient-btn flex h-[52px] items-center justify-center rounded-2xl px-6 font-bold text-white shadow-btn active:scale-95 disabled:opacity-40"
            >
              {enviando ? "Guardando…" : "Agregar"}
            </button>
          </div>
          <p className="text-xs font-semibold text-brown-soft">
            Este precio inicial se aplica a todas las listas de precio existentes (puedes dejarlo vacío:
            queda marcado con una rayita). El producto aparece automáticamente en todas las listas.
          </p>
          {error && <p className="text-sm font-bold text-danger-text">{error}</p>}
        </div>
      </section>

      {hayPendientes && (
        <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border-soft bg-white shadow-[0_-8px_24px_rgba(46,42,38,0.1)]">
          <div className="mx-auto flex max-w-4xl items-center justify-between gap-3 px-4 py-3 sm:px-6">
            <span className="text-sm font-bold text-brown-soft">
              {Object.keys(ediciones).length} producto(s) sin guardar
            </span>
            <button
              type="button"
              onClick={guardarCambios}
              disabled={guardando}
              className="gradient-btn flex h-[52px] items-center justify-center gap-2 rounded-2xl px-6 text-base font-bold text-white shadow-btn active:scale-95 disabled:opacity-60"
            >
              <Save size={18} />
              {guardando ? "Guardando…" : "Guardar cambios"}
            </button>
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

function PriceRow({
  nombre,
  valor,
  editado,
  onChange,
}: {
  nombre: string;
  valor: Edicion;
  editado: boolean;
  onChange: (edicion: Edicion) => void;
}) {
  return (
    <div
      className={`flex flex-wrap items-center justify-between gap-3 rounded-2xl p-3 ${
        editado ? "bg-peach-soft" : "bg-cream-soft"
      }`}
    >
      <div className="min-w-0 flex-1">
        <p className="truncate font-semibold text-brown-strong">{nombre}</p>
        {!valor.incluido && (
          <p className="text-xs font-bold text-danger-text">No aparece en el despacho para esta lista</p>
        )}
      </div>
      <div className="flex items-center gap-2">
        <label className="flex items-center gap-1.5 text-xs font-bold text-brown-soft">
          <input
            type="checkbox"
            checked={valor.incluido}
            onChange={(e) => onChange({ ...valor, incluido: e.target.checked })}
            className="h-4 w-4 accent-orange-700"
          />
          Incluido
        </label>
        <span className="text-sm font-bold text-brown-soft">Bs</span>
        <input
          type="text"
          inputMode="decimal"
          placeholder="sin precio"
          value={valor.texto}
          onChange={(e) => onChange({ ...valor, texto: e.target.value })}
          className="h-11 w-24 rounded-xl border-2 border-border-soft bg-white px-2 text-right text-base font-bold focus:border-orange-700 focus:outline-none"
        />
      </div>
    </div>
  );
}

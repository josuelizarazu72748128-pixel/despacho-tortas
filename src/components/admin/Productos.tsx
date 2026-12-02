"use client";

import { useEffect, useMemo, useState } from "react";
import { Pencil, Check, X, Trash2 } from "lucide-react";
import { ORIGENES, ORIGEN_LABEL, type OrigenProducto } from "@/lib/types";
import { guardarOptimista, useGuardando } from "@/lib/optimisticSave";
import ConfirmDialog from "@/components/ConfirmDialog";
import Toast, { type ToastData } from "@/components/Toast";

interface Categoria {
  id: string;
  nombre: string;
  origen: OrigenProducto;
}
interface ProductoAdmin {
  id: string;
  codigo: string;
  origen: OrigenProducto;
  nombre: string;
  activo: boolean;
  categoriaId: string;
  categoriaNombre: string;
  precios: { listaPrecioId: string; precio: number | null }[];
}

export default function Productos() {
  const [productos, setProductos] = useState<ProductoAdmin[]>([]);
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [cargando, setCargando] = useState(true);
  const [origenFiltro, setOrigenFiltro] = useState<OrigenProducto | "TODOS">("REPOSTERIA");

  const [codigo, setCodigo] = useState("");
  const [nombre, setNombre] = useState("");
  const [categoriaId, setCategoriaId] = useState("");
  const [precioInicial, setPrecioInicial] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editCodigo, setEditCodigo] = useState("");
  const [editNombre, setEditNombre] = useState("");

  const { estaGuardando, marcarGuardando } = useGuardando();

  const [toast, setToast] = useState<ToastData | null>(null);
  const [borrarId, setBorrarId] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);

  function cargar() {
    setCargando(true);
    Promise.all([
      fetch("/api/admin/productos").then((r) => r.json()),
      fetch("/api/admin/categorias").then((r) => r.json()),
    ])
      .then(([p, c]) => {
        setProductos(p);
        setCategorias(c);
        if (!categoriaId && c.length > 0) {
          const primera = c.find((cat: Categoria) => cat.origen === origenFiltro) ?? c[0];
          setCategoriaId(primera.id);
        }
      })
      .finally(() => setCargando(false));
  }

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function elegirOrigenFiltro(o: OrigenProducto | "TODOS") {
    setOrigenFiltro(o);
    if (o === "TODOS") return;
    const primera = categorias.find((c) => c.origen === o);
    if (primera) setCategoriaId(primera.id);
  }

  async function crearProducto(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!codigo.trim() || !nombre.trim() || !categoriaId) {
      setError("Completa código, nombre y categoría");
      return;
    }
    setEnviando(true);
    try {
      const precio = precioInicial.trim() === "" ? null : Number(precioInicial.replace(",", "."));
      const res = await fetch("/api/admin/productos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          codigo: codigo.trim(),
          nombre: nombre.trim(),
          categoriaId,
          precioInicial: precio,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo crear el producto");
      }
      setCodigo("");
      setNombre("");
      setPrecioInicial("");
      cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setEnviando(false);
    }
  }

  async function alternarActivo(p: ProductoAdmin) {
    const key = `${p.id}:activo`;
    if (estaGuardando(key)) return;
    const nuevo = !p.activo;
    marcarGuardando(key, true);
    await guardarOptimista({
      aplicar: () => setProductos((prev) => prev.map((x) => (x.id === p.id ? { ...x, activo: nuevo } : x))),
      revertir: () => setProductos((prev) => prev.map((x) => (x.id === p.id ? { ...x, activo: p.activo } : x))),
      guardar: () =>
        fetch(`/api/admin/productos/${p.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ activo: nuevo }),
        }),
      onError: (mensaje) => setToast({ message: mensaje }),
    });
    marcarGuardando(key, false);
  }

  async function confirmarBorrado() {
    if (!borrarId) return;
    const p = productos.find((x) => x.id === borrarId);
    setBorrando(true);
    try {
      const res = await fetch(`/api/admin/productos/${borrarId}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ message: data.error || "No se pudo eliminar el producto" });
      } else {
        setProductos((prev) => prev.filter((x) => x.id !== borrarId));
        setToast({ message: `"${p?.nombre}" eliminado` });
      }
    } finally {
      setBorrando(false);
      setBorrarId(null);
    }
  }

  function startEdit(p: ProductoAdmin) {
    setEditingId(p.id);
    setEditCodigo(p.codigo);
    setEditNombre(p.nombre);
  }

  async function saveEdit() {
    if (!editingId) return;
    await fetch(`/api/admin/productos/${editingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ codigo: editCodigo.trim(), nombre: editNombre.trim() }),
    });
    setEditingId(null);
    cargar();
  }

  const productosFiltrados = useMemo(
    () => (origenFiltro === "TODOS" ? productos : productos.filter((p) => p.origen === origenFiltro)),
    [productos, origenFiltro]
  );

  const categoriasFiltradas = useMemo(
    () => (origenFiltro === "TODOS" ? categorias : categorias.filter((c) => c.origen === origenFiltro)),
    [categorias, origenFiltro]
  );

  const productosPorCategoria = useMemo(() => {
    const mapa = new Map<string, ProductoAdmin[]>();
    for (const p of productosFiltrados) {
      const lista = mapa.get(p.categoriaNombre) ?? [];
      lista.push(p);
      mapa.set(p.categoriaNombre, lista);
    }
    return mapa;
  }, [productosFiltrados]);

  return (
    <div className="flex flex-col gap-6">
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

      <form
        onSubmit={crearProducto}
        className="rounded-2xl bg-white border border-border-soft p-4 flex flex-col gap-3"
      >
        <h2 className="font-bold text-brown-strong">Agregar producto</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <input
            placeholder="Código (ej. REP-NUEVO)"
            value={codigo}
            onChange={(e) => setCodigo(e.target.value)}
            className="rounded-xl border border-border-soft px-3 py-2"
          />
          <input
            placeholder="Nombre"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="rounded-xl border border-border-soft px-3 py-2"
          />
          <select
            value={categoriaId}
            onChange={(e) => setCategoriaId(e.target.value)}
            className="rounded-xl border border-border-soft px-3 py-2 sm:col-span-2"
          >
            {categoriasFiltradas.map((c) => (
              <option key={c.id} value={c.id}>
                {c.nombre}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="text-sm">
            <span className="block text-brown-soft mb-1">
              Precio inicial (se aplica a todas las listas de precio existentes)
            </span>
            <input
              type="number"
              min={0}
              step="0.01"
              placeholder="precio (opcional, puede quedar sin precio)"
              value={precioInicial}
              onChange={(e) => setPrecioInicial(e.target.value)}
              className="w-full rounded-xl border border-border-soft px-3 py-2"
            />
          </label>
          <p className="mt-1 text-xs font-semibold text-brown-soft">
            Después ajusta por lista solo los precios que sean distintos, desde la pantalla de Precios.
          </p>
        </div>

        {error && <p className="text-danger-text text-sm font-medium">{error}</p>}

        <button
          type="submit"
          disabled={enviando}
          className="self-start rounded-xl bg-orange-600 text-white font-bold px-5 py-2 disabled:opacity-50"
        >
          {enviando ? "Guardando…" : "Agregar producto"}
        </button>
      </form>

      {cargando ? (
        <p className="text-brown-soft">Cargando…</p>
      ) : (
        Array.from(productosPorCategoria.entries()).map(([categoriaNombre, lista]) => (
          <div key={categoriaNombre} className="rounded-2xl border border-border-soft bg-white divide-y divide-peach-light">
            <p className="px-4 py-2 text-xs font-extrabold uppercase tracking-wide text-brown-soft">
              {categoriaNombre}
            </p>
            {lista.map((p) => (
              <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
                {editingId === p.id ? (
                  <>
                    <div className="flex flex-1 flex-col gap-2 sm:flex-row">
                      <input
                        value={editCodigo}
                        onChange={(e) => setEditCodigo(e.target.value)}
                        autoFocus
                        className="rounded-xl border border-border-soft px-3 py-2 text-sm sm:w-40"
                      />
                      <input
                        value={editNombre}
                        onChange={(e) => setEditNombre(e.target.value)}
                        className="flex-1 rounded-xl border border-border-soft px-3 py-2 text-sm"
                      />
                    </div>
                    <div className="flex shrink-0 gap-2">
                      <button
                        onClick={saveEdit}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-orange-700 text-white active:scale-90"
                      >
                        <Check size={16} />
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-peach-soft text-brown-strong active:scale-90"
                      >
                        <X size={16} />
                      </button>
                    </div>
                  </>
                ) : (
                  <>
                    <div className="min-w-0">
                      <p className="font-semibold text-brown-strong">{p.nombre}</p>
                      <p className="text-xs text-brown-soft">
                        {p.codigo} · origen: {p.origen}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        onClick={() => startEdit(p)}
                        aria-label={`Editar ${p.nombre}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-peach-soft text-orange-700 active:scale-90"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => alternarActivo(p)}
                        disabled={estaGuardando(`${p.id}:activo`)}
                        className={`text-sm font-semibold rounded-full px-3 py-1 disabled:opacity-50 ${
                          p.activo ? "bg-success-bg text-success-text" : "bg-peach-light text-danger-text"
                        }`}
                      >
                        {p.activo ? "Activo" : "Inactivo"}
                      </button>
                      <button
                        onClick={() => setBorrarId(p.id)}
                        aria-label={`Eliminar ${p.nombre}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-peach-light text-danger-text active:scale-90"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </>
                )}
              </div>
            ))}
          </div>
        ))
      )}

      <ConfirmDialog
        open={borrarId !== null}
        icon={<Trash2 size={20} />}
        title={`¿Eliminar "${productos.find((x) => x.id === borrarId)?.nombre ?? ""}"?`}
        message="Si este producto ya tiene despachos en el historial, no se podrá eliminar: desactívalo en su lugar."
        actions={[
          { label: borrando ? "Eliminando…" : "Sí, eliminar", variant: "danger", onClick: confirmarBorrado },
          { label: "Cancelar", variant: "secondary", onClick: () => setBorrarId(null) },
        ]}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

"use client";

import { useEffect, useMemo, useState } from "react";
import { ORIGENES, ORIGEN_LABEL, type OrigenProducto } from "@/lib/types";
import { guardarOptimista, useGuardando } from "@/lib/optimisticSave";

interface Categoria {
  id: string;
  nombre: string;
  orden: number;
  activa: boolean;
  origen: OrigenProducto;
}

export default function Categorias() {
  const [categorias, setCategorias] = useState<Categoria[]>([]);
  const [cargando, setCargando] = useState(true);
  const [nombre, setNombre] = useState("");
  const [origen, setOrigen] = useState<OrigenProducto>("REPOSTERIA");
  const [origenFiltro, setOrigenFiltro] = useState<OrigenProducto | "TODOS">("TODOS");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const { estaGuardando, marcarGuardando } = useGuardando();

  function cargar() {
    setCargando(true);
    fetch("/api/admin/categorias")
      .then((r) => r.json())
      .then(setCategorias)
      .finally(() => setCargando(false));
  }

  useEffect(() => {
    cargar();
  }, []);

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!nombre.trim()) return;
    setEnviando(true);
    try {
      const res = await fetch("/api/admin/categorias", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: nombre.trim(), origen }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo crear la categoría");
      }
      setNombre("");
      cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setEnviando(false);
    }
  }

  async function alternarActiva(c: Categoria) {
    const key = `${c.id}:activa`;
    if (estaGuardando(key)) return;
    const nuevo = !c.activa;
    marcarGuardando(key, true);
    await guardarOptimista({
      aplicar: () => setCategorias((prev) => prev.map((x) => (x.id === c.id ? { ...x, activa: nuevo } : x))),
      revertir: () => setCategorias((prev) => prev.map((x) => (x.id === c.id ? { ...x, activa: c.activa } : x))),
      guardar: () =>
        fetch(`/api/admin/categorias/${c.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ activa: nuevo }),
        }),
      onError: (mensaje) => setError(mensaje),
    });
    marcarGuardando(key, false);
  }

  const categoriasFiltradas = useMemo(
    () => (origenFiltro === "TODOS" ? categorias : categorias.filter((c) => c.origen === origenFiltro)),
    [categorias, origenFiltro]
  );

  return (
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setOrigenFiltro("TODOS")}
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
            onClick={() => setOrigenFiltro(o)}
            className={`rounded-full px-4 py-2 text-sm font-bold ${
              origenFiltro === o ? "bg-orange-700 text-white" : "bg-peach-soft text-brown-strong"
            }`}
          >
            {ORIGEN_LABEL[o]}
          </button>
        ))}
      </div>

      <form onSubmit={crear} className="rounded-2xl bg-white border border-border-soft p-4 flex flex-col gap-3 sm:flex-row">
        <input
          placeholder="Nombre de la nueva categoría"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          className="flex-1 rounded-xl border border-border-soft px-3 py-2"
        />
        <select
          value={origen}
          onChange={(e) => setOrigen(e.target.value as OrigenProducto)}
          className="rounded-xl border border-border-soft px-3 py-2"
        >
          {ORIGENES.map((o) => (
            <option key={o} value={o}>
              {ORIGEN_LABEL[o]}
            </option>
          ))}
        </select>
        <button
          type="submit"
          disabled={enviando}
          className="rounded-xl bg-orange-600 text-white font-bold px-5 py-2 disabled:opacity-50"
        >
          Agregar
        </button>
      </form>
      {error && <p className="text-danger-text text-sm font-medium">{error}</p>}

      {cargando ? (
        <p className="text-brown-soft">Cargando…</p>
      ) : (
        <div className="rounded-2xl border border-border-soft bg-white divide-y divide-peach-light">
          {categoriasFiltradas.map((c) => (
            <div key={c.id} className="flex items-center justify-between px-4 py-3">
              <p className="font-semibold text-brown-strong">
                {c.orden}. {c.nombre}
                <span className="ml-2 text-xs font-bold text-brown-soft">({ORIGEN_LABEL[c.origen]})</span>
              </p>
              <button
                onClick={() => alternarActiva(c)}
                disabled={estaGuardando(`${c.id}:activa`)}
                className={`text-sm font-semibold rounded-full px-3 py-1 disabled:opacity-50 ${
                  c.activa ? "bg-success-bg text-success-text" : "bg-peach-light text-danger-text"
                }`}
              >
                {c.activa ? "Activa" : "Inactiva"}
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

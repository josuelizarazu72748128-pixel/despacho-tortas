"use client";

import { useEffect, useState } from "react";
import { Pencil, Check, X, Trash2, ShieldCheck } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import Toast, { type ToastData } from "@/components/Toast";

interface ListaPrecio {
  id: string;
  nombre: string;
  protegida: boolean;
}

interface DestinoAfectado {
  id: string;
  nombre: string;
}

export default function Listas() {
  const [listas, setListas] = useState<ListaPrecio[]>([]);
  const [cargando, setCargando] = useState(true);
  const [nombre, setNombre] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNombre, setEditNombre] = useState("");

  const [borrarId, setBorrarId] = useState<string | null>(null);
  const [reasignar, setReasignar] = useState<{
    id: string;
    nombre: string;
    destinos: DestinoAfectado[];
    reasignarA: string;
  } | null>(null);
  const [procesando, setProcesando] = useState(false);

  function cargar() {
    setCargando(true);
    fetch("/api/admin/listas")
      .then((r) => r.json())
      .then(setListas)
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
      const res = await fetch("/api/admin/listas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: nombre.trim() }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo crear la lista");
      }
      setToast({ message: `Lista "${nombre.trim()}" creada con los precios de Sacaba` });
      setNombre("");
      cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setEnviando(false);
    }
  }

  function startEdit(l: ListaPrecio) {
    setEditingId(l.id);
    setEditNombre(l.nombre);
  }

  async function saveEdit() {
    if (!editingId) return;
    const res = await fetch(`/api/admin/listas/${editingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre: editNombre.trim() }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setToast({ message: data.error || "No se pudo renombrar la lista" });
    } else {
      setToast({ message: "Lista renombrada" });
    }
    setEditingId(null);
    cargar();
  }

  async function confirmarBorrado() {
    if (!borrarId) return;
    const lista = listas.find((l) => l.id === borrarId);
    setProcesando(true);
    try {
      const res = await fetch(`/api/admin/listas/${borrarId}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));

      if (res.status === 409 && data.requiereReasignacion) {
        setBorrarId(null);
        setReasignar({
          id: borrarId,
          nombre: lista?.nombre ?? "",
          destinos: data.destinos ?? [],
          reasignarA: "",
        });
        return;
      }
      if (!res.ok) {
        setToast({ message: data.error || "No se pudo eliminar la lista" });
        return;
      }
      setToast({ message: `Lista "${lista?.nombre}" eliminada` });
      cargar();
    } finally {
      setProcesando(false);
      setBorrarId(null);
    }
  }

  async function confirmarReasignacionYBorrar() {
    if (!reasignar || !reasignar.reasignarA) return;
    setProcesando(true);
    try {
      const res = await fetch(`/api/admin/listas/${reasignar.id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ reasignarA: reasignar.reasignarA }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ message: data.error || "No se pudo eliminar la lista" });
      } else {
        setToast({
          message: `Lista "${reasignar.nombre}" eliminada. ${reasignar.destinos.length} destino(s) reasignados.`,
        });
        cargar();
      }
    } finally {
      setProcesando(false);
      setReasignar(null);
    }
  }

  const listaABorrar = listas.find((l) => l.id === borrarId);

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={crear} className="rounded-2xl bg-white border border-border-soft p-4 flex flex-col gap-3 sm:flex-row">
        <input
          placeholder="Nombre de la nueva lista"
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          className="flex-1 rounded-xl border border-border-soft px-3 py-2"
        />
        <button
          type="submit"
          disabled={enviando}
          className="rounded-xl bg-orange-600 text-white font-bold px-5 py-2 disabled:opacity-50"
        >
          {enviando ? "Creando…" : "Agregar"}
        </button>
      </form>
      {error && <p className="text-danger-text text-sm font-medium">{error}</p>}
      <p className="text-xs font-semibold text-brown-soft -mt-4">
        La lista nueva nace con todos los precios de &quot;Sacaba&quot;: solo tienes que ajustar los que
        cambien en la pantalla de Precios.
      </p>

      {cargando ? (
        <p className="text-brown-soft">Cargando…</p>
      ) : (
        <div className="rounded-2xl border border-border-soft bg-white divide-y divide-peach-light">
          {listas.map((l) => (
            <div key={l.id} className="flex items-center justify-between gap-3 px-4 py-3">
              {editingId === l.id ? (
                <>
                  <input
                    value={editNombre}
                    onChange={(e) => setEditNombre(e.target.value)}
                    autoFocus
                    className="flex-1 rounded-xl border border-border-soft px-3 py-2 text-sm"
                  />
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
                  <p className="flex items-center gap-2 font-semibold text-brown-strong">
                    {l.nombre}
                    {l.protegida && (
                      <span className="flex items-center gap-1 rounded-full bg-success-bg px-2 py-0.5 text-xs font-bold text-success-text">
                        <ShieldCheck size={12} /> referencia
                      </span>
                    )}
                  </p>
                  <div className="flex shrink-0 gap-2">
                    <button
                      onClick={() => startEdit(l)}
                      aria-label={`Renombrar ${l.nombre}`}
                      className="flex h-9 w-9 items-center justify-center rounded-xl bg-peach-soft text-orange-700 active:scale-90"
                    >
                      <Pencil size={16} />
                    </button>
                    {!l.protegida && (
                      <button
                        onClick={() => setBorrarId(l.id)}
                        aria-label={`Eliminar ${l.nombre}`}
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-peach-light text-danger-text active:scale-90"
                      >
                        <Trash2 size={16} />
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
          ))}
        </div>
      )}

      <ConfirmDialog
        open={borrarId !== null}
        icon={<Trash2 size={20} />}
        title={`¿Eliminar "${listaABorrar?.nombre ?? ""}"?`}
        message="Esta acción no se puede deshacer. Los despachos ya guardados no se ven afectados: cada uno conserva el precio con el que se hizo."
        actions={[
          { label: procesando ? "Eliminando…" : "Sí, eliminar", variant: "danger", onClick: confirmarBorrado },
          { label: "Cancelar", variant: "secondary", onClick: () => setBorrarId(null) },
        ]}
      />

      {reasignar && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-brown/40 px-4 animate-fade-in">
          <div className="w-full max-w-sm rounded-[20px] bg-white p-6 shadow-card-hover animate-pop-in">
            <h3 className="font-heading text-lg font-bold text-brown-strong">
              &quot;{reasignar.nombre}&quot; está en uso
            </h3>
            <p className="mt-1.5 text-sm font-semibold text-brown-soft">
              Estos destinos usan esta lista: {reasignar.destinos.map((d) => d.nombre).join(", ")}. Elige a
              qué lista pasan antes de borrarla.
            </p>
            <select
              value={reasignar.reasignarA}
              onChange={(e) => setReasignar({ ...reasignar, reasignarA: e.target.value })}
              className="mt-4 h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
            >
              <option value="">Elige una lista…</option>
              {listas
                .filter((l) => l.id !== reasignar.id)
                .map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.nombre}
                  </option>
                ))}
            </select>
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={confirmarReasignacionYBorrar}
                disabled={!reasignar.reasignarA || procesando}
                className="h-[52px] rounded-2xl bg-danger-text text-base font-bold text-white transition-transform duration-150 active:scale-95 disabled:opacity-40"
              >
                {procesando ? "Eliminando…" : "Reasignar y eliminar"}
              </button>
              <button
                type="button"
                onClick={() => setReasignar(null)}
                disabled={procesando}
                className="h-[52px] rounded-2xl bg-peach-soft text-base font-bold text-brown-strong active:scale-95"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

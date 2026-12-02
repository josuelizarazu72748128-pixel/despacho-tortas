"use client";

import { useEffect, useState } from "react";
import { KeyRound, Pencil, Check, X, Trash2 } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import Toast, { type ToastData } from "@/components/Toast";
import { guardarOptimista, useGuardando } from "@/lib/optimisticSave";

type Rol = "CHOFER" | "DESPACHADOR";

interface PersonaAdmin {
  id: string;
  nombre: string;
  rol: Rol;
  activo: boolean;
  tienePin: boolean;
}

export default function Personas({ rol, etiqueta }: { rol: Rol; etiqueta: string }) {
  const [personas, setPersonas] = useState<PersonaAdmin[]>([]);
  const [cargando, setCargando] = useState(true);
  const [nombre, setNombre] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNombre, setEditNombre] = useState("");

  const [pinId, setPinId] = useState<string | null>(null);
  const [pinValor, setPinValor] = useState("");
  const [pinError, setPinError] = useState<string | null>(null);
  const [guardandoPin, setGuardandoPin] = useState(false);

  const [borrarId, setBorrarId] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);

  const { estaGuardando, marcarGuardando } = useGuardando();

  function cargar() {
    setCargando(true);
    fetch(`/api/admin/personas?rol=${rol}`)
      .then((r) => r.json())
      .then(setPersonas)
      .finally(() => setCargando(false));
  }

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [rol]);

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!nombre.trim()) return;
    setEnviando(true);
    try {
      const res = await fetch("/api/admin/personas", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nombre: nombre.trim(), rol }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `No se pudo crear el/la ${etiqueta.toLowerCase()}`);
      }
      setNombre("");
      cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setEnviando(false);
    }
  }

  async function alternarActivo(p: PersonaAdmin) {
    const key = `${p.id}:activo`;
    if (estaGuardando(key)) return;
    const nuevo = !p.activo;
    marcarGuardando(key, true);
    await guardarOptimista({
      aplicar: () => setPersonas((prev) => prev.map((x) => (x.id === p.id ? { ...x, activo: nuevo } : x))),
      revertir: () => setPersonas((prev) => prev.map((x) => (x.id === p.id ? { ...x, activo: p.activo } : x))),
      guardar: () =>
        fetch(`/api/admin/personas/${p.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ activo: nuevo }),
        }),
      onError: (mensaje) => setToast({ message: mensaje }),
    });
    marcarGuardando(key, false);
  }

  function startEdit(p: PersonaAdmin) {
    setEditingId(p.id);
    setEditNombre(p.nombre);
  }

  async function saveEdit() {
    if (!editingId) return;
    await fetch(`/api/admin/personas/${editingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre: editNombre.trim() }),
    });
    setEditingId(null);
    cargar();
  }

  function startPin(p: PersonaAdmin) {
    setPinId(p.id);
    setPinValor("");
    setPinError(null);
  }

  async function savePin() {
    if (!pinId) return;
    if (!/^\d{4}$/.test(pinValor)) {
      setPinError("El PIN debe tener exactamente 4 dígitos");
      return;
    }
    setGuardandoPin(true);
    try {
      const res = await fetch(`/api/admin/personas/${pinId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ pin: pinValor }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo guardar el PIN");
      }
      setToast({ message: "PIN actualizado" });
      setPinId(null);
      cargar();
    } catch (e) {
      setPinError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setGuardandoPin(false);
    }
  }

  async function confirmarBorrado() {
    if (!borrarId) return;
    const p = personas.find((x) => x.id === borrarId);
    setBorrando(true);
    try {
      const res = await fetch(`/api/admin/personas/${borrarId}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ message: data.error || "No se pudo eliminar" });
      } else {
        setToast({ message: `"${p?.nombre}" eliminado` });
        cargar();
      }
    } finally {
      setBorrando(false);
      setBorrarId(null);
    }
  }

  const personaABorrar = personas.find((p) => p.id === borrarId);

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={crear} className="rounded-2xl bg-white border border-border-soft p-4 flex gap-3">
        <input
          placeholder={`Nombre (ej. ${rol === "CHOFER" ? "Don Percy" : "María"})`}
          value={nombre}
          onChange={(e) => setNombre(e.target.value)}
          className="flex-1 rounded-xl border border-border-soft px-3 py-2"
        />
        <button
          type="submit"
          disabled={enviando}
          className="rounded-xl bg-orange-600 text-white font-bold px-5 py-2 disabled:opacity-50"
        >
          Agregar
        </button>
      </form>
      {error && <p className="text-danger-text text-sm font-medium">{error}</p>}
      <p className="text-xs font-semibold text-brown-soft -mt-4">
        Estos nombres aparecen en el selector de {etiqueta.toLowerCase()} dentro de la pantalla de Despacho. El
        PIN se pide al finalizar el despacho (según los interruptores en la pestaña Ajustes).
      </p>

      {cargando ? (
        <p className="text-brown-soft">Cargando…</p>
      ) : (
        <div className="rounded-2xl border border-border-soft bg-white divide-y divide-peach-light">
          {personas.map((p) => (
            <div key={p.id} className="flex items-center justify-between gap-3 px-4 py-3">
              {editingId === p.id ? (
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
                  <div className="min-w-0">
                    <p className="font-semibold text-brown-strong">{p.nombre}</p>
                    <p className={`text-xs font-bold ${p.tienePin ? "text-success-text" : "text-danger-text"}`}>
                      {p.tienePin ? "PIN asignado" : "Sin PIN todavía"}
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    <button
                      onClick={() => startPin(p)}
                      aria-label={`Asignar PIN a ${p.nombre}`}
                      className="flex h-9 w-9 items-center justify-center rounded-xl bg-peach-soft text-orange-700 active:scale-90"
                    >
                      <KeyRound size={16} />
                    </button>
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
          {personas.length === 0 && (
            <p className="px-4 py-6 text-center text-sm font-semibold text-brown-soft">
              Todavía no hay {etiqueta.toLowerCase()}. Agrega el primero arriba.
            </p>
          )}
        </div>
      )}

      {pinId && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-brown/40 px-4 animate-fade-in">
          <div className="w-full max-w-xs rounded-[20px] bg-white p-6 shadow-card-hover animate-pop-in">
            <h3 className="font-heading text-lg font-bold text-brown-strong">Asignar / cambiar PIN</h3>
            <p className="mt-1.5 text-sm font-semibold text-brown-soft">
              {personas.find((p) => p.id === pinId)?.nombre}
            </p>
            <input
              type="password"
              inputMode="numeric"
              maxLength={4}
              autoFocus
              value={pinValor}
              onChange={(e) => setPinValor(e.target.value.replace(/\D/g, "").slice(0, 4))}
              placeholder="••••"
              className="mt-4 h-[52px] w-full rounded-2xl border-2 border-border-soft bg-white px-4 text-center text-2xl font-bold tracking-[0.5em] focus:border-orange-700 focus:outline-none"
            />
            {pinError && <p className="mt-2 text-sm font-bold text-danger-text">{pinError}</p>}
            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={savePin}
                disabled={guardandoPin || pinValor.length !== 4}
                className="gradient-btn h-[52px] rounded-2xl text-base font-bold text-white shadow-btn active:scale-95 disabled:opacity-40"
              >
                {guardandoPin ? "Guardando…" : "Guardar PIN"}
              </button>
              <button
                type="button"
                onClick={() => setPinId(null)}
                disabled={guardandoPin}
                className="h-[52px] rounded-2xl bg-peach-soft text-base font-bold text-brown-strong active:scale-95"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmDialog
        open={borrarId !== null}
        icon={<Trash2 size={20} />}
        title={`¿Eliminar "${personaABorrar?.nombre ?? ""}"?`}
        message="Si ya tiene despachos en el historial, no se podrá eliminar: desactívalo en su lugar."
        actions={[
          { label: borrando ? "Eliminando…" : "Sí, eliminar", variant: "danger", onClick: confirmarBorrado },
          { label: "Cancelar", variant: "secondary", onClick: () => setBorrarId(null) },
        ]}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

"use client";

import { useEffect, useState } from "react";
import { MapPin, Pencil, Check, X, Copy, Trash2 } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import Toast, { type ToastData } from "@/components/Toast";
import Toggle from "@/components/admin/Toggle";
import { ORIGENES, ORIGEN_LABEL, type OrigenProducto } from "@/lib/types";
import { guardarOptimista, useGuardando } from "@/lib/optimisticSave";

type GrupoDestino = "EXTERNO" | "INTERNO";

const GRUPOS: { value: GrupoDestino; label: string }[] = [
  { value: "EXTERNO", label: "Externo (con lista de precios)" },
  { value: "INTERNO", label: "Interno (tienda propia, sin precio)" },
];

interface ListaPrecio {
  id: string;
  nombre: string;
  protegida: boolean;
}
interface DestinoAdmin {
  id: string;
  nombre: string;
  prefijo: string;
  grupo: GrupoDestino;
  activo: boolean;
  imprimirPrecios: boolean;
  imprimirQR: boolean;
  extraActivo: boolean;
  porcionesActivo: boolean;
  listaPrecioId: string | null;
  listaPrecio: ListaPrecio | null;
  origenesOcultos: OrigenProducto[];
}

export default function Lugares() {
  const [destinos, setDestinos] = useState<DestinoAdmin[]>([]);
  const [listas, setListas] = useState<ListaPrecio[]>([]);
  const [cargando, setCargando] = useState(true);

  const [nombre, setNombre] = useState("");
  const [grupo, setGrupo] = useState<GrupoDestino>("EXTERNO");
  const [copiarDeListaId, setCopiarDeListaId] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editNombre, setEditNombre] = useState("");
  const [editPrefijo, setEditPrefijo] = useState("");
  const [errorEdit, setErrorEdit] = useState<string | null>(null);

  const [borrarId, setBorrarId] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);

  // Claves en vuelo (ej. "destinoId:activo", "destinoId:origen:EDIFICIO"):
  // mientras una clave esta aqui, su control ignora nuevos toques.
  const { estaGuardando, marcarGuardando } = useGuardando();

  function cargar() {
    setCargando(true);
    Promise.all([
      fetch("/api/admin/destinos").then((r) => r.json()),
      fetch("/api/admin/listas").then((r) => r.json()),
    ])
      .then(([d, l]: [DestinoAdmin[], ListaPrecio[]]) => {
        setDestinos(d);
        setListas(l);
        if (!copiarDeListaId) {
          const sacaba = l.find((x) => x.protegida) ?? l[0];
          if (sacaba) setCopiarDeListaId(sacaba.id);
        }
      })
      .finally(() => setCargando(false));
  }

  useEffect(() => {
    cargar();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function handleCreate() {
    setError(null);
    if (!nombre.trim()) {
      setError("Completa el nombre del destino");
      return;
    }
    setEnviando(true);
    try {
      const res = await fetch("/api/admin/destinos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          nombre: nombre.trim(),
          grupo,
          copiarDeListaId: grupo === "INTERNO" ? undefined : copiarDeListaId,
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo crear el destino");
      }
      setToast({ message: `Destino "${nombre.trim()}" creado` });
      setNombre("");
      cargar();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setEnviando(false);
    }
  }

  function startEdit(d: DestinoAdmin) {
    setEditingId(d.id);
    setEditNombre(d.nombre);
    setEditPrefijo(d.prefijo);
    setErrorEdit(null);
  }

  async function saveEdit() {
    if (!editingId) return;
    setErrorEdit(null);
    const res = await fetch(`/api/admin/destinos/${editingId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombre: editNombre.trim(), prefijo: editPrefijo.trim() }),
    });
    if (!res.ok) {
      const data = await res.json().catch(() => ({}));
      setErrorEdit(data.error || "No se pudo guardar");
      return;
    }
    setEditingId(null);
    cargar();
  }

  async function cambiarGrupo(d: DestinoAdmin, nuevoGrupo: GrupoDestino) {
    const res = await fetch(`/api/admin/destinos/${d.id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ grupo: nuevoGrupo }),
    });
    if (res.ok && nuevoGrupo === "EXTERNO" && !d.listaPrecioId) {
      setToast({ message: `"${d.nombre}" es externo pero no tiene lista propia: bórralo y créalo de nuevo para asignarle una.` });
    }
    cargar();
  }

  async function alternarOrigenOculto(d: DestinoAdmin, o: OrigenProducto) {
    const key = `${d.id}:origen:${o}`;
    if (estaGuardando(key)) return;
    const nuevosOcultos = d.origenesOcultos.includes(o)
      ? d.origenesOcultos.filter((x) => x !== o)
      : [...d.origenesOcultos, o];
    marcarGuardando(key, true);
    await guardarOptimista({
      aplicar: () =>
        setDestinos((prev) => prev.map((x) => (x.id === d.id ? { ...x, origenesOcultos: nuevosOcultos } : x))),
      revertir: () =>
        setDestinos((prev) => prev.map((x) => (x.id === d.id ? { ...x, origenesOcultos: d.origenesOcultos } : x))),
      guardar: () =>
        fetch(`/api/admin/destinos/${d.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ origenesOcultos: nuevosOcultos }),
        }),
      onError: (mensaje) => setToast({ message: mensaje }),
    });
    marcarGuardando(key, false);
  }

  async function alternarImprimirPrecios(d: DestinoAdmin) {
    const key = `${d.id}:imprimirPrecios`;
    if (estaGuardando(key)) return;
    const nuevo = !d.imprimirPrecios;
    marcarGuardando(key, true);
    await guardarOptimista({
      aplicar: () => setDestinos((prev) => prev.map((x) => (x.id === d.id ? { ...x, imprimirPrecios: nuevo } : x))),
      revertir: () =>
        setDestinos((prev) => prev.map((x) => (x.id === d.id ? { ...x, imprimirPrecios: d.imprimirPrecios } : x))),
      guardar: () =>
        fetch(`/api/admin/destinos/${d.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imprimirPrecios: nuevo }),
        }),
      onError: (mensaje) => setToast({ message: mensaje }),
    });
    marcarGuardando(key, false);
  }

  async function alternarImprimirQR(d: DestinoAdmin) {
    const key = `${d.id}:imprimirQR`;
    if (estaGuardando(key)) return;
    const nuevo = !d.imprimirQR;
    marcarGuardando(key, true);
    await guardarOptimista({
      aplicar: () => setDestinos((prev) => prev.map((x) => (x.id === d.id ? { ...x, imprimirQR: nuevo } : x))),
      revertir: () =>
        setDestinos((prev) => prev.map((x) => (x.id === d.id ? { ...x, imprimirQR: d.imprimirQR } : x))),
      guardar: () =>
        fetch(`/api/admin/destinos/${d.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ imprimirQR: nuevo }),
        }),
      onError: (mensaje) => setToast({ message: mensaje }),
    });
    marcarGuardando(key, false);
  }

  async function alternarExtraActivo(d: DestinoAdmin) {
    const key = `${d.id}:extraActivo`;
    if (estaGuardando(key)) return;
    const nuevo = !d.extraActivo;
    marcarGuardando(key, true);
    await guardarOptimista({
      aplicar: () => setDestinos((prev) => prev.map((x) => (x.id === d.id ? { ...x, extraActivo: nuevo } : x))),
      revertir: () =>
        setDestinos((prev) => prev.map((x) => (x.id === d.id ? { ...x, extraActivo: d.extraActivo } : x))),
      guardar: () =>
        fetch(`/api/admin/destinos/${d.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ extraActivo: nuevo }),
        }),
      onError: (mensaje) => setToast({ message: mensaje }),
    });
    marcarGuardando(key, false);
  }

  async function alternarPorcionesActivo(d: DestinoAdmin) {
    const key = `${d.id}:porcionesActivo`;
    if (estaGuardando(key)) return;
    const nuevo = !d.porcionesActivo;
    marcarGuardando(key, true);
    await guardarOptimista({
      aplicar: () => setDestinos((prev) => prev.map((x) => (x.id === d.id ? { ...x, porcionesActivo: nuevo } : x))),
      revertir: () =>
        setDestinos((prev) => prev.map((x) => (x.id === d.id ? { ...x, porcionesActivo: d.porcionesActivo } : x))),
      guardar: () =>
        fetch(`/api/admin/destinos/${d.id}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ porcionesActivo: nuevo }),
        }),
      onError: (mensaje) => setToast({ message: mensaje }),
    });
    marcarGuardando(key, false);
  }

  async function alternarActivo(d: DestinoAdmin) {
    const key = `${d.id}:activo`;
    if (estaGuardando(key)) return;
    const nuevo = !d.activo;
    marcarGuardando(key, true);
    await guardarOptimista({
      aplicar: () => {
        setDestinos((prev) => prev.map((x) => (x.id === d.id ? { ...x, activo: nuevo } : x)));
        setToast({ message: nuevo ? `"${d.nombre}" activado` : `"${d.nombre}" desactivado` });
      },
      revertir: () => setDestinos((prev) => prev.map((x) => (x.id === d.id ? { ...x, activo: d.activo } : x))),
      guardar: () =>
        fetch(`/api/admin/destinos/${d.id}`, {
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
    const d = destinos.find((x) => x.id === borrarId);
    setBorrando(true);
    try {
      const res = await fetch(`/api/admin/destinos/${borrarId}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ message: data.error || "No se pudo eliminar el destino" });
      } else {
        setToast({ message: `"${d?.nombre}" eliminado` });
        cargar();
      }
    } finally {
      setBorrando(false);
      setBorrarId(null);
    }
  }

  const grupos = [
    { key: "EXTERNO" as const, titulo: "Destinos externos" },
    { key: "INTERNO" as const, titulo: "Destinos internos" },
  ];

  const destinoABorrar = destinos.find((d) => d.id === borrarId);

  const destinosParaCopiar = destinos.filter((d) => d.grupo === "EXTERNO" && d.listaPrecioId);
  const listaPlantilla = listas.find((l) => l.protegida);

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-border-soft bg-white p-4">
        <h2 className="mb-3 font-bold text-brown-strong">Nuevo destino</h2>
        <div className="space-y-3">
          <input
            type="text"
            placeholder="Nombre del destino (ej. Colomi)"
            value={nombre}
            onChange={(e) => setNombre(e.target.value)}
            className="h-[52px] w-full rounded-2xl border-2 border-border-soft bg-white px-4 text-base font-semibold focus:border-orange-700 focus:outline-none"
          />
          <div>
            <label className="mb-1 block text-sm font-bold text-brown-soft">Grupo</label>
            <select
              value={grupo}
              onChange={(e) => setGrupo(e.target.value as GrupoDestino)}
              className="h-[52px] w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
            >
              {GRUPOS.map((g) => (
                <option key={g.value} value={g.value}>
                  {g.label}
                </option>
              ))}
            </select>
          </div>
          {grupo !== "INTERNO" && (
            <div>
              <label className="mb-1 flex items-center gap-1.5 text-sm font-bold text-brown-soft">
                <Copy size={14} className="text-orange-700" /> Copiar precios de...
              </label>
              <select
                value={copiarDeListaId}
                onChange={(e) => setCopiarDeListaId(e.target.value)}
                className="h-[52px] w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
              >
                {listaPlantilla && <option value={listaPlantilla.id}>Plantilla base ({listaPlantilla.nombre})</option>}
                {destinosParaCopiar.map((d) => (
                  <option key={d.id} value={d.listaPrecioId!}>
                    {d.nombre}
                  </option>
                ))}
              </select>
              <p className="mt-1.5 text-xs font-semibold text-brown-soft">
                El destino nuevo nace con su propia lista (nunca comparte lista con otro destino), como copia
                exacta de los precios elegidos aquí. Después ajusta lo que sea distinto desde la pestaña Precios.
              </p>
            </div>
          )}
          {error && <p className="text-sm font-bold text-danger-text">{error}</p>}
          <button
            type="button"
            onClick={handleCreate}
            disabled={!nombre.trim() || enviando}
            className="gradient-btn flex h-[52px] w-full items-center justify-center rounded-2xl text-base font-bold text-white shadow-btn active:scale-95 disabled:opacity-40"
          >
            {enviando ? "Creando…" : "Crear destino"}
          </button>
        </div>
      </section>

      {cargando && <p className="text-sm font-semibold text-brown-soft">Cargando…</p>}

      {grupos.map((g) => {
        const lista = destinos.filter((d) => d.grupo === g.key);
        if (lista.length === 0) return null;
        return (
          <section key={g.key} className="space-y-3">
            <h2 className="px-1 font-bold text-brown-strong">
              {g.titulo} ({lista.length})
            </h2>

            {lista.map((d) => (
              <div key={d.id} className="rounded-2xl border border-border-soft bg-white p-4">
                {editingId === d.id ? (
                  <div className="flex flex-col gap-2">
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="text"
                        value={editNombre}
                        onChange={(e) => setEditNombre(e.target.value)}
                        autoFocus
                        className="h-[52px] flex-1 rounded-2xl border-2 border-border-soft px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
                      />
                      <input
                        type="text"
                        value={editPrefijo}
                        onChange={(e) => setEditPrefijo(e.target.value.toUpperCase())}
                        maxLength={5}
                        placeholder="Prefijo"
                        title="3 letras para el numero de despacho, ej. RIL"
                        className="h-[52px] w-full rounded-2xl border-2 border-border-soft px-3 text-center text-base font-bold uppercase focus:border-orange-700 focus:outline-none sm:w-28"
                      />
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={saveEdit}
                          className="flex h-[52px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-orange-700 px-4 font-bold text-white active:scale-95 sm:flex-none"
                        >
                          <Check size={16} /> Guardar
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingId(null)}
                          className="flex h-[52px] flex-1 items-center justify-center gap-1.5 rounded-2xl bg-peach-soft px-4 font-bold text-brown-strong active:scale-95 sm:flex-none"
                        >
                          <X size={16} /> Cancelar
                        </button>
                      </div>
                    </div>
                    {errorEdit && <p className="text-sm font-bold text-danger-text">{errorEdit}</p>}
                  </div>
                ) : (
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex min-w-0 items-center gap-3">
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-peach-soft text-orange-700">
                        <MapPin size={20} />
                      </div>
                      <div className="min-w-0">
                        <p className="flex items-center gap-2 truncate font-bold text-brown-strong">
                          {d.nombre}
                          <span className="rounded-full bg-peach-soft px-2 py-0.5 text-xs font-bold text-orange-700">
                            {d.prefijo}
                          </span>
                        </p>
                        <div className="mt-1 flex flex-wrap gap-2">
                          {ORIGENES.map((o) => (
                            <label
                              key={o}
                              className="flex items-center gap-1 text-xs font-semibold text-brown-soft"
                            >
                              <input
                                type="checkbox"
                                checked={!d.origenesOcultos.includes(o)}
                                onChange={() => alternarOrigenOculto(d, o)}
                                disabled={estaGuardando(`${d.id}:origen:${o}`)}
                                className="h-3.5 w-3.5 accent-orange-700 disabled:opacity-50"
                              />
                              {ORIGEN_LABEL[o]}
                            </label>
                          ))}
                        </div>
                      </div>
                    </div>
                    <div className="flex shrink-0 flex-wrap items-center gap-2">
                      <select
                        value={d.grupo}
                        onChange={(e) => cambiarGrupo(d, e.target.value as GrupoDestino)}
                        className="h-11 rounded-xl border-2 border-border-soft bg-white px-2 text-sm font-bold focus:border-orange-700 focus:outline-none"
                      >
                        {GRUPOS.map((g2) => (
                          <option key={g2.value} value={g2.value}>
                            {g2.label}
                          </option>
                        ))}
                      </select>
                      {d.grupo !== "INTERNO" && (
                        <span
                          className="flex h-11 items-center rounded-xl bg-peach-soft px-3 text-sm font-bold text-brown-strong"
                          title="Cada destino tiene su propia lista de precios; edítala desde la pestaña Precios"
                        >
                          Lista: {d.listaPrecio?.nombre ?? "(sin lista)"}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={() => startEdit(d)}
                        aria-label={`Editar ${d.nombre}`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl bg-peach-soft text-orange-700 active:scale-90"
                      >
                        <Pencil size={18} />
                      </button>
                      <button
                        type="button"
                        onClick={() => alternarActivo(d)}
                        disabled={estaGuardando(`${d.id}:activo`)}
                        className={`rounded-xl px-3 py-2.5 text-sm font-bold active:scale-95 disabled:opacity-50 ${
                          d.activo ? "bg-success-bg text-success-text" : "bg-peach-light text-danger-text"
                        }`}
                      >
                        {d.activo ? "Activo" : "Inactivo"}
                      </button>
                      <button
                        type="button"
                        onClick={() => setBorrarId(d.id)}
                        aria-label={`Eliminar ${d.nombre}`}
                        className="flex h-11 w-11 items-center justify-center rounded-xl bg-peach-light text-danger-text active:scale-90"
                      >
                        <Trash2 size={18} />
                      </button>
                    </div>
                  </div>
                )}

                {editingId !== d.id && (
                  <div className="mt-3 space-y-2">
                    <Toggle
                      checked={d.imprimirPrecios}
                      onChange={() => alternarImprimirPrecios(d)}
                      disabled={estaGuardando(`${d.id}:imprimirPrecios`)}
                      label="Imprimir precios en la boleta"
                      description="Encendido: la boleta sale con precio unitario y total. Apagado: solo productos y cantidades. El precio y el total siempre se guardan en el historial y el panel."
                    />
                    <Toggle
                      checked={d.imprimirQR}
                      onChange={() => alternarImprimirQR(d)}
                      disabled={estaGuardando(`${d.id}:imprimirQR`)}
                      label="Imprimir QR en la boleta"
                      description="Encendido: al final de la boleta sale un QR que abre ese despacho en el sistema, para verificarlo y encontrarlo rápido al cobrar."
                    />
                    <Toggle
                      checked={d.extraActivo}
                      onChange={() => alternarExtraActivo(d)}
                      disabled={estaGuardando(`${d.id}:extraActivo`)}
                      label="Casilla Extra en el despacho"
                      description="Encendido: en la pantalla de despacho aparece un campo de monto + nota libre (ej. 20, perlas), que se suma al total y sale en la boleta."
                    />
                    <Toggle
                      checked={d.porcionesActivo}
                      onChange={() => alternarPorcionesActivo(d)}
                      disabled={estaGuardando(`${d.id}:porcionesActivo`)}
                      label="Casilla de porciones en el despacho"
                      description="Encendido: en la pantalla de despacho aparece un campo para anotar la cantidad de porciones de un pedido, que se cobra a la tarifa configurada en Ajustes."
                    />
                  </div>
                )}
              </div>
            ))}
          </section>
        );
      })}

      {!cargando && destinos.length === 0 && (
        <p className="text-center text-sm font-semibold text-brown-soft">
          Todavía no hay destinos. Crea el primero arriba.
        </p>
      )}

      <ConfirmDialog
        open={borrarId !== null}
        icon={<Trash2 size={20} />}
        title={`¿Eliminar "${destinoABorrar?.nombre ?? ""}"?`}
        message="Si este destino ya tiene despachos en el historial, no se podrá eliminar: desactívalo en su lugar."
        actions={[
          { label: borrando ? "Eliminando…" : "Sí, eliminar", variant: "danger", onClick: confirmarBorrado },
          { label: "Cancelar", variant: "secondary", onClick: () => setBorrarId(null) },
        ]}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

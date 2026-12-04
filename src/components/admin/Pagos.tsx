"use client";

import { useEffect, useState } from "react";
import { Wallet, Pencil, Check, X, Trash2 } from "lucide-react";
import ConfirmDialog from "@/components/ConfirmDialog";
import Toast, { type ToastData } from "@/components/Toast";
import { formatBs, formatDateTime } from "@/lib/format";

type FormaPago = "EFECTIVO" | "QR";

interface DestinoOpcion {
  id: string;
  nombre: string;
  grupo: "EXTERNO" | "INTERNO";
}

interface PagoAdmin {
  id: string;
  destinoId: string;
  destinoNombre: string;
  despachoNumero: number | null;
  fecha: string;
  monto: number;
  formaPago: FormaPago;
  recibidoPor: string;
  notas: string | null;
}

function hoyInputDate() {
  return new Date().toISOString().slice(0, 10);
}

export default function Pagos() {
  const [destinos, setDestinos] = useState<DestinoOpcion[]>([]);
  const [pagos, setPagos] = useState<PagoAdmin[]>([]);
  const [cargando, setCargando] = useState(true);
  const [filtroDestinoId, setFiltroDestinoId] = useState("");

  const [destinoId, setDestinoId] = useState("");
  const [fecha, setFecha] = useState(hoyInputDate());
  const [monto, setMonto] = useState("");
  const [formaPago, setFormaPago] = useState<FormaPago>("EFECTIVO");
  const [recibidoPor, setRecibidoPor] = useState("");
  const [enviando, setEnviando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<ToastData | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editFecha, setEditFecha] = useState("");
  const [editMonto, setEditMonto] = useState("");
  const [editForma, setEditForma] = useState<FormaPago>("EFECTIVO");
  const [editRecibidoPor, setEditRecibidoPor] = useState("");
  const [guardandoEdit, setGuardandoEdit] = useState(false);

  const [borrarId, setBorrarId] = useState<string | null>(null);
  const [borrando, setBorrando] = useState(false);

  function cargarPagos() {
    setCargando(true);
    const params = filtroDestinoId ? `?destinoId=${filtroDestinoId}` : "";
    fetch(`/api/admin/pagos${params}`)
      .then((r) => r.json())
      .then(setPagos)
      .finally(() => setCargando(false));
  }

  useEffect(() => {
    fetch("/api/admin/destinos")
      .then((r) => r.json())
      .then((data: DestinoOpcion[]) => {
        const externos = data.filter((d) => d.grupo === "EXTERNO");
        setDestinos(externos);
        if (externos.length > 0) setDestinoId(externos[0].id);
      });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    cargarPagos();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [filtroDestinoId]);

  async function crear(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const montoNum = Number(monto);
    if (!destinoId) {
      setError("Elige un destino");
      return;
    }
    if (!Number.isFinite(montoNum) || montoNum <= 0) {
      setError("El monto debe ser mayor a 0");
      return;
    }
    if (!recibidoPor.trim()) {
      setError("Escribe quién recibió el pago");
      return;
    }
    setEnviando(true);
    try {
      const res = await fetch("/api/admin/pagos", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          destinoId,
          fecha: new Date(`${fecha}T12:00:00`).toISOString(),
          monto: montoNum,
          formaPago,
          recibidoPor: recibidoPor.trim(),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo registrar el pago");
      }
      setMonto("");
      setRecibidoPor("");
      setToast({ message: "Pago registrado" });
      cargarPagos();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setEnviando(false);
    }
  }

  function startEdit(p: PagoAdmin) {
    setEditingId(p.id);
    setEditFecha(p.fecha.slice(0, 10));
    setEditMonto(String(p.monto));
    setEditForma(p.formaPago);
    setEditRecibidoPor(p.recibidoPor);
  }

  async function saveEdit() {
    if (!editingId) return;
    setGuardandoEdit(true);
    try {
      const res = await fetch(`/api/admin/pagos/${editingId}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          fecha: new Date(`${editFecha}T12:00:00`).toISOString(),
          monto: Number(editMonto),
          formaPago: editForma,
          recibidoPor: editRecibidoPor.trim(),
        }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || "No se pudo guardar");
      }
      setEditingId(null);
      cargarPagos();
    } catch (e) {
      setToast({ message: e instanceof Error ? e.message : "Error desconocido" });
    } finally {
      setGuardandoEdit(false);
    }
  }

  async function confirmarBorrado() {
    if (!borrarId) return;
    setBorrando(true);
    try {
      const res = await fetch(`/api/admin/pagos/${borrarId}`, { method: "DELETE" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setToast({ message: data.error || "No se pudo eliminar el pago" });
      } else {
        setToast({ message: "Pago eliminado" });
        cargarPagos();
      }
    } finally {
      setBorrando(false);
      setBorrarId(null);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-border-soft bg-white p-4">
        <h2 className="mb-3 flex items-center gap-2 font-bold text-brown-strong">
          <Wallet size={18} className="text-orange-700" />
          Registrar pago
        </h2>
        <form onSubmit={crear} className="flex flex-col gap-3">
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-sm font-bold text-brown-soft">Destino</label>
              <select
                value={destinoId}
                onChange={(e) => setDestinoId(e.target.value)}
                className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
              >
                {destinos.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nombre}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold text-brown-soft">Fecha</label>
              <input
                type="date"
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
                className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold text-brown-soft">Monto (Bs)</label>
              <input
                type="number"
                step="0.01"
                min="0"
                value={monto}
                onChange={(e) => setMonto(e.target.value)}
                placeholder="0.00"
                className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
              />
            </div>
            <div>
              <label className="mb-1 block text-sm font-bold text-brown-soft">Forma de pago</label>
              <select
                value={formaPago}
                onChange={(e) => setFormaPago(e.target.value as FormaPago)}
                className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
              >
                <option value="EFECTIVO">Efectivo</option>
                <option value="QR">QR</option>
              </select>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-sm font-bold text-brown-soft">Quién recibió</label>
            <input
              type="text"
              value={recibidoPor}
              onChange={(e) => setRecibidoPor(e.target.value)}
              placeholder="Nombre de quien recibió el pago"
              className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
            />
          </div>
          {error && <p className="text-sm font-bold text-danger-text">{error}</p>}
          <button
            type="submit"
            disabled={enviando || destinos.length === 0}
            className="gradient-btn flex h-[52px] items-center justify-center rounded-2xl text-base font-bold text-white shadow-btn active:scale-95 disabled:opacity-40"
          >
            {enviando ? "Guardando…" : "Registrar pago"}
          </button>
          {destinos.length === 0 && (
            <p className="text-xs font-semibold text-brown-soft">
              No hay destinos externos todavía (los internos no llevan pagos).
            </p>
          )}
        </form>
      </section>

      <section className="rounded-2xl border border-border-soft bg-white p-4">
        <div className="mb-3 flex items-center justify-between gap-3">
          <h2 className="font-bold text-brown-strong">Pagos registrados</h2>
          <select
            value={filtroDestinoId}
            onChange={(e) => setFiltroDestinoId(e.target.value)}
            className="h-10 rounded-xl border-2 border-border-soft bg-white px-2 text-sm font-semibold focus:border-orange-700 focus:outline-none"
          >
            <option value="">Todos los destinos</option>
            {destinos.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre}
              </option>
            ))}
          </select>
        </div>

        {cargando ? (
          <p className="text-sm font-semibold text-brown-soft">Cargando…</p>
        ) : pagos.length === 0 ? (
          <p className="py-6 text-center text-sm font-semibold text-brown-soft">Todavía no hay pagos registrados.</p>
        ) : (
          <div className="divide-y divide-peach-light">
            {pagos.map((p) => (
              <div key={p.id} className="py-3">
                {editingId === p.id ? (
                  <div className="flex flex-col gap-2">
                    <div className="grid grid-cols-2 gap-2">
                      <input
                        type="date"
                        value={editFecha}
                        onChange={(e) => setEditFecha(e.target.value)}
                        className="h-10 rounded-xl border border-border-soft px-2 text-sm"
                      />
                      <input
                        type="number"
                        step="0.01"
                        value={editMonto}
                        onChange={(e) => setEditMonto(e.target.value)}
                        className="h-10 rounded-xl border border-border-soft px-2 text-sm"
                      />
                      <select
                        value={editForma}
                        onChange={(e) => setEditForma(e.target.value as FormaPago)}
                        className="h-10 rounded-xl border border-border-soft px-2 text-sm"
                      >
                        <option value="EFECTIVO">Efectivo</option>
                        <option value="QR">QR</option>
                      </select>
                      <input
                        type="text"
                        value={editRecibidoPor}
                        onChange={(e) => setEditRecibidoPor(e.target.value)}
                        className="h-10 rounded-xl border border-border-soft px-2 text-sm"
                      />
                    </div>
                    <div className="flex gap-2">
                      <button
                        onClick={saveEdit}
                        disabled={guardandoEdit}
                        className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-orange-700 text-sm font-bold text-white active:scale-95"
                      >
                        <Check size={14} /> Guardar
                      </button>
                      <button
                        onClick={() => setEditingId(null)}
                        className="flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-peach-soft text-sm font-bold text-brown-strong active:scale-95"
                      >
                        <X size={14} /> Cancelar
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="flex items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="font-bold text-brown-strong">
                        {p.destinoNombre} · {formatBs(p.monto)}
                      </p>
                      <p className="text-xs font-semibold text-brown-soft">
                        {formatDateTime(p.fecha)} · {p.formaPago === "EFECTIVO" ? "Efectivo" : "QR"} · Recibió{" "}
                        {p.recibidoPor}
                        {p.despachoNumero && ` · Despacho #${p.despachoNumero}`}
                      </p>
                    </div>
                    <div className="flex shrink-0 items-center gap-2">
                      <button
                        onClick={() => startEdit(p)}
                        aria-label="Editar pago"
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-peach-soft text-orange-700 active:scale-90"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => setBorrarId(p.id)}
                        aria-label="Eliminar pago"
                        className="flex h-9 w-9 items-center justify-center rounded-xl bg-peach-light text-danger-text active:scale-90"
                      >
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      <ConfirmDialog
        open={borrarId !== null}
        icon={<Trash2 size={20} />}
        title="¿Eliminar este pago?"
        message="Esta acción no se puede deshacer."
        actions={[
          { label: borrando ? "Eliminando…" : "Sí, eliminar", variant: "danger", onClick: confirmarBorrado },
          { label: "Cancelar", variant: "secondary", onClick: () => setBorrarId(null) },
        ]}
      />

      <Toast toast={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

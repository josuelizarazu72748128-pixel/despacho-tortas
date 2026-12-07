"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronDown, ChevronUp, FileText, Pencil } from "lucide-react";
import { formatBs, formatDateTime } from "@/lib/format";
import { etiquetaDespacho } from "@/lib/numeracionDespacho";
import type { Destino, HistorialResponse, OrigenProducto, Persona } from "@/lib/types";
import { ORIGENES, ORIGEN_LABEL } from "@/lib/types";

export default function HistorialPage() {
  const router = useRouter();
  const [destinos, setDestinos] = useState<Destino[]>([]);
  const [despachadores, setDespachadores] = useState<Persona[]>([]);
  const [choferes, setChoferes] = useState<Persona[]>([]);
  const [placeFilter, setPlaceFilter] = useState("");
  const [despachadorFilter, setDespachadorFilter] = useState("");
  const [choferFilter, setChoferFilter] = useState("");
  const [origenFilter, setOrigenFilter] = useState<OrigenProducto | "">("");
  const [dateFilter, setDateFilter] = useState("");
  const [datos, setDatos] = useState<HistorialResponse | null>(null);
  const [cargando, setCargando] = useState(true);
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const [corrigiendoId, setCorrigiendoId] = useState<string | null>(null);
  const [motivo, setMotivo] = useState("");
  const [correctorId, setCorrectorId] = useState("");
  const [motivoError, setMotivoError] = useState<string | null>(null);
  const [procesando, setProcesando] = useState(false);

  useEffect(() => {
    fetch("/api/destinos")
      .then((r) => r.json())
      .then(setDestinos);
    fetch("/api/personas?rol=DESPACHADOR")
      .then((r) => r.json())
      .then((data: Persona[]) => {
        setDespachadores(data);
        if (data.length > 0) setCorrectorId(data[0].id);
      });
    fetch("/api/personas?rol=CHOFER")
      .then((r) => r.json())
      .then(setChoferes);
  }, []);

  const cargar = useCallback(() => {
    setCargando(true);
    const params = new URLSearchParams();
    if (dateFilter) params.set("fecha", dateFilter);
    if (placeFilter) params.set("destinoId", placeFilter);
    if (despachadorFilter) params.set("despachadorId", despachadorFilter);
    if (choferFilter) params.set("choferId", choferFilter);
    if (origenFilter) params.set("origen", origenFilter);
    fetch(`/api/despachos?${params.toString()}`)
      .then((r) => r.json())
      .then(setDatos)
      .finally(() => setCargando(false));
  }, [placeFilter, despachadorFilter, choferFilter, origenFilter, dateFilter]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const filtered = useMemo(() => {
    if (!datos) return [];
    return datos.despachos;
  }, [datos]);

  const grandTotal = filtered
    .filter((d) => d.estado === "GUARDADO")
    .reduce((sum, d) => sum + (d.total ?? 0), 0);

  const hayFiltros = placeFilter || despachadorFilter || choferFilter || origenFilter || dateFilter;

  function startCorregir(id: string) {
    setCorrigiendoId(id);
    setMotivo("");
    setMotivoError(null);
  }

  async function confirmarCorregir() {
    if (!corrigiendoId) return;
    if (!motivo.trim()) {
      setMotivoError("Escribe el motivo de la corrección");
      return;
    }
    if (!correctorId) {
      setMotivoError("Elige quién corrige");
      return;
    }
    setProcesando(true);
    try {
      const res = await fetch(`/api/despachos/${corrigiendoId}/anular`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ motivo: motivo.trim(), anuladoPorId: correctorId }),
      });
      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        setMotivoError(data.error || "No se pudo anular el despacho");
        return;
      }
      router.push(`/despacho?corregir=${corrigiendoId}&corrector=${correctorId}`);
    } finally {
      setProcesando(false);
    }
  }

  return (
    <div className="flex-1 space-y-5 px-4 py-5 sm:px-6">
      <section className="flex flex-col gap-3 rounded-[20px] bg-white p-4 shadow-card sm:flex-row sm:flex-wrap">
        <div className="flex-1">
          <label className="mb-1 block text-sm font-bold text-brown-soft">Lugar</label>
          <select
            value={placeFilter}
            onChange={(e) => setPlaceFilter(e.target.value)}
            className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
          >
            <option value="">Todos los lugares</option>
            {destinos.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label className="mb-1 block text-sm font-bold text-brown-soft">Despachador</label>
          <select
            value={despachadorFilter}
            onChange={(e) => setDespachadorFilter(e.target.value)}
            className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
          >
            <option value="">Todos</option>
            {despachadores.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label className="mb-1 block text-sm font-bold text-brown-soft">Chofer</label>
          <select
            value={choferFilter}
            onChange={(e) => setChoferFilter(e.target.value)}
            className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
          >
            <option value="">Todos</option>
            {choferes.map((p) => (
              <option key={p.id} value={p.id}>
                {p.nombre}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label className="mb-1 block text-sm font-bold text-brown-soft">Origen</label>
          <select
            value={origenFilter}
            onChange={(e) => setOrigenFilter(e.target.value as OrigenProducto | "")}
            className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
          >
            <option value="">Todos</option>
            {ORIGENES.map((o) => (
              <option key={o} value={o}>
                {ORIGEN_LABEL[o]}
              </option>
            ))}
          </select>
        </div>
        <div className="flex-1">
          <label className="mb-1 block text-sm font-bold text-brown-soft">Fecha</label>
          <input
            type="date"
            value={dateFilter}
            onChange={(e) => setDateFilter(e.target.value)}
            className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
          />
        </div>
        {hayFiltros && (
          <button
            type="button"
            onClick={() => {
              setPlaceFilter("");
              setDespachadorFilter("");
              setChoferFilter("");
              setOrigenFilter("");
              setDateFilter("");
            }}
            className="h-12 rounded-2xl bg-peach-soft px-4 font-bold text-brown-strong active:scale-95 sm:self-end"
          >
            Quitar filtros
          </button>
        )}
      </section>

      <div className="flex items-center justify-between px-1">
        <p className="font-bold text-brown-strong">
          {filtered.length} despacho{filtered.length === 1 ? "" : "s"}
        </p>
        <p className="font-heading font-extrabold text-terracotta-dark">Total: {formatBs(grandTotal)}</p>
      </div>

      {cargando && <p className="text-sm font-semibold text-brown-soft">Cargando…</p>}

      <div className="space-y-3">
        {filtered.map((h) => {
          const expanded = expandedId === h.id;
          const anulado = h.estado === "ANULADO";
          return (
            <div key={h.id} className="overflow-hidden rounded-[20px] bg-white shadow-card">
              <button
                type="button"
                onClick={() => setExpandedId(expanded ? null : h.id)}
                className="flex w-full items-center justify-between gap-3 p-4 text-left active:bg-cream-soft"
              >
                <div className="min-w-0 flex-1">
                  <p
                    className={`truncate font-heading font-bold text-brown-strong ${anulado ? "line-through opacity-60" : ""}`}
                  >
                    {etiquetaDespacho(h)} · {h.destinoNombre}
                    {anulado && <span className="ml-2 text-xs font-bold text-danger-text no-underline">ANULADO</span>}
                    {h.cargadoDespues && (
                      <span className="ml-2 text-xs font-bold text-orange-700 no-underline">CARGADO DESPUÉS</span>
                    )}
                  </p>
                  <p className={`text-sm font-semibold text-brown-soft ${anulado ? "line-through opacity-60" : ""}`}>
                    {formatDateTime(h.fechaHora)} · {h.unidades} unidad{h.unidades === 1 ? "" : "es"}
                  </p>
                  <p className={`text-xs font-semibold text-brown-soft ${anulado ? "line-through opacity-60" : ""}`}>
                    Despachó {h.despachador} ({formatDateTime(h.despachadoEn)}) · Chofer {h.chofer} (
                    {formatDateTime(h.choferConfirmadoEn)})
                  </p>
                  {h.corrigeANumero && (
                    <p className="text-xs font-bold text-orange-700">Corrige al despacho #{h.corrigeANumero}</p>
                  )}
                  {h.corregidoPorNumero && (
                    <p className="text-xs font-bold text-orange-700">Corregido en el despacho #{h.corregidoPorNumero}</p>
                  )}
                </div>
                <div className="flex shrink-0 items-center gap-2">
                  <span className="font-heading text-lg font-extrabold text-terracotta-dark">
                    {h.total !== null ? formatBs(h.total) : `${h.unidades} und.`}
                  </span>
                  {expanded ? (
                    <ChevronUp size={18} className="text-orange-700" />
                  ) : (
                    <ChevronDown size={18} className="text-orange-700" />
                  )}
                </div>
              </button>

              {expanded && (
                <div className="border-t border-border-soft p-4">
                  {anulado && (
                    <div className="mb-3 rounded-xl bg-peach-light p-3 text-sm">
                      <p className="font-bold text-danger-text">Motivo: {h.motivoAnulacion}</p>
                      <p className="font-semibold text-brown-soft">
                        Anuló {h.anuladoPor} · {h.anuladoEn ? formatDateTime(h.anuladoEn) : ""}
                      </p>
                    </div>
                  )}
                  <div className="flex gap-2">
                    <Link
                      href={`/despachos/${h.id}`}
                      className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-peach-soft text-sm font-bold text-brown-strong active:scale-95"
                    >
                      <FileText size={16} /> Ver nota
                    </Link>
                    {!anulado && !h.corregidoPorNumero && (
                      <button
                        type="button"
                        onClick={() => startCorregir(h.id)}
                        className="flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl bg-peach-light text-sm font-bold text-danger-text active:scale-95"
                      >
                        <Pencil size={16} /> Corregir
                      </button>
                    )}
                  </div>
                </div>
              )}
            </div>
          );
        })}

        {!cargando && filtered.length === 0 && (
          <p className="py-8 text-center text-sm font-semibold text-brown-soft">
            No hay despachos guardados para este filtro.
          </p>
        )}
      </div>

      {corrigiendoId && (
        <div className="fixed inset-0 z-[150] flex items-center justify-center bg-brown/40 px-4 animate-fade-in">
          <div className="w-full max-w-sm rounded-[20px] bg-white p-6 shadow-card-hover animate-pop-in">
            <h3 className="font-heading text-lg font-bold text-brown-strong">Corregir despacho</h3>
            <p className="mt-1.5 text-sm font-semibold text-brown-soft">
              Se anula el despacho original con el motivo que escribas, y se abre uno nuevo ya cargado para
              que cambies solo lo que estaba mal.
            </p>

            <label className="mt-4 mb-1 block text-sm font-bold text-brown-soft">Motivo</label>
            <input
              type="text"
              autoFocus
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Ej: cantidad equivocada"
              className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-4 text-base font-semibold focus:border-orange-700 focus:outline-none"
            />

            <label className="mt-3 mb-1 block text-sm font-bold text-brown-soft">Quién corrige</label>
            <select
              value={correctorId}
              onChange={(e) => setCorrectorId(e.target.value)}
              className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
            >
              {despachadores.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.nombre}
                </option>
              ))}
            </select>

            {motivoError && <p className="mt-2 text-sm font-bold text-danger-text">{motivoError}</p>}

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={confirmarCorregir}
                disabled={procesando}
                className="gradient-btn h-[52px] rounded-2xl text-base font-bold text-white shadow-btn active:scale-95 disabled:opacity-60"
              >
                {procesando ? "Procesando…" : "Anular y abrir corrección"}
              </button>
              <button
                type="button"
                onClick={() => setCorrigiendoId(null)}
                disabled={procesando}
                className="h-[52px] rounded-2xl bg-peach-soft text-base font-bold text-brown-strong active:scale-95"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

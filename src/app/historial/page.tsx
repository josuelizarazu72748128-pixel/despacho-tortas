"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ChevronDown, ChevronUp, Pencil, Search, SlidersHorizontal, X } from "lucide-react";
import { formatBs, formatHora } from "@/lib/format";
import { etiquetaDespacho } from "@/lib/numeracionDespacho";
import type { Destino, HistorialDespacho, HistorialResponse, Persona } from "@/lib/types";

// Clave de dia en hora local (asumida Bolivia, igual que el resto de la app -
// ver formatDateTime en lib/format.ts): "2026-11-7", no se usa para mostrar,
// solo para agrupar y comparar.
function claveDia(fecha: Date): string {
  return `${fecha.getFullYear()}-${fecha.getMonth()}-${fecha.getDate()}`;
}

function capitalizar(texto: string): string {
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

// "Hoy, viernes 11" / "Ayer, jueves 10" / "Miércoles 9 de diciembre" (B1 del
// rediseño del historial): los ultimos dos dias se destacan, el resto lleva
// el mes para no perderse entre despachos de meses distintos.
function tituloDia(fecha: Date): string {
  const hoy = new Date();
  const ayer = new Date();
  ayer.setDate(hoy.getDate() - 1);
  const diaSemana = fecha.toLocaleDateString("es-BO", { weekday: "long" });
  if (claveDia(fecha) === claveDia(hoy)) return `Hoy, ${diaSemana} ${fecha.getDate()}`;
  if (claveDia(fecha) === claveDia(ayer)) return `Ayer, ${diaSemana} ${fecha.getDate()}`;
  const mes = fecha.toLocaleDateString("es-BO", { month: "long" });
  return `${capitalizar(diaSemana)} ${fecha.getDate()} de ${mes}`;
}

/** "EDF-2612-007" -> "007"; sin codigo nuevo, cae al numero viejo ("#123"). */
function numeroCorto(h: HistorialDespacho): string {
  if (h.codigo) return h.codigo.split("-").pop() ?? h.codigo;
  return etiquetaDespacho(h);
}

function coincideBusqueda(h: HistorialDespacho, termino: string): boolean {
  const t = termino.trim().toLowerCase();
  if (!t) return true;
  if (h.codigo && h.codigo.toLowerCase().includes(t)) return true;
  if (String(h.numero).includes(t)) return true;
  return false;
}

interface GrupoDia {
  key: string;
  fecha: Date;
  despachos: HistorialDespacho[];
}

export default function HistorialPage() {
  const router = useRouter();
  const [destinos, setDestinos] = useState<Destino[]>([]);
  const [despachadores, setDespachadores] = useState<Persona[]>([]);
  const [choferes, setChoferes] = useState<Persona[]>([]);

  const [placeFilter, setPlaceFilter] = useState("");
  const [despachadorFilter, setDespachadorFilter] = useState("");
  const [choferFilter, setChoferFilter] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [filtrosOpen, setFiltrosOpen] = useState(false);

  const [busqueda, setBusqueda] = useState("");

  const [datos, setDatos] = useState<HistorialResponse | null>(null);
  const [cargando, setCargando] = useState(true);
  const [diasAbiertos, setDiasAbiertos] = useState<Record<string, boolean>>({});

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
    if (desde) params.set("desde", desde);
    if (hasta) params.set("hasta", hasta);
    if (placeFilter) params.set("destinoId", placeFilter);
    if (despachadorFilter) params.set("despachadorId", despachadorFilter);
    if (choferFilter) params.set("choferId", choferFilter);
    fetch(`/api/despachos?${params.toString()}`)
      .then((r) => r.json())
      .then(setDatos)
      .finally(() => setCargando(false));
  }, [placeFilter, despachadorFilter, choferFilter, desde, hasta]);

  useEffect(() => {
    cargar();
  }, [cargar]);

  const despachos = useMemo(() => datos?.despachos ?? [], [datos]);

  const filtrosActivos = [placeFilter, despachadorFilter, choferFilter, desde, hasta].filter(Boolean).length;

  const grandTotal = despachos
    .filter((d) => d.estado === "GUARDADO")
    .reduce((sum, d) => sum + (d.total ?? 0), 0);

  const terminoBusqueda = busqueda.trim();
  const resultadosBusqueda = useMemo(() => {
    if (!terminoBusqueda) return [];
    return despachos.filter((h) => coincideBusqueda(h, terminoBusqueda));
  }, [despachos, terminoBusqueda]);

  // Agrupado por dia (B1): el dia mas reciente arriba, y dentro de cada dia
  // el despacho mas reciente primero (ya viene asi del API, solo se segmenta).
  const grupos: GrupoDia[] = useMemo(() => {
    const mapa = new Map<string, GrupoDia>();
    for (const h of despachos) {
      const fecha = new Date(h.fechaHora);
      const key = claveDia(fecha);
      let grupo = mapa.get(key);
      if (!grupo) {
        grupo = { key, fecha, despachos: [] };
        mapa.set(key, grupo);
      }
      grupo.despachos.push(h);
    }
    return Array.from(mapa.values());
  }, [despachos]);

  // El dia mas reciente (el primero de la lista, que ya viene ordenada
  // descendente) se abre solo por defecto (B2); el resto queda colapsado -
  // asi nunca se renderizan los 194 despachos de una.
  function diaAbierto(key: string, esElPrimero: boolean): boolean {
    return key in diasAbiertos ? diasAbiertos[key] : esElPrimero;
  }
  function alternarDia(key: string, estaAbierto: boolean) {
    setDiasAbiertos((prev) => ({ ...prev, [key]: !estaAbierto }));
  }

  function quitarFiltros() {
    setPlaceFilter("");
    setDespachadorFilter("");
    setChoferFilter("");
    setDesde("");
    setHasta("");
  }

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
    <div className="flex-1 space-y-4 px-4 py-5 sm:px-6">
      <div className="flex gap-2">
        <div className="relative flex-1">
          <Search size={18} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-brown-soft" />
          <input
            type="text"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Buscar boleta: 007 o EDF-2612-007"
            className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white pl-11 pr-4 text-base font-semibold text-foreground focus:border-orange-700 focus:outline-none"
          />
        </div>
        <button
          type="button"
          onClick={() => setFiltrosOpen(true)}
          className="relative flex h-12 shrink-0 items-center gap-1.5 rounded-2xl bg-white px-4 text-sm font-bold text-brown-strong shadow-card active:scale-95"
        >
          <SlidersHorizontal size={16} />
          Filtrar
          {filtrosActivos > 0 && (
            <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-terracotta-dark px-1 text-xs font-extrabold text-white">
              {filtrosActivos}
            </span>
          )}
        </button>
      </div>

      <div className="flex items-center justify-between px-1">
        <p className="text-sm font-bold text-brown-strong">
          {terminoBusqueda
            ? `${resultadosBusqueda.length} resultado${resultadosBusqueda.length === 1 ? "" : "s"}`
            : `${despachos.length} despacho${despachos.length === 1 ? "" : "s"}`}
        </p>
        <p className="font-heading text-sm font-extrabold text-terracotta-dark">Total: {formatBs(grandTotal)}</p>
      </div>

      {cargando && <p className="text-sm font-semibold text-brown-soft">Cargando…</p>}

      {!cargando && terminoBusqueda && (
        <div className="space-y-3">
          {resultadosBusqueda.map((h) => (
            <DespachoCard key={h.id} h={h} onCorregir={startCorregir} />
          ))}
          {resultadosBusqueda.length === 0 && (
            <p className="py-8 text-center text-sm font-semibold text-brown-soft">
              No encontramos ningún despacho con &quot;{terminoBusqueda}&quot;.
            </p>
          )}
        </div>
      )}

      {!cargando && !terminoBusqueda && (
        <div className="space-y-3">
          {grupos.map((g, i) => {
            const abierto = diaAbierto(g.key, i === 0);
            return (
              <section key={g.key} className="overflow-hidden rounded-[20px] bg-white shadow-card">
                <button
                  type="button"
                  onClick={() => alternarDia(g.key, abierto)}
                  className="flex w-full items-center justify-between gap-3 p-4 text-left active:bg-cream-soft"
                >
                  <span className="font-heading font-bold text-brown-strong">
                    {tituloDia(g.fecha)} · {g.despachos.length} despacho{g.despachos.length === 1 ? "" : "s"}
                  </span>
                  {abierto ? (
                    <ChevronUp size={18} className="shrink-0 text-orange-700" />
                  ) : (
                    <ChevronDown size={18} className="shrink-0 text-orange-700" />
                  )}
                </button>
                {abierto && (
                  <div className="space-y-3 border-t border-border-soft bg-cream-soft p-3">
                    {g.despachos.map((h) => (
                      <DespachoCard key={h.id} h={h} onCorregir={startCorregir} />
                    ))}
                  </div>
                )}
              </section>
            );
          })}

          {grupos.length === 0 && (
            <p className="py-8 text-center text-sm font-semibold text-brown-soft">
              No hay despachos guardados para este filtro.
            </p>
          )}
        </div>
      )}

      {filtrosOpen && (
        <div
          className="fixed inset-0 z-[150] flex items-end justify-center bg-brown/40 sm:items-center sm:px-4 animate-fade-in"
          onClick={() => setFiltrosOpen(false)}
        >
          <div
            className="w-full max-w-sm rounded-t-[24px] bg-white p-6 shadow-card-hover animate-pop-in sm:rounded-[20px]"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between">
              <h3 className="font-heading text-lg font-bold text-brown-strong">Filtrar</h3>
              <button
                type="button"
                onClick={() => setFiltrosOpen(false)}
                className="flex h-9 w-9 items-center justify-center rounded-full bg-peach-soft text-brown-strong active:scale-90"
              >
                <X size={18} />
              </button>
            </div>

            <label className="mt-4 mb-1 block text-sm font-bold text-brown-soft">Lugar</label>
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

            <label className="mt-3 mb-1 block text-sm font-bold text-brown-soft">Despachador</label>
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

            <label className="mt-3 mb-1 block text-sm font-bold text-brown-soft">Chofer</label>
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

            <label className="mt-3 mb-1 block text-sm font-bold text-brown-soft">Rango de fechas</label>
            <div className="flex gap-2">
              <input
                type="date"
                value={desde}
                onChange={(e) => setDesde(e.target.value)}
                className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-sm font-semibold focus:border-orange-700 focus:outline-none"
              />
              <input
                type="date"
                value={hasta}
                onChange={(e) => setHasta(e.target.value)}
                className="h-12 w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-sm font-semibold focus:border-orange-700 focus:outline-none"
              />
            </div>

            <div className="mt-5 flex flex-col gap-2">
              <button
                type="button"
                onClick={() => setFiltrosOpen(false)}
                className="gradient-btn h-[52px] rounded-2xl text-base font-bold text-white shadow-btn active:scale-95"
              >
                Ver resultados
              </button>
              {filtrosActivos > 0 && (
                <button
                  type="button"
                  onClick={quitarFiltros}
                  className="h-[52px] rounded-2xl bg-peach-soft text-base font-bold text-brown-strong active:scale-95"
                >
                  Quitar filtros
                </button>
              )}
            </div>
          </div>
        </div>
      )}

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

// Tarjeta compacta de un despacho (B3): sin repetir la fecha (ya esta en el
// titulo del grupo del dia), con el numero corto grande y el codigo completo
// chico al lado, hora + despachador -> chofer en una sola linea, y
// unidades/Bs a la derecha. Tocarla abre el detalle completo; el lapiz de
// "Corregir" es un boton aparte para no competir con ese toque principal.
function DespachoCard({ h, onCorregir }: { h: HistorialDespacho; onCorregir: (id: string) => void }) {
  const anulado = h.estado === "ANULADO";
  const puedeCorregir = !anulado && !h.corregidoPorNumero;
  const textoTachado = anulado ? "line-through" : "";

  return (
    <Link
      href={`/despachos/${h.id}`}
      className={`block rounded-[20px] bg-white p-4 shadow-card transition-colors active:bg-cream-soft ${
        anulado ? "opacity-60" : ""
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-baseline gap-x-2">
            <span className={`font-heading font-bold text-brown-strong ${textoTachado}`}>
              {h.destinoNombre} · N.º {numeroCorto(h)}
            </span>
            {h.codigo && (
              <span className={`text-xs font-semibold text-brown-soft ${textoTachado}`}>{h.codigo}</span>
            )}
          </div>
          <p className={`mt-0.5 truncate text-sm font-semibold text-brown-soft ${textoTachado}`}>
            {formatHora(h.fechaHora)} · {h.despachador} → {h.chofer}
          </p>

          <div className="mt-1 flex flex-wrap items-center gap-2">
            {anulado && (
              <span className="text-xs font-extrabold text-danger-text">ANULADO</span>
            )}
            {h.cargadoDespues && (
              <span className="text-xs font-extrabold text-orange-700">CARGADO DESPUÉS</span>
            )}
            {h.corrigeANumero && (
              <span className="text-xs font-bold text-orange-700">Corrige al #{h.corrigeANumero}</span>
            )}
            {h.corregidoPorNumero && (
              <span className="text-xs font-bold text-orange-700">Corregido en #{h.corregidoPorNumero}</span>
            )}
          </div>
          {anulado && h.motivoAnulacion && (
            <p className="mt-1 text-xs font-semibold text-danger-text">Motivo: {h.motivoAnulacion}</p>
          )}
        </div>

        <div className="flex shrink-0 flex-col items-end gap-2">
          <div className="text-right leading-tight">
            <span className="block font-heading text-2xl font-extrabold text-terracotta-dark">{h.unidades}</span>
            {h.total !== null && (
              <span className="block text-xs font-semibold text-brown-soft">{formatBs(h.total)}</span>
            )}
          </div>
          {puedeCorregir && (
            <button
              type="button"
              aria-label="Corregir despacho"
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onCorregir(h.id);
              }}
              className="flex h-9 w-9 items-center justify-center rounded-full bg-peach-light text-danger-text active:scale-90"
            >
              <Pencil size={15} />
            </button>
          )}
        </div>
      </div>
    </Link>
  );
}

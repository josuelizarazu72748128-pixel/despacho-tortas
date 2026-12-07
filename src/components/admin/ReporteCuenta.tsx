"use client";

import { useEffect, useState } from "react";
import { FileBarChart, FileDown } from "lucide-react";
import { formatBs, formatDate, formatDateTime } from "@/lib/format";
import { etiquetaDespacho } from "@/lib/numeracionDespacho";
import EstadoCuentaPdf, { type EstadoCuentaReporte } from "@/components/print/EstadoCuentaPdf";

interface DestinoOpcion {
  id: string;
  nombre: string;
  grupo: "EXTERNO" | "INTERNO";
}

function aYmd(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function rangoHoy() {
  const hoy = aYmd(new Date());
  return { desde: hoy, hasta: hoy };
}

function rangoEstaSemana() {
  const hoy = new Date();
  const diaSemana = (hoy.getDay() + 6) % 7; // 0 = lunes
  const lunes = new Date(hoy);
  lunes.setDate(hoy.getDate() - diaSemana);
  return { desde: aYmd(lunes), hasta: aYmd(hoy) };
}

function rangoEsteMes() {
  const hoy = new Date();
  const primero = new Date(hoy.getFullYear(), hoy.getMonth(), 1);
  return { desde: aYmd(primero), hasta: aYmd(hoy) };
}

function rangoMesPasado() {
  const hoy = new Date();
  const primeroMesPasado = new Date(hoy.getFullYear(), hoy.getMonth() - 1, 1);
  const ultimoMesPasado = new Date(hoy.getFullYear(), hoy.getMonth(), 0);
  return { desde: aYmd(primeroMesPasado), hasta: aYmd(ultimoMesPasado) };
}

const BOTONES_RAPIDOS = [
  { label: "Hoy", calcular: rangoHoy },
  { label: "Esta semana", calcular: rangoEstaSemana },
  { label: "Este mes", calcular: rangoEsteMes },
  { label: "Mes pasado", calcular: rangoMesPasado },
];

export default function ReporteCuenta() {
  const [destinos, setDestinos] = useState<DestinoOpcion[]>([]);
  const [destinoId, setDestinoId] = useState("");
  const [desde, setDesde] = useState(rangoEsteMes().desde);
  const [hasta, setHasta] = useState(rangoEsteMes().hasta);
  const [reporte, setReporte] = useState<EstadoCuentaReporte | null>(null);
  const [cargando, setCargando] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch("/api/admin/destinos")
      .then((r) => r.json())
      .then((data: DestinoOpcion[]) => {
        setDestinos(data);
        if (data.length > 0) setDestinoId(data[0].id);
      });
  }, []);

  async function generar() {
    if (!destinoId || !desde || !hasta) return;
    setCargando(true);
    setError(null);
    setReporte(null);
    try {
      const res = await fetch(
        `/api/admin/reportes/cuenta?destinoId=${destinoId}&desde=${desde}&hasta=${hasta}`
      );
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "No se pudo generar el reporte");
        return;
      }
      setReporte(data);
    } finally {
      setCargando(false);
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="rounded-2xl border border-border-soft bg-white p-4">
        <h2 className="mb-3 flex items-center gap-2 font-bold text-brown-strong">
          <FileBarChart size={18} className="text-orange-700" />
          Cuentas
        </h2>
        <p className="mb-3 text-xs font-semibold text-brown-soft">
          Elige un destino y un período para ver todo lo que se le despachó: cantidad, precio y subtotal
          por producto, el saldo pendiente y el detalle día por día. Los despachos anulados no cuentan.
        </p>

        <div className="mb-3">
          <label className="mb-1 block text-sm font-bold text-brown-soft">Destino</label>
          <select
            value={destinoId}
            onChange={(e) => setDestinoId(e.target.value)}
            className="h-[52px] w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
          >
            {destinos.map((d) => (
              <option key={d.id} value={d.id}>
                {d.nombre}
              </option>
            ))}
          </select>
        </div>

        <div className="mb-3 flex flex-wrap gap-2">
          {BOTONES_RAPIDOS.map((b) => (
            <button
              key={b.label}
              type="button"
              onClick={() => {
                const r = b.calcular();
                setDesde(r.desde);
                setHasta(r.hasta);
              }}
              className="rounded-full bg-peach-soft px-4 py-2 text-sm font-bold text-brown-strong active:scale-95"
            >
              {b.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
            <label className="mb-1 block text-sm font-bold text-brown-soft">Desde</label>
            <input
              type="date"
              value={desde}
              max={hasta}
              onChange={(e) => setDesde(e.target.value)}
              className="h-[52px] w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
            />
          </div>
          <div className="flex-1">
            <label className="mb-1 block text-sm font-bold text-brown-soft">Hasta</label>
            <input
              type="date"
              value={hasta}
              min={desde}
              onChange={(e) => setHasta(e.target.value)}
              className="h-[52px] w-full rounded-2xl border-2 border-border-soft bg-white px-3 text-base font-semibold focus:border-orange-700 focus:outline-none"
            />
          </div>
        </div>

        {error && <p className="mt-2 text-sm font-bold text-danger-text">{error}</p>}
        <button
          type="button"
          onClick={generar}
          disabled={!destinoId || cargando}
          className="gradient-btn mt-3 flex h-[52px] w-full items-center justify-center rounded-2xl text-base font-bold text-white shadow-btn active:scale-95 disabled:opacity-40"
        >
          {cargando ? "Generando…" : "Generar reporte"}
        </button>
      </section>

      {reporte && (
        <div id="zona-impresion">
          <section className="rounded-2xl border border-border-soft bg-white p-4 print:hidden">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
              <h3 className="font-bold text-brown-strong">
                {reporte.destino.nombre} · {formatDate(reporte.periodo.desde)} al{" "}
                {formatDate(reporte.periodo.hasta)}
              </h3>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="flex h-10 items-center gap-1.5 rounded-xl bg-peach-soft px-3 text-sm font-bold text-brown-strong active:scale-95"
                >
                  <FileDown size={16} /> Descargar PDF
                </button>
              </div>
            </div>

            {reporte.destino.grupo === "EXTERNO" && (
              <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="rounded-2xl bg-peach-soft px-4 py-3">
                  <p className="text-xs font-extrabold uppercase text-brown-soft">Total despachado</p>
                  <p className="font-heading text-lg font-extrabold text-terracotta-dark">
                    {formatBs(reporte.totalDespachado)}
                  </p>
                </div>
                <div className="rounded-2xl bg-peach-soft px-4 py-3">
                  <p className="text-xs font-extrabold uppercase text-brown-soft">Total pagado</p>
                  <p className="font-heading text-lg font-extrabold text-terracotta-dark">
                    {formatBs(reporte.totalPagado)}
                  </p>
                </div>
                <div className="rounded-2xl bg-success-bg px-4 py-3">
                  <p className="text-xs font-extrabold uppercase text-success-text">Saldo hasta hoy</p>
                  <p className="font-heading text-lg font-extrabold text-success-text">
                    {formatBs(reporte.saldo)}
                  </p>
                </div>
              </div>
            )}

            {reporte.productos.length === 0 ? (
              <p className="py-6 text-center text-sm font-semibold text-brown-soft">
                No hay despachos guardados para este destino en ese período.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead>
                    <tr className="text-left text-xs font-extrabold uppercase text-brown-soft">
                      <th className="py-1.5">Producto</th>
                      <th className="py-1.5 text-right">Cantidad</th>
                      <th className="py-1.5 text-right">Precio</th>
                      <th className="py-1.5 text-right">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {reporte.tiers.map((tier) => (
                      <TierFilasAdmin
                        key={tier.tier}
                        tier={tier}
                        productos={reporte.productos.filter((p) => p.tier === tier.tier)}
                      />
                    ))}
                    {reporte.productos
                      .filter((p) => p.tier === null)
                      .map((p) => (
                        <tr key={p.productoId} className="border-t border-border-soft">
                          <td className="py-1.5 font-semibold text-brown-strong">
                            {p.categoriaNombre} — {p.nombre}
                          </td>
                          <td className="py-1.5 text-right font-bold text-brown-strong">{p.cantidad}</td>
                          <td className="py-1.5 text-right text-brown-soft">
                            {p.precio !== null ? formatBs(p.precio) : "—"}
                          </td>
                          <td className="py-1.5 text-right font-bold text-terracotta">
                            {p.subtotal !== null ? formatBs(p.subtotal) : "—"}
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </table>
                <div className="mt-3 flex items-center justify-between rounded-2xl bg-peach-soft px-4 py-3">
                  <span className="font-heading text-sm font-bold text-terracotta-dark">
                    Total ({reporte.unidadesTotal} unidades)
                  </span>
                  <span className="font-heading text-xl font-extrabold text-terracotta-dark">
                    {reporte.destino.grupo === "EXTERNO" ? formatBs(reporte.totalDespachado) : reporte.unidadesTotal}
                  </span>
                </div>

                <h4 className="mt-5 mb-2 font-bold text-brown-strong">
                  Detalle por día ({reporte.detalleDiario.length})
                </h4>
                <div className="space-y-2">
                  {reporte.detalleDiario.map((d) => (
                    <div key={d.id} className="rounded-xl border border-border-soft p-3 text-sm">
                      <div className="flex items-center justify-between gap-3">
                        <span className="font-bold text-brown-strong">
                          {etiquetaDespacho(d)} · {formatDateTime(d.fechaHora)}
                          {d.cargadoDespues && <span className="ml-1 text-xs text-danger-text">(cargado después)</span>}
                        </span>
                        <span className="font-bold text-terracotta">
                          {d.total !== null ? formatBs(d.total) : `${d.unidades} und.`}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-brown-soft">
                        {d.items.map((it) => `${it.cantidad} x ${it.nombre}`).join(", ")}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {reporte.destino.grupo === "EXTERNO" && reporte.pagos.length > 0 && (
              <>
                <h4 className="mt-5 mb-2 font-bold text-brown-strong">Pagos recibidos ({reporte.pagos.length})</h4>
                <div className="space-y-2">
                  {reporte.pagos.map((p) => (
                    <div
                      key={p.id}
                      className="flex items-center justify-between gap-3 rounded-xl border border-border-soft p-3 text-sm"
                    >
                      <span className="text-brown-soft">
                        {formatDateTime(p.fecha)} · {p.formaPago === "EFECTIVO" ? "Efectivo" : "QR"} · Recibió{" "}
                        {p.recibidoPor}
                      </span>
                      <span className="font-bold text-success-text">{formatBs(p.monto)}</span>
                    </div>
                  ))}
                </div>
              </>
            )}
          </section>

          <EstadoCuentaPdf reporte={reporte} />
        </div>
      )}
    </div>
  );
}

function TierFilasAdmin({
  tier,
  productos,
}: {
  tier: EstadoCuentaReporte["tiers"][number];
  productos: EstadoCuentaReporte["productos"];
}) {
  return (
    <>
      {productos.map((p) => (
        <tr key={p.productoId} className="border-t border-border-soft">
          <td className="py-1.5 font-semibold text-brown-strong">{p.nombre}</td>
          <td className="py-1.5 text-right font-bold text-brown-strong">{p.cantidad}</td>
          <td className="py-1.5 text-right text-brown-soft">{p.precio !== null ? formatBs(p.precio) : "—"}</td>
          <td className="py-1.5 text-right font-bold text-terracotta">
            {p.subtotal !== null ? formatBs(p.subtotal) : "—"}
          </td>
        </tr>
      ))}
      <tr className="border-t-2 border-brown-strong">
        <td className="py-1.5 font-extrabold text-brown-strong">Total {tier.label.toLowerCase()}</td>
        <td className="py-1.5 text-right font-extrabold text-brown-strong">{tier.unidades}</td>
        <td />
        <td className="py-1.5 text-right font-extrabold text-terracotta">{formatBs(tier.subtotal)}</td>
      </tr>
    </>
  );
}

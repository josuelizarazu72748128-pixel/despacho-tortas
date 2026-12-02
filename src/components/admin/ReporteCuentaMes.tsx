"use client";

import { useEffect, useState } from "react";
import { Printer, FileBarChart } from "lucide-react";
import { formatBs } from "@/lib/format";
import CuentaMesTicket from "@/components/print/CuentaMesTicket";

interface DestinoOpcion {
  id: string;
  nombre: string;
}

interface ProductoReporte {
  productoId: string;
  nombre: string;
  categoriaNombre: string;
  cantidad: number;
  precio: number | null;
  subtotal: number | null;
}

interface CuentaMesReporte {
  destino: { id: string; nombre: string };
  mes: string;
  productos: ProductoReporte[];
  unidadesTotal: number;
  total: number;
}

function mesActual() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
}

export default function ReporteCuentaMes() {
  const [destinos, setDestinos] = useState<DestinoOpcion[]>([]);
  const [destinoId, setDestinoId] = useState("");
  const [mes, setMes] = useState(mesActual());
  const [reporte, setReporte] = useState<CuentaMesReporte | null>(null);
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
    if (!destinoId || !mes) return;
    setCargando(true);
    setError(null);
    setReporte(null);
    try {
      const res = await fetch(`/api/admin/reportes/cuenta-mes?destinoId=${destinoId}&mes=${mes}`);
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
          Cuenta del mes
        </h2>
        <p className="mb-3 text-xs font-semibold text-brown-soft">
          Elige un destino y un mes para ver todo lo que se le despachó en ese período: cantidad,
          precio y subtotal por producto, y el total a cobrar. Los despachos anulados no cuentan.
        </p>
        <div className="flex flex-col gap-3 sm:flex-row">
          <div className="flex-1">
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
          <div className="flex-1">
            <label className="mb-1 block text-sm font-bold text-brown-soft">Mes</label>
            <input
              type="month"
              value={mes}
              onChange={(e) => setMes(e.target.value)}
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
            <div className="mb-3 flex items-center justify-between gap-3">
              <h3 className="font-bold text-brown-strong">
                {reporte.destino.nombre} · {reporte.mes}
              </h3>
              <button
                type="button"
                onClick={() => window.print()}
                className="flex h-10 items-center gap-1.5 rounded-xl bg-peach-soft px-3 text-sm font-bold text-brown-strong active:scale-95"
              >
                <Printer size={16} /> Imprimir
              </button>
            </div>

            {reporte.productos.length === 0 ? (
              <p className="py-6 text-center text-sm font-semibold text-brown-soft">
                No hay despachos guardados para este destino en ese mes.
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
                    {reporte.productos.map((p) => (
                      <tr key={p.productoId} className="border-t border-border-soft">
                        <td className="py-1.5 font-semibold text-brown-strong">{p.nombre}</td>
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
                    {formatBs(reporte.total)}
                  </span>
                </div>
              </div>
            )}
          </section>

          {reporte.productos.length > 0 && <CuentaMesTicket reporte={reporte} />}
        </div>
      )}
    </div>
  );
}

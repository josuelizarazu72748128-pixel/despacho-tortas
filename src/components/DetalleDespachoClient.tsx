"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Printer, MessageCircle, ArrowLeft } from "lucide-react";
import { formatBs, formatDateTime } from "@/lib/format";
import { buildWhatsAppShareUrl } from "@/lib/dispatchText";
import { agruparPorOrigen } from "@/lib/agruparOrigen";
import BoletaTicket from "@/components/print/BoletaTicket";
import type { DespachoDetalle } from "@/lib/types";

export default function DetalleDespachoClient({ id }: { id: string }) {
  const [despacho, setDespacho] = useState<DespachoDetalle | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    fetch(`/api/despachos/${id}`)
      .then(async (r) => {
        if (!r.ok) throw new Error("Despacho no encontrado");
        return r.json();
      })
      .then(setDespacho)
      .catch((e) => setError(e.message))
      .finally(() => setCargando(false));
  }, [id]);

  if (cargando) {
    return <div className="flex-1 px-4 py-6 text-sm font-semibold text-brown-soft">Cargando…</div>;
  }

  if (error || !despacho) {
    return (
      <div className="flex-1 px-4 py-6">
        <p className="font-bold text-danger-text">{error ?? "Despacho no encontrado"}</p>
        <Link href="/" className="mt-4 inline-block font-bold text-orange-700">
          Volver al inicio
        </Link>
      </div>
    );
  }

  const unidades = despacho.items.reduce((acc, it) => acc + it.cantidad, 0);
  const grupos = agruparPorOrigen(despacho.items);
  const mostrarPrecios = despacho.destino.imprimirPrecios;

  return (
    <div className="flex-1 px-4 py-6 sm:px-6 print:p-0">
      <div className="mx-auto flex w-full max-w-md items-center justify-between print:hidden">
        <Link href="/" className="flex items-center gap-1 font-bold text-orange-700">
          <ArrowLeft size={18} /> Inicio
        </Link>
        {despacho.estado === "ANULADO" && (
          <span className="rounded-full bg-peach-light px-3 py-1 text-sm font-bold text-danger-text">
            ANULADO
          </span>
        )}
      </div>

      <div id="zona-impresion">
      <div
        id="nota-despacho"
        className="mx-auto mt-4 w-full max-w-md rounded-[20px] bg-white p-6 shadow-card-hover print:hidden"
      >
        <div className="flex items-center gap-3 border-b border-dashed border-border-soft pb-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-peach-soft">
            <Image
              src="/logo.png"
              alt="Gema Pastelería"
              width={28}
              height={28}
              className="h-7 w-7 object-contain"
            />
          </div>
          <div>
            <p className="font-heading text-lg font-bold text-brown-strong">Gema Pastelería</p>
            <p className="text-xs font-bold text-brown-soft">Nota de despacho #{despacho.numero}</p>
          </div>
        </div>

        {despacho.estado === "ANULADO" && (
          <div className="mt-3 rounded-xl bg-peach-light p-3 text-center text-sm">
            <p className="font-extrabold text-danger-text">** ANULADO **</p>
            {despacho.motivoAnulacion && (
              <p className="mt-1 font-bold text-danger-text">Motivo: {despacho.motivoAnulacion}</p>
            )}
            {despacho.anuladoPor && (
              <p className="font-semibold text-brown-soft">
                Anuló {despacho.anuladoPor}
                {despacho.anuladoEn ? ` · ${formatDateTime(despacho.anuladoEn)}` : ""}
              </p>
            )}
          </div>
        )}
        {despacho.corrigeANumero && (
          <p className="mt-2 text-center text-xs font-bold text-orange-700">
            Corrige al despacho #{despacho.corrigeANumero}
          </p>
        )}
        {despacho.corregidoPorNumero && (
          <p className="mt-2 text-center text-xs font-bold text-orange-700">
            Corregido en el despacho #{despacho.corregidoPorNumero}
          </p>
        )}

        <dl className="mt-4 space-y-1.5 text-sm">
          <div className="flex justify-between gap-3">
            <dt className="font-bold text-brown-soft">Lugar</dt>
            <dd className="text-right font-extrabold text-brown-strong">{despacho.destino.nombre}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="font-bold text-brown-soft">Despachador</dt>
            <dd className="text-right font-extrabold text-brown-strong">
              {despacho.despachador} · {formatDateTime(despacho.despachadoEn)}
            </dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt className="font-bold text-brown-soft">Chofer</dt>
            <dd className="text-right font-extrabold text-brown-strong">
              {despacho.chofer} · {formatDateTime(despacho.choferConfirmadoEn)}
            </dd>
          </div>
        </dl>

        <div className="mt-4 space-y-3 border-t border-dashed border-border-soft pt-3">
          {grupos.map((grupo) => (
            <div key={grupo.origen}>
              {grupos.length > 1 && (
                <p className="mb-1 text-xs font-extrabold uppercase tracking-wide text-orange-700">
                  {grupo.label}
                </p>
              )}
              <div className="space-y-1.5">
                {grupo.items.map((it) => (
                  <div key={it.id} className="flex items-center justify-between gap-3 text-sm">
                    <span className="min-w-0 flex-1 text-brown">
                      {it.cantidad} × {it.nombre}
                    </span>
                    {mostrarPrecios && (
                      <span className="shrink-0 font-bold text-terracotta">{formatBs(it.subtotal)}</span>
                    )}
                  </div>
                ))}
              </div>
              {grupos.length > 1 && mostrarPrecios && (
                <div className="mt-1 flex justify-between gap-3 text-xs font-bold text-brown-soft">
                  <span>Subtotal {grupo.label}</span>
                  <span>{grupo.subtotal !== null ? formatBs(grupo.subtotal) : "—"}</span>
                </div>
              )}
            </div>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between rounded-2xl bg-peach-soft px-4 py-3">
          <span className="font-heading text-sm font-bold text-terracotta-dark">
            {mostrarPrecios && despacho.total !== null ? "Total" : "Total de unidades"}
          </span>
          <span className="font-heading text-xl font-extrabold text-terracotta-dark">
            {mostrarPrecios && despacho.total !== null ? formatBs(despacho.total) : unidades}
          </span>
        </div>
      </div>

      <BoletaTicket despacho={despacho} />
      </div>

      <div className="mx-auto mt-5 flex w-full max-w-md flex-col gap-2 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="flex h-[52px] items-center justify-center gap-2 rounded-2xl bg-peach-soft text-base font-bold text-brown-strong active:scale-95"
        >
          <Printer size={18} />
          Imprimir / Descargar PDF
        </button>
        <a
          href={buildWhatsAppShareUrl(despacho)}
          target="_blank"
          rel="noopener noreferrer"
          className="flex h-[52px] items-center justify-center gap-2 rounded-2xl bg-success-bg text-base font-bold text-success-text active:scale-95"
        >
          <MessageCircle size={18} />
          Compartir por WhatsApp
        </a>
        <Link
          href="/despacho"
          className="gradient-btn flex h-[52px] items-center justify-center rounded-2xl text-base font-bold text-white shadow-btn active:scale-95"
        >
          Nuevo despacho
        </Link>
      </div>
    </div>
  );
}

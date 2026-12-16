"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { Printer, MessageCircle, ArrowLeft, Wallet } from "lucide-react";
import { formatBs, formatDateTime } from "@/lib/format";
import { buildWhatsAppShareUrl } from "@/lib/dispatchText";
import { agruparBoleta } from "@/lib/agruparBoleta";
import { etiquetaDespacho } from "@/lib/numeracionDespacho";
import { prepararImpresionTicket } from "@/lib/prepararImpresionTicket";
import BoletaTicket from "@/components/print/BoletaTicket";
import ConfirmDialog from "@/components/ConfirmDialog";
import type { DespachoDetalle, FormaPago } from "@/lib/types";

const FORMA_PAGO_LABEL: Record<FormaPago, string> = { EFECTIVO: "Efectivo", QR: "QR" };

export default function DetalleDespachoClient({ id }: { id: string }) {
  const [despacho, setDespacho] = useState<DespachoDetalle | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [mostrarPagoDialog, setMostrarPagoDialog] = useState(false);
  const [registrandoPago, setRegistrandoPago] = useState(false);
  const [errorPago, setErrorPago] = useState<string | null>(null);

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

  // Respaldo para cuando se imprime con Ctrl+P en vez del boton (el boton ya
  // llama a prepararImpresionTicket() antes de window.print()).
  useEffect(() => {
    window.addEventListener("beforeprint", prepararImpresionTicket);
    return () => {
      window.removeEventListener("beforeprint", prepararImpresionTicket);
      // Sin esto, el @page de esta boleta (80mm) se queda pisando la
      // siguiente pagina que se imprima en la sesion (ej. el estado de
      // cuenta en hoja carta).
      document.getElementById("page-size")?.remove();
    };
  }, []);

  async function registrarPagoAlMomento(formaPago: FormaPago) {
    setMostrarPagoDialog(false);
    setRegistrandoPago(true);
    setErrorPago(null);
    try {
      const res = await fetch(`/api/despachos/${id}/pagar`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ formaPago }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "No se pudo registrar el pago");
      setDespacho((prev) => (prev ? { ...prev, pago: data } : prev));
    } catch (e) {
      setErrorPago(e instanceof Error ? e.message : "Error desconocido");
    } finally {
      setRegistrandoPago(false);
    }
  }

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

  const { seccionesTorta, lineasResto, totalUnidades } = agruparBoleta(despacho.items);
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
            <p className="text-xs font-bold text-brown-soft">Nota de despacho {etiquetaDespacho(despacho)}</p>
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
        {despacho.cargadoDespues && (
          <p className="mt-2 rounded-xl bg-peach-light px-3 py-2 text-center text-xs font-bold text-danger-text">
            Cargado después — registrado el {formatDateTime(despacho.registradoEn)}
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

        <div className="mt-4 space-y-2 border-t border-dashed border-border-soft pt-3">
          {seccionesTorta.map((seccion) => (
            <div key={seccion.key}>
              <div className="flex items-baseline justify-between gap-3 text-xs font-extrabold uppercase tracking-wide text-orange-700">
                <span>{seccion.label}</span>
                <span className="whitespace-nowrap">
                  {seccion.unidades} T. {seccion.abrev}
                  {mostrarPrecios && ` ${seccion.subtotal !== null ? formatBs(seccion.subtotal) : "—"}`}
                </span>
              </div>
              <div>
                {seccion.lineas.map((linea) => (
                  <p key={linea.id} className="text-sm font-bold text-brown">
                    {linea.cantidad} x {linea.nombre}
                  </p>
                ))}
              </div>
            </div>
          ))}
          {lineasResto.map((linea) => (
            <p key={linea.id} className="text-sm font-bold text-brown">
              {linea.cantidad} x {linea.nombre}
            </p>
          ))}
          {despacho.extraMonto !== null && (
            <div className="flex items-center justify-between gap-3 text-sm font-bold text-brown">
              <span className="min-w-0 truncate">Extra: {despacho.extraNota}</span>
              <span>{formatBs(despacho.extraMonto)}</span>
            </div>
          )}
          {despacho.porcionesMonto !== null && (
            <div className="flex items-center justify-between gap-3 text-sm font-bold text-brown">
              <span>Porciones ({despacho.porciones})</span>
              {mostrarPrecios && <span>{formatBs(despacho.porcionesMonto)}</span>}
            </div>
          )}
        </div>

        <div className="mt-3 flex items-center justify-between border-t border-dashed border-border-soft pt-2">
          <span className="font-heading text-sm font-bold text-terracotta-dark">TOTAL UNIDADES</span>
          <span className="font-heading text-lg font-extrabold text-terracotta-dark">{totalUnidades}</span>
        </div>

        {mostrarPrecios && despacho.total !== null && (
          <div className="mt-2 flex items-center justify-between rounded-2xl bg-peach-soft px-4 py-3">
            <span className="font-heading text-sm font-bold text-terracotta-dark">Total</span>
            <span className="font-heading text-xl font-extrabold text-terracotta-dark">
              {formatBs(despacho.total)}
            </span>
          </div>
        )}

        {despacho.destino.grupo === "EXTERNO" && despacho.estado === "GUARDADO" && despacho.total !== null && (
          <div className="mt-2">
            {despacho.pago ? (
              <p className="rounded-2xl bg-success-bg px-4 py-3 text-center text-sm font-bold text-success-text">
                Pagado al momento: {formatBs(despacho.pago.monto)} ({FORMA_PAGO_LABEL[despacho.pago.formaPago]})
              </p>
            ) : (
              <button
                type="button"
                onClick={() => setMostrarPagoDialog(true)}
                disabled={registrandoPago}
                className="flex h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-success-bg text-base font-bold text-success-text active:scale-95 disabled:opacity-60"
              >
                <Wallet size={18} />
                {registrandoPago ? "Registrando…" : "Pagado al momento"}
              </button>
            )}
            {errorPago && <p className="mt-1 text-center text-xs font-bold text-danger-text">{errorPago}</p>}
          </div>
        )}
      </div>

      <BoletaTicket despacho={despacho} />
      </div>

      <div className="mx-auto mt-5 flex w-full max-w-md flex-col gap-2 print:hidden">
        <button
          type="button"
          onClick={() => {
            prepararImpresionTicket();
            window.print();
          }}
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

      <ConfirmDialog
        open={mostrarPagoDialog}
        icon={<Wallet size={20} />}
        title="¿Cómo se pagó?"
        message={despacho.total !== null ? `Se registra un pago de ${formatBs(despacho.total)}.` : undefined}
        actions={[
          { label: "Efectivo", variant: "primary", onClick: () => registrarPagoAlMomento("EFECTIVO") },
          { label: "QR", variant: "primary", onClick: () => registrarPagoAlMomento("QR") },
          { label: "Cancelar", variant: "secondary", onClick: () => setMostrarPagoDialog(false) },
        ]}
      />
    </div>
  );
}

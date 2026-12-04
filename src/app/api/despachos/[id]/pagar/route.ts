import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const FORMAS_VALIDAS = ["EFECTIVO", "QR"];

// "Pagado al momento": registra el pago por el total exacto de ESTE despacho.
// A proposito no acepta destinoId ni monto del cliente (siempre se toman del
// despacho guardado), para que esta ruta publica no sirva para registrar
// pagos arbitrarios.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const formaPago = body?.formaPago;
  if (typeof formaPago !== "string" || !FORMAS_VALIDAS.includes(formaPago)) {
    return NextResponse.json({ error: "formaPago debe ser EFECTIVO o QR" }, { status: 400 });
  }

  const despacho = await prisma.despacho.findUnique({
    where: { id },
    include: { destino: true, despachador: true, pago: true },
  });
  if (!despacho) {
    return NextResponse.json({ error: "Despacho no encontrado" }, { status: 404 });
  }
  if (despacho.estado !== "GUARDADO") {
    return NextResponse.json({ error: "Este despacho está anulado" }, { status: 400 });
  }
  if (despacho.destino.grupo === "INTERNO") {
    return NextResponse.json({ error: "Los destinos internos no llevan pagos" }, { status: 400 });
  }
  if (despacho.total === null) {
    return NextResponse.json({ error: "Este despacho no tiene total en Bs" }, { status: 400 });
  }
  if (despacho.pago) {
    return NextResponse.json({ error: "Este despacho ya tiene un pago registrado" }, { status: 409 });
  }

  const pago = await prisma.pago.create({
    data: {
      destinoId: despacho.destinoId,
      despachoId: despacho.id,
      fecha: despacho.fechaHora,
      monto: despacho.total,
      formaPago: formaPago as "EFECTIVO" | "QR",
      recibidoPor: despacho.despachador.nombre,
    },
  });

  return NextResponse.json({
    id: pago.id,
    fecha: pago.fecha,
    monto: Number(pago.monto),
    formaPago: pago.formaPago,
    recibidoPor: pago.recibidoPor,
  });
}

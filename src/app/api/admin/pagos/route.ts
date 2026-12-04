import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";
import { aCentavos, centavosADecimal } from "@/lib/dinero";

const FORMAS_VALIDAS = ["EFECTIVO", "QR"];

export async function GET(req: Request) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { searchParams } = new URL(req.url);
  const destinoId = searchParams.get("destinoId");
  const desde = searchParams.get("desde"); // YYYY-MM-DD
  const hasta = searchParams.get("hasta"); // YYYY-MM-DD

  const where: Record<string, unknown> = {};
  if (destinoId) where.destinoId = destinoId;
  if (desde || hasta) {
    const fecha: Record<string, Date> = {};
    if (desde) fecha.gte = new Date(`${desde}T00:00:00.000-04:00`);
    if (hasta) fecha.lte = new Date(`${hasta}T23:59:59.999-04:00`);
    where.fecha = fecha;
  }

  const pagos = await prisma.pago.findMany({
    where,
    include: { destino: { select: { id: true, nombre: true } }, despacho: { select: { numero: true } } },
    orderBy: { fecha: "desc" },
  });

  return NextResponse.json(
    pagos.map((p) => ({
      id: p.id,
      destinoId: p.destinoId,
      destinoNombre: p.destino.nombre,
      despachoNumero: p.despacho?.numero ?? null,
      fecha: p.fecha,
      monto: Number(p.monto),
      formaPago: p.formaPago,
      recibidoPor: p.recibidoPor,
      notas: p.notas,
    }))
  );
}

export async function POST(req: Request) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "JSON invalido" }, { status: 400 });

  const { destinoId, fecha, monto, formaPago, recibidoPor, notas } = body;

  if (!destinoId || typeof destinoId !== "string") {
    return NextResponse.json({ error: "Falta destinoId" }, { status: 400 });
  }
  if (!fecha || typeof fecha !== "string" || Number.isNaN(new Date(fecha).getTime())) {
    return NextResponse.json({ error: "Falta una fecha valida" }, { status: 400 });
  }
  if (typeof monto !== "number" || !Number.isFinite(monto) || monto <= 0) {
    return NextResponse.json({ error: "El monto debe ser un numero mayor a 0" }, { status: 400 });
  }
  if (typeof formaPago !== "string" || !FORMAS_VALIDAS.includes(formaPago)) {
    return NextResponse.json({ error: "formaPago debe ser EFECTIVO o QR" }, { status: 400 });
  }
  if (!recibidoPor || typeof recibidoPor !== "string" || !recibidoPor.trim()) {
    return NextResponse.json({ error: "Falta quien recibio el pago" }, { status: 400 });
  }

  const destino = await prisma.destino.findUnique({ where: { id: destinoId } });
  if (!destino) {
    return NextResponse.json({ error: "Destino no encontrado" }, { status: 404 });
  }
  if (destino.grupo === "INTERNO") {
    return NextResponse.json({ error: "Los destinos internos no llevan pagos" }, { status: 400 });
  }

  const pago = await prisma.pago.create({
    data: {
      destinoId,
      fecha: new Date(fecha),
      monto: centavosADecimal(aCentavos(monto)),
      formaPago: formaPago as "EFECTIVO" | "QR",
      recibidoPor: recibidoPor.trim(),
      notas: typeof notas === "string" && notas.trim() ? notas.trim() : null,
    },
  });

  return NextResponse.json({ id: pago.id }, { status: 201 });
}

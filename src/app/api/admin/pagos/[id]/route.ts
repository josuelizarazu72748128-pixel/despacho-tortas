import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";
import { aCentavos, centavosADecimal } from "@/lib/dinero";

const FORMAS_VALIDAS = ["EFECTIVO", "QR"];

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "JSON invalido" }, { status: 400 });

  const data: {
    fecha?: Date;
    monto?: number;
    formaPago?: "EFECTIVO" | "QR";
    recibidoPor?: string;
    notas?: string | null;
  } = {};

  if (typeof body.fecha === "string" && !Number.isNaN(new Date(body.fecha).getTime())) {
    data.fecha = new Date(body.fecha);
  }
  if (typeof body.monto === "number" && Number.isFinite(body.monto) && body.monto > 0) {
    data.monto = centavosADecimal(aCentavos(body.monto));
  }
  if (typeof body.formaPago === "string" && FORMAS_VALIDAS.includes(body.formaPago)) {
    data.formaPago = body.formaPago;
  }
  if (typeof body.recibidoPor === "string" && body.recibidoPor.trim()) {
    data.recibidoPor = body.recibidoPor.trim();
  }
  if (typeof body.notas === "string") data.notas = body.notas.trim() || null;
  if (body.notas === null) data.notas = null;

  if (Object.keys(data).length === 0) {
    return NextResponse.json({ error: "No hay cambios validos para guardar" }, { status: 400 });
  }

  try {
    const pago = await prisma.pago.update({ where: { id }, data });
    return NextResponse.json({ id: pago.id });
  } catch {
    return NextResponse.json({ error: "Pago no encontrado" }, { status: 404 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { id } = await params;
  try {
    await prisma.pago.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json({ error: "Pago no encontrado" }, { status: 404 });
  }
}

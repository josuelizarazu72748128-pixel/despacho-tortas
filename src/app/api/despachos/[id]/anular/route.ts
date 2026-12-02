import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}) as { motivo?: string; anuladoPorId?: string });

  const motivo = typeof body?.motivo === "string" ? body.motivo.trim() : "";
  if (!motivo) {
    return NextResponse.json({ error: "Falta el motivo de la corrección" }, { status: 400 });
  }
  const anuladoPorId = typeof body?.anuladoPorId === "string" ? body.anuladoPorId : null;
  if (!anuladoPorId) {
    return NextResponse.json({ error: "Falta quién anula el despacho" }, { status: 400 });
  }

  const anuladoPor = await prisma.persona.findUnique({ where: { id: anuladoPorId } });
  if (!anuladoPor || !anuladoPor.activo) {
    return NextResponse.json({ error: "Esa persona no existe o está inactiva" }, { status: 400 });
  }

  const despacho = await prisma.despacho.findUnique({ where: { id } });
  if (!despacho) {
    return NextResponse.json({ error: "Despacho no encontrado" }, { status: 404 });
  }
  if (despacho.estado === "ANULADO") {
    return NextResponse.json({ error: "El despacho ya esta anulado" }, { status: 400 });
  }

  const actualizado = await prisma.despacho.update({
    where: { id },
    data: {
      estado: "ANULADO",
      motivoAnulacion: motivo,
      anuladoEn: new Date(),
      anuladoPorId,
    },
  });

  return NextResponse.json({ id: actualizado.id, estado: actualizado.estado });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";
import { hashPin, pinTieneFormatoValido } from "@/lib/personaPin";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "JSON invalido" }, { status: 400 });

  const existente = await prisma.persona.findUnique({ where: { id } });
  if (!existente) return NextResponse.json({ error: "No encontrado" }, { status: 404 });

  const data: { nombre?: string; activo?: boolean; pinHash?: string } = {};
  if (typeof body.nombre === "string" && body.nombre.trim().length > 0) data.nombre = body.nombre.trim();
  if (typeof body.activo === "boolean") data.activo = body.activo;
  if (typeof body.pin === "string") {
    if (!pinTieneFormatoValido(body.pin)) {
      return NextResponse.json({ error: "El PIN debe tener exactamente 4 digitos" }, { status: 400 });
    }
    data.pinHash = hashPin(body.pin);
  }

  try {
    const persona = await prisma.persona.update({ where: { id }, data });
    return NextResponse.json({
      id: persona.id,
      nombre: persona.nombre,
      rol: persona.rol,
      activo: persona.activo,
      tienePin: persona.pinHash !== null,
    });
  } catch {
    return NextResponse.json({ error: "Ya existe alguien con ese nombre en este rol" }, { status: 409 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { id } = await params;
  const usado = await prisma.despacho.count({
    where: { OR: [{ despachadorId: id }, { choferId: id }] },
  });
  if (usado > 0) {
    return NextResponse.json(
      { error: "Esta persona ya tiene despachos en el historial. Desactivala en vez de eliminarla." },
      { status: 409 }
    );
  }

  await prisma.persona.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

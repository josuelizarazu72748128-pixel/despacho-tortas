import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "JSON invalido" }, { status: 400 });

  const data: { nombre?: string; orden?: number; activa?: boolean } = {};
  if (typeof body.nombre === "string" && body.nombre.trim().length > 0) data.nombre = body.nombre.trim();
  if (typeof body.orden === "number") data.orden = body.orden;
  if (typeof body.activa === "boolean") data.activa = body.activa;

  try {
    const categoria = await prisma.categoria.update({ where: { id }, data });
    return NextResponse.json(categoria);
  } catch {
    return NextResponse.json({ error: "Ya existe una categoria con ese nombre" }, { status: 409 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { id } = await params;
  const productos = await prisma.producto.count({ where: { categoriaId: id } });
  if (productos > 0) {
    return NextResponse.json(
      { error: `Esta categoria tiene ${productos} producto(s). Muevelos o eliminalos antes de borrarla.` },
      { status: 409 }
    );
  }

  await prisma.categoria.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

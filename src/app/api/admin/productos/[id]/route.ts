import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "JSON invalido" }, { status: 400 });

  const data: { codigo?: string; nombre?: string; categoriaId?: string; activo?: boolean } = {};
  if (typeof body.codigo === "string" && body.codigo.trim().length > 0) data.codigo = body.codigo.trim();
  if (typeof body.nombre === "string" && body.nombre.trim().length > 0) data.nombre = body.nombre.trim();
  if (typeof body.categoriaId === "string") data.categoriaId = body.categoriaId;
  if (typeof body.activo === "boolean") data.activo = body.activo;

  try {
    const producto = await prisma.producto.update({ where: { id }, data });
    return NextResponse.json(producto);
  } catch {
    return NextResponse.json({ error: "Ya existe un producto con ese codigo o nombre" }, { status: 409 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { id } = await params;
  const usado = await prisma.despachoItem.count({ where: { productoId: id } });
  if (usado > 0) {
    return NextResponse.json(
      { error: "Este producto ya tiene despachos en el historial. Desactivalo en vez de borrarlo." },
      { status: 409 }
    );
  }

  await prisma.precio.deleteMany({ where: { productoId: id } });
  await prisma.destinoProductoOculto.deleteMany({ where: { productoId: id } });
  await prisma.producto.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

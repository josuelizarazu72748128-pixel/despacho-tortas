import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body?.nombre || typeof body.nombre !== "string" || body.nombre.trim().length === 0) {
    return NextResponse.json({ error: "Falta el nuevo nombre" }, { status: 400 });
  }

  try {
    const lista = await prisma.listaPrecio.update({
      where: { id },
      data: { nombre: body.nombre.trim() },
    });
    return NextResponse.json(lista);
  } catch {
    return NextResponse.json({ error: "Ya existe una lista con ese nombre" }, { status: 409 });
  }
}

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { id } = await params;
  const body = await req.json().catch(() => ({}) as { reasignarA?: string });

  const lista = await prisma.listaPrecio.findUnique({ where: { id } });
  if (!lista) {
    return NextResponse.json({ error: "Lista no encontrada" }, { status: 404 });
  }
  if (lista.protegida) {
    return NextResponse.json(
      { error: `La lista "${lista.nombre}" no se puede eliminar porque es la referencia de las demás.` },
      { status: 400 }
    );
  }

  const destinosAfectados = await prisma.destino.findMany({
    where: { listaPrecioId: id },
    select: { id: true, nombre: true },
  });

  if (destinosAfectados.length > 0) {
    const reasignarA = body?.reasignarA;
    if (!reasignarA || typeof reasignarA !== "string") {
      return NextResponse.json(
        {
          error: `Esta lista está asignada a ${destinosAfectados.length} destino(s). Elige a qué otra lista pasan antes de borrarla.`,
          requiereReasignacion: true,
          destinos: destinosAfectados,
        },
        { status: 409 }
      );
    }
    if (reasignarA === id) {
      return NextResponse.json({ error: "Elige una lista distinta a la que vas a borrar" }, { status: 400 });
    }
    const listaDestino = await prisma.listaPrecio.findUnique({ where: { id: reasignarA } });
    if (!listaDestino) {
      return NextResponse.json({ error: "La lista de reemplazo no existe" }, { status: 400 });
    }

    await prisma.$transaction([
      prisma.destino.updateMany({ where: { listaPrecioId: id }, data: { listaPrecioId: reasignarA } }),
      prisma.listaPrecio.delete({ where: { id } }),
    ]);
    return NextResponse.json({ ok: true, destinosReasignados: destinosAfectados.length });
  }

  await prisma.listaPrecio.delete({ where: { id } });
  return NextResponse.json({ ok: true });
}

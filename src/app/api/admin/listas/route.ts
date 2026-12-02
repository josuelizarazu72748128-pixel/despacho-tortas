import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";

export async function GET() {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const listas = await prisma.listaPrecio.findMany({ orderBy: { nombre: "asc" } });
  return NextResponse.json(listas);
}

export async function POST(req: Request) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const body = await req.json().catch(() => null);
  if (!body?.nombre || typeof body.nombre !== "string" || body.nombre.trim().length === 0) {
    return NextResponse.json({ error: "Falta el nombre de la lista" }, { status: 400 });
  }

  let lista;
  try {
    lista = await prisma.listaPrecio.create({ data: { nombre: body.nombre.trim() } });
  } catch {
    return NextResponse.json({ error: "Ya existe una lista con ese nombre" }, { status: 409 });
  }

  // Una lista nueva nunca nace vacia: se precarga con TODOS los precios (y el
  // flag "incluido") de la lista protegida, para que el admin solo tenga que
  // cambiar los que son distintos.
  const base = await prisma.listaPrecio.findFirst({ where: { protegida: true } });
  if (base) {
    const preciosBase = await prisma.precio.findMany({ where: { listaPrecioId: base.id } });
    if (preciosBase.length > 0) {
      await prisma.precio.createMany({
        data: preciosBase.map((p) => ({
          listaPrecioId: lista.id,
          productoId: p.productoId,
          precio: p.precio,
          incluido: p.incluido,
        })),
      });
    }
  }

  return NextResponse.json(lista, { status: 201 });
}

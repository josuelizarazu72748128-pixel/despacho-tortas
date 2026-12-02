import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";
import { ORIGENES } from "@/lib/types";

export async function GET() {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const productos = await prisma.producto.findMany({
    include: { categoria: true, precios: { include: { listaPrecio: true } } },
    orderBy: [{ categoria: { orden: "asc" } }, { varianteOrden: "asc" }, { tamanioOrden: "asc" }, { nombre: "asc" }],
  });

  return NextResponse.json(
    productos.map((p) => ({
      id: p.id,
      codigo: p.codigo,
      origen: p.origen,
      nombre: p.nombre,
      activo: p.activo,
      categoriaId: p.categoriaId,
      categoriaNombre: p.categoria.nombre,
      tamanio: p.tamanio,
      variante: p.variante,
      precios: p.precios.map((pr) => ({
        listaPrecioId: pr.listaPrecioId,
        listaPrecioNombre: pr.listaPrecio.nombre,
        precio: pr.precio !== null ? Number(pr.precio) : null,
        incluido: pr.incluido,
      })),
    }))
  );
}

export async function POST(req: Request) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const body = await req.json().catch(() => null);
  if (!body?.codigo || !body?.nombre || !body?.categoriaId) {
    return NextResponse.json(
      { error: "Faltan datos: codigo, nombre y categoriaId son obligatorios" },
      { status: 400 }
    );
  }

  const categoria = await prisma.categoria.findUnique({ where: { id: String(body.categoriaId) } });
  if (!categoria) {
    return NextResponse.json({ error: "Categoria no encontrada" }, { status: 400 });
  }

  const origen =
    typeof body.origen === "string" && (ORIGENES as string[]).includes(body.origen) ? body.origen : categoria.origen;

  let producto;
  try {
    producto = await prisma.producto.create({
      data: {
        codigo: String(body.codigo).trim(),
        nombre: String(body.nombre).trim(),
        categoriaId: String(body.categoriaId),
        origen,
        tamanio: typeof body.tamanio === "string" && body.tamanio.trim() ? body.tamanio.trim() : null,
        tamanioOrden: typeof body.tamanioOrden === "number" ? body.tamanioOrden : null,
        variante: typeof body.variante === "string" && body.variante.trim() ? body.variante.trim() : null,
      },
    });
  } catch {
    return NextResponse.json({ error: "Ya existe un producto con ese codigo o nombre" }, { status: 409 });
  }

  // Un producto nuevo aparece automaticamente en TODAS las listas de precio
  // existentes, con el mismo "precio inicial" (o sin precio, marcado con
  // rayita, si no se especifico).
  const precioInicial =
    body.precioInicial === null || body.precioInicial === undefined || body.precioInicial === ""
      ? null
      : Number(body.precioInicial);

  const listas = await prisma.listaPrecio.findMany({ select: { id: true } });
  if (listas.length > 0) {
    await prisma.precio.createMany({
      data: listas.map((l) => ({
        listaPrecioId: l.id,
        productoId: producto!.id,
        precio: precioInicial,
        incluido: true,
      })),
    });
  }

  return NextResponse.json(producto, { status: 201 });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const destinoId = searchParams.get("destinoId");

  if (!destinoId) {
    return NextResponse.json({ error: "Falta destinoId" }, { status: 400 });
  }

  const destino = await prisma.destino.findUnique({
    where: { id: destinoId },
    include: { listaPrecio: true },
  });

  if (!destino || !destino.activo) {
    return NextResponse.json({ error: "Destino no encontrado" }, { status: 404 });
  }

  const ocultos = await prisma.destinoProductoOculto.findMany({
    where: { destinoId },
    select: { productoId: true },
  });
  const ocultosSet = new Set(ocultos.map((o) => o.productoId));

  const categorias = await prisma.categoria.findMany({
    where: { activa: true },
    orderBy: { orden: "asc" },
    include: {
      productos: {
        where: { activo: true },
        orderBy: [{ varianteOrden: "asc" }, { tamanioOrden: "asc" }, { nombre: "asc" }],
        include: {
          precios: destino.listaPrecioId
            ? { where: { listaPrecioId: destino.listaPrecioId } }
            : undefined,
        },
      },
    },
  });

  const resultado = categorias
    .map((categoria) => ({
      id: categoria.id,
      nombre: categoria.nombre,
      orden: categoria.orden,
      origen: categoria.origen,
      productos: categoria.productos
        .filter((p) => {
          if (ocultosSet.has(p.id)) return false;
          if (!destino.listaPrecioId) return true; // destino INTERNO: ve todo el catalogo, sin precio
          const precio = p.precios[0];
          return precio ? precio.incluido : false;
        })
        .map((p) => ({
          id: p.id,
          codigo: p.codigo,
          nombre: p.nombre,
          origen: p.origen,
          precio: destino.listaPrecioId
            ? p.precios[0]?.precio !== undefined && p.precios[0]?.precio !== null
              ? Number(p.precios[0].precio)
              : null
            : null,
          tamanio: p.tamanio,
          tamanioOrden: p.tamanioOrden,
          variante: p.variante,
        })),
    }))
    .filter((c) => c.productos.length > 0);

  return NextResponse.json({
    destino: {
      id: destino.id,
      nombre: destino.nombre,
      grupo: destino.grupo,
      listaPrecioNombre: destino.listaPrecio?.nombre ?? null,
      origenesOcultos: destino.origenesOcultos,
    },
    categorias: resultado,
  });
}

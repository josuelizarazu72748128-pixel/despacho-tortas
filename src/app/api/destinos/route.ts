import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const destinos = await prisma.destino.findMany({
    where: { activo: true },
    include: { listaPrecio: true },
    orderBy: [{ grupo: "asc" }, { nombre: "asc" }],
  });

  return NextResponse.json(
    destinos.map((d) => ({
      id: d.id,
      nombre: d.nombre,
      grupo: d.grupo,
      listaPrecioId: d.listaPrecioId,
      listaPrecioNombre: d.listaPrecio?.nombre ?? null,
      origenesOcultos: d.origenesOcultos,
      extraActivo: d.extraActivo,
      porcionesActivo: d.porcionesActivo,
    }))
  );
}

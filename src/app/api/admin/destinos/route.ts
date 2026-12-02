import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";

const GRUPOS_VALIDOS = ["EXTERNO", "INTERNO"];

export async function GET() {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const destinos = await prisma.destino.findMany({
    include: { listaPrecio: true },
    orderBy: [{ grupo: "asc" }, { nombre: "asc" }],
  });
  return NextResponse.json(destinos);
}

export async function POST(req: Request) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const body = await req.json().catch(() => null);
  if (!body?.nombre || !body?.grupo || !GRUPOS_VALIDOS.includes(body.grupo)) {
    return NextResponse.json(
      { error: "Faltan datos: nombre y grupo (EXTERNO o INTERNO) son obligatorios" },
      { status: 400 }
    );
  }
  if (body.grupo !== "INTERNO" && !body.listaPrecioId) {
    return NextResponse.json(
      { error: "Los destinos externos necesitan una lista de precios" },
      { status: 400 }
    );
  }

  try {
    const destino = await prisma.destino.create({
      data: {
        nombre: String(body.nombre).trim(),
        grupo: body.grupo,
        listaPrecioId: body.grupo === "INTERNO" ? null : String(body.listaPrecioId),
      },
    });
    return NextResponse.json(destino, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Ya existe un destino con ese nombre" }, { status: 409 });
  }
}

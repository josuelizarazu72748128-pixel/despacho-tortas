import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";

export async function GET() {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const categorias = await prisma.categoria.findMany({ orderBy: { orden: "asc" } });
  return NextResponse.json(categorias);
}

export async function POST(req: Request) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const body = await req.json().catch(() => null);
  if (!body?.nombre || typeof body.nombre !== "string" || body.nombre.trim().length === 0) {
    return NextResponse.json({ error: "Falta el nombre de la categoria" }, { status: 400 });
  }

  const ultima = await prisma.categoria.findFirst({ orderBy: { orden: "desc" } });
  const orden = typeof body.orden === "number" ? body.orden : (ultima?.orden ?? 0) + 1;

  const ORIGENES_VALIDOS = ["REPOSTERIA", "EDIFICIO", "HELADERIA"];
  const origen = typeof body.origen === "string" && ORIGENES_VALIDOS.includes(body.origen) ? body.origen : "REPOSTERIA";

  try {
    const categoria = await prisma.categoria.create({
      data: { nombre: body.nombre.trim(), orden, origen },
    });

    // Una categoria nueva tambien debe aparecer con sus productos en todas las
    // listas una vez tenga productos; no hace falta crear precios aqui porque
    // todavia no tiene ningun producto.
    return NextResponse.json(categoria, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Ya existe una categoria con ese nombre" }, { status: 409 });
  }
}

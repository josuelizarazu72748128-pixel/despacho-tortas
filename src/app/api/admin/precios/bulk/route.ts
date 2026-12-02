import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";

interface Cambio {
  productoId: string;
  precio: number | null;
  incluido?: boolean;
}

export async function PUT(req: Request) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const body = await req.json().catch(() => null);
  const listaPrecioId = body?.listaPrecioId;
  const cambios = body?.cambios;

  if (!listaPrecioId || typeof listaPrecioId !== "string") {
    return NextResponse.json({ error: "Falta listaPrecioId" }, { status: 400 });
  }
  if (!Array.isArray(cambios)) {
    return NextResponse.json({ error: "cambios debe ser una lista" }, { status: 400 });
  }

  const cambiosValidos = (cambios as Cambio[]).filter(
    (c) => c && typeof c.productoId === "string" && (c.precio === null || typeof c.precio === "number")
  );

  await prisma.$transaction(
    cambiosValidos.map((c) =>
      prisma.precio.upsert({
        where: { listaPrecioId_productoId: { listaPrecioId, productoId: c.productoId } },
        update: { precio: c.precio, ...(typeof c.incluido === "boolean" ? { incluido: c.incluido } : {}) },
        create: { listaPrecioId, productoId: c.productoId, precio: c.precio, incluido: c.incluido ?? true },
      })
    )
  );

  return NextResponse.json({ ok: true, actualizados: cambiosValidos.length });
}

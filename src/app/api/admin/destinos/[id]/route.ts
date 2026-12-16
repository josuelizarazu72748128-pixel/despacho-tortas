import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";
import { ORIGENES, type OrigenProducto } from "@/lib/types";

const GRUPOS_VALIDOS = ["EXTERNO", "INTERNO"];
const ORIGENES_VALIDOS: string[] = ORIGENES;

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { id } = await params;
  const body = await req.json().catch(() => null);
  if (!body) return NextResponse.json({ error: "JSON invalido" }, { status: 400 });

  const data: {
    nombre?: string;
    prefijo?: string;
    grupo?: "EXTERNO" | "INTERNO";
    listaPrecioId?: string | null;
    activo?: boolean;
    imprimirPrecios?: boolean;
    imprimirQR?: boolean;
    extraActivo?: boolean;
    porcionesActivo?: boolean;
    origenesOcultos?: OrigenProducto[];
  } = {};

  if (typeof body.nombre === "string" && body.nombre.trim().length > 0) data.nombre = body.nombre.trim();
  if (typeof body.prefijo === "string") {
    const prefijo = body.prefijo.trim().toUpperCase();
    if (!/^[A-Z0-9]{2,5}$/.test(prefijo)) {
      return NextResponse.json(
        { error: "El prefijo debe tener entre 2 y 5 letras o números (sin espacios)" },
        { status: 400 }
      );
    }
    data.prefijo = prefijo;
  }
  if (typeof body.grupo === "string" && GRUPOS_VALIDOS.includes(body.grupo)) {
    data.grupo = body.grupo;
    if (body.grupo === "INTERNO") data.listaPrecioId = null;
  }
  if (typeof body.listaPrecioId === "string") data.listaPrecioId = body.listaPrecioId;
  if (body.listaPrecioId === null) data.listaPrecioId = null;
  if (typeof body.activo === "boolean") data.activo = body.activo;
  if (typeof body.imprimirPrecios === "boolean") data.imprimirPrecios = body.imprimirPrecios;
  if (typeof body.imprimirQR === "boolean") data.imprimirQR = body.imprimirQR;
  if (typeof body.extraActivo === "boolean") data.extraActivo = body.extraActivo;
  if (typeof body.porcionesActivo === "boolean") data.porcionesActivo = body.porcionesActivo;
  if (Array.isArray(body.origenesOcultos) && body.origenesOcultos.every((o: unknown) => ORIGENES_VALIDOS.includes(o as string))) {
    data.origenesOcultos = body.origenesOcultos;
  }

  try {
    const destino = await prisma.destino.update({ where: { id }, data });
    return NextResponse.json(destino);
  } catch {
    const mensaje =
      data.prefijo !== undefined
        ? "Ya hay otro destino con ese prefijo. Elige otras 3 letras."
        : "Ya existe un destino con ese nombre";
    return NextResponse.json({ error: mensaje }, { status: 409 });
  }
}

export async function DELETE(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { id } = await params;
  const despachos = await prisma.despacho.count({ where: { destinoId: id } });
  if (despachos > 0) {
    return NextResponse.json(
      { error: `Este destino tiene ${despachos} despacho(s) en el historial. Desactivalo en vez de borrarlo.` },
      { status: 409 }
    );
  }

  const destino = await prisma.destino.findUnique({ where: { id } });
  await prisma.destino.delete({ where: { id } });
  // Cada destino es dueño exclusivo de su propia lista (no se comparte con
  // nadie mas): al borrar el destino, se borra tambien su lista, salvo que
  // sea la plantilla protegida (eso nunca deberia pasar, pero por las dudas).
  if (destino?.listaPrecioId) {
    await prisma.listaPrecio.delete({ where: { id: destino.listaPrecioId } }).catch(() => {});
  }
  return NextResponse.json({ ok: true });
}

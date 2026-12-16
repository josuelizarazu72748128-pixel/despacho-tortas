import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";
import { variantesPrefijo } from "@/lib/numeracionDespacho";

const GRUPOS_VALIDOS = ["EXTERNO", "INTERNO"];

// Primer prefijo de 3 (o mas) letras/numeros que todavia no use otro destino.
async function prefijoLibre(nombre: string): Promise<string> {
  for (const candidato of variantesPrefijo(nombre)) {
    const existe = await prisma.destino.findUnique({ where: { prefijo: candidato } });
    if (!existe) return candidato;
  }
  // Practicamente imposible (100 variantes agotadas): respaldo con sufijo unico.
  return `D${Date.now().toString(36).slice(-2).toUpperCase()}`;
}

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

  const nombre = String(body.nombre).trim();

  // Cada destino externo tiene su PROPIA lista de precios (nunca comparte
  // una lista con otro destino): se crea una lista nueva, con el mismo
  // nombre del destino, copiando los precios de "copiarDeListaId" (o de la
  // lista protegida "Sacaba" si no se especifica ninguna — ver boton
  // "Copiar precios de..." en el panel).
  let listaPrecioId: string | null = null;
  if (body.grupo !== "INTERNO") {
    const origenId =
      typeof body.copiarDeListaId === "string" && body.copiarDeListaId
        ? body.copiarDeListaId
        : (await prisma.listaPrecio.findFirst({ where: { protegida: true } }))?.id;
    if (!origenId) {
      return NextResponse.json({ error: "No se encontro una lista base para copiar los precios" }, { status: 400 });
    }
    const preciosBase = await prisma.precio.findMany({ where: { listaPrecioId: origenId } });

    const nuevaLista = await prisma.listaPrecio.create({ data: { nombre } }).catch(() => null);
    if (!nuevaLista) {
      return NextResponse.json({ error: "Ya existe una lista con ese nombre" }, { status: 409 });
    }
    if (preciosBase.length > 0) {
      await prisma.precio.createMany({
        data: preciosBase.map((p) => ({
          listaPrecioId: nuevaLista.id,
          productoId: p.productoId,
          precio: p.precio,
          incluido: p.incluido,
        })),
      });
    }
    listaPrecioId = nuevaLista.id;
  }

  const prefijo = await prefijoLibre(nombre);

  try {
    const destino = await prisma.destino.create({
      data: { nombre, prefijo, grupo: body.grupo, listaPrecioId },
    });
    return NextResponse.json(destino, { status: 201 });
  } catch {
    // La lista ya se creo: si el destino falla (ej. nombre duplicado), no
    // queda huerfana sin uso.
    if (listaPrecioId) await prisma.listaPrecio.delete({ where: { id: listaPrecioId } }).catch(() => {});
    return NextResponse.json({ error: "Ya existe un destino con ese nombre" }, { status: 409 });
  }
}

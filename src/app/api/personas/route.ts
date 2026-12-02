import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const ROLES_VALIDOS = ["CHOFER", "DESPACHADOR"];

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const rol = searchParams.get("rol");

  if (!rol || !ROLES_VALIDOS.includes(rol)) {
    return NextResponse.json({ error: "Falta rol (CHOFER o DESPACHADOR)" }, { status: 400 });
  }

  const personas = await prisma.persona.findMany({
    where: { rol: rol as "CHOFER" | "DESPACHADOR" },
    orderBy: { nombre: "asc" },
  });

  // El PIN nunca se expone al cliente.
  return NextResponse.json(
    personas.map((p) => ({ id: p.id, nombre: p.nombre, rol: p.rol, activo: p.activo }))
  );
}

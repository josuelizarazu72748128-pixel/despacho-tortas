import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";
import { hashPin, pinTieneFormatoValido } from "@/lib/personaPin";

const ROLES_VALIDOS = ["CHOFER", "DESPACHADOR"];

export async function GET(req: Request) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { searchParams } = new URL(req.url);
  const rol = searchParams.get("rol");
  if (rol && !ROLES_VALIDOS.includes(rol)) {
    return NextResponse.json({ error: "rol invalido" }, { status: 400 });
  }

  const personas = await prisma.persona.findMany({
    where: rol ? { rol: rol as "CHOFER" | "DESPACHADOR" } : undefined,
    orderBy: [{ rol: "asc" }, { nombre: "asc" }],
  });

  // El hash del PIN nunca se expone, ni siquiera al panel de administracion.
  return NextResponse.json(
    personas.map((p) => ({
      id: p.id,
      nombre: p.nombre,
      rol: p.rol,
      activo: p.activo,
      tienePin: p.pinHash !== null,
    }))
  );
}

export async function POST(req: Request) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const body = await req.json().catch(() => null);
  if (!body?.nombre || typeof body.nombre !== "string" || body.nombre.trim().length === 0) {
    return NextResponse.json({ error: "Falta el nombre" }, { status: 400 });
  }
  if (!body?.rol || !ROLES_VALIDOS.includes(body.rol)) {
    return NextResponse.json({ error: "rol invalido (CHOFER o DESPACHADOR)" }, { status: 400 });
  }

  // El PIN es opcional para ambos roles: el despachador lo confirma siempre
  // al finalizar; el chofer solo si el interruptor "Pedir PIN al chofer" esta encendido.
  let pinHash: string | undefined;
  if (body.pin !== undefined && body.pin !== null && body.pin !== "") {
    if (!pinTieneFormatoValido(body.pin)) {
      return NextResponse.json({ error: "El PIN debe tener exactamente 4 digitos" }, { status: 400 });
    }
    pinHash = hashPin(body.pin);
  }

  try {
    const persona = await prisma.persona.create({
      data: { nombre: body.nombre.trim(), rol: body.rol, pinHash },
    });
    return NextResponse.json({
      id: persona.id,
      nombre: persona.nombre,
      rol: persona.rol,
      activo: persona.activo,
      tienePin: persona.pinHash !== null,
    }, { status: 201 });
  } catch {
    return NextResponse.json({ error: "Ya existe alguien con ese nombre en este rol" }, { status: 409 });
  }
}

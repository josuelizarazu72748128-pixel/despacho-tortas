import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";

export async function GET() {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const config = await prisma.configuracion.upsert({
    where: { id: "global" },
    update: {},
    create: { id: "global" },
  });
  return NextResponse.json({
    pinDespachadorActivo: config.pinDespachadorActivo,
    pinChoferActivo: config.pinChoferActivo,
    permitirCargaFechaAnterior: config.permitirCargaFechaAnterior,
    reiniciarNumeracionMensual: config.reiniciarNumeracionMensual,
    precioPorPorcionHeladeria: Number(config.precioPorPorcionHeladeria),
  });
}

export async function PATCH(req: Request) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const body = await req.json().catch(() => null);
  const data: {
    pinDespachadorActivo?: boolean;
    pinChoferActivo?: boolean;
    permitirCargaFechaAnterior?: boolean;
    reiniciarNumeracionMensual?: boolean;
    precioPorPorcionHeladeria?: number;
  } = {};
  if (typeof body?.pinDespachadorActivo === "boolean") data.pinDespachadorActivo = body.pinDespachadorActivo;
  if (typeof body?.pinChoferActivo === "boolean") data.pinChoferActivo = body.pinChoferActivo;
  if (typeof body?.permitirCargaFechaAnterior === "boolean") {
    data.permitirCargaFechaAnterior = body.permitirCargaFechaAnterior;
  }
  if (typeof body?.reiniciarNumeracionMensual === "boolean") {
    data.reiniciarNumeracionMensual = body.reiniciarNumeracionMensual;
  }
  if (typeof body?.precioPorPorcionHeladeria === "number" && body.precioPorPorcionHeladeria >= 0) {
    data.precioPorPorcionHeladeria = body.precioPorPorcionHeladeria;
  }
  if (Object.keys(data).length === 0) {
    return NextResponse.json(
      {
        error:
          "Falta pinDespachadorActivo, pinChoferActivo, permitirCargaFechaAnterior, reiniciarNumeracionMensual o precioPorPorcionHeladeria",
      },
      { status: 400 }
    );
  }

  const config = await prisma.configuracion.upsert({
    where: { id: "global" },
    update: data,
    create: { id: "global", ...data },
  });

  return NextResponse.json({
    pinDespachadorActivo: config.pinDespachadorActivo,
    pinChoferActivo: config.pinChoferActivo,
    permitirCargaFechaAnterior: config.permitirCargaFechaAnterior,
    reiniciarNumeracionMensual: config.reiniciarNumeracionMensual,
    precioPorPorcionHeladeria: Number(config.precioPorPorcionHeladeria),
  });
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  const config = await prisma.configuracion.upsert({
    where: { id: "global" },
    update: {},
    create: { id: "global" },
  });
  return NextResponse.json({
    pinDespachadorActivo: config.pinDespachadorActivo,
    pinChoferActivo: config.pinChoferActivo,
    precioPorPorcionHeladeria: Number(config.precioPorPorcionHeladeria),
  });
}

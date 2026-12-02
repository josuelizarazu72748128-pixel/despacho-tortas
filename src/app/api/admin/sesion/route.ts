import { NextResponse } from "next/server";
import { estaAutenticadoAdmin } from "@/lib/pin";

export async function GET() {
  const autenticado = await estaAutenticadoAdmin();
  return NextResponse.json({ autenticado });
}

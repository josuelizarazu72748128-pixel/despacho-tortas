import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE_SESION_ADMIN } from "@/lib/pin";

export async function POST() {
  const jar = await cookies();
  jar.delete(COOKIE_SESION_ADMIN);
  return NextResponse.json({ ok: true });
}

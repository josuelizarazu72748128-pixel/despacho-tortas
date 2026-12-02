import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { passwordEsValida, crearTokenSesion, COOKIE_SESION_ADMIN } from "@/lib/pin";

export async function POST(req: Request) {
  let body: { password?: string };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON invalido" }, { status: 400 });
  }

  if (!body.password || !passwordEsValida(body.password)) {
    return NextResponse.json({ error: "Contraseña incorrecta" }, { status: 401 });
  }

  const { valor, expiraEn } = crearTokenSesion();
  const jar = await cookies();
  jar.set(COOKIE_SESION_ADMIN, valor, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: expiraEn,
    path: "/",
  });

  return NextResponse.json({ ok: true });
}

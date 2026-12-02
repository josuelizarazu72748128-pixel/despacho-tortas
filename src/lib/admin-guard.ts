import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { COOKIE_SESION_ADMIN, crearTokenSesion, tokenEsValido } from "./pin";

/**
 * Devuelve una respuesta 401 si no hay sesion admin valida, o null si puede
 * continuar. Cada request autenticado "desliza" la sesion: renueva la cookie
 * con otros 5 minutos desde ahora, para que la sesion dure mientras haya uso.
 */
export async function rechazarSiNoAdmin(): Promise<NextResponse | null> {
  const jar = await cookies();
  const ok = tokenEsValido(jar.get(COOKIE_SESION_ADMIN)?.value);
  if (!ok) {
    return NextResponse.json({ error: "No autorizado" }, { status: 401 });
  }

  const { valor, expiraEn } = crearTokenSesion();
  jar.set(COOKIE_SESION_ADMIN, valor, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    expires: expiraEn,
    path: "/",
  });

  return null;
}

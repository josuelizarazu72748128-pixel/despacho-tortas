import crypto from "crypto";
import { cookies } from "next/headers";

export const COOKIE_SESION_ADMIN = "tortas_admin_sesion";
const DURACION_SESION_MS = 1000 * 60 * 5; // 5 minutos sin uso

function secreto(): string {
  const s = process.env.ADMIN_SESSION_SECRET;
  if (!s) throw new Error("Falta la variable de entorno ADMIN_SESSION_SECRET");
  return s;
}

function firmar(payload: string): string {
  return crypto.createHmac("sha256", secreto()).update(payload).digest("hex");
}

export function passwordEsValida(passwordIngresada: string): boolean {
  const passwordReal = process.env.ADMIN_PASSWORD;
  if (!passwordReal) throw new Error("Falta la variable de entorno ADMIN_PASSWORD");
  return passwordIngresada.trim() === passwordReal.trim();
}

export function crearTokenSesion(): { valor: string; expiraEn: Date } {
  const expiraEn = new Date(Date.now() + DURACION_SESION_MS);
  const payload = String(expiraEn.getTime());
  const firma = firmar(payload);
  return { valor: `${payload}.${firma}`, expiraEn };
}

export function tokenEsValido(token: string | undefined | null): boolean {
  if (!token) return false;
  const [payload, firma] = token.split(".");
  if (!payload || !firma) return false;
  if (firmar(payload) !== firma) return false;
  const expiraEn = Number.parseInt(payload, 10);
  if (Number.isNaN(expiraEn)) return false;
  return Date.now() < expiraEn;
}

export async function estaAutenticadoAdmin(): Promise<boolean> {
  const jar = await cookies();
  return tokenEsValido(jar.get(COOKIE_SESION_ADMIN)?.value);
}

import crypto from "crypto";

const PIN_REGEX = /^\d{4}$/;

export function pinTieneFormatoValido(pin: unknown): pin is string {
  return typeof pin === "string" && PIN_REGEX.test(pin);
}

/** Hash + sal de un PIN de 4 digitos. Nunca se guarda ni se muestra el PIN en texto plano. */
export function hashPin(pin: string): string {
  const sal = crypto.randomBytes(8).toString("hex");
  const hash = crypto.scryptSync(pin, sal, 32).toString("hex");
  return `${sal}:${hash}`;
}

export function pinCoincide(pin: string, pinHash: string | null): boolean {
  if (!pinHash) return false;
  const [sal, hash] = pinHash.split(":");
  if (!sal || !hash) return false;
  const candidato = crypto.scryptSync(pin, sal, 32).toString("hex");
  const a = Buffer.from(candidato, "hex");
  const b = Buffer.from(hash, "hex");
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

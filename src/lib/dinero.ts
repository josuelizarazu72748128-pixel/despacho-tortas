import { Prisma } from "@prisma/client";

type ValorDinero = number | string | Prisma.Decimal | null | undefined;

/** Convierte cualquier representacion de un monto a centavos enteros (nunca float directo). */
export function aCentavos(valor: ValorDinero): number {
  if (valor === null || valor === undefined) return 0;
  const texto = valor instanceof Prisma.Decimal ? valor.toFixed(2) : String(valor);
  const normalizado = Number.parseFloat(texto);
  if (Number.isNaN(normalizado)) return 0;
  return Math.round(normalizado * 100);
}

/** Centavos enteros -> numero con 2 decimales, para persistir como Decimal(10,2). */
export function centavosADecimal(centavos: number): number {
  return Math.round(centavos) / 100;
}

/** cantidad entera x precio unitario (en cualquier formato) -> subtotal en centavos, sin errores de float. */
export function calcularSubtotalCentavos(precioUnitario: ValorDinero, cantidad: number): number {
  return aCentavos(precioUnitario) * Math.max(0, Math.trunc(cantidad));
}

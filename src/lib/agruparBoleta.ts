import { nombreCorto } from "./nombreCorto";
import type { DespachoItemDetalle } from "./types";

// Unica agrupacion/total de la boleta: las 3 secciones de "Tortas", imitando
// la nota de venta escrita a mano. Todo lo demas (Partidas y minis, Pays,
// Brazos, Masas, Vasos, Otros, Insumos, Edificio, Heladeria) va suelto, bajo
// el titulo "Otros", sin total de grupo.
export type Tier = "NORMALES" | "SEMI_ESPECIALES" | "ESPECIALES";

export const TIER_LABEL: Record<Tier, string> = {
  NORMALES: "Normales",
  SEMI_ESPECIALES: "Semi especiales",
  ESPECIALES: "Especiales",
};

// Abreviatura del total al costado del grupo: "14 T. NORMAL".
const TIER_ABREV: Record<Tier, string> = {
  NORMALES: "NORMAL",
  SEMI_ESPECIALES: "SEMI",
  ESPECIALES: "ESPECIAL",
};

export const TIER_ORDEN: Tier[] = ["NORMALES", "SEMI_ESPECIALES", "ESPECIALES"];

export const VARIANTE_TIER: Record<string, Tier> = {
  NORMAL: "NORMALES",
  SEMI: "SEMI_ESPECIALES",
  SEMI_PIL: "SEMI_ESPECIALES",
  ESPECIAL: "ESPECIALES",
  OREO_MARACUYA: "ESPECIALES",
  ROSA_NEGRA: "ESPECIALES",
};

function sumarSubtotal(items: DespachoItemDetalle[]): number | null {
  const haySubtotal = items.some((it) => it.subtotal !== null);
  return haySubtotal ? items.reduce((acc, it) => acc + (it.subtotal ?? 0), 0) : null;
}

export interface LineaBoleta {
  id: string;
  nombre: string;
  cantidad: number;
  precioUnitario: number | null;
  subtotal: number | null;
}

export interface SeccionTorta {
  key: Tier;
  label: string;
  abrev: string;
  lineas: LineaBoleta[];
  unidades: number;
  subtotal: number | null;
}

export interface BoletaAgrupada {
  seccionesTorta: SeccionTorta[];
  lineasResto: LineaBoleta[];
  totalUnidades: number;
}

function aLinea(item: DespachoItemDetalle): LineaBoleta {
  return {
    id: item.id,
    nombre: nombreCorto(item),
    cantidad: item.cantidad,
    precioUnitario: item.precioUnitario,
    subtotal: item.subtotal,
  };
}

export function agruparBoleta(items: DespachoItemDetalle[]): BoletaAgrupada {
  const tortas = items.filter((it) => it.categoria === "Tortas");
  const resto = items.filter((it) => it.categoria !== "Tortas");

  const seccionesTorta: SeccionTorta[] = TIER_ORDEN.map((tier) => {
    const itemsTier = tortas
      .filter((it) => it.variante && VARIANTE_TIER[it.variante] === tier)
      .sort((a, b) => (a.tamanioOrden ?? 99) - (b.tamanioOrden ?? 99) || a.nombre.localeCompare(b.nombre));
    return {
      key: tier,
      label: TIER_LABEL[tier],
      abrev: TIER_ABREV[tier],
      lineas: itemsTier.map(aLinea),
      unidades: itemsTier.reduce((acc, it) => acc + it.cantidad, 0),
      subtotal: sumarSubtotal(itemsTier),
    };
  }).filter((s) => s.lineas.length > 0);

  const lineasResto: LineaBoleta[] = resto.map(aLinea);

  const totalUnidades = items.reduce((acc, it) => acc + it.cantidad, 0);

  return { seccionesTorta, lineasResto, totalUnidades };
}

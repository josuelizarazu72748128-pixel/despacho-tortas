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

// Para tortas con tamanio pero cuyo nombre NO sigue el patron "Molde X - Y"
// (ej. "Matilda", "Selva", "Moca": nombre propio directo). Mapa de respaldo
// codigo de molde -> etiqueta visible.
const MOLDE_LABEL: Record<string, string> = {
  "08": "8",
  "10": "10",
  "15": "15",
  "20": "20",
  "25": "25",
  "30": "30",
  "40": "40",
  "50": "50",
  TL: "Tercera larga",
  "08C": "8 cuadrado",
};

const RE_MOLDE_NOMBRE = /^Molde (.+) - (.+)$/;

// Abreviatura de la variante solo para que la linea entre en un renglon de la
// boleta (en el panel y las listas de precios se sigue mostrando el nombre
// completo). Solo match exacto: "Semi especial con crema PIL" no entra aqui
// a proposito, se queda igual.
const ETIQUETA_ABREV: Record<string, string> = {
  "Semi especial": "Semi",
  Especial: "Esp",
};

// "8 cuadrado" -> { molde: "8", cuadrado: true }. El molde cuadrado se marca
// con el caracter "■" (no un emoji: la termica no siempre lo imprime bien).
function extraerCuadrado(moldeLabel: string): { molde: string; cuadrado: boolean } {
  const match = /^(.+) cuadrado$/i.exec(moldeLabel);
  return match ? { molde: match[1], cuadrado: true } : { molde: moldeLabel, cuadrado: false };
}

// Nombre corto de la linea, solo para la boleta: "Molde 8 - Normal" -> "Molde 8 Normal",
// "Molde 15 - Semi especial" -> "Molde 15 Semi", "Molde 8 cuadrado - Semi especial" -> "Molde 8 Semi ■".
function nombreLinea(item: DespachoItemDetalle): string {
  const match = RE_MOLDE_NOMBRE.exec(item.nombre);
  if (match) {
    const [, moldeRaw, etiquetaRaw] = match;
    const { molde, cuadrado } = extraerCuadrado(moldeRaw);
    const etiqueta = ETIQUETA_ABREV[etiquetaRaw] ?? etiquetaRaw;
    return `Molde ${molde} ${etiqueta}${cuadrado ? " ■" : ""}`;
  }
  if (item.tamanio) {
    const moldeBase = MOLDE_LABEL[item.tamanio] ?? item.tamanio;
    const { molde, cuadrado } = extraerCuadrado(moldeBase);
    return `Molde ${molde} ${item.nombre}${cuadrado ? " ■" : ""}`;
  }
  return item.nombre;
}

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
    nombre: nombreLinea(item),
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

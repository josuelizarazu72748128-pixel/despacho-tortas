import type { DespachoItemDetalle } from "./types";

// Unica agrupacion/total de la boleta: las 3 secciones de "Tortas", imitando
// la nota de venta escrita a mano. Todo lo demas (Partidas y minis, Pays,
// Brazos, Masas, Vasos, Otros, Insumos, Edificio, Heladeria) va suelto, sin
// encabezado ni total propio.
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

// Etiquetas "base" de cada tipo: si el nombre del producto trae exactamente
// esta etiqueta despues de "Molde X - ", es el molde liso del tipo (sin
// sabor/nombre propio) y la linea no repite nada mas que el molde.
const ETIQUETAS_BASE = new Set(["normal", "semi especial", "especial"]);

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

function quitarAcentos(valor: string): string {
  return valor.normalize("NFD").replace(/\p{Diacritic}/gu, "");
}

function textoLinea(item: DespachoItemDetalle): string {
  const match = RE_MOLDE_NOMBRE.exec(item.nombre);
  if (match) {
    const [, molde, etiqueta] = match;
    const esBase = ETIQUETAS_BASE.has(quitarAcentos(etiqueta.toLowerCase()));
    return esBase ? `${item.cantidad} x ${molde}` : `${item.cantidad} x ${molde} ${etiqueta}`;
  }
  if (item.tamanio) {
    const molde = MOLDE_LABEL[item.tamanio] ?? item.tamanio;
    return `${item.cantidad} x ${molde} ${item.nombre}`;
  }
  return `${item.cantidad} x ${item.nombre}`;
}

function sumarSubtotal(items: DespachoItemDetalle[]): number | null {
  const haySubtotal = items.some((it) => it.subtotal !== null);
  return haySubtotal ? items.reduce((acc, it) => acc + (it.subtotal ?? 0), 0) : null;
}

export interface LineaBoleta {
  id: string;
  texto: string;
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
      lineas: itemsTier.map((it) => ({ id: it.id, texto: textoLinea(it) })),
      unidades: itemsTier.reduce((acc, it) => acc + it.cantidad, 0),
      subtotal: sumarSubtotal(itemsTier),
    };
  }).filter((s) => s.lineas.length > 0);

  const lineasResto: LineaBoleta[] = resto.map((it) => ({ id: it.id, texto: textoLinea(it) }));

  const totalUnidades = items.reduce((acc, it) => acc + it.cantidad, 0);

  return { seccionesTorta, lineasResto, totalUnidades };
}

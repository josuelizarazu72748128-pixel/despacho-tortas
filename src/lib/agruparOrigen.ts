import { ORIGENES, ORIGEN_LABEL, type OrigenProducto } from "./types";

interface ItemConOrigen {
  origen: OrigenProducto;
  subtotal: number | null;
}

export interface GrupoOrigen<T> {
  origen: OrigenProducto;
  label: string;
  items: T[];
  subtotal: number | null;
}

// Agrupa items de una boleta/resumen en las 3 secciones (Repostería/Edificio/
// Heladería), con subtotal por sección. Las secciones vacías no se incluyen.
// subtotal = null si NINGUN item de esa sección tiene precio (destino INTERNO).
export function agruparPorOrigen<T extends ItemConOrigen>(items: T[]): GrupoOrigen<T>[] {
  return ORIGENES.map((origen) => {
    const itemsOrigen = items.filter((it) => it.origen === origen);
    const haySubtotal = itemsOrigen.some((it) => it.subtotal !== null);
    const subtotal = haySubtotal ? itemsOrigen.reduce((acc, it) => acc + (it.subtotal ?? 0), 0) : null;
    return { origen, label: ORIGEN_LABEL[origen], items: itemsOrigen, subtotal };
  }).filter((g) => g.items.length > 0);
}

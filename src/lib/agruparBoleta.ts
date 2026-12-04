import type { DespachoItemDetalle } from "./types";
import { agruparPorOrigen } from "./agruparOrigen";

// Las 3 secciones en las que se divide "Tortas" en la boleta, imitando la
// nota de venta escrita a mano. El resto de categorias (Partidas y minis,
// Pays, Brazos, Masas, Vasos, Otros, Insumos, Edificio, Heladeria) no tiene
// este concepto y se sigue agrupando por origen, como ya hacia agruparOrigen.
type Tier = "NORMALES" | "SEMI_ESPECIALES" | "ESPECIALES";

const TIER_LABEL: Record<Tier, string> = {
  NORMALES: "Normales",
  SEMI_ESPECIALES: "Semi especiales",
  ESPECIALES: "Especiales",
};

const TIER_ORDEN: Tier[] = ["NORMALES", "SEMI_ESPECIALES", "ESPECIALES"];

const VARIANTE_TIER: Record<string, Tier> = {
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

export interface SeccionBoleta {
  key: string;
  label: string;
  lineas: LineaBoleta[];
  unidades: number;
  subtotal: number | null;
}

export interface ResumenLinea {
  label: string;
  cantidad: number;
  destacada: boolean;
}

export interface BoletaAgrupada {
  secciones: SeccionBoleta[];
  resumen: ResumenLinea[];
}

export function agruparBoleta(items: DespachoItemDetalle[]): BoletaAgrupada {
  const tortas = items.filter((it) => it.categoria === "Tortas");
  const resto = items.filter((it) => it.categoria !== "Tortas");

  const seccionesTorta: SeccionBoleta[] = TIER_ORDEN.map((tier) => {
    const itemsTier = tortas
      .filter((it) => it.variante && VARIANTE_TIER[it.variante] === tier)
      .sort((a, b) => (a.tamanioOrden ?? 99) - (b.tamanioOrden ?? 99) || a.nombre.localeCompare(b.nombre));
    return {
      key: tier,
      label: TIER_LABEL[tier],
      lineas: itemsTier.map((it) => ({ id: it.id, texto: textoLinea(it) })),
      unidades: itemsTier.reduce((acc, it) => acc + it.cantidad, 0),
      subtotal: sumarSubtotal(itemsTier),
    };
  }).filter((s) => s.lineas.length > 0);

  const gruposResto = agruparPorOrigen(resto);
  const seccionesResto: SeccionBoleta[] = gruposResto.map((grupo) => ({
    key: grupo.origen,
    label: grupo.label,
    lineas: grupo.items.map((it) => ({ id: it.id, texto: textoLinea(it) })),
    unidades: grupo.items.reduce((acc, it) => acc + it.cantidad, 0),
    subtotal: grupo.subtotal,
  }));

  const secciones = [...seccionesTorta, ...seccionesResto];

  const resumen: ResumenLinea[] = [];
  for (const seccion of seccionesTorta) {
    resumen.push({ label: seccion.label, cantidad: seccion.unidades, destacada: false });
  }
  if (seccionesTorta.length > 0) {
    const totalTortas = seccionesTorta.reduce((acc, s) => acc + s.unidades, 0);
    resumen.push({ label: "TOTAL TORTAS", cantidad: totalTortas, destacada: true });
  }

  const categoriaOrden: string[] = [];
  const categoriaCantidad = new Map<string, number>();
  for (const it of resto) {
    const clave = `${it.origen}::${it.categoria}`;
    if (!categoriaCantidad.has(clave)) {
      categoriaOrden.push(clave);
      categoriaCantidad.set(clave, 0);
    }
    categoriaCantidad.set(clave, categoriaCantidad.get(clave)! + it.cantidad);
  }
  for (const clave of categoriaOrden) {
    const categoria = clave.split("::")[1];
    resumen.push({ label: categoria, cantidad: categoriaCantidad.get(clave)!, destacada: false });
  }

  const totalUnidades = items.reduce((acc, it) => acc + it.cantidad, 0);
  resumen.push({ label: "TOTAL UNIDADES", cantidad: totalUnidades, destacada: true });

  return { secciones, resumen };
}

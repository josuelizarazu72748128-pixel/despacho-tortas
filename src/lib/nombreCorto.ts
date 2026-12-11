// Nombre corto de un producto de "Tortas", compartido entre la boleta
// impresa/pantalla (ver agruparBoleta.ts) y la cuadricula de la pantalla de
// despacho: "Molde 8 - Normal" -> "Molde 8 Normal", "Molde 15 - Semi especial"
// -> "Molde 15 Semi", "Molde 8 cuadrado - Semi especial" -> "Molde 8 Semi ■".
// En el panel y las listas de precios se sigue mostrando el nombre completo
// (item.nombre tal cual), esto es solo para estas dos pantallas.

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

// Abreviatura de la variante solo para que el nombre entre en un renglon (en
// el panel y las listas de precios se sigue mostrando el nombre completo).
// Solo match exacto: "Semi especial con crema PIL" no entra aqui a proposito,
// se queda igual.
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

export function nombreCorto(item: { nombre: string; tamanio: string | null }): string {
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

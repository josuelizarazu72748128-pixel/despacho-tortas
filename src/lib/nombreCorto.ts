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

// Igual que nombreCorto() pero sin la palabra "Molde", solo para el texto
// dentro del boton cuadrado/rectangular de la pantalla de despacho (ver
// ProductCard) y su teclado de cantidad: "Molde 8 - Normal" -> "8 Normal",
// "Molde 8 cuadrado - Semi especial" -> "8 Semi ■". La boleta impresa sigue
// usando nombreCorto() tal cual, sin tocar.
const ETIQUETA_ABREV_BOTON: Record<string, string> = {
  ...ETIQUETA_ABREV,
  "Oreo y Maracuyá": "Oreo",
  "Rosa Negra": "Rosa negra",
  "Semi especial con crema PIL": "Semi PIL",
};

export function nombreBoton(item: { nombre: string; tamanio: string | null }): string {
  const match = RE_MOLDE_NOMBRE.exec(item.nombre);
  if (match) {
    const [, moldeRaw, etiquetaRaw] = match;
    const { molde, cuadrado } = extraerCuadrado(moldeRaw);
    const etiqueta = ETIQUETA_ABREV_BOTON[etiquetaRaw] ?? etiquetaRaw;
    return `${molde} ${etiqueta}${cuadrado ? " ■" : ""}`;
  }
  if (item.tamanio) {
    const moldeBase = MOLDE_LABEL[item.tamanio] ?? item.tamanio;
    const { molde, cuadrado } = extraerCuadrado(moldeBase);
    return `${molde} ${item.nombre}${cuadrado ? " ■" : ""}`;
  }
  return item.nombre;
}

// true si el producto es la variante "cuadrada" de un molde (ej. "Molde 8
// cuadrado - Normal", tamanio "08C"): en pantalla va primero que su
// contraparte redonda del mismo tamanio (ver ProductCard/despacho), para que
// se vea de inmediato que hay dos moldes distintos del mismo numero. En la
// boleta impresa el orden no cambia.
export function esCuadrado(item: { tamanio: string | null }): boolean {
  return item.tamanio?.endsWith("C") ?? false;
}

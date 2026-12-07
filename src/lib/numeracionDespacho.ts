// Numero de despacho nuevo: por destino, con su propio contador que se
// reinicia cada mes (o cada anio, ver Configuracion.reiniciarNumeracionMensual).
// Formato: "PREFIJO-AAMM-000" (mensual) o "PREFIJO-AA-000" (anual).

// Bolivia es UTC-4 fijo (sin horario de verano), igual offset que ya usa el
// resto de la app para delimitar "el dia"/"el mes" de un despacho.
const OFFSET_BOLIVIA_MS = 4 * 60 * 60 * 1000;

function anioYMesEnBolivia(fecha: Date): { anio: number; mes: number } {
  const desplazada = new Date(fecha.getTime() - OFFSET_BOLIVIA_MS);
  return { anio: desplazada.getUTCFullYear(), mes: desplazada.getUTCMonth() + 1 };
}

/** "2612" (mensual) o "26" (anual), segun la fecha de despacho (hora Bolivia). */
export function periodoDespacho(fecha: Date, reiniciarMensual: boolean): string {
  const { anio, mes } = anioYMesEnBolivia(fecha);
  const aa = String(anio % 100).padStart(2, "0");
  return reiniciarMensual ? `${aa}${String(mes).padStart(2, "0")}` : aa;
}

/** "RIL-2612-001" */
export function formatearCodigoDespacho(prefijo: string, periodo: string, numeroEnPeriodo: number): string {
  return `${prefijo}-${periodo}-${String(numeroEnPeriodo).padStart(3, "0")}`;
}

/** Texto a mostrar: el codigo nuevo si ya lo tiene, o "#123" (numero viejo) si es un despacho de antes de este cambio. */
export function etiquetaDespacho(despacho: { codigo: string | null; numero: number }): string {
  return despacho.codigo ?? `#${despacho.numero}`;
}

/** 3 letras en mayuscula a partir del nombre de un destino nuevo, ej. "Rilma" -> "RIL". */
export function derivarPrefijoBase(nombre: string): string {
  const limpio = nombre
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  const base = limpio.slice(0, 3);
  return base.padEnd(3, "X");
}

/** Variantes a probar si la base ya esta tomada por otro destino, en orden. */
export function* variantesPrefijo(nombre: string): Generator<string> {
  const base = derivarPrefijoBase(nombre);
  yield base;
  for (let n = 2; n <= 9; n++) {
    yield `${base.slice(0, 2)}${n}`;
  }
  for (let n = 10; n <= 99; n++) {
    yield `${base.slice(0, 1)}${n}`;
  }
}

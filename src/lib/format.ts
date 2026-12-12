/** Solo el numero con 2 decimales, sin "Bs" (para lineas de boleta tipo recibo). */
export function formatNumero(value: number | null): string {
  if (value === null) return "—";
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString("es-BO", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

export function formatBs(value: number | null): string {
  if (value === null) return "—";
  return `Bs ${formatNumero(value)}`;
}

export function formatDateTime(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleString("es-BO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

/** Solo la hora, ej. "13:14" (historial agrupado por dia: ver B3 del rediseño). */
export function formatHora(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleTimeString("es-BO", { hour: "2-digit", minute: "2-digit" });
}

export function formatDate(iso: string | Date): string {
  const d = typeof iso === "string" ? new Date(iso) : iso;
  return d.toLocaleDateString("es-BO", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
  });
}

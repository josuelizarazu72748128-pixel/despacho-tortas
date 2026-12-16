import type { DespachoDetalle } from "./types";
import { formatBs, formatDateTime } from "./format";
import { agruparPorOrigen } from "./agruparOrigen";

export function buildDispatchText(record: DespachoDetalle): string {
  const mostrarPrecios = record.destino.imprimirPrecios;
  const unidades = record.items.reduce((acc, it) => acc + it.cantidad, 0);
  const grupos = agruparPorOrigen(record.items);
  const lines = [
    `Gema Pastelería - Nota de despacho #${record.numero}`,
    `Lugar: ${record.destino.nombre}`,
    `Despachador: ${record.despachador} (${formatDateTime(record.despachadoEn)})`,
    `Chofer: ${record.chofer} (${formatDateTime(record.choferConfirmadoEn)})`,
    "",
  ];
  grupos.forEach((grupo, i) => {
    if (grupos.length > 1) lines.push(`-- ${grupo.label} --`);
    grupo.items.forEach((item) => {
      lines.push(
        mostrarPrecios ? `${item.cantidad} x ${item.nombre} — ${formatBs(item.subtotal)}` : `${item.cantidad} x ${item.nombre}`
      );
    });
    if (grupos.length > 1 && mostrarPrecios) {
      lines.push(`Subtotal ${grupo.label}: ${grupo.subtotal !== null ? formatBs(grupo.subtotal) : "—"}`);
    }
    if (i < grupos.length - 1) lines.push("");
  });
  if (record.extraMonto !== null) lines.push(`Extra: ${record.extraNota} — ${formatBs(record.extraMonto)}`);
  if (record.porcionesMonto !== null) {
    lines.push(
      mostrarPrecios
        ? `Porciones (${record.porciones}) — ${formatBs(record.porcionesMonto)}`
        : `Porciones: ${record.porciones}`
    );
  }
  lines.push("");
  lines.push(
    mostrarPrecios && record.total !== null
      ? `Total: ${formatBs(record.total)}`
      : `Total de unidades: ${unidades}`
  );
  if (record.notas) lines.push("", `Notas: ${record.notas}`);
  return lines.join("\n");
}

export function buildWhatsAppShareUrl(record: DespachoDetalle): string {
  const text = buildDispatchText(record);
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

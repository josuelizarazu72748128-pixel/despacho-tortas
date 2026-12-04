import { formatBs, formatDateTime } from "@/lib/format";
import { agruparBoleta } from "@/lib/agruparBoleta";
import type { DespachoDetalle } from "@/lib/types";

// Version para impresora termica de 80mm de la boleta: solo visible dentro
// de @media print (ver globals.css, clase .ticket). No usa colores ni
// utilidades de Tailwind a proposito, para que siempre salga en negro puro.
export default function BoletaTicket({ despacho }: { despacho: DespachoDetalle }) {
  const mostrarPrecios = despacho.destino.imprimirPrecios;
  const { seccionesTorta, lineasResto, totalUnidades } = agruparBoleta(despacho.items);

  return (
    <div className="ticket hidden print:block">
      <p className="ticket-empresa">Gema Pastelería</p>
      <p className="ticket-destino">{despacho.destino.nombre}</p>
      <div className="ticket-meta">
        <p>Despacho #{despacho.numero}</p>
        <p>{formatDateTime(despacho.fechaHora)}</p>
        <p>Chofer: {despacho.chofer}</p>
        <p>Despachador: {despacho.despachador}</p>
      </div>

      {despacho.estado === "ANULADO" && <p className="ticket-anulado">** ANULADO **</p>}
      {despacho.corrigeANumero && <p>Corrige al despacho #{despacho.corrigeANumero}</p>}
      {despacho.cargadoDespues && (
        <p className="ticket-anulado">CARGADO DESPUÉS — reg. {formatDateTime(despacho.registradoEn)}</p>
      )}

      <div className="ticket-sep" />

      {seccionesTorta.map((seccion) => (
        <div key={seccion.key}>
          <div className="ticket-grupo">
            <span>{seccion.label}</span>
            <span>
              {seccion.unidades} T. {seccion.abrev}
              {mostrarPrecios && ` ${seccion.subtotal !== null ? formatBs(seccion.subtotal) : "—"}`}
            </span>
          </div>
          {seccion.lineas.map((linea) => (
            <p key={linea.id} className="ticket-linea">
              {linea.texto}
            </p>
          ))}
        </div>
      ))}

      {lineasResto.map((linea) => (
        <p key={linea.id} className="ticket-linea">
          {linea.texto}
        </p>
      ))}

      <div className="ticket-sep" />

      <p className="ticket-total-unidades">TOTAL UNIDADES: {totalUnidades}</p>
      {mostrarPrecios && despacho.total !== null && (
        <div className="ticket-total-box">TOTAL {formatBs(despacho.total)}</div>
      )}

      {despacho.notas && <p className="ticket-notas">Notas: {despacho.notas}</p>}
    </div>
  );
}

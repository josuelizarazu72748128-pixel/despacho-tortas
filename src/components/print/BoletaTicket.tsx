import { formatBs, formatDateTime } from "@/lib/format";
import { agruparBoleta } from "@/lib/agruparBoleta";
import type { DespachoDetalle } from "@/lib/types";

// Version para impresora termica de 80mm de la boleta: solo visible dentro
// de @media print (ver globals.css, clase .ticket). No usa colores ni
// utilidades de Tailwind a proposito, para que siempre salga en negro puro.
export default function BoletaTicket({ despacho }: { despacho: DespachoDetalle }) {
  const mostrarPrecios = despacho.destino.imprimirPrecios;
  const { secciones, resumen } = agruparBoleta(despacho.items);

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

      <div className="ticket-sep" />

      {secciones.map((seccion) => (
        <div key={seccion.key}>
          <p className="ticket-grupo">{seccion.label}</p>
          {seccion.lineas.map((linea) => (
            <p key={linea.id} className="ticket-linea">
              {linea.texto}
            </p>
          ))}
          <div className="ticket-total-grupo">
            <span>Total {seccion.label.toLowerCase()}: {seccion.unidades}</span>
            {mostrarPrecios && (
              <span>{seccion.subtotal !== null ? formatBs(seccion.subtotal) : "—"}</span>
            )}
          </div>
        </div>
      ))}

      <div className="ticket-sep" />

      <p className="ticket-resumen-header">Resumen</p>
      {resumen.map((linea) => (
        <div
          key={linea.label}
          className={linea.destacada ? "ticket-resumen-destacada ticket-resumen-linea" : "ticket-resumen-linea"}
        >
          <span>{linea.label}:</span>
          <span>{linea.cantidad}</span>
        </div>
      ))}

      {mostrarPrecios && despacho.total !== null && (
        <div className="ticket-total-box">TOTAL {formatBs(despacho.total)}</div>
      )}

      {despacho.notas && <p className="ticket-notas">Notas: {despacho.notas}</p>}
    </div>
  );
}

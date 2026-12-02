import { formatBs, formatDateTime } from "@/lib/format";
import { agruparPorOrigen } from "@/lib/agruparOrigen";
import type { DespachoDetalle } from "@/lib/types";

// Version para impresora termica de 80mm de la boleta: solo visible dentro
// de @media print (ver globals.css, clase .ticket). No usa colores ni
// utilidades de Tailwind a proposito, para que siempre salga en negro puro.
export default function BoletaTicket({ despacho }: { despacho: DespachoDetalle }) {
  const mostrarPrecios = despacho.destino.imprimirPrecios;
  const unidades = despacho.items.reduce((acc, it) => acc + it.cantidad, 0);
  const grupos = agruparPorOrigen(despacho.items);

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

      {grupos.map((grupo) => (
        <div key={grupo.origen}>
          {grupos.length > 1 && <p className="ticket-grupo">{grupo.label}</p>}
          {grupo.items.map((it) => (
            <div key={it.id} className="ticket-row">
              <span className="ticket-col-cant">{it.cantidad}</span>
              <span className="ticket-col-nombre">{it.nombre}</span>
              {mostrarPrecios && <span className="ticket-col-monto">{formatBs(it.subtotal)}</span>}
            </div>
          ))}
          {grupos.length > 1 && mostrarPrecios && (
            <div className="ticket-row">
              <span className="ticket-col-cant" />
              <span className="ticket-col-nombre">Subtotal {grupo.label}</span>
              <span className="ticket-col-monto">{grupo.subtotal !== null ? formatBs(grupo.subtotal) : "—"}</span>
            </div>
          )}
          <div className="ticket-sep" />
        </div>
      ))}

      <div className="ticket-total-box">
        {mostrarPrecios && despacho.total !== null ? (
          <>TOTAL {formatBs(despacho.total)}</>
        ) : (
          <>TOTAL UNIDADES {unidades}</>
        )}
      </div>

      {despacho.notas && <p className="ticket-notas">Notas: {despacho.notas}</p>}
    </div>
  );
}

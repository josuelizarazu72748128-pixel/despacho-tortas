import { formatBs, formatNumero, formatDateTime } from "@/lib/format";
import { agruparBoleta, type LineaBoleta } from "@/lib/agruparBoleta";
import { etiquetaDespacho } from "@/lib/numeracionDespacho";
import BoletaQR from "@/components/print/BoletaQR";
import type { DespachoDetalle } from "@/lib/types";

// Cada producto ocupa dos renglones (nombre arriba, "cantidad x precio" con
// puntos de relleno y el subtotal abajo) cuando el destino muestra precios;
// si no, un solo renglon "cantidad x nombre", sin precio ni subtotal.
function LineaProducto({ linea, mostrarPrecios }: { linea: LineaBoleta; mostrarPrecios: boolean }) {
  if (!mostrarPrecios) {
    return (
      <p className="ticket-linea">
        {linea.cantidad} x {linea.nombre}
      </p>
    );
  }
  return (
    <div className="ticket-item">
      <p className="ticket-item-nombre">{linea.nombre}</p>
      <div className="ticket-item-detalle">
        <span>
          {linea.cantidad} x {formatNumero(linea.precioUnitario)}
        </span>
        <span className="ticket-dots" />
        <span>{formatNumero(linea.subtotal)}</span>
      </div>
    </div>
  );
}

// Version para impresora termica de 80mm de la boleta: solo visible dentro
// de @media print (ver globals.css, clase .ticket). No usa colores ni
// utilidades de Tailwind a proposito, para que siempre salga en negro puro.
export default function BoletaTicket({ despacho }: { despacho: DespachoDetalle }) {
  const mostrarPrecios = despacho.destino.imprimirPrecios;
  const { seccionesTorta, lineasResto, totalUnidades } = agruparBoleta(despacho.items);
  const hayResto = lineasResto.length > 0;

  return (
    <div className="ticket hidden print:block">
      <p className="ticket-empresa">Gema Pastelería</p>
      <p className="ticket-destino">{despacho.destino.nombre}</p>
      <p className="ticket-numero">N.º {etiquetaDespacho(despacho)}</p>
      <div className="ticket-meta">
        <p>{formatDateTime(despacho.fechaHora)}</p>
        <p>
          Chofer: {despacho.chofer} · Despachador: {despacho.despachador}
        </p>
      </div>

      {despacho.estado === "ANULADO" && <p className="ticket-anulado">** ANULADO **</p>}
      {despacho.corrigeANumero && <p>Corrige al despacho #{despacho.corrigeANumero}</p>}
      {despacho.cargadoDespues && (
        <p className="ticket-anulado">CARGADO DESPUÉS — reg. {formatDateTime(despacho.registradoEn)}</p>
      )}

      <div className="ticket-sep" />

      {seccionesTorta.map((seccion, i) => (
        <div key={seccion.key}>
          {i > 0 && <div className="ticket-sep" />}
          <div className="ticket-grupo">
            <span>{seccion.label}</span>
            <span>
              {seccion.unidades} T. {seccion.abrev}
            </span>
          </div>
          {seccion.lineas.map((linea) => (
            <LineaProducto key={linea.id} linea={linea} mostrarPrecios={mostrarPrecios} />
          ))}
          {mostrarPrecios && (
            <div className="ticket-subtotal-grupo">
              <span>Subtotal {seccion.label.toLowerCase()}</span>
              <span>{formatNumero(seccion.subtotal)}</span>
            </div>
          )}
        </div>
      ))}

      {hayResto && (
        <div>
          {seccionesTorta.length > 0 && <div className="ticket-sep" />}
          <p className="ticket-grupo-titulo">Otros</p>
          {lineasResto.map((linea) => (
            <LineaProducto key={linea.id} linea={linea} mostrarPrecios={mostrarPrecios} />
          ))}
        </div>
      )}

      {(despacho.extraMonto !== null || despacho.porcionesMonto !== null) && (
        <div>
          <div className="ticket-sep" />
          {/* El Extra siempre muestra su monto, aunque este destino no imprima
              precios en general (es un cargo puntual que se le debe avisar
              siempre a quien recibe la boleta). */}
          {despacho.extraMonto !== null && (
            <p className="ticket-linea-dotted">
              <span className="ticket-linea-dotted-nombre">Extra: {despacho.extraNota}</span>
              <span className="ticket-dots" />
              <span>{formatNumero(despacho.extraMonto)}</span>
            </p>
          )}
          {despacho.porcionesMonto !== null &&
            (mostrarPrecios ? (
              <p className="ticket-linea-dotted">
                <span className="ticket-linea-dotted-nombre">Porciones ({despacho.porciones})</span>
                <span className="ticket-dots" />
                <span>{formatNumero(despacho.porcionesMonto)}</span>
              </p>
            ) : (
              <p className="ticket-linea">Porciones: {despacho.porciones}</p>
            ))}
        </div>
      )}

      <div className="ticket-sep" />

      <div className="ticket-final">
        <p className="ticket-total-unidades">TOTAL UNIDADES: {totalUnidades}</p>
        {mostrarPrecios && despacho.total !== null && (
          <div className="ticket-total-box">TOTAL {formatBs(despacho.total)}</div>
        )}

        {despacho.notas && <p className="ticket-notas">Notas: {despacho.notas}</p>}

        {despacho.destino.imprimirQR && (
          <BoletaQR despachoId={despacho.id} codigo={etiquetaDespacho(despacho)} />
        )}
      </div>
    </div>
  );
}

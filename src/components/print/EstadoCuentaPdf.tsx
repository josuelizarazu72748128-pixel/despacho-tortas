import { formatBs, formatDate, formatDateTime } from "@/lib/format";
import { etiquetaDespacho } from "@/lib/numeracionDespacho";

export interface ProductoCuenta {
  productoId: string;
  nombre: string;
  categoriaNombre: string;
  tier: "NORMALES" | "SEMI_ESPECIALES" | "ESPECIALES" | null;
  cantidad: number;
  precio: number | null;
  subtotal: number | null;
}

export interface TierCuenta {
  tier: string;
  label: string;
  unidades: number;
  subtotal: number;
}

export interface DespachoCuenta {
  id: string;
  numero: number;
  codigo: string | null;
  fechaHora: string;
  cargadoDespues: boolean;
  unidades: number;
  total: number | null;
  items: { nombre: string; cantidad: number }[];
}

export interface PagoCuenta {
  id: string;
  fecha: string;
  monto: number;
  formaPago: "EFECTIVO" | "QR";
  recibidoPor: string;
}

export interface EstadoCuentaReporte {
  destino: { id: string; nombre: string; grupo: "EXTERNO" | "INTERNO" };
  periodo: { desde: string; hasta: string };
  productos: ProductoCuenta[];
  tiers: TierCuenta[];
  unidadesTotal: number;
  totalDespachado: number | null;
  pagos: PagoCuenta[];
  totalPagado: number | null;
  saldo: number | null;
  detalleDiario: DespachoCuenta[];
}

// Version letra carta del estado de cuenta, pensada para imprimir/guardar
// como PDF (window.print -> Guardar como PDF) y mandar por WhatsApp o
// correo. Solo visible dentro de @media print (ver globals.css, clase
// .pdf-reporte, pagina nombrada "pdf-carta" de tamano letter).
export default function EstadoCuentaPdf({ reporte }: { reporte: EstadoCuentaReporte }) {
  const esExterno = reporte.destino.grupo === "EXTERNO";
  const sinMovimientos = reporte.productos.length === 0;

  return (
    <div className="pdf-reporte hidden print:block">
      <p className="pdf-empresa">Gema Pastelería</p>
      <p className="pdf-sub">
        Estado de cuenta · {reporte.destino.nombre} · {formatDate(reporte.periodo.desde)} al{" "}
        {formatDate(reporte.periodo.hasta)}
      </p>

      <div className="pdf-resumen-grid">
        <div className="pdf-resumen-item">
          <span>Total despachado</span>
          <strong>{esExterno ? formatBs(reporte.totalDespachado) : `${reporte.unidadesTotal} unidades`}</strong>
        </div>
        {esExterno && (
          <>
            <div className="pdf-resumen-item">
              <span>Total pagado</span>
              <strong>{formatBs(reporte.totalPagado)}</strong>
            </div>
            <div className="pdf-resumen-item">
              <span>Unidades despachadas</span>
              <strong>{reporte.unidadesTotal}</strong>
            </div>
          </>
        )}
      </div>

      {esExterno && (
        <div className="pdf-saldo-box">
          <span>SALDO que debe hasta hoy</span>
          <span className="monto">{formatBs(reporte.saldo)}</span>
        </div>
      )}

      {sinMovimientos ? (
        <p className="pdf-seccion-titulo">No hay despachos guardados en este período.</p>
      ) : (
        <>
          <p className="pdf-seccion-titulo">Total por producto</p>
          <table className="pdf-tabla">
            <thead>
              <tr>
                <th>Producto</th>
                <th className="num">Cantidad</th>
                <th className="num">Precio</th>
                <th className="num">Subtotal</th>
              </tr>
            </thead>
            <tbody>
              {reporte.tiers.length > 0
                ? reporte.tiers.map((tier) => (
                    <TierFilas
                      key={tier.tier}
                      tier={tier}
                      productos={reporte.productos.filter((p) => p.tier === tier.tier)}
                    />
                  ))
                : null}
              {reporte.productos
                .filter((p) => p.tier === null)
                .map((p) => (
                  <tr key={p.productoId}>
                    <td>
                      {p.categoriaNombre} — {p.nombre}
                    </td>
                    <td className="num">{p.cantidad}</td>
                    <td className="num">{p.precio !== null ? formatBs(p.precio) : "—"}</td>
                    <td className="num">{p.subtotal !== null ? formatBs(p.subtotal) : "—"}</td>
                  </tr>
                ))}
            </tbody>
          </table>

          <p className="pdf-seccion-titulo">Detalle por día ({reporte.detalleDiario.length})</p>
          {reporte.detalleDiario.map((d) => (
            <div key={d.id} className="pdf-despacho">
              <div>
                <strong>{etiquetaDespacho(d)}</strong> · {formatDateTime(d.fechaHora)}
                {d.cargadoDespues && " · (cargado después)"}
                <div className="detalle">
                  {d.items.map((it) => `${it.cantidad} x ${it.nombre}`).join(", ")}
                </div>
              </div>
              <div>{d.total !== null ? formatBs(d.total) : `${d.unidades} und.`}</div>
            </div>
          ))}
        </>
      )}

      {esExterno && reporte.pagos.length > 0 && (
        <>
          <p className="pdf-seccion-titulo">Pagos recibidos ({reporte.pagos.length})</p>
          {reporte.pagos.map((p) => (
            <div key={p.id} className="pdf-despacho">
              <div>
                {formatDateTime(p.fecha)} · {p.formaPago === "EFECTIVO" ? "Efectivo" : "QR"} · Recibió{" "}
                {p.recibidoPor}
              </div>
              <div>{formatBs(p.monto)}</div>
            </div>
          ))}
        </>
      )}
    </div>
  );
}

function TierFilas({ tier, productos }: { tier: TierCuenta; productos: ProductoCuenta[] }) {
  return (
    <>
      {productos.map((p) => (
        <tr key={p.productoId}>
          <td>{p.nombre}</td>
          <td className="num">{p.cantidad}</td>
          <td className="num">{p.precio !== null ? formatBs(p.precio) : "—"}</td>
          <td className="num">{p.subtotal !== null ? formatBs(p.subtotal) : "—"}</td>
        </tr>
      ))}
      <tr className="pdf-tier-total">
        <td>Total {tier.label.toLowerCase()}</td>
        <td className="num">{tier.unidades}</td>
        <td />
        <td className="num">{formatBs(tier.subtotal)}</td>
      </tr>
    </>
  );
}

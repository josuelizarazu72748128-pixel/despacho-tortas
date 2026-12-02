import { formatBs } from "@/lib/format";

interface ProductoReporte {
  productoId: string;
  nombre: string;
  categoriaNombre: string;
  cantidad: number;
  precio: number | null;
  subtotal: number | null;
}

interface CuentaMesReporte {
  destino: { id: string; nombre: string };
  mes: string;
  productos: ProductoReporte[];
  unidadesTotal: number;
  total: number;
}

function etiquetaMes(mes: string) {
  const [anio, m] = mes.split("-");
  const nombres = [
    "enero", "febrero", "marzo", "abril", "mayo", "junio",
    "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
  ];
  return `${nombres[Number(m) - 1]} ${anio}`;
}

// Mismo patron que BoletaTicket: solo visible dentro de @media print, sin
// colores, pensado para 80mm.
export default function CuentaMesTicket({ reporte }: { reporte: CuentaMesReporte }) {
  return (
    <div className="ticket hidden print:block">
      <p className="ticket-empresa">Gema Pastelería</p>
      <p className="ticket-destino">{reporte.destino.nombre}</p>
      <div className="ticket-meta">
        <p>Cuenta del mes: {etiquetaMes(reporte.mes)}</p>
      </div>

      <div className="ticket-sep" />

      {reporte.productos.map((p) => (
        <div key={p.productoId} className="ticket-row">
          <span className="ticket-col-cant">{p.cantidad}</span>
          <span className="ticket-col-nombre">{p.nombre}</span>
          <span className="ticket-col-monto">{p.subtotal !== null ? formatBs(p.subtotal) : "—"}</span>
        </div>
      ))}

      <div className="ticket-sep" />

      <div className="ticket-row">
        <span className="ticket-col-cant" />
        <span className="ticket-col-nombre">Unidades</span>
        <span className="ticket-col-monto">{reporte.unidadesTotal}</span>
      </div>

      <div className="ticket-total-box">TOTAL {formatBs(reporte.total)}</div>
    </div>
  );
}

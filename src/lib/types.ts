export type GrupoDestino = "EXTERNO" | "INTERNO";

export type OrigenProducto = "REPOSTERIA" | "EDIFICIO" | "HELADERIA" | "INSUMOS";

export const ORIGENES: OrigenProducto[] = ["REPOSTERIA", "EDIFICIO", "HELADERIA", "INSUMOS"];

export const ORIGEN_LABEL: Record<OrigenProducto, string> = {
  REPOSTERIA: "Repostería",
  EDIFICIO: "Edificio",
  HELADERIA: "Heladería",
  INSUMOS: "Insumos",
};

export interface Destino {
  id: string;
  nombre: string;
  grupo: GrupoDestino;
  listaPrecioId: string | null;
  listaPrecioNombre: string | null;
  origenesOcultos: OrigenProducto[];
}

export type RolPersona = "CHOFER" | "DESPACHADOR";

export interface Persona {
  id: string;
  nombre: string;
  rol: RolPersona;
  activo: boolean;
}

export interface ProductoCatalogo {
  id: string;
  codigo: string;
  nombre: string;
  origen: OrigenProducto;
  precio: number | null; // null = sin precio todavia; se despacha igual, no suma al total
  tamanio: string | null;
  tamanioOrden: number | null;
  variante: string | null;
}

export interface CategoriaCatalogo {
  id: string;
  nombre: string;
  orden: number;
  origen: OrigenProducto;
  productos: ProductoCatalogo[];
}

export interface CatalogoResponse {
  destino: {
    id: string;
    nombre: string;
    grupo: GrupoDestino;
    listaPrecioNombre: string | null;
    origenesOcultos: OrigenProducto[];
  };
  categorias: CategoriaCatalogo[];
}

export interface ItemSeleccionado {
  productoId: string;
  nombre: string;
  origen: OrigenProducto;
  cantidad: number;
  precioUnitario: number | null;
  subtotal: number | null;
}

export interface DespachoItemDetalle {
  id: string;
  productoId: string;
  nombre: string;
  origen: OrigenProducto;
  categoria: string;
  variante: string | null;
  tamanio: string | null;
  tamanioOrden: number | null;
  cantidad: number;
  precioUnitario: number | null;
  subtotal: number | null;
}

export type FormaPago = "EFECTIVO" | "QR";

export interface PagoDespacho {
  id: string;
  fecha: string;
  monto: number;
  formaPago: FormaPago;
  recibidoPor: string;
}

export interface DespachoDetalle {
  id: string;
  numero: number;
  fechaHora: string;
  despachador: string;
  despachadorId: string;
  despachadoEn: string;
  chofer: string;
  choferId: string;
  choferConfirmadoEn: string;
  notas: string | null;
  estado: "GUARDADO" | "ANULADO";
  total: number | null; // null = destino INTERNO, solo se cuentan unidades
  // Temporal (mes de prueba): true = lo cargo el administrador despues, con
  // fechaHora distinta al momento real de registro (registradoEn).
  cargadoDespues: boolean;
  registradoEn: string;
  pago: PagoDespacho | null;
  motivoAnulacion: string | null;
  anuladoEn: string | null;
  anuladoPor: string | null;
  corrigeANumero: number | null;
  corregidoPorNumero: number | null;
  destino: { id: string; nombre: string; grupo: GrupoDestino; imprimirPrecios: boolean };
  items: DespachoItemDetalle[];
}

export interface HistorialDespacho {
  id: string;
  numero: number;
  destinoId: string;
  destinoNombre: string;
  fechaHora: string;
  despachador: string;
  despachadorId: string;
  despachadoEn: string;
  chofer: string;
  choferId: string;
  choferConfirmadoEn: string;
  estado: "GUARDADO" | "ANULADO";
  total: number | null;
  unidades: number;
  cargadoDespues: boolean;
  motivoAnulacion: string | null;
  anuladoEn: string | null;
  anuladoPor: string | null;
  corrigeANumero: number | null;
  corregidoPorNumero: number | null;
}

export interface HistorialResponse {
  fecha: string | null;
  // Siempre ordenado por fechaHora descendente (el mas reciente primero),
  // tanto sin filtros como al filtrar por lugar/chofer/despachador/fecha.
  despachos: HistorialDespacho[];
}

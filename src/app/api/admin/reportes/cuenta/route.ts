import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";
import { aCentavos, centavosADecimal } from "@/lib/dinero";
import { TIER_LABEL, TIER_ORDEN, VARIANTE_TIER, type Tier } from "@/lib/agruparBoleta";

const FECHA_REGEX = /^\d{4}-\d{2}-\d{2}$/;

export async function GET(req: Request) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { searchParams } = new URL(req.url);
  const destinoId = searchParams.get("destinoId");
  const desde = searchParams.get("desde"); // YYYY-MM-DD
  const hasta = searchParams.get("hasta"); // YYYY-MM-DD

  if (!destinoId) {
    return NextResponse.json({ error: "Falta destinoId" }, { status: 400 });
  }
  if (!desde || !FECHA_REGEX.test(desde) || !hasta || !FECHA_REGEX.test(hasta)) {
    return NextResponse.json({ error: "Faltan desde/hasta (formato YYYY-MM-DD)" }, { status: 400 });
  }

  const destino = await prisma.destino.findUnique({ where: { id: destinoId } });
  if (!destino) {
    return NextResponse.json({ error: "Destino no encontrado" }, { status: 404 });
  }

  // Bolivia es UTC-4; mismo offset fijo que ya usa el resto de la app
  // (historial, cuenta-mes original) para delimitar "el dia" en los reportes.
  const inicio = new Date(`${desde}T00:00:00.000-04:00`);
  const fin = new Date(`${hasta}T23:59:59.999-04:00`);
  if (inicio.getTime() > fin.getTime()) {
    return NextResponse.json({ error: "La fecha 'desde' no puede ser posterior a 'hasta'" }, { status: 400 });
  }

  // Los despachos anulados no cuentan para este reporte.
  const despachos = await prisma.despacho.findMany({
    where: { destinoId, estado: "GUARDADO", fechaHora: { gte: inicio, lte: fin } },
    include: {
      items: { include: { producto: { include: { categoria: true } } } },
      pago: true,
    },
    orderBy: { fechaHora: "asc" },
  });

  interface FilaProducto {
    productoId: string;
    nombre: string;
    categoriaNombre: string;
    categoriaOrden: number;
    tier: Tier | null;
    cantidad: number;
    precio: number | null;
    subtotalCentavos: number;
    huboSinPrecio: boolean;
  }

  const porProducto = new Map<string, FilaProducto>();
  for (const desp of despachos) {
    for (const it of desp.items) {
      const fila = porProducto.get(it.productoId) ?? {
        productoId: it.productoId,
        nombre: it.producto.nombre,
        categoriaNombre: it.producto.categoria.nombre,
        categoriaOrden: it.producto.categoria.orden,
        tier: it.producto.variante ? VARIANTE_TIER[it.producto.variante] ?? null : null,
        cantidad: 0,
        precio: null,
        subtotalCentavos: 0,
        huboSinPrecio: false,
      };
      fila.cantidad += it.cantidad;
      if (it.precioUnitario !== null) {
        fila.precio = Number(it.precioUnitario);
      } else {
        fila.huboSinPrecio = true;
      }
      if (it.subtotal !== null) {
        fila.subtotalCentavos += aCentavos(it.subtotal);
      }
      porProducto.set(it.productoId, fila);
    }
  }

  const todasLasFilas = Array.from(porProducto.values());
  const productos = todasLasFilas
    .sort((a, b) => a.categoriaOrden - b.categoriaOrden || a.nombre.localeCompare(b.nombre))
    .map((f) => ({
      productoId: f.productoId,
      nombre: f.nombre,
      categoriaNombre: f.categoriaNombre,
      tier: f.tier,
      cantidad: f.cantidad,
      precio: f.precio,
      subtotal: f.subtotalCentavos > 0 || !f.huboSinPrecio ? centavosADecimal(f.subtotalCentavos) : null,
    }));

  const tiers = TIER_ORDEN.map((tier) => {
    const filas = todasLasFilas.filter((f) => f.tier === tier);
    const unidades = filas.reduce((acc, f) => acc + f.cantidad, 0);
    const subtotalCentavos = filas.reduce((acc, f) => acc + f.subtotalCentavos, 0);
    return { tier, label: TIER_LABEL[tier], unidades, subtotal: centavosADecimal(subtotalCentavos) };
  }).filter((t) => t.unidades > 0);

  const unidadesTotal = todasLasFilas.reduce((acc, f) => acc + f.cantidad, 0);
  const totalDespachadoCentavos = despachos.reduce((acc, d) => acc + aCentavos(d.total), 0);

  // Ordenados por su numero de despacho (no por fecha/hora de registro), para
  // ver de un vistazo si falta alguno: primero los de antes de esta
  // numeracion (por fechaHora, ya vienen asi de la consulta), despues los
  // que ya tienen "codigo" (PREFIJO-AAMM-000), ordenados por ese texto.
  const legado = despachos.filter((d) => !d.codigo);
  const numerados = despachos.filter((d) => d.codigo).sort((a, b) => a.codigo!.localeCompare(b.codigo!));
  const detalleDiario = [...legado, ...numerados].map((d) => ({
    id: d.id,
    numero: d.numero,
    codigo: d.codigo,
    fechaHora: d.fechaHora,
    cargadoDespues: d.cargadoDespues,
    unidades: d.items.reduce((acc, it) => acc + it.cantidad, 0),
    total: d.total !== null ? Number(d.total) : null,
    items: d.items.map((it) => ({ nombre: it.producto.nombre, cantidad: it.cantidad })),
  }));

  let pagos: { id: string; fecha: Date; monto: number; formaPago: string; recibidoPor: string }[] = [];
  let totalPagadoCentavos = 0;
  if (destino.grupo === "EXTERNO") {
    const pagosDb = await prisma.pago.findMany({
      where: { destinoId, fecha: { gte: inicio, lte: fin } },
      orderBy: { fecha: "asc" },
    });
    pagos = pagosDb.map((p) => ({
      id: p.id,
      fecha: p.fecha,
      monto: Number(p.monto),
      formaPago: p.formaPago,
      recibidoPor: p.recibidoPor,
    }));
    totalPagadoCentavos = pagosDb.reduce((acc, p) => acc + aCentavos(p.monto), 0);
  }

  const esExterno = destino.grupo === "EXTERNO";

  return NextResponse.json({
    destino: { id: destino.id, nombre: destino.nombre, grupo: destino.grupo },
    periodo: { desde, hasta },
    productos,
    tiers,
    unidadesTotal,
    totalDespachado: esExterno ? centavosADecimal(totalDespachadoCentavos) : null,
    pagos: esExterno ? pagos : [],
    totalPagado: esExterno ? centavosADecimal(totalPagadoCentavos) : null,
    saldo: esExterno ? centavosADecimal(totalDespachadoCentavos - totalPagadoCentavos) : null,
    detalleDiario,
  });
}

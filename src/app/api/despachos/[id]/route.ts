import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;

  const despacho = await prisma.despacho.findUnique({
    where: { id },
    include: {
      destino: true,
      despachador: true,
      chofer: true,
      anuladoPor: true,
      correccionDe: { select: { numero: true } },
      corregidoPor: { select: { numero: true } },
      pago: true,
      items: {
        include: { producto: { include: { categoria: true } } },
        orderBy: [
          { origen: "asc" },
          { producto: { categoria: { orden: "asc" } } },
          { producto: { varianteOrden: "asc" } },
          { producto: { tamanioOrden: "asc" } },
          { producto: { nombre: "asc" } },
        ],
      },
    },
  });

  if (!despacho) {
    return NextResponse.json({ error: "Despacho no encontrado" }, { status: 404 });
  }

  return NextResponse.json({
    id: despacho.id,
    numero: despacho.numero,
    codigo: despacho.codigo,
    fechaHora: despacho.fechaHora,
    despachador: despacho.despachador.nombre,
    despachadorId: despacho.despachadorId,
    despachadoEn: despacho.despachadoEn,
    chofer: despacho.chofer.nombre,
    choferId: despacho.choferId,
    choferConfirmadoEn: despacho.choferConfirmadoEn,
    notas: despacho.notas,
    estado: despacho.estado,
    total: despacho.total !== null ? Number(despacho.total) : null,
    extraMonto: despacho.extraMonto !== null ? Number(despacho.extraMonto) : null,
    extraNota: despacho.extraNota,
    porciones: despacho.porciones,
    porcionesMonto: despacho.porcionesMonto !== null ? Number(despacho.porcionesMonto) : null,
    cargadoDespues: despacho.cargadoDespues,
    registradoEn: despacho.creadoEn,
    motivoAnulacion: despacho.motivoAnulacion,
    anuladoEn: despacho.anuladoEn,
    anuladoPor: despacho.anuladoPor?.nombre ?? null,
    corrigeANumero: despacho.correccionDe?.numero ?? null,
    corregidoPorNumero: despacho.corregidoPor?.numero ?? null,
    pago:
      despacho.pago === null
        ? null
        : {
            id: despacho.pago.id,
            fecha: despacho.pago.fecha,
            monto: Number(despacho.pago.monto),
            formaPago: despacho.pago.formaPago,
            recibidoPor: despacho.pago.recibidoPor,
          },
    destino: {
      id: despacho.destino.id,
      nombre: despacho.destino.nombre,
      grupo: despacho.destino.grupo,
      imprimirPrecios: despacho.destino.imprimirPrecios,
      imprimirQR: despacho.destino.imprimirQR,
    },
    items: despacho.items.map((it) => ({
      id: it.id,
      productoId: it.productoId,
      nombre: it.producto.nombre,
      origen: it.origen,
      categoria: it.producto.categoria.nombre,
      variante: it.producto.variante,
      tamanio: it.producto.tamanio,
      tamanioOrden: it.producto.tamanioOrden,
      cantidad: it.cantidad,
      precioUnitario: it.precioUnitario !== null ? Number(it.precioUnitario) : null,
      subtotal: it.subtotal !== null ? Number(it.subtotal) : null,
    })),
  });
}

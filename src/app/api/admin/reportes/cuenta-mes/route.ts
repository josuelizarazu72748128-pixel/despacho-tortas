import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { rechazarSiNoAdmin } from "@/lib/admin-guard";
import { aCentavos, centavosADecimal } from "@/lib/dinero";

const MES_REGEX = /^\d{4}-\d{2}$/;

export async function GET(req: Request) {
  const noAutorizado = await rechazarSiNoAdmin();
  if (noAutorizado) return noAutorizado;

  const { searchParams } = new URL(req.url);
  const destinoId = searchParams.get("destinoId");
  const mes = searchParams.get("mes"); // YYYY-MM

  if (!destinoId) {
    return NextResponse.json({ error: "Falta destinoId" }, { status: 400 });
  }
  if (!mes || !MES_REGEX.test(mes)) {
    return NextResponse.json({ error: "Falta mes (formato YYYY-MM)" }, { status: 400 });
  }

  const destino = await prisma.destino.findUnique({ where: { id: destinoId } });
  if (!destino) {
    return NextResponse.json({ error: "Destino no encontrado" }, { status: 404 });
  }

  const [anioStr, mesStr] = mes.split("-");
  const anio = Number(anioStr);
  const mesNum = Number(mesStr);
  const inicio = new Date(`${mes}-01T00:00:00.000-04:00`);
  const inicioMesSiguiente = new Date(mesNum === 12 ? `${anio + 1}-01-01T00:00:00.000-04:00` : `${anio}-${String(mesNum + 1).padStart(2, "0")}-01T00:00:00.000-04:00`);

  // Los despachos anulados no cuentan para este reporte.
  const items = await prisma.despachoItem.findMany({
    where: {
      despacho: {
        destinoId,
        estado: "GUARDADO",
        fechaHora: { gte: inicio, lt: inicioMesSiguiente },
      },
    },
    include: {
      producto: { include: { categoria: true } },
      despacho: { select: { fechaHora: true } },
    },
    orderBy: { despacho: { fechaHora: "asc" } },
  });

  interface Fila {
    productoId: string;
    nombre: string;
    categoriaNombre: string;
    categoriaOrden: number;
    cantidad: number;
    precio: number | null; // precio unitario mas reciente del mes (informativo)
    subtotalCentavos: number;
    huboSinPrecio: boolean;
  }

  const porProducto = new Map<string, Fila>();
  for (const it of items) {
    const fila = porProducto.get(it.productoId) ?? {
      productoId: it.productoId,
      nombre: it.producto.nombre,
      categoriaNombre: it.producto.categoria.nombre,
      categoriaOrden: it.producto.categoria.orden,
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

  const productos = Array.from(porProducto.values())
    .sort((a, b) => a.categoriaOrden - b.categoriaOrden || a.nombre.localeCompare(b.nombre))
    .map((f) => ({
      productoId: f.productoId,
      nombre: f.nombre,
      categoriaNombre: f.categoriaNombre,
      cantidad: f.cantidad,
      precio: f.precio,
      subtotal: f.subtotalCentavos > 0 || !f.huboSinPrecio ? centavosADecimal(f.subtotalCentavos) : null,
    }));

  const totalCentavos = productos.reduce((acc, p) => acc + aCentavos(p.subtotal), 0);
  const unidadesTotal = productos.reduce((acc, p) => acc + p.cantidad, 0);

  return NextResponse.json({
    destino: { id: destino.id, nombre: destino.nombre },
    mes,
    productos,
    unidadesTotal,
    total: centavosADecimal(totalCentavos),
  });
}

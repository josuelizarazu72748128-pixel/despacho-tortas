import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { aCentavos, calcularSubtotalCentavos, centavosADecimal } from "@/lib/dinero";
import { pinCoincide, pinTieneFormatoValido } from "@/lib/personaPin";
import { estaAutenticadoAdmin } from "@/lib/pin";
import { formatearCodigoDespacho, periodoDespacho } from "@/lib/numeracionDespacho";

interface ItemEntrada {
  productoId: string;
  cantidad: number;
}

interface CrearDespachoBody {
  destinoId: string;
  despachadorId: string;
  despachadorPin?: string;
  choferId: string;
  choferPin?: string;
  notas?: string;
  correccionDeId?: string;
  items: ItemEntrada[];
  // Casilla "Extra" (ver Destino.extraActivo): monto libre + nota corta.
  // Se rechaza si el destino no tiene la casilla encendida.
  extra?: { monto: number; nota: string };
  // Casilla de porciones (ver Destino.porcionesActivo): solo la cantidad; el
  // monto lo calcula el servidor con la tarifa vigente, nunca se confia en
  // un monto mandado por el cliente.
  porciones?: number;
  // Solo para carga admin de despachos con fecha anterior (ver
  // Configuracion.permitirCargaFechaAnterior). Se ignora/rechaza si quien
  // llama no tiene sesion admin valida: un despachador nunca puede setear
  // esto, sin importar lo que mande el cliente.
  fechaHora?: string;
}

export async function POST(req: Request) {
  let body: CrearDespachoBody;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "JSON invalido" }, { status: 400 });
  }

  const {
    destinoId,
    despachadorId,
    despachadorPin,
    choferId,
    choferPin,
    notas,
    correccionDeId,
    items,
    extra,
    porciones,
    fechaHora,
  } = body;

  if (!destinoId || typeof destinoId !== "string") {
    return NextResponse.json({ error: "Falta destinoId" }, { status: 400 });
  }
  if (!despachadorId || typeof despachadorId !== "string") {
    return NextResponse.json({ error: "Falta el despachador" }, { status: 400 });
  }
  if (!choferId || typeof choferId !== "string") {
    return NextResponse.json({ error: "Falta el chofer" }, { status: 400 });
  }
  if (!Array.isArray(items)) {
    return NextResponse.json({ error: "items debe ser una lista" }, { status: 400 });
  }

  const itemsValidos = items.filter(
    (it) => it && typeof it.productoId === "string" && Number.isInteger(it.cantidad) && it.cantidad > 0
  );

  const destino = await prisma.destino.findUnique({ where: { id: destinoId } });
  if (!destino || !destino.activo) {
    return NextResponse.json({ error: "Destino no encontrado" }, { status: 404 });
  }

  let extraValido: { monto: number; nota: string } | undefined;
  if (extra !== undefined && extra !== null) {
    if (!destino.extraActivo) {
      return NextResponse.json({ error: "Este destino no tiene activada la casilla Extra" }, { status: 400 });
    }
    const monto = Number(extra.monto);
    const nota = typeof extra.nota === "string" ? extra.nota.trim() : "";
    if (!Number.isFinite(monto) || monto <= 0 || !nota) {
      return NextResponse.json({ error: "El Extra necesita un monto mayor a 0 y una nota" }, { status: 400 });
    }
    extraValido = { monto, nota };
  }

  let porcionesValidas: number | undefined;
  if (porciones !== undefined && porciones !== null) {
    if (!destino.porcionesActivo) {
      return NextResponse.json({ error: "Este destino no tiene activada la casilla de porciones" }, { status: 400 });
    }
    if (!Number.isInteger(porciones) || porciones <= 0) {
      return NextResponse.json({ error: "Las porciones deben ser un numero entero mayor a 0" }, { status: 400 });
    }
    porcionesValidas = porciones;
  }

  if (itemsValidos.length === 0 && !extraValido && !porcionesValidas) {
    return NextResponse.json(
      { error: "El despacho no puede estar vacio. Agrega al menos un producto, Extra o porciones." },
      { status: 400 }
    );
  }

  const despachador = await prisma.persona.findUnique({ where: { id: despachadorId } });
  if (!despachador || !despachador.activo || despachador.rol !== "DESPACHADOR") {
    return NextResponse.json({ error: "Despachador no encontrado" }, { status: 404 });
  }

  const chofer = await prisma.persona.findUnique({ where: { id: choferId } });
  if (!chofer || !chofer.activo || chofer.rol !== "CHOFER") {
    return NextResponse.json({ error: "Chofer no encontrado" }, { status: 404 });
  }

  const config = await prisma.configuracion.upsert({
    where: { id: "global" },
    update: {},
    create: { id: "global" },
  });

  // Carga admin con fecha anterior: requiere sesion admin valida y el
  // interruptor encendido, sin importar lo que diga el cliente. Si se
  // cumple, no se pide ningun PIN (lo carga el administrador, no quien
  // despacho realmente).
  let fechaHoraBackdate: Date | undefined;
  if (fechaHora !== undefined) {
    const esAdmin = await estaAutenticadoAdmin();
    if (!esAdmin) {
      return NextResponse.json({ error: "No autorizado para cargar con fecha anterior" }, { status: 401 });
    }
    if (!config.permitirCargaFechaAnterior) {
      return NextResponse.json({ error: "La carga con fecha anterior está apagada" }, { status: 403 });
    }
    const parsed = new Date(fechaHora);
    if (Number.isNaN(parsed.getTime())) {
      return NextResponse.json({ error: "Fecha inválida" }, { status: 400 });
    }
    if (parsed.getTime() > Date.now()) {
      return NextResponse.json({ error: "La fecha no puede ser futura" }, { status: 400 });
    }
    fechaHoraBackdate = parsed;
  }
  const esCargaAdmin = fechaHoraBackdate !== undefined;

  if (!esCargaAdmin && config.pinDespachadorActivo) {
    if (!pinTieneFormatoValido(despachadorPin)) {
      return NextResponse.json({ error: "El PIN del despachador debe tener 4 digitos" }, { status: 400 });
    }
    if (!despachador.pinHash) {
      return NextResponse.json(
        { error: "Este despachador todavía no tiene PIN asignado. Pide al administrador que le asigne uno en el panel." },
        { status: 400 }
      );
    }
    if (!pinCoincide(despachadorPin, despachador.pinHash)) {
      return NextResponse.json({ error: "El PIN del despachador es incorrecto" }, { status: 401 });
    }
  }

  if (!esCargaAdmin && config.pinChoferActivo) {
    if (!pinTieneFormatoValido(choferPin)) {
      return NextResponse.json({ error: "El PIN del chofer debe tener 4 digitos" }, { status: 400 });
    }
    if (!chofer.pinHash) {
      return NextResponse.json(
        { error: "Este chofer todavía no tiene PIN asignado. Pide al administrador que le asigne uno en el panel." },
        { status: 400 }
      );
    }
    if (!pinCoincide(choferPin, chofer.pinHash)) {
      return NextResponse.json({ error: "El PIN del chofer es incorrecto" }, { status: 401 });
    }
  }

  let correccionDeIdValido: string | undefined;
  if (correccionDeId) {
    const original = await prisma.despacho.findUnique({
      where: { id: correccionDeId },
      include: { corregidoPor: true },
    });
    if (!original) {
      return NextResponse.json({ error: "El despacho que estás corrigiendo no existe" }, { status: 400 });
    }
    if (original.estado !== "ANULADO") {
      return NextResponse.json({ error: "Ese despacho todavía no está anulado" }, { status: 400 });
    }
    if (original.corregidoPor) {
      return NextResponse.json({ error: "Ese despacho ya tiene una corrección" }, { status: 409 });
    }
    correccionDeIdValido = correccionDeId;
  }

  const productoIds = itemsValidos.map((it) => it.productoId);

  const productos = await prisma.producto.findMany({
    where: { id: { in: productoIds } },
    include: {
      precios: destino.listaPrecioId ? { where: { listaPrecioId: destino.listaPrecioId } } : undefined,
    },
  });
  const productoPorId = new Map(productos.map((p) => [p.id, p]));

  for (const item of itemsValidos) {
    const producto = productoPorId.get(item.productoId);
    if (!producto || !producto.activo) {
      return NextResponse.json(
        { error: "Uno de los productos no esta disponible para este destino." },
        { status: 400 }
      );
    }
    if (destino.listaPrecioId) {
      const precio = producto.precios?.[0];
      if (!precio || !precio.incluido) {
        return NextResponse.json(
          { error: "Uno de los productos no esta disponible para este destino." },
          { status: 400 }
        );
      }
    }
  }

  let totalCentavos = 0;
  let hayPrecio = false;
  const datosItems = itemsValidos.map((item) => {
    const producto = productoPorId.get(item.productoId)!;
    const precio = destino.listaPrecioId ? producto.precios?.[0]?.precio ?? null : null;

    if (precio === null) {
      return {
        productoId: item.productoId,
        cantidad: item.cantidad,
        precioUnitario: null,
        subtotal: null,
        origen: producto.origen,
      };
    }

    hayPrecio = true;
    const subtotalCentavos = calcularSubtotalCentavos(precio, item.cantidad);
    totalCentavos += subtotalCentavos;
    return {
      productoId: item.productoId,
      cantidad: item.cantidad,
      precioUnitario: centavosADecimal(aCentavos(precio)),
      subtotal: centavosADecimal(subtotalCentavos),
      origen: producto.origen,
    };
  });

  let extraMontoCentavos: number | null = null;
  if (extraValido) {
    extraMontoCentavos = aCentavos(extraValido.monto);
    totalCentavos += extraMontoCentavos;
    hayPrecio = true;
  }

  let porcionesMontoCentavos: number | null = null;
  if (porcionesValidas) {
    porcionesMontoCentavos = calcularSubtotalCentavos(config.precioPorPorcionHeladeria, porcionesValidas);
    totalCentavos += porcionesMontoCentavos;
    hayPrecio = true;
  }

  const ahora = fechaHoraBackdate ?? new Date();

  // El codigo se genera por destino+periodo (ver DestinoContador), dentro de
  // la misma transaccion que crea el despacho: el upsert con increment deja
  // la fila del contador bloqueada hasta el commit, asi dos despachos del
  // mismo destino nunca pueden salir con el mismo numero aunque se guarden
  // al mismo tiempo. "Cargado despues" usa el periodo de la fecha elegida,
  // no el de hoy.
  const periodo = periodoDespacho(ahora, config.reiniciarNumeracionMensual);
  const despacho = await prisma.$transaction(async (tx) => {
    const contador = await tx.destinoContador.upsert({
      where: { destinoId_periodo: { destinoId, periodo } },
      update: { ultimo: { increment: 1 } },
      create: { destinoId, periodo, ultimo: 1 },
    });
    const codigo = formatearCodigoDespacho(destino.prefijo, periodo, contador.ultimo);

    return tx.despacho.create({
      data: {
        destinoId,
        despachadorId,
        despachadoEn: ahora,
        choferId,
        choferConfirmadoEn: ahora,
        notas: notas?.trim() || null,
        total: destino.grupo === "INTERNO" ? null : hayPrecio ? centavosADecimal(totalCentavos) : 0,
        extraMonto: extraMontoCentavos !== null ? centavosADecimal(extraMontoCentavos) : null,
        extraNota: extraValido?.nota ?? null,
        porciones: porcionesValidas ?? null,
        porcionesMonto: porcionesMontoCentavos !== null ? centavosADecimal(porcionesMontoCentavos) : null,
        correccionDeId: correccionDeIdValido,
        codigo,
        ...(fechaHoraBackdate ? { fechaHora: fechaHoraBackdate, cargadoDespues: true } : {}),
        items: { create: datosItems },
      },
    });
  }, { timeout: 15000 });

  // Nunca se devuelve el PIN (ni su hash): solo el id para navegar a la nota.
  return NextResponse.json({ id: despacho.id, numero: despacho.numero, codigo: despacho.codigo }, { status: 201 });
}

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const fecha = searchParams.get("fecha"); // YYYY-MM-DD, un solo dia
  const desde = searchParams.get("desde"); // YYYY-MM-DD, rango de fechas (historial)
  const hasta = searchParams.get("hasta"); // YYYY-MM-DD
  const destinoId = searchParams.get("destinoId");
  const choferId = searchParams.get("choferId");
  const despachadorId = searchParams.get("despachadorId");
  const origen = searchParams.get("origen"); // REPOSTERIA | EDIFICIO | HELADERIA

  const where: Record<string, unknown> = {};

  if (fecha) {
    const inicio = new Date(`${fecha}T00:00:00.000-04:00`);
    const fin = new Date(`${fecha}T23:59:59.999-04:00`);
    where.fechaHora = { gte: inicio, lte: fin };
  } else if (desde || hasta) {
    const rango: { gte?: Date; lte?: Date } = {};
    if (desde) rango.gte = new Date(`${desde}T00:00:00.000-04:00`);
    if (hasta) rango.lte = new Date(`${hasta}T23:59:59.999-04:00`);
    where.fechaHora = rango;
  }
  if (destinoId) where.destinoId = destinoId;
  if (choferId) where.choferId = choferId;
  if (despachadorId) where.despachadorId = despachadorId;
  if (origen) where.items = { some: { origen } };

  const despachos = await prisma.despacho.findMany({
    where,
    include: {
      destino: true,
      despachador: true,
      chofer: true,
      anuladoPor: true,
      correccionDe: { select: { numero: true } },
      corregidoPor: { select: { numero: true } },
      items: { select: { cantidad: true } },
    },
    orderBy: { fechaHora: "desc" },
  });

  // Plano y en el mismo orden que ya trae la consulta (fechaHora desc): el
  // despacho mas reciente siempre primero, sin reagrupar ni reordenar por
  // nombre de destino.
  const despachosPlanos = despachos.map((desp) => ({
    id: desp.id,
    numero: desp.numero,
    codigo: desp.codigo,
    destinoId: desp.destinoId,
    destinoNombre: desp.destino.nombre,
    fechaHora: desp.fechaHora,
    despachador: desp.despachador.nombre,
    despachadorId: desp.despachadorId,
    despachadoEn: desp.despachadoEn,
    chofer: desp.chofer.nombre,
    choferId: desp.choferId,
    choferConfirmadoEn: desp.choferConfirmadoEn,
    estado: desp.estado,
    total: desp.total !== null ? Number(desp.total) : null,
    unidades: desp.items.reduce((acc, it) => acc + it.cantidad, 0),
    cargadoDespues: desp.cargadoDespues,
    motivoAnulacion: desp.motivoAnulacion,
    anuladoEn: desp.anuladoEn,
    anuladoPor: desp.anuladoPor?.nombre ?? null,
    corrigeANumero: desp.correccionDe?.numero ?? null,
    corregidoPorNumero: desp.corregidoPor?.numero ?? null,
  }));

  return NextResponse.json({ fecha, despachos: despachosPlanos });
}

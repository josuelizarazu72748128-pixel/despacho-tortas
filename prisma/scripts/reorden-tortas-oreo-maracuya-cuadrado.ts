import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Script IDEMPOTENTE (solo upserts/updates puntuales, nunca deleteMany):
// 1) Renombra "Otras semi especiales" -> "Partidas y minis".
// 2) Asigna varianteOrden (NORMAL=1, SEMI=2, ESPECIAL=3, OREO_MARACUYA=4,
//    ROSA_NEGRA=5, SEMI_PIL=6) a los productos de Tortas existentes.
// 3) Separa "Oreo y Maracuyá" en dos productos ("Oreo" y "Maracuyá") por
//    molde, con los mismos precios/destinos que el producto combinado; el
//    producto combinado se desactiva (no se borra: ya tiene despachos).
// 4) Agrega "Molde 8 cuadrado" (Normal y Semi especial), a +1 Bs del molde 8
//    redondo de su categoria en cada lista, visible solo para Quintanilla,
//    Panamericana, Villa Pagador y Pucara.
// 5) Oculta todas las tortas normales (incluido el 8 cuadrado) para Edificio.
// No borra ni modifica ningun Despacho/DespachoItem ya guardado.
// ---------------------------------------------------------------------------

const VARIANTE_ORDEN: Record<string, number> = {
  NORMAL: 1,
  SEMI: 2,
  ESPECIAL: 3,
  OREO_MARACUYA: 4,
  ROSA_NEGRA: 5,
  SEMI_PIL: 6,
};

const TAMANIOS_OREO_MARACUYA = ["08", "10", "15", "20", "25", "30", "40"] as const;

const DESTINOS_CON_CUADRADO = new Set(["Quintanilla", "Panamericana", "Villa Pagador", "Pucara"]);

async function renombrarCategoria() {
  console.log('1) Renombrando "Otras semi especiales" -> "Partidas y minis"...');
  const actual = await prisma.categoria.findUnique({ where: { nombre: "Otras semi especiales" } });
  if (!actual) {
    console.log('  (sin cambio) no existe una categoria llamada "Otras semi especiales" — ¿ya se renombró?');
    return;
  }
  await prisma.categoria.update({ where: { id: actual.id }, data: { nombre: "Partidas y minis" } });
  console.log("  Listo.");
}

async function asignarVarianteOrden() {
  console.log("2) Asignando el orden de cada variante de Tortas...");
  for (const [variante, orden] of Object.entries(VARIANTE_ORDEN)) {
    const { count } = await prisma.producto.updateMany({ where: { variante }, data: { varianteOrden: orden } });
    console.log(`  ${variante} -> orden ${orden} (${count} producto(s))`);
  }
}

async function separarOreoMaracuya() {
  console.log('3) Separando "Oreo y Maracuyá" en dos productos por molde...');
  const categoriaTortas = await prisma.categoria.findUnique({ where: { nombre: "Tortas" } });
  if (!categoriaTortas) throw new Error('No existe la categoria "Tortas"');

  for (const tam of TAMANIOS_OREO_MARACUYA) {
    const original = await prisma.producto.findUnique({
      where: { codigo: `REP-EOM-${tam}` },
      include: { precios: true },
    });
    if (!original) {
      console.log(`  (sin cambio) no existe REP-EOM-${tam}`);
      continue;
    }

    const variantes: { sufijo: string; nombre: string }[] = [
      { sufijo: "OREO", nombre: "Oreo" },
      { sufijo: "MAR", nombre: "Maracuyá" },
    ];

    for (const v of variantes) {
      const codigo = `REP-${v.sufijo}-${tam}`;
      const nuevo = await prisma.producto.upsert({
        where: { codigo },
        update: {},
        create: {
          codigo,
          nombre: `Molde ${original.tamanio === "TL" ? "Tercera larga" : Number(tam)} - ${v.nombre}`,
          categoriaId: categoriaTortas.id,
          origen: "REPOSTERIA",
          tamanio: original.tamanio,
          tamanioOrden: original.tamanioOrden,
          variante: "OREO_MARACUYA",
          varianteOrden: VARIANTE_ORDEN.OREO_MARACUYA,
        },
      });
      for (const precioOriginal of original.precios) {
        await prisma.precio.upsert({
          where: { listaPrecioId_productoId: { listaPrecioId: precioOriginal.listaPrecioId, productoId: nuevo.id } },
          update: {},
          create: {
            listaPrecioId: precioOriginal.listaPrecioId,
            productoId: nuevo.id,
            precio: precioOriginal.precio,
            incluido: precioOriginal.incluido,
          },
        });
      }
      console.log(`  "${nuevo.nombre}" (${codigo}) listo, mismos precios que REP-EOM-${tam}`);
    }

    if (original.activo) {
      await prisma.producto.update({ where: { id: original.id }, data: { activo: false } });
      console.log(`  REP-EOM-${tam} desactivado (su historial ya guardado no cambia)`);
    }
  }
}

async function obtenerPrecioMas1(codigo: string) {
  const producto = await prisma.producto.findUnique({ where: { codigo }, include: { precios: true } });
  if (!producto) throw new Error(`No se encontró el producto ${codigo}`);
  const resultado: { listaId: string; precio: number | null; incluido: boolean }[] = [];
  for (const precio of producto.precios) {
    resultado.push({
      listaId: precio.listaPrecioId,
      precio: precio.precio !== null ? Number(precio.precio) + 1 : null,
      incluido: precio.incluido,
    });
  }
  return resultado;
}

async function agregarMolde8Cuadrado() {
  console.log('4) Agregando "Molde 8 cuadrado" (Normal y Semi especial)...');
  const categoriaTortas = await prisma.categoria.findUnique({ where: { nombre: "Tortas" } });
  if (!categoriaTortas) throw new Error('No existe la categoria "Tortas"');

  const molde8Normal = await prisma.producto.findUnique({ where: { codigo: "REP-NOR-08" } });
  const molde8Semi = await prisma.producto.findUnique({ where: { codigo: "REP-SEMI-08" } });
  if (!molde8Normal || !molde8Semi) throw new Error("No se encontró el molde 8 redondo (Normal o Semi especial)");

  const definiciones = [
    {
      codigo: "REP-NOR-08C",
      nombre: "Molde 8 cuadrado - Normal",
      variante: "NORMAL",
      basadoEn: "REP-NOR-08",
      tamanioOrden: molde8Normal.tamanioOrden,
    },
    {
      codigo: "REP-SEMI-08C",
      nombre: "Molde 8 cuadrado - Semi especial",
      variante: "SEMI",
      basadoEn: "REP-SEMI-08",
      tamanioOrden: molde8Semi.tamanioOrden,
    },
  ];

  const productosCreados: { id: string; codigo: string }[] = [];
  for (const def of definiciones) {
    const precios = await obtenerPrecioMas1(def.basadoEn);
    const producto = await prisma.producto.upsert({
      where: { codigo: def.codigo },
      update: {},
      create: {
        codigo: def.codigo,
        nombre: def.nombre,
        categoriaId: categoriaTortas.id,
        origen: "REPOSTERIA",
        tamanio: "08C",
        tamanioOrden: def.tamanioOrden,
        variante: def.variante,
        varianteOrden: VARIANTE_ORDEN[def.variante],
      },
    });
    productosCreados.push({ id: producto.id, codigo: def.codigo });
    for (const p of precios) {
      await prisma.precio.upsert({
        where: { listaPrecioId_productoId: { listaPrecioId: p.listaId, productoId: producto.id } },
        update: {},
        create: { listaPrecioId: p.listaId, productoId: producto.id, precio: p.precio, incluido: p.incluido },
      });
    }
    console.log(`  "${def.nombre}" (${def.codigo}) listo, +1 Bs sobre ${def.basadoEn} en cada lista`);
  }

  console.log("   Ocultando el 8 cuadrado para todos los destinos excepto Quintanilla/Panamericana/Villa Pagador/Pucara...");
  const destinos = await prisma.destino.findMany({ select: { id: true, nombre: true } });
  for (const destino of destinos) {
    if (DESTINOS_CON_CUADRADO.has(destino.nombre)) continue;
    for (const producto of productosCreados) {
      await prisma.destinoProductoOculto.upsert({
        where: { destinoId_productoId: { destinoId: destino.id, productoId: producto.id } },
        update: {},
        create: { destinoId: destino.id, productoId: producto.id },
      });
    }
  }
  console.log(`   Listo: solo visible para ${[...DESTINOS_CON_CUADRADO].join(", ")}.`);
}

async function ocultarNormalesParaEdificio() {
  console.log('5) Ocultando "Tortas normales" para Edificio...');
  const edificio = await prisma.destino.findUnique({ where: { nombre: "Edificio" } });
  if (!edificio) throw new Error('No existe el destino "Edificio"');

  const normales = await prisma.producto.findMany({ where: { variante: "NORMAL" }, select: { id: true, codigo: true } });
  for (const producto of normales) {
    await prisma.destinoProductoOculto.upsert({
      where: { destinoId_productoId: { destinoId: edificio.id, productoId: producto.id } },
      update: {},
      create: { destinoId: edificio.id, productoId: producto.id },
    });
  }
  console.log(`  Ocultos ${normales.length} producto(s) de "Tortas normales" para Edificio.`);
}

async function main() {
  await renombrarCategoria();
  await asignarVarianteOrden();
  await separarOreoMaracuya();
  await agregarMolde8Cuadrado();
  await ocultarNormalesParaEdificio();

  console.log("Listo. No se borró ni modificó ningún despacho ya guardado.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

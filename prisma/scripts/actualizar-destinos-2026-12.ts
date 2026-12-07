import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Script IDEMPOTENTE (solo updates/upserts, nunca deleteMany): aplica los
// cambios de destinos pedidos en diciembre 2026. No borra ni modifica ningun
// Despacho/DespachoItem ya guardado; renombrar un destino no toca su lista de
// precios, su historial ni su id.
// ---------------------------------------------------------------------------

// Nombre actual -> nombre nuevo. Solo se actualiza si el nombre actual existe
// tal cual (si ya se renombro antes, esto no hace nada: es seguro re-correr).
const RENOMBRES: { actual: string; nuevo: string }[] = [
  { actual: "Sacaba - Doña Charo", nuevo: "Charo" },
  { actual: "Sacaba - Doña Rilma", nuevo: "Rilma" },
  { actual: "La Cancha", nuevo: "Caseta" }, // "Caseta 15" es un destino distinto, no se toca
  { actual: "Cafetería", nuevo: "Omni" },
];

// Despues de los renombres, estos destinos deben quedar con
// imprimirPrecios=true. Todos los demas (incluidos Omni y Diva) quedan en el
// default (false).
const IMPRIMIR_PRECIOS_TRUE = ["Neyba", "Edith", "Quintanilla"]; // "Lidia" se crea con true directamente

async function aplicarRenombres() {
  for (const { actual, nuevo } of RENOMBRES) {
    const destino = await prisma.destino.findUnique({ where: { nombre: actual } });
    if (!destino) {
      console.log(`  (sin cambio) no existe un destino llamado "${actual}" — ¿ya se renombró?`);
      continue;
    }
    await prisma.destino.update({ where: { id: destino.id }, data: { nombre: nuevo } });
    console.log(`  "${actual}" -> "${nuevo}"`);
  }
}

async function crearDiva() {
  const existente = await prisma.destino.findUnique({ where: { nombre: "Diva" } });
  if (existente) {
    console.log('  (sin cambio) "Diva" ya existe');
    return;
  }
  // Omni ya debe estar renombrado para este punto del script.
  const omni = await prisma.destino.findUnique({ where: { nombre: "Omni" } });
  if (!omni || !omni.listaPrecioId) {
    throw new Error('No se encontró "Omni" (o no tiene lista de precios) para copiar su lista a "Diva"');
  }
  await prisma.destino.create({
    data: {
      nombre: "Diva",
      prefijo: "DIV",
      grupo: "EXTERNO",
      listaPrecioId: omni.listaPrecioId,
      imprimirPrecios: false,
    },
  });
  console.log('  "Diva" creado con la misma lista de precios que "Omni"');
}

async function crearLidia() {
  const existente = await prisma.destino.findUnique({ where: { nombre: "Lidia" } });
  if (existente) {
    console.log('  (sin cambio) "Lidia" ya existe');
    return;
  }
  const edith = await prisma.destino.findUnique({ where: { nombre: "Edith" } });
  if (!edith || !edith.listaPrecioId) {
    throw new Error('No se encontró "Edith" (o no tiene lista de precios) para copiar su lista a "Lidia"');
  }
  await prisma.destino.create({
    data: {
      nombre: "Lidia",
      prefijo: "LID",
      grupo: "EXTERNO",
      listaPrecioId: edith.listaPrecioId,
      origenesOcultos: ["REPOSTERIA", "HELADERIA"], // solo queda visible la pestaña Edificio
      imprimirPrecios: true,
    },
  });
  console.log('  "Lidia" creado (solo pestaña Edificio, precios de Colomi, boleta con precios)');
}

async function ajustarImprimirPrecios() {
  for (const nombre of IMPRIMIR_PRECIOS_TRUE) {
    const destino = await prisma.destino.findUnique({ where: { nombre } });
    if (!destino) {
      console.log(`  (sin cambio) no existe un destino llamado "${nombre}"`);
      continue;
    }
    await prisma.destino.update({ where: { id: destino.id }, data: { imprimirPrecios: true } });
    console.log(`  "${nombre}": imprimirPrecios = true`);
  }
}

async function main() {
  console.log("1) Renombrando destinos...");
  await aplicarRenombres();

  console.log('2) Creando "Diva" (cafetería de Doña Rilma, lista de Omni)...');
  await crearDiva();

  console.log('3) Creando "Lidia" (tienda de Colomi, solo Edificio, lista de Edith)...');
  await crearLidia();

  console.log('4) Encendiendo "Imprimir precios en la boleta" para Neyba, Edith y Quintanilla...');
  await ajustarImprimirPrecios();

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

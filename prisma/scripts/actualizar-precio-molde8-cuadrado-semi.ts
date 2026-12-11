import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Script IDEMPOTENTE (solo updates/upserts puntuales, nunca deleteMany):
// El molde 8 cuadrado semi especial (REP-SEMI-08C) pasaba a +1 Bs sobre el
// molde 8 semi redondo (REP-SEMI-08) de cada lista; ahora pasa a +2 Bs.
// El molde 8 cuadrado normal (REP-NOR-08C) NO cambia, sigue en +1 Bs.
// No borra ni modifica ningun Despacho/DespachoItem ya guardado: cada
// despacho guardado ya tiene su propio precioUnitario/subtotal fijado al
// momento de crearse, este script solo toca la lista de precios vigente.
// ---------------------------------------------------------------------------

async function main() {
  const base = await prisma.producto.findUnique({
    where: { codigo: "REP-SEMI-08" },
    include: { precios: true },
  });
  if (!base) throw new Error("No se encontró REP-SEMI-08 (molde 8 semi redondo)");

  const cuadrado = await prisma.producto.findUnique({ where: { codigo: "REP-SEMI-08C" } });
  if (!cuadrado) throw new Error("No se encontró REP-SEMI-08C (molde 8 cuadrado semi especial)");

  for (const precioBase of base.precios) {
    const nuevoPrecio = precioBase.precio !== null ? Number(precioBase.precio) + 2 : null;
    await prisma.precio.upsert({
      where: { listaPrecioId_productoId: { listaPrecioId: precioBase.listaPrecioId, productoId: cuadrado.id } },
      update: { precio: nuevoPrecio },
      create: {
        listaPrecioId: precioBase.listaPrecioId,
        productoId: cuadrado.id,
        precio: nuevoPrecio,
        incluido: precioBase.incluido,
      },
    });
    console.log(`  Lista ${precioBase.listaPrecioId}: REP-SEMI-08C -> ${nuevoPrecio ?? "sin precio"}`);
  }

  console.log("Listo: REP-SEMI-08C queda a molde 8 semi redondo + 2 Bs en cada lista.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

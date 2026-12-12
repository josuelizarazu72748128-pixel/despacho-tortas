import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// Nuevo producto: "Molde 8 cuadrado - Semi PIL" (pantalla: "8 Semi PIL ■",
// boleta: "Molde 8 Semi PIL ■" via nombreCorto/nombreBoton sin tocar esos
// archivos). +2 Bs sobre el molde 8 Semi PIL redondo (37 -> 39), igual que el
// resto de moldes cuadrados (+1 o +2 Bs sobre su base redonda). Solo visible
// para el destino "Quintanilla": se oculta explicitamente para todos los
// demas destinos (no solo Pucara/Villa Pagador, que es lo que ya se hace con
// el resto de "Semi especial con crema PIL").
async function main() {
  const base = await prisma.producto.findUnique({
    where: { codigo: "REP-PIL-08" },
    include: { precios: true },
  });
  if (!base) throw new Error("No se encontró REP-PIL-08 (molde 8 semi especial con crema PIL redondo)");

  const yaExiste = await prisma.producto.findUnique({ where: { codigo: "REP-PIL-08C" } });
  if (yaExiste) {
    console.log("REP-PIL-08C ya existe, no se crea de nuevo.");
    return;
  }

  const producto = await prisma.producto.create({
    data: {
      codigo: "REP-PIL-08C",
      nombre: "Molde 8 cuadrado - Semi PIL",
      origen: "REPOSTERIA",
      categoriaId: base.categoriaId,
      tamanio: "08C",
      tamanioOrden: base.tamanioOrden,
      variante: "SEMI_PIL",
      varianteOrden: base.varianteOrden,
    },
  });
  console.log(`Producto creado: ${producto.codigo} (${producto.id})`);

  // Precios: mismo patron que el molde redondo (una fila por lista), +2 Bs
  // sobre el precio de Quintanilla, incluido=false en el resto.
  for (const p of base.precios) {
    const precio = p.listaPrecioId === "cmwybxnum0009c6k4zbrntcki" ? 39 : p.precio;
    await prisma.precio.create({
      data: {
        listaPrecioId: p.listaPrecioId,
        productoId: producto.id,
        precio: p.precio === null ? null : precio,
        incluido: p.incluido,
      },
    });
  }
  console.log(`  Precios copiados de REP-PIL-08 (Quintanilla a 39 Bs, resto igual que el redondo)`);

  // Ocultar para todos los destinos excepto Quintanilla.
  const destinos = await prisma.destino.findMany({ select: { id: true, nombre: true } });
  let ocultos = 0;
  for (const destino of destinos) {
    if (destino.nombre === "Quintanilla") continue;
    await prisma.destinoProductoOculto.create({
      data: { destinoId: destino.id, productoId: producto.id },
    });
    ocultos++;
  }
  console.log(`  Oculto para ${ocultos} destino(s) (todos menos Quintanilla)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => prisma.$disconnect());

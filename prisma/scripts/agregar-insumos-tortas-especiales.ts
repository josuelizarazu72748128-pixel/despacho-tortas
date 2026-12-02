import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Script IDEMPOTENTE (solo upserts, nunca deleteMany/update de precios ya
// puestos por el admin): agrega la categoria/productos de Insumos, las 3
// tortas especiales exclusivas de Omni y Diva, ajusta origenesOcultos para
// que la pestana "Insumos" solo se vea en Edificio/Caseta/Heladeria/Rilma, y
// verifica que todos los pays esten disponibles para Omni y Diva. No borra ni
// modifica ningun Despacho/DespachoItem ya guardado, ni pisa un precio que el
// admin ya haya configurado en una corrida anterior.
// ---------------------------------------------------------------------------

const LISTAS_NOMBRES = ["Sacaba", "Colomi", "Quintanilla", "Caseta 15"] as const;

const INSUMOS_INICIALES: { codigo: string; nombre: string }[] = [
  { codigo: "REP-INS-DULCELECHE", nombre: "Dulce de leche" },
  { codigo: "REP-INS-CREMAPIL", nombre: "Crema PIL" },
  { codigo: "REP-INS-CREMAMASS", nombre: "Crema Mass Cream" },
  { codigo: "REP-INS-BOLSALECHE", nombre: "Bolsa de leche" },
  { codigo: "REP-INS-CAJAPEQ", nombre: "Caja pequeña" },
  { codigo: "REP-INS-CAJAMED", nombre: "Caja mediana" },
  { codigo: "REP-INS-CAJAGDE", nombre: "Caja grande" },
];

const TORTAS_ESPECIALES_OMNI_DIVA: { codigo: string; nombre: string; precio: number }[] = [
  { codigo: "REP-ESP-MATILDA", nombre: "Matilda", precio: 120 },
  { codigo: "REP-ESP-SELVA", nombre: "Selva", precio: 120 },
  { codigo: "REP-ESP-MOCA", nombre: "Moca", precio: 120 },
];

// Destinos donde SI debe verse la pestana "Insumos" (todos los demas la
// tienen oculta).
const DESTINOS_CON_INSUMOS = new Set(["Edificio", "Caseta", "Heladería", "Rilma"]);

// Destinos donde SI deben verse las tortas especiales (todos los demas las
// tienen ocultas via DestinoProductoOculto).
const DESTINOS_CON_TORTAS_ESPECIALES = new Set(["Omni", "Diva"]);

const PAYS_A_VERIFICAR: { codigo: string; nombre: string; precioSacaba: number }[] = [
  { codigo: "REP-PAY-G", nombre: "Pay grande", precioSacaba: 70 },
  { codigo: "REP-PAY-P", nombre: "Pay pequeño", precioSacaba: 35 },
  { codigo: "REP-PAYLIM-G", nombre: "Pay grande de limón", precioSacaba: 75 },
  { codigo: "REP-PAYLIM-P", nombre: "Pay pequeño de limón", precioSacaba: 46 },
  { codigo: "REP-PAYMOU-G", nombre: "Pay mousse grande", precioSacaba: 75 },
  { codigo: "REP-PAYMOU-P", nombre: "Pay mousse pequeño", precioSacaba: 41 },
];

async function obtenerListas() {
  const listas = await prisma.listaPrecio.findMany({
    where: { nombre: { in: LISTAS_NOMBRES as unknown as string[] } },
  });
  const porNombre = new Map(listas.map((l) => [l.nombre, l]));
  for (const nombre of LISTAS_NOMBRES) {
    if (!porNombre.has(nombre)) throw new Error(`No existe la lista de precio "${nombre}"`);
  }
  return porNombre;
}

async function crearInsumos(listas: Map<string, { id: string }>) {
  console.log('1) Creando categoria "Insumos" y sus 7 productos iniciales...');
  const ultima = await prisma.categoria.findFirst({ orderBy: { orden: "desc" } });
  const categoriaInsumos = await prisma.categoria.upsert({
    where: { nombre: "Insumos" },
    update: {},
    create: { nombre: "Insumos", orden: (ultima?.orden ?? 0) + 1, origen: "INSUMOS", activa: true },
  });

  for (const insumo of INSUMOS_INICIALES) {
    const producto = await prisma.producto.upsert({
      where: { codigo: insumo.codigo },
      update: {},
      create: {
        codigo: insumo.codigo,
        nombre: insumo.nombre,
        categoriaId: categoriaInsumos.id,
        origen: "INSUMOS",
      },
    });
    for (const nombreLista of LISTAS_NOMBRES) {
      const lista = listas.get(nombreLista)!;
      await prisma.precio.upsert({
        where: { listaPrecioId_productoId: { listaPrecioId: lista.id, productoId: producto.id } },
        update: {}, // nunca pisa un precio que el admin ya haya puesto
        create: { listaPrecioId: lista.id, productoId: producto.id, precio: null, incluido: true },
      });
    }
    console.log(`  "${insumo.nombre}" (${insumo.codigo}) listo, sin precio todavía`);
  }
}

async function crearTortasEspeciales(listas: Map<string, { id: string }>) {
  console.log('2) Creando las 3 tortas especiales de Omni y Diva (molde 15, categoria Tortas)...');
  const categoriaTortas = await prisma.categoria.findUnique({ where: { nombre: "Tortas" } });
  if (!categoriaTortas) throw new Error('No existe la categoria "Tortas"');

  const productosCreados: { id: string; codigo: string }[] = [];
  for (const torta of TORTAS_ESPECIALES_OMNI_DIVA) {
    const producto = await prisma.producto.upsert({
      where: { codigo: torta.codigo },
      update: {},
      create: {
        codigo: torta.codigo,
        nombre: torta.nombre,
        categoriaId: categoriaTortas.id,
        origen: "REPOSTERIA",
        tamanio: "15",
        tamanioOrden: 3,
        variante: "ESPECIAL",
      },
    });
    productosCreados.push({ id: producto.id, codigo: torta.codigo });
    for (const nombreLista of LISTAS_NOMBRES) {
      const lista = listas.get(nombreLista)!;
      await prisma.precio.upsert({
        where: { listaPrecioId_productoId: { listaPrecioId: lista.id, productoId: producto.id } },
        update: {}, // nunca pisa un precio que el admin ya haya puesto
        create: { listaPrecioId: lista.id, productoId: producto.id, precio: torta.precio, incluido: true },
      });
    }
    console.log(`  "${torta.nombre}" (${torta.codigo}) a Bs ${torta.precio} en todas las listas`);
  }

  console.log("   Ocultando estas 3 tortas para todos los destinos excepto Omni y Diva...");
  const destinos = await prisma.destino.findMany({ select: { id: true, nombre: true } });
  for (const destino of destinos) {
    if (DESTINOS_CON_TORTAS_ESPECIALES.has(destino.nombre)) continue;
    for (const producto of productosCreados) {
      await prisma.destinoProductoOculto.upsert({
        where: { destinoId_productoId: { destinoId: destino.id, productoId: producto.id } },
        update: {},
        create: { destinoId: destino.id, productoId: producto.id },
      });
    }
  }
  console.log(`   Listo: solo visibles para ${[...DESTINOS_CON_TORTAS_ESPECIALES].join(" y ")}.`);
}

async function ajustarPestanaInsumos() {
  console.log('3) Ajustando en que destinos se ve la pestaña "Insumos"...');
  const destinos = await prisma.destino.findMany({ select: { id: true, nombre: true, origenesOcultos: true } });
  for (const destino of destinos) {
    const deberiaVerla = DESTINOS_CON_INSUMOS.has(destino.nombre);
    const yaOculto = destino.origenesOcultos.includes("INSUMOS");
    if (deberiaVerla && yaOculto) {
      await prisma.destino.update({
        where: { id: destino.id },
        data: { origenesOcultos: destino.origenesOcultos.filter((o) => o !== "INSUMOS") },
      });
      console.log(`  "${destino.nombre}": ahora SI ve Insumos`);
    } else if (!deberiaVerla && !yaOculto) {
      await prisma.destino.update({
        where: { id: destino.id },
        data: { origenesOcultos: [...destino.origenesOcultos, "INSUMOS"] },
      });
      console.log(`  "${destino.nombre}": Insumos oculto`);
    }
  }
  console.log(`   Pestaña "Insumos" visible solo para: ${[...DESTINOS_CON_INSUMOS].join(", ")}.`);
}

async function verificarPaysOmniDiva(listas: Map<string, { id: string }>) {
  console.log("4) Verificando que todos los pays esten disponibles para Omni y Diva (lista Sacaba)...");
  const sacaba = listas.get("Sacaba")!;
  for (const pay of PAYS_A_VERIFICAR) {
    const producto = await prisma.producto.findUnique({ where: { codigo: pay.codigo } });
    if (!producto) {
      console.log(`  FALTA el producto ${pay.codigo} ("${pay.nombre}") — no existe, revisar manualmente.`);
      continue;
    }
    const precio = await prisma.precio.findUnique({
      where: { listaPrecioId_productoId: { listaPrecioId: sacaba.id, productoId: producto.id } },
    });
    if (!precio || !precio.incluido || precio.precio === null) {
      await prisma.precio.upsert({
        where: { listaPrecioId_productoId: { listaPrecioId: sacaba.id, productoId: producto.id } },
        update: { incluido: true, precio: precio?.precio ?? pay.precioSacaba },
        create: { listaPrecioId: sacaba.id, productoId: producto.id, precio: pay.precioSacaba, incluido: true },
      });
      console.log(`  Corregido: "${pay.nombre}" no estaba disponible en Sacaba, ahora si.`);
    } else {
      console.log(`  OK: "${pay.nombre}" ya esta disponible en Sacaba (Bs ${precio.precio}).`);
    }
  }
}

async function main() {
  const listas = await obtenerListas();
  await crearInsumos(listas);
  await crearTortasEspeciales(listas);
  await ajustarPestanaInsumos();
  await verificarPaysOmniDiva(listas);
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

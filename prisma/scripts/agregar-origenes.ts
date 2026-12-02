import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Script IDEMPOTENTE (solo upserts, nunca deleteMany): agrega al catalogo de
// esta app los productos de Edificio y Heladeria (leidos a mano de sus seeds,
// sin tocar esos proyectos), reorganiza "Vasos" dentro de "Otros", agrega
// "Masas especiales de 4 Bs" y ajusta los precios de la lista "Caseta 15".
// No borra ni modifica ningun Despacho/DespachoItem ya guardado.
// ---------------------------------------------------------------------------

const LISTAS_REPOSTERIA = ["Sacaba", "Colomi", "Quintanilla", "Caseta 15"] as const;
type ListaRepo = (typeof LISTAS_REPOSTERIA)[number];

// -- Catalogo de Edificio (una sola lista "General" en su app -> mismo precio
// en las 4 listas de repostoria). null = sin precio (conteo interno).
const EDIFICIO_MASAS: { codigo: string; nombre: string; precio: number | null }[] = [
  { codigo: "EDI-PAN-001", nombre: "Pan", precio: 0.6 },
  { codigo: "EDI-PAN-INT", nombre: "Pan integral", precio: 0.6 },
  { codigo: "EDI-CAUCAS", nombre: "Caucas", precio: 0.6 },
  { codigo: "EDI-DONA", nombre: "Dona", precio: 3.5 },
  { codigo: "EDI-ALF-VAI", nombre: "Alfajor de vainilla", precio: 3.5 },
  { codigo: "EDI-ALF-CHO", nombre: "Alfajor de chocolate", precio: 3.5 },
  { codigo: "EDI-EMP", nombre: "Empanada", precio: 3.5 },
  { codigo: "EDI-ROLLO", nombre: "Rollo", precio: 3.5 },
  { codigo: "EDI-LUNA", nombre: "Luna", precio: 4 },
  { codigo: "EDI-CUNAPE", nombre: "Cuñape", precio: 4 },
  { codigo: "EDI-CONO", nombre: "Cono", precio: 4 },
  { codigo: "EDI-CROI-DUL", nombre: "Croissant dulce", precio: 5 },
  { codigo: "EDI-CROI-QUE", nombre: "Croissant de queso", precio: 5 },
  { codigo: "EDI-EMP-INT", nombre: "Empanada integral", precio: 4 },
  { codigo: "EDI-EMP-ESP", nombre: "Empanada especial", precio: 4 },
  { codigo: "EDI-ROLLO-ESP", nombre: "Rollo especial", precio: 4 },
  { codigo: "EDI-ROLLO-GDE", nombre: "Rollo grande", precio: 30 },
  { codigo: "EDI-QUEQUE", nombre: "Queque", precio: 15 },
  { codigo: "EDI-BERLIN", nombre: "Berlín", precio: 7 },
  { codigo: "EDI-VALLE", nombre: "Valle", precio: 8 },
  { codigo: "EDI-BISCOCHO", nombre: "Biscocho", precio: null },
];

const EDIFICIO_BASES_PAY: { codigo: string; nombre: string }[] = [
  { codigo: "EDI-BASE-GDE-VAI", nombre: "Base de pay grande de vainilla" },
  { codigo: "EDI-BASE-GDE-CHO", nombre: "Base de pay grande de chocolate" },
  { codigo: "EDI-BASE-PEQ-VAI", nombre: "Base de pay pequeña de vainilla" },
  { codigo: "EDI-BASE-PEQ-CHO", nombre: "Base de pay pequeña de chocolate" },
];

// -- Catalogo de Heladeria. Codigo original (sin prefijo HEL-) + precio en
// Lista 1 / Lista 2 de su app. undefined = el producto no pertenece a esa
// lista en Heladeria (no se vende ahi) -> incluido:false en nuestra app.
interface ProductoHeladeria {
  codigoOriginal: string;
  nombre: string;
  lista1: number | null | undefined;
  lista2: number | null | undefined;
}

const HELADERIA_CHEESECAKE: ProductoHeladeria[] = [
  { codigoOriginal: "CHZ-FRU", nombre: "Cheesecake de frutilla", lista1: 90, lista2: 90 },
  { codigoOriginal: "CHZ-CHO", nombre: "Cheesecake de chocolate", lista1: 90, lista2: 90 },
  { codigoOriginal: "CHZ-ORE", nombre: "Cheesecake de Oreo", lista1: 90, lista2: 90 },
  { codigoOriginal: "CHZ-MAR", nombre: "Cheesecake de maracuyá", lista1: 90, lista2: 90 },
  { codigoOriginal: "CHZ-CAF", nombre: "Cheesecake de café", lista1: undefined, lista2: 90 },
];

const HELADERIA_MOUSSE: ProductoHeladeria[] = [
  { codigoOriginal: "MOU-FRU", nombre: "Mousse de frutilla", lista1: 8.0, lista2: 8.7 },
  { codigoOriginal: "MOU-CHO", nombre: "Mousse de chocolate", lista1: 8.0, lista2: 8.7 },
  { codigoOriginal: "MOU-ORE", nombre: "Mousse de Oreo", lista1: 8.0, lista2: 8.7 },
  { codigoOriginal: "MOU-MAR", nombre: "Mousse de maracuyá", lista1: 8.0, lista2: 8.7 },
];

const HELADERIA_MINI_PAYS: ProductoHeladeria[] = [
  { codigoOriginal: "MPY-LIM", nombre: "Mini pay de limón", lista1: 8.5, lista2: 8.7 },
  { codigoOriginal: "MPY-CHO", nombre: "Mini pay de chocolate", lista1: 8.5, lista2: 8.7 },
  { codigoOriginal: "MPY-MAR", nombre: "Mini pay de maracuyá", lista1: 8.5, lista2: 8.7 },
  { codigoOriginal: "MPY-DUR", nombre: "Mini pay de durazno", lista1: 8.5, lista2: undefined },
];

const HELADERIA_POSTRES: ProductoHeladeria[] = [
  { codigoOriginal: "POS-TRL", nombre: "Tres leches", lista1: 9.0, lista2: 9.0 },
  { codigoOriginal: "POS-TRC", nombre: "Tres leches de chocolate", lista1: 9.0, lista2: 9.0 },
  { codigoOriginal: "POS-MIL", nombre: "Mil hojas", lista1: 9.0, lista2: 9.0 },
  { codigoOriginal: "POS-TIR", nombre: "Tiramisú", lista1: 9.0, lista2: 9.0 },
  { codigoOriginal: "POS-BRC", nombre: "Brownie de chocolate", lista1: 9.5, lista2: 9.8 },
  { codigoOriginal: "POS-BRR", nombre: "Brownie red velvet", lista1: 9.5, lista2: 9.8 },
  { codigoOriginal: "POS-ECK", nombre: "Eckler", lista1: 8.5, lista2: undefined },
  { codigoOriginal: "POS-BOM", nombre: "Bombitas", lista1: 8.0, lista2: undefined },
  { codigoOriginal: "POS-DOR", nombre: "Dona rellena", lista1: 8.0, lista2: undefined },
  { codigoOriginal: "POS-TAR", nombre: "Tartaletas", lista1: 8.0, lista2: undefined },
];

const HELADERIA_MASAS: ProductoHeladeria[] = [
  { codigoOriginal: "MAS-EMP", nombre: "Empanada", lista1: 4.0, lista2: 4.0 },
  { codigoOriginal: "MAS-EMI", nombre: "Empanada integral", lista1: 4.0, lista2: undefined },
  { codigoOriginal: "MAS-ROL", nombre: "Rollo", lista1: 4.0, lista2: 4.0 },
  { codigoOriginal: "MAS-ALV", nombre: "Alfajor de vainilla", lista1: 4.0, lista2: 4.0 },
  { codigoOriginal: "MAS-ALC", nombre: "Alfajor de chocolate", lista1: 4.0, lista2: 4.0 },
  { codigoOriginal: "MAS-DON", nombre: "Dona", lista1: 4.0, lista2: 4.0 },
  { codigoOriginal: "MAS-CUQ", nombre: "Cuernos de queso", lista1: 4.0, lista2: 4.0 },
  { codigoOriginal: "MAS-CJQ", nombre: "Cuernos de jamón y queso", lista1: 4.0, lista2: 4.0 },
  { codigoOriginal: "MAS-CPZ", nombre: "Cuernos de pizza", lista1: 5.0, lista2: 5.0 },
  { codigoOriginal: "MAS-CUN", nombre: "Cuñapé", lista1: 4.0, lista2: 4.0 },
  { codigoOriginal: "MAS-VAL", nombre: "Valle", lista1: 4.0, lista2: undefined },
];

const HELADERIA_CONOS: ProductoHeladeria[] = [
  { codigoOriginal: "CON-PIL", nombre: "Conos de crema PIL (masa normal)", lista1: undefined, lista2: 4.0 },
  { codigoOriginal: "CON-MIL", nombre: "Cono de mil hojas (masa de mil hojas)", lista1: 6.0, lista2: undefined },
];

const HELADERIA_CROISSANT: ProductoHeladeria[] = [
  { codigoOriginal: "CRO-MAS", nombre: "Masa de croissant", lista1: null, lista2: undefined },
  { codigoOriginal: "CRO-QUE", nombre: "Croissant de queso", lista1: 5.5, lista2: undefined },
  { codigoOriginal: "CRO-JYQ", nombre: "Croissant de jamón y queso", lista1: 5.5, lista2: undefined },
  { codigoOriginal: "CRO-PIZ", nombre: "Croissant de pizza", lista1: 7.0, lista2: undefined },
  { codigoOriginal: "CRO-PZT", nombre: "Pizzeta", lista1: 9.0, lista2: undefined },
];

const HELADERIA_PIONONOS_QUEQUES: ProductoHeladeria[] = [
  { codigoOriginal: "PIQ-PCH", nombre: "Pionono de chocolate", lista1: 33.0, lista2: undefined },
  { codigoOriginal: "PIQ-PVA", nombre: "Pionono de vainilla", lista1: 33.0, lista2: undefined },
  { codigoOriginal: "PIQ-RGR", nombre: "Rollo grande", lista1: 28.0, lista2: 30.0 },
  { codigoOriginal: "PIQ-QUE", nombre: "Queque", lista1: 25.0, lista2: 25.0 },
  { codigoOriginal: "PIQ-TVM", nombre: "Torta vaso mil hojas", lista1: 12.0, lista2: undefined },
];

const HELADERIA_FLANES: ProductoHeladeria[] = [
  { codigoOriginal: "FLA-VAI", nombre: "Flan casero de vainilla", lista1: 82.0, lista2: 89.4 },
  { codigoOriginal: "FLA-CAF", nombre: "Flan casero de café", lista1: 82.0, lista2: 89.4 },
  { codigoOriginal: "FLA-CHF", nombre: "Chocoflan", lista1: 110.0, lista2: 116.0 },
];

const CATEGORIAS_HELADERIA: { nombre: string; orden: number; productos: ProductoHeladeria[] }[] = [
  { nombre: "Cheesecake (Heladería)", orden: 12, productos: HELADERIA_CHEESECAKE },
  { nombre: "Mousse (Heladería)", orden: 13, productos: HELADERIA_MOUSSE },
  { nombre: "Mini pays (Heladería)", orden: 14, productos: HELADERIA_MINI_PAYS },
  { nombre: "Postres (Heladería)", orden: 15, productos: HELADERIA_POSTRES },
  { nombre: "Masas (Heladería)", orden: 16, productos: HELADERIA_MASAS },
  { nombre: "Conos (Heladería)", orden: 17, productos: HELADERIA_CONOS },
  { nombre: "Croissant (Heladería)", orden: 18, productos: HELADERIA_CROISSANT },
  { nombre: "Piononos y queques (Heladería)", orden: 19, productos: HELADERIA_PIONONOS_QUEQUES },
  { nombre: "Flanes (Heladería)", orden: 20, productos: HELADERIA_FLANES },
];

// Mapeo pedido: si existe un destino/zona con el mismo nombre en la app de
// origen, usar esa lista; si no, usar la lista base de esa app.
// Edificio solo tiene una lista ("General") -> siempre esa, para las 4 listas.
// Heladeria: "Sacaba"/"Panamericana" -> Lista 1; "Quintanilla"/"Pucara"/
// "Villa Pagador" -> Lista 2; sin coincidencia ("Colomi","Caseta 15") -> Lista 1 (base).
const LISTA_HELADERIA_POR_LISTA_REPOSTERIA: Record<ListaRepo, "lista1" | "lista2"> = {
  Sacaba: "lista1",
  Colomi: "lista1",
  Quintanilla: "lista2",
  "Caseta 15": "lista1",
};

async function obtenerOCrearCategoria(nombre: string, orden: number, origen: "EDIFICIO" | "HELADERIA") {
  return prisma.categoria.upsert({
    where: { nombre },
    update: {},
    create: { nombre, orden, origen, activa: true },
  });
}

async function obtenerListasRepo() {
  const listas = await prisma.listaPrecio.findMany({
    where: { nombre: { in: LISTAS_REPOSTERIA as unknown as string[] } },
  });
  const porNombre = new Map(listas.map((l) => [l.nombre as ListaRepo, l]));
  for (const nombre of LISTAS_REPOSTERIA) {
    if (!porNombre.has(nombre)) throw new Error(`No existe la lista de precio "${nombre}"`);
  }
  return porNombre;
}

async function upsertProductoConPrecios(params: {
  codigo: string;
  nombre: string;
  categoriaId: string;
  origen: "EDIFICIO" | "HELADERIA";
  precioPorLista: Record<ListaRepo, number | null>;
  incluidoPorLista: Record<ListaRepo, boolean>;
  listas: Map<ListaRepo, { id: string }>;
}) {
  const { codigo, nombre, categoriaId, origen, precioPorLista, incluidoPorLista, listas } = params;

  const producto = await prisma.producto.upsert({
    where: { codigo },
    update: { nombre, categoriaId, origen },
    create: { codigo, nombre, categoriaId, origen },
  });

  for (const listaNombre of LISTAS_REPOSTERIA) {
    const lista = listas.get(listaNombre)!;
    await prisma.precio.upsert({
      where: { listaPrecioId_productoId: { listaPrecioId: lista.id, productoId: producto.id } },
      update: { precio: precioPorLista[listaNombre], incluido: incluidoPorLista[listaNombre] },
      create: {
        listaPrecioId: lista.id,
        productoId: producto.id,
        precio: precioPorLista[listaNombre],
        incluido: incluidoPorLista[listaNombre],
      },
    });
  }

  return producto;
}

async function agregarEdificio(listas: Map<ListaRepo, { id: string }>) {
  console.log("Agregando catalogo de Edificio...");
  const catMasas = await obtenerOCrearCategoria("Masas (Edificio)", 10, "EDIFICIO");
  const catBasesPay = await obtenerOCrearCategoria("Bases de pay (Edificio)", 11, "EDIFICIO");

  for (const p of EDIFICIO_MASAS) {
    const precioPorLista = Object.fromEntries(LISTAS_REPOSTERIA.map((l) => [l, p.precio])) as Record<
      ListaRepo,
      number | null
    >;
    const incluidoPorLista = Object.fromEntries(LISTAS_REPOSTERIA.map((l) => [l, true])) as Record<
      ListaRepo,
      boolean
    >;
    await upsertProductoConPrecios({
      codigo: p.codigo,
      nombre: p.nombre,
      categoriaId: catMasas.id,
      origen: "EDIFICIO",
      precioPorLista,
      incluidoPorLista,
      listas,
    });
  }

  for (const p of EDIFICIO_BASES_PAY) {
    // Siempre sin precio (conteo interno hacia la casa matriz), en las 4 listas.
    const precioPorLista = Object.fromEntries(LISTAS_REPOSTERIA.map((l) => [l, null])) as Record<
      ListaRepo,
      number | null
    >;
    const incluidoPorLista = Object.fromEntries(LISTAS_REPOSTERIA.map((l) => [l, true])) as Record<
      ListaRepo,
      boolean
    >;
    await upsertProductoConPrecios({
      codigo: p.codigo,
      nombre: p.nombre,
      categoriaId: catBasesPay.id,
      origen: "EDIFICIO",
      precioPorLista,
      incluidoPorLista,
      listas,
    });
  }
}

async function agregarHeladeria(listas: Map<ListaRepo, { id: string }>) {
  console.log("Agregando catalogo de Heladeria...");
  for (const grupo of CATEGORIAS_HELADERIA) {
    const categoria = await obtenerOCrearCategoria(grupo.nombre, grupo.orden, "HELADERIA");

    for (const p of grupo.productos) {
      const codigo = `HEL-${p.codigoOriginal}`;
      const precioPorLista: Record<ListaRepo, number | null> = {} as Record<ListaRepo, number | null>;
      const incluidoPorLista: Record<ListaRepo, boolean> = {} as Record<ListaRepo, boolean>;

      for (const listaNombre of LISTAS_REPOSTERIA) {
        const origenLista = LISTA_HELADERIA_POR_LISTA_REPOSTERIA[listaNombre];
        const valor = origenLista === "lista1" ? p.lista1 : p.lista2;
        if (valor === undefined) {
          // No pertenece a esa lista en Heladeria -> no se vende ahi.
          precioPorLista[listaNombre] = null;
          incluidoPorLista[listaNombre] = false;
        } else {
          precioPorLista[listaNombre] = valor; // puede ser null (sin precio, se despacha igual)
          incluidoPorLista[listaNombre] = true;
        }
      }

      await upsertProductoConPrecios({
        codigo,
        nombre: p.nombre,
        categoriaId: categoria.id,
        origen: "HELADERIA",
        precioPorLista,
        incluidoPorLista,
        listas,
      });
    }
  }
}

async function ajustarRepostería(listas: Map<ListaRepo, { id: string }>) {
  console.log("Ajustando catalogo de Reposteria (Vasos -> Otros, Masas especiales de 4 Bs, Caseta 15)...");

  const categoriaOtros = await prisma.categoria.findUnique({ where: { nombre: "Otros" } });
  const categoriaVasos = await prisma.categoria.findUnique({ where: { nombre: "Vasos" } });
  const categoriaMasas = await prisma.categoria.findUnique({ where: { nombre: "Masas" } });
  if (!categoriaOtros || !categoriaVasos || !categoriaMasas) {
    throw new Error("No se encontraron las categorias base de Reposteria (Otros/Vasos/Masas)");
  }

  // 1) Mover "Vaso" a "Otros" y desactivar la categoria "Vasos" (ya en 0 productos).
  await prisma.producto.update({
    where: { codigo: "REP-VASO" },
    data: { categoriaId: categoriaOtros.id },
  });
  await prisma.categoria.update({
    where: { id: categoriaVasos.id },
    data: { activa: false },
  });

  // 2) Nuevo producto "Masas especiales de 4 Bs", a 4 Bs en TODAS las listas,
  // incluida Caseta 15. "Masas especiales" (3.5) no se toca.
  const masEsp4 = await prisma.producto.upsert({
    where: { codigo: "REP-MASESP-4" },
    update: { nombre: "Masas especiales de 4 Bs", categoriaId: categoriaMasas.id },
    create: { codigo: "REP-MASESP-4", nombre: "Masas especiales de 4 Bs", categoriaId: categoriaMasas.id },
  });
  for (const listaNombre of LISTAS_REPOSTERIA) {
    const lista = listas.get(listaNombre)!;
    await prisma.precio.upsert({
      where: { listaPrecioId_productoId: { listaPrecioId: lista.id, productoId: masEsp4.id } },
      update: { precio: 4, incluido: true },
      create: { listaPrecioId: lista.id, productoId: masEsp4.id, precio: 4, incluido: true },
    });
  }

  // 3) Caseta 15 ve tambien "Otros" (Diseño y Brownie), con el precio de la
  // lista Sacaba (Vaso ya estaba incluido en Caseta 15 antes de moverse).
  const listaSacaba = listas.get("Sacaba")!;
  const listaCaseta15 = listas.get("Caseta 15")!;
  for (const codigo of ["REP-DISENO", "REP-BROWNIE"]) {
    const producto = await prisma.producto.findUnique({ where: { codigo } });
    if (!producto) throw new Error(`No se encontro el producto ${codigo}`);
    const precioSacaba = await prisma.precio.findUnique({
      where: { listaPrecioId_productoId: { listaPrecioId: listaSacaba.id, productoId: producto.id } },
    });
    if (!precioSacaba) throw new Error(`No se encontro el precio de ${codigo} en la lista Sacaba`);

    await prisma.precio.upsert({
      where: { listaPrecioId_productoId: { listaPrecioId: listaCaseta15.id, productoId: producto.id } },
      update: { precio: precioSacaba.precio, incluido: true },
      create: {
        listaPrecioId: listaCaseta15.id,
        productoId: producto.id,
        precio: precioSacaba.precio,
        incluido: true,
      },
    });
  }
}

async function ajustarDestinos() {
  console.log('Ocultando pestañas propias en destinos "Edificio" y "Heladería"...');
  await prisma.destino.update({
    where: { nombre: "Edificio" },
    data: { origenesOcultos: ["EDIFICIO"] },
  });
  await prisma.destino.update({
    where: { nombre: "Heladería" },
    data: { origenesOcultos: ["HELADERIA"] },
  });
}

async function main() {
  const listas = await obtenerListasRepo();
  await agregarEdificio(listas);
  await agregarHeladeria(listas);
  await ajustarRepostería(listas);
  await ajustarDestinos();
  console.log("Listo. No se borro ningun despacho ni producto existente.");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

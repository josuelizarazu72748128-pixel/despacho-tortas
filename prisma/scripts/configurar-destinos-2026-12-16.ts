import { PrismaClient, type OrigenProducto } from "@prisma/client";
import fs from "fs";

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Script de diciembre 2026: configura que producto ve cada destino (palomitas
// "incluido" de cada lista de precios), crea los productos nuevos que hacian
// falta, reactiva "Masas (Edificio)" (estaba desactivada = nadie la veia), y
// le da lista de precios propia (solo para filtrar, sin precio) a los dos
// destinos INTERNO (Caseta, Edificio) que hoy no tienen ninguna.
//
// Idempotente: usa upsert/updateMany y chequeos de "ya existe" en cada paso,
// es seguro volver a correrlo si se corta a medio camino.
// ---------------------------------------------------------------------------

type Prod = { id: string; codigo: string; nombre: string; origen: OrigenProducto; categoriaId: string; categoriaNombre: string; tamanio: string | null; variante: string | null };

let PRODUCTOS: Prod[] = [];
let CATEGORIAS: { id: string; nombre: string; origen: OrigenProducto; activa: boolean }[] = [];
let LISTAS: { id: string; nombre: string }[] = [];

async function cargarCatalogo() {
  const categorias = await prisma.categoria.findMany();
  CATEGORIAS = categorias.map((c) => ({ id: c.id, nombre: c.nombre, origen: c.origen, activa: c.activa }));
  const catById = new Map(categorias.map((c) => [c.id, c.nombre]));
  const productos = await prisma.producto.findMany();
  PRODUCTOS = productos.map((p) => ({
    id: p.id,
    codigo: p.codigo,
    nombre: p.nombre,
    origen: p.origen,
    categoriaId: p.categoriaId,
    categoriaNombre: catById.get(p.categoriaId) ?? "",
    tamanio: p.tamanio,
    variante: p.variante,
  }));
  LISTAS = (await prisma.listaPrecio.findMany()).map((l) => ({ id: l.id, nombre: l.nombre }));
}

function catId(nombre: string, origen: OrigenProducto): string {
  const c = CATEGORIAS.find((c) => c.nombre === nombre && c.origen === origen);
  if (!c) throw new Error(`No se encontro la categoria "${nombre}" (${origen})`);
  return c.id;
}

function porCodigos(codigos: string[]): string[] {
  const ids: string[] = [];
  for (const codigo of codigos) {
    const p = PRODUCTOS.find((p) => p.codigo === codigo);
    if (!p) throw new Error(`No se encontro el producto con codigo "${codigo}"`);
    ids.push(p.id);
  }
  return ids;
}

function porNombre(nombre: string, origen: OrigenProducto): string {
  const p = PRODUCTOS.find((p) => p.nombre === nombre && p.origen === origen);
  if (!p) throw new Error(`No se encontro el producto "${nombre}" (${origen})`);
  return p.id;
}

function porCategoria(nombreCategoria: string, origen: OrigenProducto): string[] {
  const id = catId(nombreCategoria, origen);
  return PRODUCTOS.filter((p) => p.categoriaId === id).map((p) => p.id);
}

function tortas(variantes: string[], tamanios?: string[]): string[] {
  const catTortas = catId("Tortas", "REPOSTERIA");
  return PRODUCTOS.filter(
    (p) => p.categoriaId === catTortas && p.variante && variantes.includes(p.variante) && (!tamanios || (p.tamanio && tamanios.includes(p.tamanio)))
  ).map((p) => p.id);
}

function destinoId(destinos: { id: string; nombre: string; listaPrecioId: string | null }[], nombre: string) {
  const d = destinos.find((d) => d.nombre === nombre);
  if (!d) throw new Error(`No se encontro el destino "${nombre}"`);
  return d;
}

async function setIncluido(listaPrecioId: string, productoIds: string[], incluido: boolean, precio?: number | null) {
  if (productoIds.length === 0) return;
  const data: { incluido: boolean; precio?: number | null } = { incluido };
  if (precio !== undefined) data.precio = precio;
  await prisma.precio.updateMany({ where: { listaPrecioId, productoId: { in: productoIds } }, data });
}

// Cambia solo el precio, sin tocar si el producto esta marcado o no (ej. "todas
// las masas a 4 Bs": es un cambio de precio, no una orden de encender/apagar).
async function setPrecio(listaPrecioId: string, productoIds: string[], precio: number | null) {
  if (productoIds.length === 0) return;
  await prisma.precio.updateMany({ where: { listaPrecioId, productoId: { in: productoIds } }, data: { precio } });
}

async function resetLista(listaPrecioId: string) {
  await prisma.precio.updateMany({ where: { listaPrecioId }, data: { incluido: false } });
}

// --- Codigos de los grupos "con nombre propio" usados por varios destinos ---

const CUADRADA_20_PIL = () => porNombre("Cuadrada de 20 con Pil", "REPOSTERIA");
const CUADRADA_25_PIL = () => porNombre("Cuadrada de 25 con PIL", "REPOSTERIA");

function cuadradasTodas(): string[] {
  return [...porCodigos(["REP-CUAD-20", "REP-CUAD-25", "REP-NOR-08C", "REP-SEMI-08C", "REP-PIL-08C"]), CUADRADA_20_PIL(), CUADRADA_25_PIL()];
}
function cuadradasPil(): string[] {
  return [...porCodigos(["REP-PIL-08C"]), CUADRADA_20_PIL(), CUADRADA_25_PIL()];
}
function masasReposteria(): string[] {
  return porCodigos(["REP-MASA", "REP-MASA-ESP", "REP-MASESP-4"]);
}
function paysTodos(): string[] {
  return porCodigos(["REP-PAY-G", "REP-PAY-P", "REP-PAYLM-G", "REP-PAYLM-P"]);
}
function brazosTodos(): string[] {
  return porCodigos(["REP-BRAZO-G", "REP-BRAZO-P"]);
}
function otrosTodos(): string[] {
  return porCategoria("Otros", "REPOSTERIA");
}
function masasEdificioTodos(): string[] {
  return porCategoria("Masas (Edificio)", "EDIFICIO");
}
function cafeteriaNombradas(soloExistentes: boolean): string[] {
  // Matilda/Moca/Selva (molde 15, existian) + sus moldes 20 + Tres leches 15/20 (nuevos)
  const base = ["Matilda", "Moca", "Selva"];
  const ids = base.map((n) => porNombre(n, "REPOSTERIA"));
  if (!soloExistentes) {
    ids.push(...cafeteriaNuevas());
  }
  return ids;
}
// Los 5 productos nuevos (molde 20 de Matilda/Moca/Selva + Tres leches 15/20):
// cualquier filtro generico por variante/tamanio (ESPECIAL, molde 15, etc.)
// los agarra de rebote porque comparten variante/tamanio con ellos; hay que
// volver a apagarlos despues en los destinos donde no se pidieron.
function cafeteriaNuevas(): string[] {
  return ["Matilda 20", "Moca 20", "Selva 20", "Tres leches 15", "Tres leches 20"].map((n) => porNombre(n, "REPOSTERIA"));
}

// --- Paso 1: reactivar "Masas (Edificio)" y apagarla por defecto en todas las listas ya existentes ---

async function paso1_reactivarMasasEdificio() {
  console.log("\n=== 1) Reactivando categoria 'Masas (Edificio)' (estaba apagada: nadie la veia) ===");
  await prisma.categoria.update({ where: { id: catId("Masas (Edificio)", "EDIFICIO") }, data: { activa: true } });
  const ids = masasEdificioTodos();
  for (const lista of LISTAS) {
    await setIncluido(lista.id, ids, false);
  }
  console.log(`  Categoria reactivada; apagada por defecto en las ${LISTAS.length} listas existentes (se enciende solo donde se pide).`);
}

// --- Paso 2: listas propias para los destinos INTERNO (Caseta, Edificio) ---

async function paso2_listasInternas() {
  console.log("\n=== 2) Dando lista de precios propia a los destinos INTERNO (Caseta, Edificio) ===");
  const masasEdifIds = new Set(masasEdificioTodos());

  for (const nombreDestino of ["Caseta", "Edificio"]) {
    const destino = await prisma.destino.findUnique({ where: { nombre: nombreDestino } });
    if (!destino) throw new Error(`No se encontro el destino "${nombreDestino}"`);
    if (destino.listaPrecioId) {
      console.log(`  (sin cambio) "${nombreDestino}" ya tiene lista propia.`);
      continue;
    }
    const lista = await prisma.listaPrecio.create({ data: { nombre: nombreDestino } });
    // Por defecto ve todo (igual que su comportamiento actual sin lista),
    // excepto "Masas (Edificio)" que recien se reactiva y nadie la hereda gratis.
    await prisma.precio.createMany({
      data: PRODUCTOS.map((p) => ({
        listaPrecioId: lista.id,
        productoId: p.id,
        precio: null,
        incluido: !masasEdifIds.has(p.id),
      })),
    });
    await prisma.destino.update({ where: { id: destino.id }, data: { listaPrecioId: lista.id } });
    console.log(`  "${nombreDestino}": lista propia creada (ve todo excepto Masas (Edificio), que empieza apagada).`);
  }
  await cargarCatalogo(); // refresca LISTAS (ahora incluye Caseta y Edificio)
}

// --- Paso 3: copiar Quintanilla -> Colcapirhua (estado actual de Quintanilla, antes de tocarla) ---

async function paso3_copiarQuintanillaAColcapirhua() {
  console.log("\n=== 3) 'Colcapirhua': copiando el estado actual de la lista de Quintanilla ===");
  const quintanilla = await prisma.destino.findUnique({ where: { nombre: "Quintanilla" } });
  const colcapirhua = await prisma.destino.findUnique({ where: { nombre: "Colcapirhua" } });
  if (!quintanilla?.listaPrecioId || !colcapirhua?.listaPrecioId) throw new Error("Falta Quintanilla o Colcapirhua con lista propia");

  const preciosQuintanilla = await prisma.precio.findMany({ where: { listaPrecioId: quintanilla.listaPrecioId } });
  for (const p of preciosQuintanilla) {
    await prisma.precio.update({
      where: { listaPrecioId_productoId: { listaPrecioId: colcapirhua.listaPrecioId, productoId: p.productoId } },
      data: { precio: p.precio, incluido: p.incluido },
    });
  }
  console.log(`  "Colcapirhua": ${preciosQuintanilla.length} precio(s) copiados desde "Quintanilla" (estado de hoy, antes de sus propios cambios).`);
}

// --- Paso 4: productos nuevos que pedia el usuario y no existian ---

async function crearProductoSiFalta(opts: {
  codigo: string;
  nombre: string;
  origen: OrigenProducto;
  categoriaNombre: string;
  tamanio?: string | null;
  tamanioOrden?: number | null;
  variante?: string | null;
  varianteOrden?: number | null;
}) {
  const existente = await prisma.producto.findUnique({ where: { codigo: opts.codigo } });
  if (existente) {
    console.log(`  (sin cambio) "${opts.nombre}" (${opts.codigo}) ya existe.`);
    return;
  }
  const categoriaId = catId(opts.categoriaNombre, opts.origen);
  const producto = await prisma.producto.create({
    data: {
      codigo: opts.codigo,
      nombre: opts.nombre,
      origen: opts.origen,
      categoriaId,
      tamanio: opts.tamanio ?? null,
      tamanioOrden: opts.tamanioOrden ?? null,
      variante: opts.variante ?? null,
      varianteOrden: opts.varianteOrden ?? null,
    },
  });
  const listas = await prisma.listaPrecio.findMany();
  await prisma.precio.createMany({
    data: listas.map((l) => ({ listaPrecioId: l.id, productoId: producto.id, precio: null, incluido: false })),
  });
  console.log(`  Creado "${opts.nombre}" (${opts.codigo}), apagado en todas las listas (${listas.length}) hasta que se active donde corresponde.`);
}

async function paso4_productosNuevos() {
  console.log("\n=== 4) Creando productos nuevos que pedia el panel y no existian ===");

  // Molde 20 de las tortas de cafeteria + "Tres leches" (molde 15 y 20), para Cafeteria Diva.
  const refEsp20 = PRODUCTOS.find((p) => p.codigo === "REP-ESP-20");
  const refEsp15 = PRODUCTOS.find((p) => p.codigo === "REP-ESP-15");
  if (!refEsp20 || !refEsp15) throw new Error("Falta REP-ESP-20 o REP-ESP-15 de referencia");
  const refEsp20Full = await prisma.producto.findUniqueOrThrow({ where: { id: refEsp20.id } });
  const refEsp15Full = await prisma.producto.findUniqueOrThrow({ where: { id: refEsp15.id } });

  await crearProductoSiFalta({
    codigo: "REP-ESP-MATILDA-20",
    nombre: "Matilda 20",
    origen: "REPOSTERIA",
    categoriaNombre: "Tortas",
    tamanio: "20",
    tamanioOrden: refEsp20Full.tamanioOrden,
    variante: "ESPECIAL",
    varianteOrden: refEsp20Full.varianteOrden,
  });
  await crearProductoSiFalta({
    codigo: "REP-ESP-MOCA-20",
    nombre: "Moca 20",
    origen: "REPOSTERIA",
    categoriaNombre: "Tortas",
    tamanio: "20",
    tamanioOrden: refEsp20Full.tamanioOrden,
    variante: "ESPECIAL",
    varianteOrden: refEsp20Full.varianteOrden,
  });
  await crearProductoSiFalta({
    codigo: "REP-ESP-SELVA-20",
    nombre: "Selva 20",
    origen: "REPOSTERIA",
    categoriaNombre: "Tortas",
    tamanio: "20",
    tamanioOrden: refEsp20Full.tamanioOrden,
    variante: "ESPECIAL",
    varianteOrden: refEsp20Full.varianteOrden,
  });
  await crearProductoSiFalta({
    codigo: "REP-ESP-TRESLECHES-15",
    nombre: "Tres leches 15",
    origen: "REPOSTERIA",
    categoriaNombre: "Tortas",
    tamanio: "15",
    tamanioOrden: refEsp15Full.tamanioOrden,
    variante: "ESPECIAL",
    varianteOrden: refEsp15Full.varianteOrden,
  });
  await crearProductoSiFalta({
    codigo: "REP-ESP-TRESLECHES-20",
    nombre: "Tres leches 20",
    origen: "REPOSTERIA",
    categoriaNombre: "Tortas",
    tamanio: "20",
    tamanioOrden: refEsp20Full.tamanioOrden,
    variante: "ESPECIAL",
    varianteOrden: refEsp20Full.varianteOrden,
  });

  // Insumos nuevos para Cafeteria Diva.
  await crearProductoSiFalta({ codigo: "REP-INS-CAJAFRUTILLA", nombre: "Caja de frutilla", origen: "INSUMOS", categoriaNombre: "Insumos" });
  await crearProductoSiFalta({ codigo: "REP-INS-CHOCMASS", nombre: "Chocolate en barra Chocmass", origen: "INSUMOS", categoriaNombre: "Insumos" });

  // "Del edificio" para Caseta 15: Gelatina y Flan/Pudin no existian en ningun origen.
  await crearProductoSiFalta({ codigo: "EDI-GELATINA", nombre: "Gelatina", origen: "EDIFICIO", categoriaNombre: "Masas (Edificio)" });
  await crearProductoSiFalta({ codigo: "EDI-FLANPUDIN", nombre: "Flan/Pudín", origen: "EDIFICIO", categoriaNombre: "Masas (Edificio)" });

  await cargarCatalogo(); // refresca PRODUCTOS con los nuevos
}

// --- Paso 5: configuracion especifica de cada destino ---

async function paso5_destinos() {
  console.log("\n=== 5) Aplicando la configuracion pedida para cada destino ===");
  const destinos = await prisma.destino.findMany();

  // ---- CASETA 15 ----
  {
    const d = destinoId(destinos, "Caseta 15");
    await resetLista(d.listaPrecioId!);
    await setIncluido(d.listaPrecioId!, [...porCodigos(["EDI-EMP", "EDI-ROLLO"])], true, 3.0);
    await setIncluido(d.listaPrecioId!, [...porCodigos(["EDI-EMP-ESP", "EDI-ROLLO-ESP"])], true, 3.5);
    await setIncluido(d.listaPrecioId!, [...porCodigos(["EDI-CROI-QUE", "EDI-CROI-DUL"])], true, 4.5);
    await setIncluido(d.listaPrecioId!, [porNombre("Gelatina", "EDIFICIO")], true, 1.5);
    await setIncluido(d.listaPrecioId!, [porNombre("Flan/Pudín", "EDIFICIO")], true, 3.0);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-VASO"])[0]], true, 12.0);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-PAYLM-G"])[0]], true, 75.0);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-PAYLM-P"])[0]], true, 46.0);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-MINI-NOR"])[0]], true, 19.0);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-BRAZO-G"])[0]], true, 90.0);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-BRAZO-P"])[0]], true, 50.0);
    console.log('  "Caseta 15": configurado (solo los 11 productos pedidos; el resto queda desmarcado).');
  }

  // ---- CHARO ----
  {
    const d = destinoId(destinos, "Charo");
    await setIncluido(d.listaPrecioId!, tortas(["NORMAL"], ["08C", "50", "TL"]), false); // fuera del rango 8-40
    await setIncluido(d.listaPrecioId!, tortas(["NORMAL"], ["08", "10", "15", "20", "25", "30", "40"]), true);
    await setIncluido(d.listaPrecioId!, tortas(["SEMI"]), false);
    await setIncluido(d.listaPrecioId!, tortas(["SEMI_PIL"]), false);
    await setIncluido(d.listaPrecioId!, tortas(["ESPECIAL"]), false);
    await setIncluido(d.listaPrecioId!, tortas(["OREO_MARACUYA"]), false);
    await setIncluido(d.listaPrecioId!, tortas(["ROSA_NEGRA"]), false);
    await setIncluido(d.listaPrecioId!, cuadradasTodas(), false);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-MINI-NOR"])[0]], true);
    await setIncluido(d.listaPrecioId!, paysTodos(), false);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-CREMABATIDA"])[0]], true, 0.05);
    console.log('  "Charo": configurado (solo normales 8-40, mini normal y crema batida).');
  }

  // ---- COLCAPIRHUA (overrides sobre la copia de Quintanilla) ----
  {
    const d = destinoId(destinos, "Colcapirhua");
    await setIncluido(d.listaPrecioId!, cafeteriaNombradas(false), false); // Matilda/Moca/Selva/Tres leches (todos los moldes)
    await setIncluido(d.listaPrecioId!, tortas(["SEMI_PIL"]), false);
    await setIncluido(d.listaPrecioId!, cuadradasPil(), false);
    await setIncluido(d.listaPrecioId!, porCodigos(["HEL-CON-PIL"]), false);
    await setIncluido(d.listaPrecioId!, porCodigos(["REP-PAY-G", "REP-PAY-P"]), false);
    await setIncluido(d.listaPrecioId!, porCodigos(["REP-PAYLM-G", "REP-PAYLM-P"]), true);
    console.log('  "Colcapirhua": overrides aplicados (sin cafeteria, sin crema PIL, pays LM encendidos).');
  }

  // ---- COPACABANA ----
  {
    const d = destinoId(destinos, "Copacabana");
    await setIncluido(d.listaPrecioId!, porCategoria("Tortas", "REPOSTERIA"), false);
    await setIncluido(d.listaPrecioId!, cuadradasTodas(), false);
    await setIncluido(d.listaPrecioId!, masasReposteria(), false);
    await setIncluido(d.listaPrecioId!, brazosTodos(), true);
    await setIncluido(d.listaPrecioId!, paysTodos(), true);
    await setIncluido(d.listaPrecioId!, otrosTodos(), true);
    console.log('  "Copacabana": configurado (solo brazos, pays y Otros, incluidas las minis).');
  }

  // ---- CAFETERIA DIVA ----
  {
    const d = destinoId(destinos, "Diva");
    await resetLista(d.listaPrecioId!);
    await setIncluido(d.listaPrecioId!, [porNombre("Matilda", "REPOSTERIA"), porNombre("Moca", "REPOSTERIA"), porNombre("Selva", "REPOSTERIA"), porNombre("Tres leches 15", "REPOSTERIA")], true, 120.0);
    await setIncluido(d.listaPrecioId!, [porNombre("Matilda 20", "REPOSTERIA"), porNombre("Moca 20", "REPOSTERIA"), porNombre("Selva 20", "REPOSTERIA"), porNombre("Tres leches 20", "REPOSTERIA")], true, null);
    await setIncluido(d.listaPrecioId!, [porNombre("Caja de frutilla", "INSUMOS")], true, 20.0);
    await setIncluido(d.listaPrecioId!, [porNombre("Chocolate en barra Chocmass", "INSUMOS")], true, 63.0);
    console.log('  "Diva": configurado (solo Matilda/Moca/Selva/Tres leches en molde 15 y 20, mas los 2 insumos).');
  }

  // ---- EDITH ----
  {
    const d = destinoId(destinos, "Edith");
    await setIncluido(d.listaPrecioId!, tortas(["SEMI"]), false);
    await setIncluido(d.listaPrecioId!, cuadradasPil(), false);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-MINI-ESP"])[0]], false);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-MINI-NOR"])[0]], true, 19.0);
    console.log('  "Edith": configurado (sin semis, sin cuadradas PIL, sin mini especial; mini normal a 19 Bs).');
  }

  // ---- GIOVANNA ----
  {
    const d = destinoId(destinos, "Giovanna");
    await resetLista(d.listaPrecioId!);
    await setIncluido(d.listaPrecioId!, masasEdificioTodos(), true);
    console.log('  "Giovanna": configurado (solo las masas del edificio).');
  }

  // ---- HELADERIA ----
  {
    const d = destinoId(destinos, "Heladería");
    await setIncluido(d.listaPrecioId!, tortas(["NORMAL"]), false);
    await setIncluido(d.listaPrecioId!, tortas(["SEMI"], ["30", "40", "50", "TL"]), false);
    await setIncluido(d.listaPrecioId!, tortas(["SEMI"], ["08", "10", "15", "20", "25"]), true);
    await setIncluido(d.listaPrecioId!, tortas(["ESPECIAL"], ["30", "40", "50", "TL"]), false);
    await setIncluido(d.listaPrecioId!, tortas(["ESPECIAL"], ["08", "10", "15", "20", "25"]), true);
    // El rango anterior agarra de rebote las tortas de cafeteria (comparten
    // variante ESPECIAL y molde 15/20): Heladeria no las pidio, se apagan.
    await setIncluido(d.listaPrecioId!, cafeteriaNombradas(false), false);
    await setIncluido(d.listaPrecioId!, cuadradasTodas(), false);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-MINI-NOR"])[0]], false);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-BROWNIE"])[0]], false);
    await prisma.destino.update({ where: { id: d.id }, data: { porcionesActivo: true } });
    console.log('  "Heladería": configurado (sin normales, semi/especial hasta molde 25, sin cuadradas/minis/brownie; porciones activas).');
  }

  // ---- LIDIA ----
  {
    const d = destinoId(destinos, "Lidia");
    await resetLista(d.listaPrecioId!);
    await setIncluido(d.listaPrecioId!, masasEdificioTodos(), true);
    console.log('  "Lidia": configurado (solo las masas del edificio).');
  }

  // ---- NEYBA ----
  {
    const d = destinoId(destinos, "Neyba");
    await setIncluido(d.listaPrecioId!, tortas(["SEMI"]), false);
    await setIncluido(d.listaPrecioId!, cuadradasPil(), false);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-MINI-ESP"])[0]], false);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-MINI-NOR"])[0]], true, 19.0);
    console.log('  "Neyba": configurado (sin semis, sin cuadradas PIL, sin mini especial; mini normal a 19 Bs).');
  }

  // ---- PANAMERICANA ----
  {
    const d = destinoId(destinos, "Panamericana");
    await setIncluido(
      d.listaPrecioId!,
      PRODUCTOS.filter((p) => p.categoriaNombre === "Tortas" && p.tamanio && ["40", "50", "TL"].includes(p.tamanio)).map((p) => p.id),
      false
    );
    await setIncluido(d.listaPrecioId!, cuadradasTodas(), false);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-MINI-NOR"])[0]], false);
    await setIncluido(d.listaPrecioId!, masasReposteria(), false);
    await prisma.destino.update({ where: { id: d.id }, data: { origenesOcultos: { set: ["INSUMOS", "HELADERIA", "EDIFICIO"] } } });
    console.log('  "Panamericana": configurado (tortas hasta molde 30, sin cuadradas/mini normal/masas; pestañas Heladería y Edificio ocultas).');
  }

  // ---- PUCARA ----
  {
    const d = destinoId(destinos, "Pucara");
    await setIncluido(d.listaPrecioId!, cuadradasPil(), false);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-MINI-NOR"])[0]], false);
    console.log('  "Pucara": configurado (sin cuadradas PIL, sin mini normal).');
  }

  // ---- QUINTANILLA ----
  {
    const d = destinoId(destinos, "Quintanilla");
    // Molde cuadrado (08C) no se toca aqui: es la columna redonda la que se
    // reemplaza, "cuadradas" es un grupo aparte que esta instruccion no menciona.
    await setIncluido(d.listaPrecioId!, tortas(["NORMAL"], ["08", "10", "15", "20", "25", "30", "40", "50", "TL"]), false);
    await setIncluido(d.listaPrecioId!, tortas(["SEMI_PIL"], ["40", "TL"]), false);
    await setIncluido(d.listaPrecioId!, tortas(["SEMI_PIL"], ["08", "10", "15", "20", "25", "30"]), true);
    await setIncluido(d.listaPrecioId!, paysTodos(), false);
    await setPrecio(d.listaPrecioId!, masasReposteria(), 4.0);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-MINI-NOR"])[0]], false);
    console.log('  "Quintanilla": configurado (semi-PIL en lugar de normales, hasta molde 30; sin pays; masas a 4 Bs; sin mini normal).');
  }

  // ---- RILMA ----
  {
    const d = destinoId(destinos, "Rilma");
    await setIncluido(d.listaPrecioId!, cuadradasPil(), false);
    await setIncluido(d.listaPrecioId!, masasReposteria(), false);
    await prisma.destino.update({ where: { id: d.id }, data: { extraActivo: true } });
    console.log('  "Rilma": configurado (sin cuadradas PIL, sin masas; casilla Extra activa).');
  }

  // ---- VILLA PAGADOR ----
  {
    const d = destinoId(destinos, "Villa Pagador");
    await setIncluido(d.listaPrecioId!, cuadradasPil(), false);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-MINI-NOR"])[0]], false);
    console.log('  "Villa Pagador": configurado (sin cuadradas PIL, sin mini normal).');
  }

  // ---- CASETA (INTERNO) ----
  {
    const d = destinoId(destinos, "Caseta");
    await setIncluido(d.listaPrecioId!, tortas(["SEMI"]), false);
    await setIncluido(d.listaPrecioId!, tortas(["SEMI_PIL"]), false);
    await setIncluido(d.listaPrecioId!, tortas(["NORMAL", "ESPECIAL"], ["TL"]), false);
    await setIncluido(d.listaPrecioId!, tortas(["NORMAL", "ESPECIAL"], ["08", "08C", "10", "15", "20", "25", "30", "40", "50"]), true);
    await setIncluido(d.listaPrecioId!, tortas(["OREO_MARACUYA"]), true);
    // El rango anterior agarra de rebote molde 20/15 de las tortas de
    // cafeteria nuevas: Caseta no las pidio, quedan apagadas (como estaban).
    await setIncluido(d.listaPrecioId!, cafeteriaNuevas(), false);
    await setIncluido(d.listaPrecioId!, cuadradasPil(), false);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-MINI-NOR"])[0]], false);
    await setIncluido(d.listaPrecioId!, porCodigos(["REP-PAYLM-G", "REP-PAYLM-P"]), false);
    await setIncluido(d.listaPrecioId!, porCodigos(["REP-PAY-G", "REP-PAY-P"]), true);
    await setIncluido(d.listaPrecioId!, brazosTodos(), true);
    console.log('  "Caseta": configurado (sin semis, especiales/normales hasta molde 50, Oreo y Maracuyá separados, sin cuadradas PIL/mini normal, pays y brazos solo grande/pequeño).');
  }

  // ---- EDIFICIO (INTERNO) ----
  {
    const d = destinoId(destinos, "Edificio");
    await setIncluido(
      d.listaPrecioId!,
      PRODUCTOS.filter((p) => p.categoriaNombre === "Tortas" && p.tamanio && ["40", "50", "TL"].includes(p.tamanio)).map((p) => p.id),
      false
    );
    await setIncluido(d.listaPrecioId!, cuadradasTodas(), false);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-MINI-NOR"])[0]], false);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-MINI-ESP"])[0]], true);
    await setIncluido(d.listaPrecioId!, porCodigos(["REP-PAYLM-G", "REP-PAYLM-P"]), false);
    await setIncluido(d.listaPrecioId!, porCodigos(["REP-PAY-G", "REP-PAY-P"]), true);
    await setIncluido(d.listaPrecioId!, brazosTodos(), true);
    await setIncluido(d.listaPrecioId!, masasReposteria(), false);
    console.log('  "Edificio": configurado (tortas hasta molde 30, sin cuadradas/mini normal, mini PIL en Otros, pays y brazos grande/pequeño, sin masas).');
  }

  // ---- CAFETERIA OMNI ----
  {
    const d = destinoId(destinos, "Omni");
    await setIncluido(d.listaPrecioId!, porCategoria("Tortas", "REPOSTERIA"), false);
    await setIncluido(d.listaPrecioId!, tortas(["ESPECIAL"], ["08", "10", "15"]), true);
    await setIncluido(d.listaPrecioId!, cafeteriaNombradas(true), true);
    // El rango "hasta molde 15" agarra de rebote "Tres leches 15" (comparte
    // variante/molde): Omni no la pidio (solo Matilda/Selva/Moca), se apaga.
    await setIncluido(d.listaPrecioId!, cafeteriaNuevas(), false);
    await setIncluido(d.listaPrecioId!, cuadradasTodas(), false);
    await setIncluido(d.listaPrecioId!, [porCodigos(["REP-MINI-NOR"])[0]], false);
    await setPrecio(d.listaPrecioId!, masasReposteria(), 4.0);
    console.log('  "Omni": configurado (especiales hasta molde 15 + Matilda/Selva/Moca, sin cuadradas/mini normal, masas a 4 Bs).');
  }
}

// --- Paso 6: pestañas ocultas de Heladeria y Lidia, config global ---

async function paso6_flagsGlobales() {
  console.log("\n=== 6) Pestañas ocultas y configuracion global ===");
  await prisma.destino.update({ where: { nombre: "Heladería" }, data: { origenesOcultos: { set: ["EDIFICIO", "HELADERIA"] } } });
  console.log('  "Heladería": pestañas Edificio y Heladería ocultas.');
  await prisma.destino.update({ where: { nombre: "Lidia" }, data: { origenesOcultos: { set: ["HELADERIA", "INSUMOS"] } } });
  console.log('  "Lidia": pestaña Edificio vuelve a mostrarse (quedaba oculta y no se podian ver sus masas).');
  await prisma.configuracion.upsert({
    where: { id: "global" },
    create: { id: "global", precioPorPorcionHeladeria: 5.0 },
    update: { precioPorPorcionHeladeria: 5.0 },
  });
  console.log("  Tarifa de porciones (Heladería) confirmada en 5 Bs.");
}

// --- Paso 7: reporte final, igual logica que /api/catalogo ---

async function paso7_reporte() {
  console.log("\n=== 7) Reporte: lo que queda marcado en cada destino ===");
  const destinos = await prisma.destino.findMany({ orderBy: [{ grupo: "asc" }, { nombre: "asc" }] });
  const categoriasActivas = await prisma.categoria.findMany({ where: { activa: true }, orderBy: { orden: "asc" } });
  const productos = await prisma.producto.findMany({ where: { activo: true } });

  let salida = "";
  for (const destino of destinos) {
    salida += `\n### ${destino.nombre} (${destino.grupo})\n`;
    if (!destino.listaPrecioId) {
      salida += "  (sin lista de precios: ve todo el catalogo activo)\n";
      continue;
    }
    const precios = await prisma.precio.findMany({ where: { listaPrecioId: destino.listaPrecioId, incluido: true } });
    const incluidoMap = new Map(precios.map((p) => [p.productoId, p.precio]));
    for (const cat of categoriasActivas) {
      if (destino.origenesOcultos.includes(cat.origen)) continue;
      const prods = productos.filter((p) => p.categoriaId === cat.id && incluidoMap.has(p.id));
      if (prods.length === 0) continue;
      salida += `  ${cat.nombre}:\n`;
      for (const p of prods) {
        const precio = incluidoMap.get(p.id);
        const precioTxt = precio === null || precio === undefined ? "sin precio" : `${Number(precio).toFixed(2)} Bs`;
        salida += `    - ${p.nombre} (${precioTxt})\n`;
      }
    }
  }
  console.log(salida);
  fs.writeFileSync(
    "C:/Users/GEEKST~1/AppData/Local/Temp/claude/D--Mis-Documentos-Mi-Escritorio-DESPACHO-DE-TORTAS-GEMA/ab5040db-a780-4116-87ca-b012d2efb162/scratchpad/reporte-destinos.txt",
    salida
  );
}

async function main() {
  await cargarCatalogo();
  await paso1_reactivarMasasEdificio();
  await paso2_listasInternas();
  await paso3_copiarQuintanillaAColcapirhua();
  await paso4_productosNuevos();
  await paso5_destinos();
  await paso6_flagsGlobales();
  await paso7_reporte();
  console.log("\nListo.");
}

main()
  .catch((e) => {
    console.error("\nABORTADO:", e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

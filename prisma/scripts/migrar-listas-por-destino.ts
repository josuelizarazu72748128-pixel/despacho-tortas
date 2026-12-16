import { PrismaClient, Prisma } from "@prisma/client";

const prisma = new PrismaClient();

// ---------------------------------------------------------------------------
// Migracion de diciembre 2026: una lista de precios independiente POR
// DESTINO (hoy varios destinos comparten una de 4 listas: Sacaba/Colomi/
// Quintanilla/Caseta 15-huerfana), union de pays limon+mousse, reordeno de
// categorias (Cuadradas/Otros) y producto "Crema batida" para Charo.
//
// Disenado para correrse UNA vez; es seguro volver a correrlo si se corta a
// medio camino (cada paso revisa si ya se aplico antes de repetirlo).
// ---------------------------------------------------------------------------

const GRUPOS_COMPARTIDOS: { listaNombre: string; destinos: string[] }[] = [
  { listaNombre: "Sacaba", destinos: ["Omni", "Diva", "Panamericana", "Copacabana", "Heladería", "Rilma", "Charo"] },
  { listaNombre: "Colomi", destinos: ["Giovanna", "Lidia", "Neyba", "Edith", "Colcapirhua"] },
  { listaNombre: "Quintanilla", destinos: ["Pucara", "Villa Pagador", "Quintanilla"] },
];

const CODIGO_PAYLIM_G = "REP-PAYLIM-G";
const CODIGO_PAYLIM_P = "REP-PAYLIM-P";
const CODIGO_PAYMOU_G = "REP-PAYMOU-G";
const CODIGO_PAYMOU_P = "REP-PAYMOU-P";
const CODIGO_PAYLM_G = "REP-PAYLM-G";
const CODIGO_PAYLM_P = "REP-PAYLM-P";
const CODIGO_CREMA_BATIDA = "REP-CREMABATIDA";

type EfectivoPorProducto = Map<string, { incluido: boolean; precio: number | null }>;

function numOrNull(d: Prisma.Decimal | null): number | null {
  return d === null ? null : Number(d);
}

// Catalogo "efectivo" de un destino con la logica VIEJA: precio/incluido de
// su lista compartida, con las excepciones de DestinoProductoOculto
// aplicadas encima (igual que hoy hacen /api/catalogo y POST /api/despachos).
async function catalogoEfectivoViejo(destinoId: string, listaPrecioId: string): Promise<EfectivoPorProducto> {
  const [precios, ocultos] = await Promise.all([
    prisma.precio.findMany({ where: { listaPrecioId } }),
    prisma.destinoProductoOculto.findMany({ where: { destinoId }, select: { productoId: true } }),
  ]);
  const ocultosSet = new Set(ocultos.map((o) => o.productoId));
  const mapa: EfectivoPorProducto = new Map();
  for (const p of precios) {
    mapa.set(p.productoId, {
      incluido: ocultosSet.has(p.productoId) ? false : p.incluido,
      precio: numOrNull(p.precio),
    });
  }
  return mapa;
}

// Catalogo efectivo con la logica NUEVA: directo de la lista propia del
// destino, sin DestinoProductoOculto.
async function catalogoEfectivoNuevo(listaPrecioId: string): Promise<EfectivoPorProducto> {
  const precios = await prisma.precio.findMany({ where: { listaPrecioId } });
  const mapa: EfectivoPorProducto = new Map();
  for (const p of precios) {
    mapa.set(p.productoId, { incluido: p.incluido, precio: numOrNull(p.precio) });
  }
  return mapa;
}

async function paso1_verificarYUnificarPays() {
  console.log("\n=== 1) Verificando que pay de limon y pay mousse cuesten igual, y uniendolos ===");

  const listas = await prisma.listaPrecio.findMany({ where: { nombre: { in: ["Sacaba", "Colomi", "Quintanilla", "Caseta 15"] } } });

  const yaExiste = await prisma.producto.findUnique({ where: { codigo: CODIGO_PAYLM_G } });
  if (yaExiste) {
    console.log("  (sin cambio) 'Pay grande LM' ya existe, este paso ya se corrio antes.");
    return;
  }

  async function leerPrecio(codigo: string, listaId: string) {
    const producto = await prisma.producto.findUnique({ where: { codigo } });
    if (!producto) throw new Error(`No se encontro el producto ${codigo}`);
    const precio = await prisma.precio.findUnique({
      where: { listaPrecioId_productoId: { listaPrecioId: listaId, productoId: producto.id } },
    });
    return { productoId: producto.id, precio: precio ? numOrNull(precio.precio) : null, incluido: precio?.incluido ?? false };
  }

  // Donde limon y mousse no cuestan igual (caso real: Quintanilla, pay
  // grande: limon=75 vs mousse=81), se decidio quedarse con el precio MAS
  // ALTO que ya cobraban ahi (no bajarle el precio a nadie). Donde uno de
  // los dos no tiene precio/no esta incluido, se usa el que si tiene.
  for (const [codigoLim, codigoMou, etiqueta] of [
    [CODIGO_PAYLIM_G, CODIGO_PAYMOU_G, "grande"],
    [CODIGO_PAYLIM_P, CODIGO_PAYMOU_P, "pequeño"],
  ] as const) {
    for (const lista of listas) {
      const lim = await leerPrecio(codigoLim, lista.id);
      const mou = await leerPrecio(codigoMou, lista.id);
      if (lim.precio !== mou.precio) {
        const elegido =
          lim.precio !== null && mou.precio !== null ? Math.max(lim.precio, mou.precio) : (lim.precio ?? mou.precio);
        console.log(
          `  (atencion) pay ${etiqueta} en "${lista.nombre}": limon=${lim.precio} mousse=${mou.precio} -> se usa ${elegido} (el mas alto).`
        );
      }
    }
  }

  const categoriaPays = await prisma.categoria.findFirst({ where: { nombre: "Pays", origen: "REPOSTERIA" } });
  if (!categoriaPays) throw new Error('No se encontro la categoria "Pays"');

  const nuevoGrande = await prisma.producto.create({
    data: { codigo: CODIGO_PAYLM_G, nombre: "Pay grande LM", categoriaId: categoriaPays.id, origen: "REPOSTERIA" },
  });
  const nuevoPequeno = await prisma.producto.create({
    data: { codigo: CODIGO_PAYLM_P, nombre: "Pay pequeño LM", categoriaId: categoriaPays.id, origen: "REPOSTERIA" },
  });
  console.log('  Creados "Pay grande LM" y "Pay pequeño LM".');

  for (const [codigoLim, codigoMou, nuevoId] of [
    [CODIGO_PAYLIM_G, CODIGO_PAYMOU_G, nuevoGrande.id],
    [CODIGO_PAYLIM_P, CODIGO_PAYMOU_P, nuevoPequeno.id],
  ] as const) {
    for (const lista of listas) {
      const lim = await leerPrecio(codigoLim, lista.id);
      const mou = await leerPrecio(codigoMou, lista.id);
      const precio =
        lim.precio !== null && mou.precio !== null ? Math.max(lim.precio, mou.precio) : (lim.precio ?? mou.precio);
      await prisma.precio.create({
        data: {
          listaPrecioId: lista.id,
          productoId: nuevoId,
          precio,
          incluido: lim.incluido || mou.incluido,
        },
      });
    }
  }
  console.log("  Precios del pay unificado cargados en Sacaba/Colomi/Quintanilla/Caseta 15.");

  const desactivados = await prisma.producto.updateMany({
    where: { codigo: { in: [CODIGO_PAYLIM_G, CODIGO_PAYLIM_P, CODIGO_PAYMOU_G, CODIGO_PAYMOU_P] } },
    data: { activo: false },
  });
  console.log(`  ${desactivados.count} producto(s) viejos de pay desactivados (se conservan para el historial).`);
}

async function paso2_categorias() {
  console.log("\n=== 2) Categorias: 'Partidas y minis' -> 'Cuadradas', minis a 'Otros' ===");

  const cuadradas = await prisma.categoria.findFirst({ where: { nombre: "Cuadradas", origen: "REPOSTERIA" } });
  if (cuadradas) {
    console.log("  (sin cambio) la categoria 'Cuadradas' ya existe, este paso ya se corrio antes.");
    return;
  }

  const partidasYMinis = await prisma.categoria.findFirst({ where: { nombre: "Partidas y minis", origen: "REPOSTERIA" } });
  const otros = await prisma.categoria.findFirst({ where: { nombre: "Otros", origen: "REPOSTERIA" } });
  if (!partidasYMinis || !otros) throw new Error("No se encontraron las categorias 'Partidas y minis' u 'Otros'");

  await prisma.producto.updateMany({
    where: { categoriaId: partidasYMinis.id, nombre: { in: ["Mini normal", "Mini especial"] } },
    data: { categoriaId: otros.id },
  });
  console.log('  "Mini normal" y "Mini especial" movidos a "Otros".');

  await prisma.categoria.update({ where: { id: partidasYMinis.id }, data: { nombre: "Cuadradas" } });
  console.log('  Categoria renombrada a "Cuadradas" (ahora solo tiene las partidas cuadradas 20/25, con y sin PIL).');
}

async function paso3_cremaBatida() {
  console.log("\n=== 3) Producto 'Crema batida' (por gramo) ===");
  const existente = await prisma.producto.findUnique({ where: { codigo: CODIGO_CREMA_BATIDA } });
  if (existente) {
    console.log("  (sin cambio) 'Crema batida' ya existe, este paso ya se corrio antes.");
    return;
  }

  const otros = await prisma.categoria.findFirst({ where: { nombre: "Otros", origen: "REPOSTERIA" } });
  if (!otros) throw new Error("No se encontro la categoria 'Otros'");

  const producto = await prisma.producto.create({
    data: {
      codigo: CODIGO_CREMA_BATIDA,
      nombre: "Crema batida",
      categoriaId: otros.id,
      origen: "REPOSTERIA",
      vendidoPorGramo: true,
    },
  });

  // Se agrega sin precio a las 4 listas viejas (se clona a todos los
  // destinos nuevos igual que cualquier otro producto); incluido=false en
  // todas por ahora. Charo se enciende aparte, al final, una vez que ya
  // tiene su propia lista.
  const listasViejas = await prisma.listaPrecio.findMany({
    where: { nombre: { in: ["Sacaba", "Colomi", "Quintanilla", "Caseta 15"] } },
  });
  await prisma.precio.createMany({
    data: listasViejas.map((l) => ({ listaPrecioId: l.id, productoId: producto.id, precio: 0.05, incluido: false })),
  });
  console.log('  "Crema batida" creada (0.05 Bs/gramo de referencia), apagada en todas las listas por ahora.');
}

async function paso4_listasPorDestino() {
  console.log("\n=== 4) Una lista de precios por destino ===");

  for (const grupo of GRUPOS_COMPARTIDOS) {
    const listaCompartida = await prisma.listaPrecio.findUnique({ where: { nombre: grupo.listaNombre } });
    if (!listaCompartida) {
      console.log(`  (sin cambio) no existe la lista "${grupo.listaNombre}", ¿ya se migro?`);
      continue;
    }

    let quedaAlguienEnLaListaVieja = false;

    for (const nombreDestino of grupo.destinos) {
      const destino = await prisma.destino.findUnique({ where: { nombre: nombreDestino } });
      if (!destino) {
        console.log(`  (atencion) no existe el destino "${nombreDestino}", se omite.`);
        continue;
      }

      if (destino.listaPrecioId !== listaCompartida.id) {
        console.log(`  (sin cambio) "${nombreDestino}" ya no esta en "${grupo.listaNombre}", ¿ya se migro?`);
        continue;
      }

      if (nombreDestino === grupo.listaNombre) {
        // Mismo nombre que la lista compartida (caso "Quintanilla"): se
        // queda con esta misma lista (ya queda 1 a 1 una vez que el resto
        // del grupo se muda), solo se le aplican sus propias excepciones.
        const ocultos = await prisma.destinoProductoOculto.findMany({
          where: { destinoId: destino.id },
          select: { productoId: true },
        });
        for (const o of ocultos) {
          await prisma.precio.updateMany({
            where: { listaPrecioId: listaCompartida.id, productoId: o.productoId },
            data: { incluido: false },
          });
        }
        console.log(`  "${nombreDestino}" se queda con la lista "${grupo.listaNombre}" (ya es solo suya).`);
        quedaAlguienEnLaListaVieja = true;
        continue;
      }

      const yaTieneListaPropia = await prisma.listaPrecio.findUnique({ where: { nombre: nombreDestino } });
      if (yaTieneListaPropia) {
        console.log(`  (atencion) ya existe una lista llamada "${nombreDestino}" pero el destino no apunta a ella. Revisar a mano.`);
        continue;
      }

      const preciosBase = await prisma.precio.findMany({ where: { listaPrecioId: listaCompartida.id } });
      const ocultos = await prisma.destinoProductoOculto.findMany({
        where: { destinoId: destino.id },
        select: { productoId: true },
      });
      const ocultosSet = new Set(ocultos.map((o) => o.productoId));

      const nuevaLista = await prisma.listaPrecio.create({ data: { nombre: nombreDestino } });
      await prisma.precio.createMany({
        data: preciosBase.map((p) => ({
          listaPrecioId: nuevaLista.id,
          productoId: p.productoId,
          precio: p.precio,
          incluido: ocultosSet.has(p.productoId) ? false : p.incluido,
        })),
      });
      await prisma.destino.update({ where: { id: destino.id }, data: { listaPrecioId: nuevaLista.id } });
      console.log(`  "${nombreDestino}": lista propia creada (copia de "${grupo.listaNombre}", ${ocultosSet.size} excepcion(es) aplicadas).`);
    }

    if (!quedaAlguienEnLaListaVieja && grupo.listaNombre !== "Sacaba") {
      const destinosRestantes = await prisma.destino.count({ where: { listaPrecioId: listaCompartida.id } });
      if (destinosRestantes === 0) {
        await prisma.listaPrecio.delete({ where: { id: listaCompartida.id } });
        console.log(`  Lista compartida vieja "${grupo.listaNombre}" eliminada (ya nadie la usaba).`);
      }
    } else if (grupo.listaNombre === "Sacaba") {
      console.log('  Lista "Sacaba" se deja como plantilla base (protegida, sin destinos).');
    }
  }

  // Caso especial: "Caseta 15" (destino EXTERNO sin lista hoy) se queda con
  // la lista huerfana "Caseta 15" (170 precios cargados, sin uso hasta hoy).
  const destinoCaseta15 = await prisma.destino.findUnique({ where: { nombre: "Caseta 15" } });
  const listaCaseta15 = await prisma.listaPrecio.findUnique({ where: { nombre: "Caseta 15" } });
  if (destinoCaseta15 && listaCaseta15 && destinoCaseta15.listaPrecioId === null) {
    await prisma.destino.update({ where: { id: destinoCaseta15.id }, data: { listaPrecioId: listaCaseta15.id } });
    console.log('  Destino "Caseta 15" conectado a la lista huerfana "Caseta 15" (antes no tenia lista).');
  } else {
    console.log('  (sin cambio) "Caseta 15" ya tiene lista asignada, ¿ya se migro?');
  }
}

async function paso5_activarCremaBatidaParaCharo() {
  console.log("\n=== 5) Activando 'Crema batida' para Charo ===");
  const charo = await prisma.destino.findUnique({ where: { nombre: "Charo" } });
  const producto = await prisma.producto.findUnique({ where: { codigo: CODIGO_CREMA_BATIDA } });
  if (!charo || !charo.listaPrecioId || !producto) throw new Error("Falta Charo (con lista propia) o 'Crema batida'");

  await prisma.precio.update({
    where: { listaPrecioId_productoId: { listaPrecioId: charo.listaPrecioId, productoId: producto.id } },
    data: { incluido: true, precio: 0.05 },
  });
  console.log("  'Crema batida' activada para Charo (0.05 Bs/gramo).");
}

async function paso6_flagsDestino() {
  console.log("\n=== 6) Casillas Extra (Rilma) y Porciones (Heladería) ===");
  const rilma = await prisma.destino.update({ where: { nombre: "Rilma" }, data: { extraActivo: true } }).catch(() => null);
  console.log(rilma ? '  "Rilma": extraActivo = true' : '  (atencion) no se encontro el destino "Rilma"');
  const heladeria = await prisma.destino
    .update({ where: { nombre: "Heladería" }, data: { porcionesActivo: true } })
    .catch(() => null);
  console.log(heladeria ? '  "Heladería": porcionesActivo = true' : '  (atencion) no se encontro el destino "Heladería"');
}

async function paso7_verificar(snapshotViejo: Map<string, EfectivoPorProducto>) {
  console.log("\n=== 7) Verificando que los totales no cambiaron para ningun destino ===");

  const productosViejosDePay = await prisma.producto.findMany({
    where: { codigo: { in: [CODIGO_PAYLIM_G, CODIGO_PAYLIM_P, CODIGO_PAYMOU_G, CODIGO_PAYMOU_P] } },
    select: { id: true },
  });
  const idsExcluidos = new Set(productosViejosDePay.map((p) => p.id));

  let huboError = false;
  for (const [destinoNombre, catalogoViejo] of snapshotViejo) {
    if (destinoNombre === "Caseta 15") {
      console.log('  "Caseta 15" se omite a proposito (cambia de comportamiento, decidido explicitamente).');
      continue;
    }
    const destino = await prisma.destino.findUnique({ where: { nombre: destinoNombre } });
    if (!destino || !destino.listaPrecioId) {
      console.log(`  (atencion) "${destinoNombre}" ya no tiene lista propia, no se puede verificar.`);
      huboError = true;
      continue;
    }
    const catalogoNuevo = await catalogoEfectivoNuevo(destino.listaPrecioId);

    let diffs = 0;
    for (const [productoId, viejo] of catalogoViejo) {
      if (idsExcluidos.has(productoId)) continue;
      const nuevo = catalogoNuevo.get(productoId);
      if (!nuevo || nuevo.incluido !== viejo.incluido || nuevo.precio !== viejo.precio) {
        diffs++;
        console.log(
          `    DIFERENCIA en "${destinoNombre}" producto ${productoId}: antes=${JSON.stringify(viejo)} ahora=${JSON.stringify(nuevo)}`
        );
      }
    }
    if (diffs === 0) {
      console.log(`  OK "${destinoNombre}": catalogo efectivo identico al de antes (excepto los pays unificados).`);
    } else {
      huboError = true;
    }
  }

  if (huboError) {
    throw new Error("La verificacion encontro diferencias. Revisar el detalle arriba antes de continuar.");
  }
}

async function tablaFinal() {
  console.log("\n=== Destinos y su lista de precios (estado final) ===");
  const destinos = await prisma.destino.findMany({
    include: { listaPrecio: true },
    orderBy: [{ grupo: "asc" }, { nombre: "asc" }],
  });
  for (const d of destinos) {
    console.log(`  ${d.nombre.padEnd(16)} | ${d.grupo.padEnd(8)} | lista: ${d.listaPrecio?.nombre ?? "(sin lista)"}`);
  }
}

async function main() {
  // Snapshot del catalogo efectivo VIEJO de cada destino EXTERNO, antes de
  // tocar nada, para poder verificar al final que no cambio.
  console.log("Tomando snapshot del catalogo efectivo actual de cada destino...");
  const destinosExternos = await prisma.destino.findMany({ where: { grupo: "EXTERNO" } });
  const snapshotViejo = new Map<string, EfectivoPorProducto>();
  for (const d of destinosExternos) {
    if (!d.listaPrecioId) {
      snapshotViejo.set(d.nombre, new Map()); // "Caseta 15": sin lista hoy, se omite en la verificacion
      continue;
    }
    snapshotViejo.set(d.nombre, await catalogoEfectivoViejo(d.id, d.listaPrecioId));
  }

  await paso1_verificarYUnificarPays();
  await paso2_categorias();
  await paso3_cremaBatida();
  await paso4_listasPorDestino();
  await paso5_activarCremaBatidaParaCharo();
  await paso6_flagsDestino();
  await paso7_verificar(snapshotViejo);
  await tablaFinal();

  console.log("\nListo. Migracion completa y verificada.");
}

main()
  .catch((e) => {
    console.error("\nABORTADO:", e instanceof Error ? e.message : e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

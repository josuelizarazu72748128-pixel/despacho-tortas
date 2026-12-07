import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

// 3 letras para Destino.prefijo (ver src/lib/numeracionDespacho.ts): aqui
// duplicado y simplificado porque este script corre fuera de Next.js.
// Si dos nombres dan la misma base (ej. dos que empiezan "Sacaba - ..."),
// se le agrega un digito para que no choquen con la restriccion unica.
const prefijosUsados = new Set<string>();
function prefijoDe(nombre: string): string {
  const limpio = nombre
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "");
  const base = limpio.slice(0, 3).padEnd(3, "X");
  let candidato = base;
  let n = 2;
  while (prefijosUsados.has(candidato)) {
    candidato = `${base.slice(0, 2)}${n}`;
    n += 1;
  }
  prefijosUsados.add(candidato);
  return candidato;
}

// ---------------------------------------------------------------------------
// Tamanos de molde compartidos por todas las variantes de "Tortas"
// ---------------------------------------------------------------------------
const TAMANIOS = [
  { id: "08", label: "8", orden: 1 },
  { id: "10", label: "10", orden: 2 },
  { id: "15", label: "15", orden: 3 },
  { id: "20", label: "20", orden: 4 },
  { id: "25", label: "25", orden: 5 },
  { id: "30", label: "30", orden: 6 },
  { id: "40", label: "40", orden: 7 },
  { id: "50", label: "50", orden: 8 },
  { id: "TL", label: "Tercera larga", orden: 9 },
] as const;

type TamanioId = (typeof TAMANIOS)[number]["id"];

interface VarianteTorta {
  key: string; // NORMAL, ESPECIAL, SEMI, SEMI_PIL, OREO_MARACUYA, ROSA_NEGRA
  codigoPrefijo: string; // REP-NOR, REP-ESP, ...
  etiqueta: string; // "Normal", "Especial", ...
  // precio por tamanio, en el orden de TAMANIOS. null = el tamanio no existe para esta variante.
  precios: Record<TamanioId, { colomi: number | null; sacaba: number | null; quintanilla: number | null } | null>;
}

const NORMAL: VarianteTorta = {
  key: "NORMAL",
  codigoPrefijo: "REP-NOR",
  etiqueta: "Normal",
  precios: {
    "08": { colomi: 29, sacaba: 27, quintanilla: 27 },
    "10": { colomi: 31, sacaba: 31, quintanilla: 31 },
    "15": { colomi: 43, sacaba: 41, quintanilla: 43 },
    "20": { colomi: 52, sacaba: 52, quintanilla: 52 },
    "25": { colomi: 75, sacaba: 75, quintanilla: 75 },
    "30": { colomi: 104, sacaba: 104, quintanilla: 116 },
    "40": { colomi: 116, sacaba: 116, quintanilla: 139 },
    "50": { colomi: null, sacaba: 151, quintanilla: null },
    TL: { colomi: 162, sacaba: 162, quintanilla: 186 },
  },
};

const ESPECIAL: VarianteTorta = {
  key: "ESPECIAL",
  codigoPrefijo: "REP-ESP",
  etiqueta: "Especial",
  precios: {
    "08": { colomi: 52, sacaba: 52, quintanilla: 52 },
    "10": { colomi: 75, sacaba: 75, quintanilla: 75 },
    "15": { colomi: 104, sacaba: 104, quintanilla: 110 },
    "20": { colomi: 116, sacaba: 116, quintanilla: 133 },
    "25": { colomi: 128, sacaba: 128, quintanilla: 145 },
    "30": { colomi: 220, sacaba: 220, quintanilla: 220 },
    "40": { colomi: 244, sacaba: 244, quintanilla: 244 },
    "50": { colomi: null, sacaba: 290, quintanilla: null },
    TL: { colomi: 302, sacaba: 302, quintanilla: 267 },
  },
};

const SEMI: VarianteTorta = {
  key: "SEMI",
  codigoPrefijo: "REP-SEMI",
  etiqueta: "Semi especial",
  precios: {
    "08": { colomi: 35, sacaba: 35, quintanilla: 35 },
    "10": { colomi: 38, sacaba: 38, quintanilla: 38 },
    "15": { colomi: 52, sacaba: 52, quintanilla: 52 },
    "20": { colomi: 64, sacaba: 64, quintanilla: 64 },
    "25": { colomi: 87, sacaba: 87, quintanilla: 87 },
    "30": { colomi: 116, sacaba: 116, quintanilla: 128 },
    "40": { colomi: 162, sacaba: 128, quintanilla: 151 },
    "50": { colomi: null, sacaba: 162, quintanilla: null },
    TL: { colomi: 168, sacaba: 168, quintanilla: 197 },
  },
};

// Variantes exclusivas de "Quintanilla": no existen (incluido=false, sin
// precio) en Colomi ni en Sacaba, solo tienen precio real en Quintanilla.
const OREO_MARACUYA: VarianteTorta = {
  key: "OREO_MARACUYA",
  codigoPrefijo: "REP-EOM",
  etiqueta: "Oreo y Maracuyá",
  precios: {
    "08": { colomi: null, sacaba: null, quintanilla: 64 },
    "10": { colomi: null, sacaba: null, quintanilla: 81 },
    "15": { colomi: null, sacaba: null, quintanilla: 116 },
    "20": { colomi: null, sacaba: null, quintanilla: 145 },
    "25": { colomi: null, sacaba: null, quintanilla: 157 },
    "30": { colomi: null, sacaba: null, quintanilla: 232 },
    "40": { colomi: null, sacaba: null, quintanilla: 255 },
    "50": null,
    TL: null,
  },
};

const ROSA_NEGRA: VarianteTorta = {
  key: "ROSA_NEGRA",
  codigoPrefijo: "REP-ERN",
  etiqueta: "Rosa Negra",
  precios: {
    "08": { colomi: null, sacaba: null, quintanilla: 70 },
    "10": { colomi: null, sacaba: null, quintanilla: 87 },
    "15": { colomi: null, sacaba: null, quintanilla: 128 },
    "20": { colomi: null, sacaba: null, quintanilla: 151 },
    "25": { colomi: null, sacaba: null, quintanilla: 174 },
    "30": { colomi: null, sacaba: null, quintanilla: 255 },
    "40": { colomi: null, sacaba: null, quintanilla: 267 },
    "50": null,
    TL: null,
  },
};

// Tambien exclusiva de Quintanilla, y ademas oculta para los destinos
// Pucara y Villa Pagador (solo visible para el destino "Quintanilla").
const SEMI_PIL: VarianteTorta = {
  key: "SEMI_PIL",
  codigoPrefijo: "REP-PIL",
  etiqueta: "Semi especial con crema PIL",
  precios: {
    "08": { colomi: null, sacaba: null, quintanilla: 37 },
    "10": { colomi: null, sacaba: null, quintanilla: 40 },
    "15": { colomi: null, sacaba: null, quintanilla: 54 },
    "20": { colomi: null, sacaba: null, quintanilla: 66 },
    "25": { colomi: null, sacaba: null, quintanilla: 89 },
    "30": { colomi: null, sacaba: null, quintanilla: 130 },
    "40": { colomi: null, sacaba: null, quintanilla: 153 },
    "50": null,
    TL: { colomi: null, sacaba: null, quintanilla: 199 },
  },
};

const VARIANTES_TORTA = [NORMAL, ESPECIAL, OREO_MARACUYA, ROSA_NEGRA, SEMI, SEMI_PIL];

// ---------------------------------------------------------------------------
// Resto del catalogo (no es por molde)
// ---------------------------------------------------------------------------
interface ProductoSimple {
  codigo: string;
  nombre: string;
  colomi: number | null;
  sacaba: number | null;
  quintanilla: number | null;
}

const OTRAS_SEMI_ESPECIALES: ProductoSimple[] = [
  { codigo: "REP-CUAD-20", nombre: "Cuadrada 20", colomi: 70, sacaba: 70, quintanilla: 70 },
  { codigo: "REP-CUAD-25", nombre: "Cuadrada 25", colomi: 93, sacaba: 87, quintanilla: 87 },
  { codigo: "REP-MINI-NOR", nombre: "Mini normal", colomi: 17, sacaba: 17, quintanilla: 17 },
  { codigo: "REP-MINI-ESP", nombre: "Mini especial", colomi: 19, sacaba: 19, quintanilla: 19 },
];

const PAYS: ProductoSimple[] = [
  { codigo: "REP-PAY-G", nombre: "Pay grande", colomi: 70, sacaba: 70, quintanilla: 75 },
  { codigo: "REP-PAY-P", nombre: "Pay pequeño", colomi: 41, sacaba: 35, quintanilla: 41 },
  { codigo: "REP-PAYLIM-G", nombre: "Pay grande de limón", colomi: 75, sacaba: 75, quintanilla: 75 },
  { codigo: "REP-PAYLIM-P", nombre: "Pay pequeño de limón", colomi: 46, sacaba: 46, quintanilla: 46 },
  { codigo: "REP-PAYMOU-G", nombre: "Pay mousse grande", colomi: 75, sacaba: 75, quintanilla: 81 },
  { codigo: "REP-PAYMOU-P", nombre: "Pay mousse pequeño", colomi: 46, sacaba: 41, quintanilla: 46 },
];

const BRAZOS: ProductoSimple[] = [
  { codigo: "REP-BRAZO-G", nombre: "Brazo grande", colomi: 90, sacaba: 90, quintanilla: 90 },
  { codigo: "REP-BRAZO-P", nombre: "Brazo pequeño", colomi: 50, sacaba: 50, quintanilla: 50 },
];

const MASAS: ProductoSimple[] = [
  { codigo: "REP-MASA", nombre: "Masas", colomi: 3, sacaba: 3, quintanilla: 3 },
  { codigo: "REP-MASA-ESP", nombre: "Masas especiales", colomi: 3.5, sacaba: 3.5, quintanilla: 3.5 },
];

const VASOS: ProductoSimple[] = [
  { codigo: "REP-VASO", nombre: "Vaso", colomi: 12, sacaba: 12, quintanilla: 12 },
];

const OTROS: ProductoSimple[] = [
  { codigo: "REP-DISENO", nombre: "Diseño", colomi: 35, sacaba: 35, quintanilla: 35 },
  { codigo: "REP-BROWNIE", nombre: "Brownie", colomi: 5.8, sacaba: 5.8, quintanilla: 5.8 },
];

// Codigos que SI quedan incluidos en la lista "Caseta 15" (todo lo demas queda
// incluido=false en esa lista: no aparece en el despacho para ese destino).
const CODIGOS_CASETA_15 = new Set(["REP-MASA", "REP-MASA-ESP", "REP-VASO"]);

async function main() {
  console.log("Limpiando datos existentes...");
  await prisma.despachoItem.deleteMany();
  await prisma.despacho.deleteMany();
  await prisma.destinoProductoOculto.deleteMany();
  await prisma.precio.deleteMany();
  await prisma.producto.deleteMany();
  await prisma.destino.deleteMany();
  await prisma.listaPrecio.deleteMany();
  await prisma.categoria.deleteMany();
  await prisma.persona.deleteMany();

  console.log("Creando categorias...");
  const categoriaTortas = await prisma.categoria.create({ data: { nombre: "Tortas", orden: 1 } });
  const categoriaOtrasSemi = await prisma.categoria.create({
    data: { nombre: "Otras semi especiales", orden: 2 },
  });
  const categoriaPays = await prisma.categoria.create({ data: { nombre: "Pays", orden: 3 } });
  const categoriaBrazos = await prisma.categoria.create({ data: { nombre: "Brazos", orden: 4 } });
  const categoriaMasas = await prisma.categoria.create({ data: { nombre: "Masas", orden: 5 } });
  const categoriaVasos = await prisma.categoria.create({ data: { nombre: "Vasos", orden: 6 } });
  const categoriaOtros = await prisma.categoria.create({ data: { nombre: "Otros", orden: 7 } });

  console.log("Creando listas de precio...");
  const listaSacaba = await prisma.listaPrecio.create({ data: { nombre: "Sacaba", protegida: true } });
  const listaColomi = await prisma.listaPrecio.create({ data: { nombre: "Colomi" } });
  const listaQuintanilla = await prisma.listaPrecio.create({ data: { nombre: "Quintanilla" } });
  const listaCaseta15 = await prisma.listaPrecio.create({ data: { nombre: "Caseta 15" } });

  console.log("Creando productos de Tortas...");
  const productosTorta: {
    id: string;
    codigo: string;
    varianteKey: string;
    tamanioId: TamanioId;
    colomi: number | null;
    sacaba: number | null;
    quintanilla: number | null;
  }[] = [];

  for (const variante of VARIANTES_TORTA) {
    for (const tam of TAMANIOS) {
      const precios = variante.precios[tam.id];
      if (precios === null) continue; // este tamano no existe para esta variante

      const codigo = `${variante.codigoPrefijo}-${tam.id}`;
      const nombre = `Molde ${tam.label} - ${variante.etiqueta}`;
      const producto = await prisma.producto.create({
        data: {
          codigo,
          nombre,
          categoriaId: categoriaTortas.id,
          tamanio: tam.id,
          tamanioOrden: tam.orden,
          variante: variante.key,
        },
      });
      productosTorta.push({
        id: producto.id,
        codigo,
        varianteKey: variante.key,
        tamanioId: tam.id,
        ...precios,
      });
    }
  }

  console.log("Creando el resto del catalogo...");
  const simples: { grupo: ProductoSimple[]; categoriaId: string }[] = [
    { grupo: OTRAS_SEMI_ESPECIALES, categoriaId: categoriaOtrasSemi.id },
    { grupo: PAYS, categoriaId: categoriaPays.id },
    { grupo: BRAZOS, categoriaId: categoriaBrazos.id },
    { grupo: MASAS, categoriaId: categoriaMasas.id },
    { grupo: VASOS, categoriaId: categoriaVasos.id },
    { grupo: OTROS, categoriaId: categoriaOtros.id },
  ];

  const productosSimples: { id: string; codigo: string; colomi: number | null; sacaba: number | null; quintanilla: number | null }[] = [];
  for (const { grupo, categoriaId } of simples) {
    for (const p of grupo) {
      const producto = await prisma.producto.create({
        data: { codigo: p.codigo, nombre: p.nombre, categoriaId },
      });
      productosSimples.push({ id: producto.id, codigo: p.codigo, colomi: p.colomi, sacaba: p.sacaba, quintanilla: p.quintanilla });
    }
  }

  console.log("Cargando precios por lista...");
  const todosLosProductos = [
    ...productosTorta.map((p) => ({ id: p.id, codigo: p.codigo, colomi: p.colomi, sacaba: p.sacaba, quintanilla: p.quintanilla })),
    ...productosSimples,
  ];

  for (const p of todosLosProductos) {
    const incluidoCaseta15 = CODIGOS_CASETA_15.has(p.codigo);
    const incluidoGeneral = !isExclusivaQuintanilla(p.codigo);

    await prisma.precio.create({
      data: { listaPrecioId: listaSacaba.id, productoId: p.id, precio: p.sacaba, incluido: incluidoGeneral },
    });
    await prisma.precio.create({
      data: { listaPrecioId: listaColomi.id, productoId: p.id, precio: p.colomi, incluido: incluidoGeneral },
    });
    await prisma.precio.create({
      data: { listaPrecioId: listaQuintanilla.id, productoId: p.id, precio: p.quintanilla, incluido: true },
    });
    await prisma.precio.create({
      data: {
        listaPrecioId: listaCaseta15.id,
        productoId: p.id,
        precio: incluidoCaseta15 ? p.sacaba : null,
        incluido: incluidoCaseta15,
      },
    });
  }

  console.log("Creando destinos...");
  const destinosColomi = ["Neiva", "Edith"];
  const destinosSacaba = [
    "Sacaba - Doña Charo",
    "Sacaba - Doña Rilma",
    "Panamericana",
    "Copacabana",
    "Heladería",
    "Cafetería",
  ];
  const destinosQuintanilla = ["Quintanilla", "Pucara", "Villa Pagador"];
  const destinosInternos = ["La Cancha", "Edificio"];

  for (const nombre of destinosColomi) {
    await prisma.destino.create({
      data: { nombre, prefijo: prefijoDe(nombre), grupo: "EXTERNO", listaPrecioId: listaColomi.id },
    });
  }
  for (const nombre of destinosSacaba) {
    await prisma.destino.create({
      data: { nombre, prefijo: prefijoDe(nombre), grupo: "EXTERNO", listaPrecioId: listaSacaba.id },
    });
  }
  const destinosQuintanillaCreados = new Map<string, string>();
  for (const nombre of destinosQuintanilla) {
    const d = await prisma.destino.create({
      data: { nombre, prefijo: prefijoDe(nombre), grupo: "EXTERNO", listaPrecioId: listaQuintanilla.id },
    });
    destinosQuintanillaCreados.set(nombre, d.id);
  }
  await prisma.destino.create({
    data: { nombre: "Caseta 15", prefijo: prefijoDe("Caseta 15"), grupo: "EXTERNO", listaPrecioId: listaCaseta15.id },
  });
  for (const nombre of destinosInternos) {
    await prisma.destino.create({ data: { nombre, prefijo: prefijoDe(nombre), grupo: "INTERNO" } });
  }

  console.log('Ocultando "Semi especial con crema PIL" para Pucara y Villa Pagador...');
  const productosSemiPil = productosTorta.filter((p) => p.varianteKey === "SEMI_PIL");
  const destinoPucaraId = destinosQuintanillaCreados.get("Pucara")!;
  const destinoVillaPagadorId = destinosQuintanillaCreados.get("Villa Pagador")!;
  for (const destinoId of [destinoPucaraId, destinoVillaPagadorId]) {
    await prisma.destinoProductoOculto.createMany({
      data: productosSemiPil.map((p) => ({ destinoId, productoId: p.id })),
    });
  }

  console.log("Creando choferes...");
  const CHOFERES_INICIALES = ["Jimmy", "Don Percy", "Don Ronald", "Doña Claudia", "Don Alfredo"];
  for (const nombre of CHOFERES_INICIALES) {
    await prisma.persona.create({ data: { nombre, rol: "CHOFER" } });
  }
  // Los despachadores se agregan desde el panel (sin seed inicial).

  console.log("Listo.");
}

// Las variantes OREO_MARACUYA, ROSA_NEGRA y SEMI_PIL son exclusivas de
// Quintanilla (prefijos REP-EOM, REP-ERN, REP-PIL): en Colomi y Sacaba
// quedan incluido=false (no aparecen), no solo "sin precio".
function isExclusivaQuintanilla(codigo: string): boolean {
  return codigo.startsWith("REP-EOM") || codigo.startsWith("REP-ERN") || codigo.startsWith("REP-PIL");
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

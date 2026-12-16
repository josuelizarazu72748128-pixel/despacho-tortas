import { PrismaClient, Prisma } from "@prisma/client";
import { writeFileSync, mkdirSync, existsSync, readdirSync, copyFileSync, statSync } from "fs";
import path from "path";

// Respaldo completo (schema + datos) de la base de datos, SIN depender de
// pg_dump/psql (no estan instalados en esta maquina). Dos partes, ambas
// fuera del repo (carpeta "backups/" al lado de "despacho-tortas/", no se
// sube a GitHub):
//   1) copia de prisma/migrations/* (el DDL completo, igual que lo aplicado
//      en la base real: crear una base nueva y correr estas migraciones en
//      orden reconstruye el schema identico).
//   2) un .sql con INSERT de todas las filas de todas las tablas de la app
//      (no se toca el schema "neon_auth" que agrega Neon, ajeno a esta app),
//      en orden que respeta las llaves foraneas, listo para restaurar con
//      psql sobre una base con el schema ya creado.
const prisma = new PrismaClient();

function q(s: string): string {
  return `'${s.replace(/'/g, "''")}'`;
}

function sqlLiteral(v: unknown): string {
  if (v === null || v === undefined) return "NULL";
  if (typeof v === "boolean") return v ? "TRUE" : "FALSE";
  if (typeof v === "number") return String(v);
  if (v instanceof Prisma.Decimal) return v.toString();
  if (v instanceof Date) return `'${v.toISOString()}'::timestamptz`;
  if (Array.isArray(v)) {
    if (v.length === 0) return `ARRAY[]::"OrigenProducto"[]`;
    return `ARRAY[${v.map((x) => q(String(x))).join(",")}]::"OrigenProducto"[]`;
  }
  if (typeof v === "string") return q(v);
  return q(String(v));
}

function filaAInsert(tabla: string, fila: Record<string, unknown>): string {
  const cols = Object.keys(fila);
  const vals = cols.map((c) => sqlLiteral(fila[c]));
  return `INSERT INTO "${tabla}" (${cols.map((c) => `"${c}"`).join(",")}) VALUES (${vals.join(",")});`;
}

async function volcarTabla(tabla: string, filas: Record<string, unknown>[]): Promise<string> {
  if (filas.length === 0) return `-- ${tabla}: sin filas\n`;
  const lineas = filas.map((f) => filaAInsert(tabla, f));
  return `-- ${tabla}: ${filas.length} fila(s)\n${lineas.join("\n")}\n`;
}

function copiarDirectorio(origen: string, destino: string) {
  mkdirSync(destino, { recursive: true });
  for (const entry of readdirSync(origen)) {
    const o = path.join(origen, entry);
    const d = path.join(destino, entry);
    if (statSync(o).isDirectory()) copiarDirectorio(o, d);
    else copyFileSync(o, d);
  }
}

async function main() {
  const ahora = new Date();
  const fecha = ahora.toISOString().slice(0, 10);
  const hhmm = `${String(ahora.getHours()).padStart(2, "0")}${String(ahora.getMinutes()).padStart(2, "0")}`;
  const raizBackups = path.resolve(__dirname, "..", "..", "..", "backups");
  const carpeta = path.join(raizBackups, `respaldo_${fecha}_${hhmm}`);
  mkdirSync(carpeta, { recursive: true });

  console.log("1) Copiando prisma/migrations/ (schema)...");
  const migrationsSrc = path.resolve(__dirname, "..", "migrations");
  copiarDirectorio(migrationsSrc, path.join(carpeta, "migrations"));

  console.log("2) Volcando datos de todas las tablas...");
  const partes: string[] = [
    "-- Respaldo de datos (equivalente a pg_dump --data-only), generado sin psql/pg_dump.",
    "-- Restaurar: crear una base con el schema de migrations/ aplicado y luego ejecutar este archivo.",
    "BEGIN;",
    "",
  ];

  partes.push(await volcarTabla("configuracion", await prisma.configuracion.findMany()));
  partes.push(await volcarTabla("listas_precio", await prisma.listaPrecio.findMany({ orderBy: { creadoEn: "asc" } })));
  partes.push(await volcarTabla("categorias", await prisma.categoria.findMany({ orderBy: { orden: "asc" } })));
  partes.push(await volcarTabla("productos", await prisma.producto.findMany({ orderBy: { creadoEn: "asc" } })));
  partes.push(await volcarTabla("destinos", await prisma.destino.findMany({ orderBy: { creadoEn: "asc" } })));
  partes.push(await volcarTabla("destino_contadores", await prisma.destinoContador.findMany()));
  partes.push(await volcarTabla("personas", await prisma.persona.findMany({ orderBy: { creadoEn: "asc" } })));
  partes.push(await volcarTabla("precios", await prisma.precio.findMany()));
  partes.push(await volcarTabla("destino_producto_oculto", await prisma.destinoProductoOculto.findMany()));
  partes.push(await volcarTabla("despachos", await prisma.despacho.findMany({ orderBy: { numero: "asc" } })));
  partes.push(await volcarTabla("despacho_items", await prisma.despachoItem.findMany()));
  partes.push(await volcarTabla("pagos", await prisma.pago.findMany({ orderBy: { creadoEn: "asc" } })));

  partes.push("COMMIT;\n");

  const archivoDatos = path.join(carpeta, "datos.sql");
  writeFileSync(archivoDatos, partes.join("\n"), "utf-8");

  const conteos = {
    despachos: await prisma.despacho.count(),
    despachoItems: await prisma.despachoItem.count(),
    destinos: await prisma.destino.count(),
    listas: await prisma.listaPrecio.count(),
    productos: await prisma.producto.count(),
  };
  writeFileSync(
    path.join(carpeta, "RESUMEN.txt"),
    `Respaldo generado ${ahora.toISOString()}\n` +
      `despachos=${conteos.despachos} despachoItems=${conteos.despachoItems} destinos=${conteos.destinos} listas=${conteos.listas} productos=${conteos.productos}\n`,
    "utf-8"
  );

  console.log(`Listo. Respaldo en: ${carpeta}`);
  console.log(`  - migrations/  (schema completo)`);
  console.log(`  - datos.sql    (todas las filas, formato INSERT)`);
  console.log(`  - RESUMEN.txt  (conteos de verificacion)`);
}

main()
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });

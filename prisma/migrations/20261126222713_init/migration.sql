-- CreateEnum
CREATE TYPE "EstadoDespacho" AS ENUM ('GUARDADO', 'ANULADO');

-- CreateEnum
CREATE TYPE "GrupoDestino" AS ENUM ('EXTERNO', 'INTERNO');

-- CreateTable
CREATE TABLE "listas_precio" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "protegida" BOOLEAN NOT NULL DEFAULT false,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "listas_precio_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "destinos" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "grupo" "GrupoDestino" NOT NULL,
    "listaPrecioId" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "destinos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "responsables" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "responsables_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "categorias" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "orden" INTEGER NOT NULL,
    "activa" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "categorias_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "productos" (
    "id" TEXT NOT NULL,
    "codigo" TEXT NOT NULL,
    "origen" TEXT NOT NULL DEFAULT 'REPOSTERIA',
    "nombre" TEXT NOT NULL,
    "categoriaId" TEXT NOT NULL,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "tamanio" TEXT,
    "tamanioOrden" INTEGER,
    "variante" TEXT,

    CONSTRAINT "productos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "precios" (
    "id" TEXT NOT NULL,
    "listaPrecioId" TEXT NOT NULL,
    "productoId" TEXT NOT NULL,
    "precio" DECIMAL(10,2),
    "incluido" BOOLEAN NOT NULL DEFAULT true,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "precios_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "destino_producto_oculto" (
    "id" TEXT NOT NULL,
    "destinoId" TEXT NOT NULL,
    "productoId" TEXT NOT NULL,

    CONSTRAINT "destino_producto_oculto_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "despachos" (
    "id" TEXT NOT NULL,
    "numero" SERIAL NOT NULL,
    "destinoId" TEXT NOT NULL,
    "fechaHora" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "responsableId" TEXT NOT NULL,
    "notas" TEXT,
    "estado" "EstadoDespacho" NOT NULL DEFAULT 'GUARDADO',
    "total" DECIMAL(10,2),
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "despachos_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "despacho_items" (
    "id" TEXT NOT NULL,
    "despachoId" TEXT NOT NULL,
    "productoId" TEXT NOT NULL,
    "cantidad" INTEGER NOT NULL,
    "precioUnitario" DECIMAL(10,2),
    "subtotal" DECIMAL(10,2),

    CONSTRAINT "despacho_items_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "listas_precio_nombre_key" ON "listas_precio"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "destinos_nombre_key" ON "destinos"("nombre");

-- CreateIndex
CREATE INDEX "destinos_listaPrecioId_idx" ON "destinos"("listaPrecioId");

-- CreateIndex
CREATE UNIQUE INDEX "responsables_nombre_key" ON "responsables"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "categorias_nombre_key" ON "categorias"("nombre");

-- CreateIndex
CREATE UNIQUE INDEX "productos_codigo_key" ON "productos"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "productos_nombre_key" ON "productos"("nombre");

-- CreateIndex
CREATE INDEX "productos_categoriaId_idx" ON "productos"("categoriaId");

-- CreateIndex
CREATE UNIQUE INDEX "precios_listaPrecioId_productoId_key" ON "precios"("listaPrecioId", "productoId");

-- CreateIndex
CREATE UNIQUE INDEX "destino_producto_oculto_destinoId_productoId_key" ON "destino_producto_oculto"("destinoId", "productoId");

-- CreateIndex
CREATE UNIQUE INDEX "despachos_numero_key" ON "despachos"("numero");

-- CreateIndex
CREATE INDEX "despachos_destinoId_idx" ON "despachos"("destinoId");

-- CreateIndex
CREATE INDEX "despachos_responsableId_idx" ON "despachos"("responsableId");

-- CreateIndex
CREATE INDEX "despachos_fechaHora_idx" ON "despachos"("fechaHora");

-- CreateIndex
CREATE INDEX "despacho_items_despachoId_idx" ON "despacho_items"("despachoId");

-- CreateIndex
CREATE INDEX "despacho_items_productoId_idx" ON "despacho_items"("productoId");

-- AddForeignKey
ALTER TABLE "destinos" ADD CONSTRAINT "destinos_listaPrecioId_fkey" FOREIGN KEY ("listaPrecioId") REFERENCES "listas_precio"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "productos" ADD CONSTRAINT "productos_categoriaId_fkey" FOREIGN KEY ("categoriaId") REFERENCES "categorias"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "precios" ADD CONSTRAINT "precios_listaPrecioId_fkey" FOREIGN KEY ("listaPrecioId") REFERENCES "listas_precio"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "precios" ADD CONSTRAINT "precios_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "productos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "destino_producto_oculto" ADD CONSTRAINT "destino_producto_oculto_destinoId_fkey" FOREIGN KEY ("destinoId") REFERENCES "destinos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "destino_producto_oculto" ADD CONSTRAINT "destino_producto_oculto_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "productos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "despachos" ADD CONSTRAINT "despachos_destinoId_fkey" FOREIGN KEY ("destinoId") REFERENCES "destinos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "despachos" ADD CONSTRAINT "despachos_responsableId_fkey" FOREIGN KEY ("responsableId") REFERENCES "responsables"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "despacho_items" ADD CONSTRAINT "despacho_items_despachoId_fkey" FOREIGN KEY ("despachoId") REFERENCES "despachos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "despacho_items" ADD CONSTRAINT "despacho_items_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "productos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

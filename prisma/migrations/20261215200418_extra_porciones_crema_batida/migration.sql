-- AlterTable
ALTER TABLE "configuracion" ADD COLUMN     "precioPorPorcionHeladeria" DECIMAL(10,2) NOT NULL DEFAULT 5.00;

-- AlterTable
ALTER TABLE "despachos" ADD COLUMN     "extraMonto" DECIMAL(10,2),
ADD COLUMN     "extraNota" TEXT,
ADD COLUMN     "porciones" INTEGER,
ADD COLUMN     "porcionesMonto" DECIMAL(10,2);

-- AlterTable
ALTER TABLE "destinos" ADD COLUMN     "extraActivo" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN     "porcionesActivo" BOOLEAN NOT NULL DEFAULT false;

-- AlterTable
ALTER TABLE "productos" ADD COLUMN     "vendidoPorGramo" BOOLEAN NOT NULL DEFAULT false;


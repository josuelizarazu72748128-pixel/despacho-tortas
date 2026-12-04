-- CreateEnum
CREATE TYPE "FormaPago" AS ENUM ('EFECTIVO', 'QR');

-- AlterTable
ALTER TABLE "configuracion" ADD COLUMN     "permitirCargaFechaAnterior" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "despachos" ADD COLUMN     "cargadoDespues" BOOLEAN NOT NULL DEFAULT false;

-- CreateTable
CREATE TABLE "pagos" (
    "id" TEXT NOT NULL,
    "destinoId" TEXT NOT NULL,
    "despachoId" TEXT,
    "fecha" TIMESTAMP(3) NOT NULL,
    "monto" DECIMAL(10,2) NOT NULL,
    "formaPago" "FormaPago" NOT NULL,
    "recibidoPor" TEXT NOT NULL,
    "notas" TEXT,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "pagos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "pagos_despachoId_key" ON "pagos"("despachoId");

-- CreateIndex
CREATE INDEX "pagos_destinoId_idx" ON "pagos"("destinoId");

-- CreateIndex
CREATE INDEX "pagos_fecha_idx" ON "pagos"("fecha");

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_destinoId_fkey" FOREIGN KEY ("destinoId") REFERENCES "destinos"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "pagos" ADD CONSTRAINT "pagos_despachoId_fkey" FOREIGN KEY ("despachoId") REFERENCES "despachos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

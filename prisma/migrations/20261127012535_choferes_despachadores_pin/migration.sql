/*
  Warnings:

  - You are about to drop the column `responsableId` on the `despachos` table. All the data in the column will be lost.
  - You are about to drop the `responsables` table. If the table is not empty, all the data it contains will be lost.
  - Added the required column `choferId` to the `despachos` table without a default value. This is not possible if the table is not empty.
  - Added the required column `despachadorId` to the `despachos` table without a default value. This is not possible if the table is not empty.

*/
-- CreateEnum
CREATE TYPE "RolPersona" AS ENUM ('CHOFER', 'DESPACHADOR');

-- DropForeignKey
ALTER TABLE "despachos" DROP CONSTRAINT "despachos_responsableId_fkey";

-- DropIndex
DROP INDEX "despachos_responsableId_idx";

-- AlterTable
ALTER TABLE "despachos" DROP COLUMN "responsableId",
ADD COLUMN     "choferConfirmadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "choferId" TEXT NOT NULL,
ADD COLUMN     "despachadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
ADD COLUMN     "despachadorId" TEXT NOT NULL;

-- DropTable
DROP TABLE "responsables";

-- CreateTable
CREATE TABLE "personas" (
    "id" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "rol" "RolPersona" NOT NULL,
    "pinHash" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "personas_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "personas_nombre_rol_key" ON "personas"("nombre", "rol");

-- CreateIndex
CREATE INDEX "despachos_despachadorId_idx" ON "despachos"("despachadorId");

-- CreateIndex
CREATE INDEX "despachos_choferId_idx" ON "despachos"("choferId");

-- AddForeignKey
ALTER TABLE "despachos" ADD CONSTRAINT "despachos_despachadorId_fkey" FOREIGN KEY ("despachadorId") REFERENCES "personas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "despachos" ADD CONSTRAINT "despachos_choferId_fkey" FOREIGN KEY ("choferId") REFERENCES "personas"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

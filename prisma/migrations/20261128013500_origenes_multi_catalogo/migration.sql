-- CreateEnum
CREATE TYPE "OrigenProducto" AS ENUM ('REPOSTERIA', 'EDIFICIO', 'HELADERIA');

-- AlterTable
ALTER TABLE "categorias" ADD COLUMN     "origen" "OrigenProducto" NOT NULL DEFAULT 'REPOSTERIA';

-- AlterTable
ALTER TABLE "despacho_items" ADD COLUMN     "origen" "OrigenProducto" NOT NULL DEFAULT 'REPOSTERIA';

-- AlterTable
ALTER TABLE "destinos" ADD COLUMN     "origenesOcultos" "OrigenProducto"[] DEFAULT ARRAY[]::"OrigenProducto"[];

-- AlterTable: convertir productos.origen de texto libre a enum sin perder datos
-- (en vez del DROP+ADD que genera el diff automatico, se castea el valor existente).
ALTER TABLE "productos" ALTER COLUMN "origen" DROP DEFAULT;
ALTER TABLE "productos" ALTER COLUMN "origen" TYPE "OrigenProducto" USING ("origen"::"OrigenProducto");
ALTER TABLE "productos" ALTER COLUMN "origen" SET DEFAULT 'REPOSTERIA';

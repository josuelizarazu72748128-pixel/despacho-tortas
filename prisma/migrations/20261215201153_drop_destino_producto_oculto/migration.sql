-- DropForeignKey
ALTER TABLE "destino_producto_oculto" DROP CONSTRAINT "destino_producto_oculto_destinoId_fkey";

-- DropForeignKey
ALTER TABLE "destino_producto_oculto" DROP CONSTRAINT "destino_producto_oculto_productoId_fkey";

-- DropTable
DROP TABLE "destino_producto_oculto";


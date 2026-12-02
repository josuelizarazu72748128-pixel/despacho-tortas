-- Producto.nombre pasa de unico global a unico por origen: catalogos
-- distintos pueden compartir nombres (ej. "Rollo" en Edificio y en Heladeria).
DROP INDEX "productos_nombre_key";

-- CreateIndex
CREATE UNIQUE INDEX "productos_origen_nombre_key" ON "productos"("origen", "nombre");

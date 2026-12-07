-- AlterTable
ALTER TABLE "configuracion" ADD COLUMN     "reiniciarNumeracionMensual" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "despachos" ADD COLUMN     "codigo" TEXT,
ADD COLUMN     "numeroAntiguo" INTEGER;

-- Snapshot del numero viejo de TODOS los despachos que ya existian antes de
-- esta numeracion nueva (ver Despacho.numeroAntiguo en el schema). A partir
-- de aqui, los despachos nuevos reciben "codigo" y nunca tocan "numero".
UPDATE "despachos" SET "numeroAntiguo" = "numero";

-- AlterTable: prefijo nace nullable para poder rellenarlo antes de exigir
-- NOT NULL + UNIQUE.
ALTER TABLE "destinos" ADD COLUMN     "prefijo" TEXT;

-- Prefijos por defecto para los destinos ya existentes (editables despues
-- desde el panel administrativo).
UPDATE "destinos" SET "prefijo" = 'RIL' WHERE "nombre" = 'Rilma';
UPDATE "destinos" SET "prefijo" = 'CHA' WHERE "nombre" = 'Charo';
UPDATE "destinos" SET "prefijo" = 'QUI' WHERE "nombre" = 'Quintanilla';
UPDATE "destinos" SET "prefijo" = 'NEY' WHERE "nombre" = 'Neyba';
UPDATE "destinos" SET "prefijo" = 'EDI' WHERE "nombre" = 'Edith';
UPDATE "destinos" SET "prefijo" = 'CAS' WHERE "nombre" = 'Caseta';
UPDATE "destinos" SET "prefijo" = 'C15' WHERE "nombre" = 'Caseta 15';
UPDATE "destinos" SET "prefijo" = 'OMN' WHERE "nombre" = 'Omni';
UPDATE "destinos" SET "prefijo" = 'DIV' WHERE "nombre" = 'Diva';
UPDATE "destinos" SET "prefijo" = 'LID' WHERE "nombre" = 'Lidia';
UPDATE "destinos" SET "prefijo" = 'GIO' WHERE "nombre" = 'Giovanna';
UPDATE "destinos" SET "prefijo" = 'PUC' WHERE "nombre" = 'Pucara';
UPDATE "destinos" SET "prefijo" = 'VPA' WHERE "nombre" = 'Villa Pagador';
UPDATE "destinos" SET "prefijo" = 'PAN' WHERE "nombre" = 'Panamericana';
UPDATE "destinos" SET "prefijo" = 'COP' WHERE "nombre" = 'Copacabana';
UPDATE "destinos" SET "prefijo" = 'HEL' WHERE "nombre" = 'Heladería';
UPDATE "destinos" SET "prefijo" = 'EDF' WHERE "nombre" = 'Edificio';

-- Red de seguridad: cualquier destino que no haya recibido prefijo arriba
-- (ej. uno creado despues de escribir esta migracion) recibe uno generado a
-- partir de su propio id, para que la columna pueda volverse NOT NULL.
UPDATE "destinos" SET "prefijo" = UPPER(SUBSTRING("id" FROM 1 FOR 3)) WHERE "prefijo" IS NULL;

ALTER TABLE "destinos" ALTER COLUMN "prefijo" SET NOT NULL;

-- CreateTable
CREATE TABLE "destino_contadores" (
    "id" TEXT NOT NULL,
    "destinoId" TEXT NOT NULL,
    "periodo" TEXT NOT NULL,
    "ultimo" INTEGER NOT NULL DEFAULT 0,

    CONSTRAINT "destino_contadores_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "destino_contadores_destinoId_periodo_key" ON "destino_contadores"("destinoId", "periodo");

-- CreateIndex
CREATE UNIQUE INDEX "despachos_codigo_key" ON "despachos"("codigo");

-- CreateIndex
CREATE UNIQUE INDEX "destinos_prefijo_key" ON "destinos"("prefijo");

-- AddForeignKey
ALTER TABLE "destino_contadores" ADD CONSTRAINT "destino_contadores_destinoId_fkey" FOREIGN KEY ("destinoId") REFERENCES "destinos"("id") ON DELETE CASCADE ON UPDATE CASCADE;

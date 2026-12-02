-- CreateTable
CREATE TABLE "configuracion" (
    "id" TEXT NOT NULL DEFAULT 'global',
    "pinDespachadorActivo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "configuracion_pkey" PRIMARY KEY ("id")
);

-- Configuracion: interruptor para pedir PIN al chofer al finalizar (por defecto apagado)
ALTER TABLE "configuracion" ADD COLUMN "pinChoferActivo" BOOLEAN NOT NULL DEFAULT false;

-- Despachos: anulacion (motivo/quien/cuando) y enlace de correccion
ALTER TABLE "despachos" ADD COLUMN "motivoAnulacion" TEXT;
ALTER TABLE "despachos" ADD COLUMN "anuladoEn" TIMESTAMP(3);
ALTER TABLE "despachos" ADD COLUMN "anuladoPorId" TEXT;
ALTER TABLE "despachos" ADD COLUMN "correccionDeId" TEXT;

CREATE UNIQUE INDEX "despachos_correccionDeId_key" ON "despachos"("correccionDeId");

ALTER TABLE "despachos" ADD CONSTRAINT "despachos_anuladoPorId_fkey" FOREIGN KEY ("anuladoPorId") REFERENCES "personas"("id") ON DELETE SET NULL ON UPDATE CASCADE;
ALTER TABLE "despachos" ADD CONSTRAINT "despachos_correccionDeId_fkey" FOREIGN KEY ("correccionDeId") REFERENCES "despachos"("id") ON DELETE SET NULL ON UPDATE CASCADE;

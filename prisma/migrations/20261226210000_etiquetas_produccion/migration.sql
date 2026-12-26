CREATE TABLE "EtiquetaProduccion" (
    "pedidoId" INTEGER NOT NULL,
    "clave" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    CONSTRAINT "EtiquetaProduccion_pkey" PRIMARY KEY ("pedidoId", "clave")
);
CREATE INDEX "EtiquetaProduccion_clave_idx" ON "EtiquetaProduccion"("clave");
ALTER TABLE "EtiquetaProduccion" ADD CONSTRAINT "EtiquetaProduccion_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

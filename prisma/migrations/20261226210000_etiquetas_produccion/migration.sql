CREATE TABLE "EtiquetaProduccion" (
    "pedidoId" INTEGER NOT NULL,
    "clave" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    CONSTRAINT "EtiquetaProduccion_pkey" PRIMARY KEY ("pedidoId", "clave")
);
CREATE INDEX "EtiquetaProduccion_clave_idx" ON "EtiquetaProduccion"("clave");
ALTER TABLE "EtiquetaProduccion" ADD CONSTRAINT "EtiquetaProduccion_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- Internal tables: server-side Prisma only. No client Data API access.
ALTER TABLE "EtiquetaProduccion" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "EtiquetaProduccion" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE "EtiquetaProduccion" FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON TABLE "EtiquetaProduccion" FROM authenticated;
    END IF;
END $$;

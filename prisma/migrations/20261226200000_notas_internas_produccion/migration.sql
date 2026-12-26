-- Notes are internal, stored separately from customer-facing order fields.
CREATE TABLE "NotaProduccion" (
    "id" SERIAL PRIMARY KEY,
    "pedidoId" INTEGER NOT NULL,
    "tipo" TEXT NOT NULL,
    "texto" TEXT NOT NULL,
    "autorId" INTEGER NOT NULL,
    "autorNombre" TEXT NOT NULL,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "resueltaEn" TIMESTAMP(3),
    "resueltaPorId" INTEGER,
    "resueltaPorNombre" TEXT,
    CONSTRAINT "NotaProduccion_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "NotaProduccion_pedidoId_resueltaEn_id_idx" ON "NotaProduccion"("pedidoId", "resueltaEn", "id");

-- Internal tables: server-side Prisma only. No client Data API access.
ALTER TABLE "NotaProduccion" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "NotaProduccion" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE "NotaProduccion" FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON TABLE "NotaProduccion" FROM authenticated;
    END IF;
END $$;

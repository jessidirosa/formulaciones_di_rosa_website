-- Additive: no existing order or product is modified.
CREATE TABLE "PreparacionItem" (
    "pedidoItemId" INTEGER NOT NULL,
    "preparadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "preparadoPorId" INTEGER,
    CONSTRAINT "PreparacionItem_pkey" PRIMARY KEY ("pedidoItemId"),
    CONSTRAINT "PreparacionItem_pedidoItemId_fkey" FOREIGN KEY ("pedidoItemId") REFERENCES "PedidoItem"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "PreparacionItem_preparadoPorId_fkey" FOREIGN KEY ("preparadoPorId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE
);
CREATE INDEX "Pedido_estado_fechaEstimadaEnvio_createdAt_id_idx" ON "Pedido"("estado", "fechaEstimadaEnvio", "createdAt", "id");
CREATE INDEX "PedidoItem_pedidoId_idx" ON "PedidoItem"("pedidoId");

-- Internal tables: server-side Prisma only. No client Data API access.
ALTER TABLE "PreparacionItem" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "PreparacionItem" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE "PreparacionItem" FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON TABLE "PreparacionItem" FROM authenticated;
    END IF;
END $$;

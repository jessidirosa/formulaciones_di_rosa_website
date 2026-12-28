-- Additive; existing orders remain active with no new row.
CREATE TABLE "EstadoProduccion" (
    "pedidoId" INTEGER NOT NULL PRIMARY KEY,
    "estado" TEXT NOT NULL,
    CONSTRAINT "EstadoProduccion_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "EstadoProduccion_estado_check" CHECK ("estado" IN ('EN_ESPERA', 'FINALIZADO'))
);
CREATE INDEX "EstadoProduccion_estado_idx" ON "EstadoProduccion"("estado");
ALTER TABLE "EstadoProduccion" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "EstadoProduccion" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE "EstadoProduccion" FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON TABLE "EstadoProduccion" FROM authenticated;
    END IF;
END $$;

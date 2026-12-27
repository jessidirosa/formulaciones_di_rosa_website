CREATE TABLE "AsignacionProduccion" (
    "pedidoId" INTEGER NOT NULL PRIMARY KEY,
    "responsableId" INTEGER NOT NULL,
    CONSTRAINT "AsignacionProduccion_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE,
    CONSTRAINT "AsignacionProduccion_responsableId_fkey" FOREIGN KEY ("responsableId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "AsignacionProduccion_responsableId_idx" ON "AsignacionProduccion"("responsableId");
CREATE TABLE "ActividadProduccion" (
    "id" SERIAL PRIMARY KEY,
    "pedidoId" INTEGER NOT NULL,
    "actorId" INTEGER NOT NULL,
    "actorNombre" TEXT NOT NULL,
    "accion" TEXT NOT NULL,
    "detalle" TEXT NOT NULL,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "ActividadProduccion_pedidoId_fkey" FOREIGN KEY ("pedidoId") REFERENCES "Pedido"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "ActividadProduccion_pedidoId_id_idx" ON "ActividadProduccion"("pedidoId", "id");

-- Internal tables: server-side Prisma only. No client Data API access.
ALTER TABLE "AsignacionProduccion" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "AsignacionProduccion" FROM PUBLIC;
ALTER TABLE "ActividadProduccion" ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE "ActividadProduccion" FROM PUBLIC;
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
        REVOKE ALL ON TABLE "AsignacionProduccion" FROM anon;
        REVOKE ALL ON TABLE "ActividadProduccion" FROM anon;
    END IF;
    IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
        REVOKE ALL ON TABLE "AsignacionProduccion" FROM authenticated;
        REVOKE ALL ON TABLE "ActividadProduccion" FROM authenticated;
    END IF;
END $$;

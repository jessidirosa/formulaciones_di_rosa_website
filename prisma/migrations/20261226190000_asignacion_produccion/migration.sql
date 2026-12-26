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

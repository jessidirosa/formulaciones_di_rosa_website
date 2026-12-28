-- CreateTable
CREATE TABLE "EtiquetaCliente" (
    "clave" TEXT NOT NULL,
    "texto" TEXT NOT NULL,

    CONSTRAINT "EtiquetaCliente_pkey" PRIMARY KEY ("clave")
);

-- CreateTable
CREATE TABLE "ClienteEtiqueta" (
    "userId" INTEGER NOT NULL,
    "clave" TEXT NOT NULL,

    CONSTRAINT "ClienteEtiqueta_pkey" PRIMARY KEY ("userId","clave")
);

-- CreateIndex
CREATE INDEX "ClienteEtiqueta_clave_idx" ON "ClienteEtiqueta"("clave");

-- AddForeignKey
ALTER TABLE "ClienteEtiqueta" ADD CONSTRAINT "ClienteEtiqueta_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "ClienteEtiqueta" ADD CONSTRAINT "ClienteEtiqueta_clave_fkey" FOREIGN KEY ("clave") REFERENCES "EtiquetaCliente"("clave") ON DELETE CASCADE ON UPDATE CASCADE;


-- Internal information accessible only through the authenticated backend.
ALTER TABLE "EtiquetaCliente" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "ClienteEtiqueta" ENABLE ROW LEVEL SECURITY;
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    REVOKE ALL ON TABLE "EtiquetaCliente", "ClienteEtiqueta" FROM anon;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    REVOKE ALL ON TABLE "EtiquetaCliente", "ClienteEtiqueta" FROM authenticated;
  END IF;
END $$;

BEGIN;

-- CreateTable
CREATE TABLE "LabInsumo" (
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "tipo" TEXT NOT NULL DEFAULT 'MATERIA_PRIMA',
    "articulo" TEXT,
    "nombreComercial" TEXT,
    "nombreClave" TEXT NOT NULL DEFAULT '',
    "busqueda" TEXT NOT NULL DEFAULT '',
    "densidad" DECIMAL(18,6),
    "unidad" TEXT,
    "stock" DECIMAL(18,6),
    "minimo" DECIMAL(18,6),
    "costoManual" DECIMAL(20,8),
    "costoUnitario" DECIMAL(20,8),
    "referenciaExcel" DECIMAL(20,8),
    "cantidadExcel" DECIMAL(18,6),
    "notas" TEXT,
    "origen" JSONB,
    "activo" BOOLEAN NOT NULL DEFAULT true,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LabInsumo_pkey" PRIMARY KEY ("codigo")
);

-- CreateTable
CREATE TABLE "LabProveedor" (
    "id" SERIAL NOT NULL,
    "nombre" TEXT NOT NULL,
    "clave" TEXT NOT NULL,
    "contacto" TEXT,
    "telefono" TEXT,
    "email" TEXT,
    "notas" TEXT,
    "activo" BOOLEAN NOT NULL DEFAULT true,

    CONSTRAINT "LabProveedor_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabCompra" (
    "id" SERIAL NOT NULL,
    "insumoCodigo" TEXT NOT NULL,
    "proveedorId" INTEGER,
    "fecha" DATE NOT NULL,
    "cantidad" DECIMAL(18,6),
    "unidad" TEXT,
    "importe" DECIMAL(20,2),
    "precioNeto" DECIMAL(20,8),
    "precioFinal" DECIMAL(20,8),
    "iva" DECIMAL(9,6),
    "incluyeIva" BOOLEAN,
    "unidadPrecio" TEXT,
    "historica" BOOLEAN NOT NULL DEFAULT false,
    "origen" JSONB,
    "notas" TEXT,
    "actorId" INTEGER,
    "registradaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabCompra_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabMovimiento" (
    "id" SERIAL NOT NULL,
    "insumoCodigo" TEXT NOT NULL,
    "tipo" TEXT NOT NULL,
    "cantidad" DECIMAL(18,6) NOT NULL,
    "saldoAnterior" DECIMAL(18,6),
    "saldo" DECIMAL(18,6) NOT NULL,
    "unidad" TEXT NOT NULL,
    "motivo" TEXT NOT NULL,
    "actorId" INTEGER NOT NULL,
    "actorNombre" TEXT NOT NULL,
    "compraId" INTEGER,
    "creadoEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabMovimiento_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabFormula" (
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "lote" DECIMAL(18,6),
    "unidad" TEXT,
    "baseCantidad" DECIMAL(18,6),
    "baseUnidad" TEXT,
    "esperados" INTEGER,
    "revisada" BOOLEAN NOT NULL DEFAULT false,
    "notas" TEXT,
    "origen" JSONB,
    "actualizadoEn" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "LabFormula_pkey" PRIMARY KEY ("codigo")
);

-- CreateTable
CREATE TABLE "LabComponente" (
    "id" SERIAL NOT NULL,
    "formulaCodigo" TEXT NOT NULL,
    "insumoCodigo" TEXT,
    "nombreReferencia" TEXT,
    "tipo" TEXT NOT NULL DEFAULT 'Insumo',
    "modo" TEXT NOT NULL DEFAULT 'Fijo',
    "cantidadIngresada" DECIMAL(18,6),
    "unidadIngresada" TEXT,
    "unidadPorcentaje" TEXT,
    "cantidad" DECIMAL(18,6),
    "unidad" TEXT,
    "validado" BOOLEAN NOT NULL DEFAULT false,
    "notas" TEXT,
    "origen" JSONB,

    CONSTRAINT "LabComponente_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabEnvase" (
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "notas" TEXT,
    "referenciaExcel" DECIMAL(20,2),
    "origen" JSONB,

    CONSTRAINT "LabEnvase_pkey" PRIMARY KEY ("codigo")
);

-- CreateTable
CREATE TABLE "LabEnvasePieza" (
    "id" SERIAL NOT NULL,
    "envaseCodigo" TEXT NOT NULL,
    "insumoCodigo" TEXT NOT NULL,
    "cantidad" DECIMAL(18,6) NOT NULL DEFAULT 1,
    "validado" BOOLEAN NOT NULL DEFAULT false,

    CONSTRAINT "LabEnvasePieza_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabPresentacion" (
    "codigo" TEXT NOT NULL,
    "nombre" TEXT NOT NULL,
    "variante" TEXT,
    "cantidad" DECIMAL(18,6),
    "unidad" TEXT,
    "formulaCodigo" TEXT,
    "envaseCodigo" TEXT,
    "productoId" INTEGER,
    "presentacionId" INTEGER,
    "vinculoTipo" TEXT,
    "referenciaExcel" DECIMAL(20,2),
    "estadoExcel" TEXT,
    "notas" TEXT,
    "origen" JSONB,

    CONSTRAINT "LabPresentacion_pkey" PRIMARY KEY ("codigo")
);

-- CreateTable
CREATE TABLE "LabKitPieza" (
    "id" SERIAL NOT NULL,
    "kitCodigo" TEXT NOT NULL,
    "piezaCodigo" TEXT NOT NULL,
    "cantidad" DECIMAL(18,6) NOT NULL,
    "origen" JSONB,

    CONSTRAINT "LabKitPieza_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "LabImportacion" (
    "id" INTEGER NOT NULL DEFAULT 1,
    "archivo" TEXT NOT NULL,
    "resumen" JSONB NOT NULL,
    "actorId" INTEGER NOT NULL,
    "creadaEn" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "LabImportacion_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "LabInsumo_activo_nombre_codigo_idx" ON "LabInsumo"("activo", "nombre", "codigo");

-- CreateIndex
CREATE INDEX "LabInsumo_tipo_activo_idx" ON "LabInsumo"("tipo", "activo");

-- CreateIndex
CREATE UNIQUE INDEX "LabProveedor_clave_key" ON "LabProveedor"("clave");

-- CreateIndex
CREATE INDEX "LabProveedor_activo_nombre_idx" ON "LabProveedor"("activo", "nombre");

-- CreateIndex
CREATE INDEX "LabCompra_insumoCodigo_fecha_id_idx" ON "LabCompra"("insumoCodigo", "fecha", "id");

-- CreateIndex
CREATE INDEX "LabCompra_proveedorId_fecha_idx" ON "LabCompra"("proveedorId", "fecha");

-- CreateIndex
CREATE UNIQUE INDEX "LabMovimiento_compraId_key" ON "LabMovimiento"("compraId");

-- CreateIndex
CREATE INDEX "LabMovimiento_insumoCodigo_id_idx" ON "LabMovimiento"("insumoCodigo", "id");

-- CreateIndex
CREATE INDEX "LabFormula_nombre_codigo_idx" ON "LabFormula"("nombre", "codigo");

-- CreateIndex
CREATE INDEX "LabComponente_formulaCodigo_id_idx" ON "LabComponente"("formulaCodigo", "id");

-- CreateIndex
CREATE INDEX "LabComponente_insumoCodigo_idx" ON "LabComponente"("insumoCodigo");

-- CreateIndex
CREATE INDEX "LabEnvase_nombre_idx" ON "LabEnvase"("nombre");

-- CreateIndex
CREATE INDEX "LabEnvasePieza_envaseCodigo_idx" ON "LabEnvasePieza"("envaseCodigo");

-- CreateIndex
CREATE INDEX "LabEnvasePieza_insumoCodigo_idx" ON "LabEnvasePieza"("insumoCodigo");

-- CreateIndex
CREATE UNIQUE INDEX "LabPresentacion_presentacionId_key" ON "LabPresentacion"("presentacionId");

-- CreateIndex
CREATE INDEX "LabPresentacion_nombre_codigo_idx" ON "LabPresentacion"("nombre", "codigo");

-- CreateIndex
CREATE INDEX "LabPresentacion_formulaCodigo_idx" ON "LabPresentacion"("formulaCodigo");

-- CreateIndex
CREATE INDEX "LabPresentacion_envaseCodigo_idx" ON "LabPresentacion"("envaseCodigo");

-- CreateIndex
CREATE INDEX "LabPresentacion_productoId_idx" ON "LabPresentacion"("productoId");

-- CreateIndex
CREATE INDEX "LabKitPieza_kitCodigo_idx" ON "LabKitPieza"("kitCodigo");

-- CreateIndex
CREATE INDEX "LabKitPieza_piezaCodigo_idx" ON "LabKitPieza"("piezaCodigo");

-- AddForeignKey
ALTER TABLE "LabCompra" ADD CONSTRAINT "LabCompra_insumoCodigo_fkey" FOREIGN KEY ("insumoCodigo") REFERENCES "LabInsumo"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabCompra" ADD CONSTRAINT "LabCompra_proveedorId_fkey" FOREIGN KEY ("proveedorId") REFERENCES "LabProveedor"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabMovimiento" ADD CONSTRAINT "LabMovimiento_insumoCodigo_fkey" FOREIGN KEY ("insumoCodigo") REFERENCES "LabInsumo"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabMovimiento" ADD CONSTRAINT "LabMovimiento_compraId_fkey" FOREIGN KEY ("compraId") REFERENCES "LabCompra"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabComponente" ADD CONSTRAINT "LabComponente_formulaCodigo_fkey" FOREIGN KEY ("formulaCodigo") REFERENCES "LabFormula"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabComponente" ADD CONSTRAINT "LabComponente_insumoCodigo_fkey" FOREIGN KEY ("insumoCodigo") REFERENCES "LabInsumo"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabEnvasePieza" ADD CONSTRAINT "LabEnvasePieza_envaseCodigo_fkey" FOREIGN KEY ("envaseCodigo") REFERENCES "LabEnvase"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabEnvasePieza" ADD CONSTRAINT "LabEnvasePieza_insumoCodigo_fkey" FOREIGN KEY ("insumoCodigo") REFERENCES "LabInsumo"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabPresentacion" ADD CONSTRAINT "LabPresentacion_formulaCodigo_fkey" FOREIGN KEY ("formulaCodigo") REFERENCES "LabFormula"("codigo") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabPresentacion" ADD CONSTRAINT "LabPresentacion_envaseCodigo_fkey" FOREIGN KEY ("envaseCodigo") REFERENCES "LabEnvase"("codigo") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabPresentacion" ADD CONSTRAINT "LabPresentacion_productoId_fkey" FOREIGN KEY ("productoId") REFERENCES "Producto"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabPresentacion" ADD CONSTRAINT "LabPresentacion_presentacionId_fkey" FOREIGN KEY ("presentacionId") REFERENCES "Presentacion"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabKitPieza" ADD CONSTRAINT "LabKitPieza_kitCodigo_fkey" FOREIGN KEY ("kitCodigo") REFERENCES "LabPresentacion"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "LabKitPieza" ADD CONSTRAINT "LabKitPieza_piezaCodigo_fkey" FOREIGN KEY ("piezaCodigo") REFERENCES "LabPresentacion"("codigo") ON DELETE RESTRICT ON UPDATE CASCADE;


-- Constraints supplement the server validations and protect simultaneous operations.
ALTER TABLE "LabInsumo" ADD CONSTRAINT "LabInsumo_valores_check" CHECK (
    ("stock" IS NULL OR ("stock" >= 0 AND "unidad" IS NOT NULL)) AND
    ("minimo" IS NULL OR ("minimo" >= 0 AND "unidad" IS NOT NULL)) AND
    ("costoManual" IS NULL OR ("costoManual" >= 0 AND "unidad" IS NOT NULL)) AND
    ("costoUnitario" IS NULL OR ("costoUnitario" >= 0 AND "unidad" IS NOT NULL)) AND
    ("unidad" IS NULL OR "unidad" IN ('g','ml','u'))
);
ALTER TABLE "LabCompra" ADD CONSTRAINT "LabCompra_valores_check" CHECK (("importe" IS NULL OR "importe" >= 0) AND ("precioNeto" IS NULL OR "precioNeto" >= 0) AND ("precioFinal" IS NULL OR "precioFinal" >= 0) AND ("cantidad" IS NULL OR "cantidad" > 0) AND ("iva" IS NULL OR ("iva" >= 0 AND "iva" <= 100)) AND ("historica" OR (("precioFinal" IS NOT NULL OR ("importe" IS NOT NULL AND "cantidad" IS NOT NULL)) AND "unidad" IS NOT NULL AND "unidad" IN ('g','ml','u'))));
ALTER TABLE "LabMovimiento" ADD CONSTRAINT "LabMovimiento_saldo_check" CHECK ("saldo" >= 0 AND "cantidad" >= 0 AND ("saldoAnterior" IS NULL OR "saldoAnterior" >= 0) AND "unidad" IN ('g','ml','u') AND "tipo" IN ('CONTEO','ENTRADA','SALIDA'));
ALTER TABLE "LabComponente" ADD CONSTRAINT "LabComponente_cantidad_check" CHECK (NOT "validado" OR ("cantidad" IS NOT NULL AND "cantidad" > 0 AND "unidad" IS NOT NULL AND "insumoCodigo" IS NOT NULL));
CREATE UNIQUE INDEX "LabPresentacion_producto_base_key" ON "LabPresentacion" ("productoId") WHERE "vinculoTipo" = 'BASE';

-- Lab tables are internal only. Prisma connects through the trusted backend.
DO $$
DECLARE tabla text;
BEGIN
    FOREACH tabla IN ARRAY ARRAY['LabInsumo','LabProveedor','LabCompra','LabMovimiento','LabFormula','LabComponente','LabEnvase','LabEnvasePieza','LabPresentacion','LabKitPieza','LabImportacion'] LOOP
        EXECUTE format('ALTER TABLE %I ENABLE ROW LEVEL SECURITY', tabla);
        EXECUTE format('REVOKE ALL ON TABLE %I FROM PUBLIC', tabla);
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
            EXECUTE format('REVOKE ALL ON TABLE %I FROM anon', tabla);
        END IF;
        IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
            EXECUTE format('REVOKE ALL ON TABLE %I FROM authenticated', tabla);
        END IF;
    END LOOP;
END $$;

ALTER TABLE "LabEnvase" ADD COLUMN "revisado" BOOLEAN NOT NULL DEFAULT false, ADD COLUMN "extraConfirmado" DECIMAL(20,2);
ALTER TABLE "LabPresentacion" ADD COLUMN "revisada" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "LabEnvase" ADD CONSTRAINT "LabEnvase_extra_check" CHECK ("extraConfirmado" IS NULL OR "extraConfirmado" >= 0);
ALTER TABLE "LabCompra" ADD COLUMN "solicitudId" TEXT;
ALTER TABLE "LabMovimiento" ADD COLUMN "solicitudId" TEXT;
CREATE UNIQUE INDEX "LabCompra_solicitudId_key" ON "LabCompra" ("solicitudId");
CREATE UNIQUE INDEX "LabMovimiento_solicitudId_key" ON "LabMovimiento" ("solicitudId");

ALTER TABLE "LabEnvasePieza" ADD CONSTRAINT "LabEnvasePieza_cantidad_check" CHECK ("cantidad" > 0);

CREATE INDEX "LabInsumo_nombreClave_idx" ON "LabInsumo"("nombreClave");
ALTER TABLE "LabInsumo" ADD CONSTRAINT "LabInsumo_densidad_check" CHECK ("densidad" IS NULL OR ("densidad" > 0 AND "unidad" IN ('g','ml')));
ALTER TABLE "LabCompra" ADD CONSTRAINT "LabCompra_unidadPrecio_check" CHECK ("unidadPrecio" IS NULL OR "unidadPrecio" IN ('kg','l','u','kg/l'));
ALTER TABLE "LabFormula" ADD CONSTRAINT "LabFormula_base_check" CHECK (("baseCantidad" IS NULL AND "baseUnidad" IS NULL) OR ("baseCantidad" > 0 AND "baseUnidad" IN ('g','ml')));
ALTER TABLE "LabComponente" ADD CONSTRAINT "LabComponente_unidadIngresada_check" CHECK ("unidadIngresada" IS NULL OR "unidadIngresada" IN ('g','ml','u','%'));
COMMIT;

# Gestión del laboratorio · primera etapa

## Alcance y acceso

- Ruta privada: `/admin/laboratorio`. Exige sesión ADMIN tanto en las lecturas como en las acciones y el importador. Las tablas nuevas tienen RLS y se revocan los permisos de anon/authenticated.
- Ruta de demostración: `/prueba-inventario`. Solo en Vercel Preview, o local con `LAB_DEMO_ENABLED=true`, nunca en producción. Solo simula datos ficticios en memoria; no permite probar persistencia de PostgreSQL ni importar fichas reales.
- Se mantienen los pedidos, producción, clientes, checkout y catálogo público actuales. Una ficha interna se vincula manualmente con IDs existentes, sin modificar el precio ni stock comercial.
- Si no está aplicada la migración, el módulo real muestra pendiente de habilitación. No se ejecuta ninguna migración al navegar ni durante el build.

## Uso recomendado

1. **Antes de crear datos manualmente**, abrir Importar Excel, seleccionar Di_Rosa_Simple.xlsx, revisar el recuento y confirmar. Importa las siete hojas operativas en una sola transacción. Conserva códigos, referencias de filas y valores de origen de cada ficha; no guarda el workbook ni sus imágenes en el repositorio. El archivo original sigue siendo el archivo de evidencia para fotos y criterios. Solo se permite una carga inicial en tablas vacías. Repeticiones no sobrescriben.
2. En Inventario, confirmar unidad de medida de cada insumo (g/ml/u), tipo y mínimo. El Excel no tiene una unidad de compra estructurada por insumo, por eso NO se infiere automáticamente y todos comienzan «sin contar». Registrar conteo físico antes de descontar o recibir compras. El filtro Faltantes muestra agotados y stock bajo/igual al mínimo.
3. Registrar proveedores, contactos y compras. El importe es final en ARS y la cantidad está expresada en la unidad del insumo. Activar «recibida» solo si entró físicamente al stock. Compras históricas son referencias sin entradas, no se mezclan automáticamente con costos confirmados. Los números de artículo del Excel no se confunden con proveedores. Revisar alias y referencias de proveedor.
4. Costo confirmado: mayor costo unitario comparable registrado desde la web o piso manual confirmado; no actualiza automáticamente el precio de venta. Los movimientos guardan cantidad, saldo anterior/posterior, unidad, actor y motivo. Los conteos antiguos se rechazan y las salidas no permiten saldo negativo. La transacción bloquea la fila del insumo; las solicitudes repetidas no pueden duplicar un movimiento/compra con el mismo identificador.
5. Fórmulas, conjuntos de envases y presentaciones: conservar ficha original, confirmar individualmente cantidades en unidades de insumo, revisar el número esperado y el lote; revisar piezas y costo extra; vincular explícitamente la ficha con un producto/presentación. El cálculo de costo directo solo se habilita con cantidades, costos, equivalencia, envase y prorrateo revisados y misma unidad de lote/final. No incluye mano de obra, mermas, indirectos o margen; no valida recetas.
6. Los modos históricos Ficha, %, CSP, Fijo, mg/u, Saldo, Cubierta, Excluir y costos derivados se conservan como datos de referencia. Esta etapa no pretende reproducir el motor completo del Excel: para costear se confirman consumos del lote en unidad del insumo. No calcula automáticamente kits, conversiones de densidad, consumos por pedidos, lotes de producción ni stock reservado. No borra las líneas históricas. Las futuras etapas podrán incorporar esos procesos tras revisión.

## Pruebas y salida a producción (solo después de aprobación)

- `node --test tests/laboratorio.test.cjs tests/product-share.test.cjs tests/catalog-search.test.cjs tests/email-receipt.test.cjs`.
- Prueba adicional privada del importador: `LAB_TEST_XLSX=/ruta/privada/Di_Rosa_Simple.xlsx node --test tests/laboratorio.test.cjs`. El Excel de referencia tenía 294 insumos, 8 proveedores identificados, 657 compras, 227 fórmulas, 990 componentes, 30 conjuntos, 46 piezas, 356 presentaciones y 8 piezas de kit. Si se actualiza, revisar los conteos esperados.
- `npx prisma generate`, `npx prisma validate`, `npx tsc --noEmit --incremental false`.
- **Pendiente en una base de prueba PostgreSQL independiente:** aplicar la migración, ejecutar `LAB_INTEGRATION=1 node tests/laboratorio.integration.cjs` (solo base local lab_test*) y probar importación completa (y rechazo de repetición), usuarios sin rol admin, dos conteos/salidas simultáneos, reversión de una compra fallida, persistencia y relación con el catálogo. No ejecutar estas pruebas contra producción. Probar UI real autenticada y visual móvil.
- Antes del despliegue, verificar un punto de respaldo reciente de Supabase y plan de recuperación; confirmar la migración exclusivamente aditiva `20261229170000_laboratorio` y que todas las migraciones anteriores estén reconciliadas. No aplicar `prisma db push`, `migrate reset` ni alinear el esquema completo de producción a ciegas. Verificar migración y RLS; recién después, aprobar el PR y desplegar. La importación real la confirma un administrador en el módulo. Si hay que revertir la aplicación, preservar las tablas nuevas y los datos ingresados.

## Experimento de experiencia de usuario (solo demo, pendiente de validación)

La demo reúne Fórmulas y Presentaciones en **Preparados y costos**. Se carga una ficha por preparado: nombre, tamaño habitual conocido, cantidades de insumos para ese tamaño y envases de todos los tamaños vendidos. El tamaño habitual alimenta automáticamente el primer tamaño al crear la ficha; el motor conserva por debajo la cantidad de referencia y las relaciones existentes. La ficha completa se guarda en memoria de una sola vez, recalcula costos directos de todos sus tamaños y permite guardar pendientes de confirmación. No se asume equivalencia de g/ml, ni que una composición con cantidades fijas, kits u otros modos complejos escale linealmente.

Se propone validar esta experiencia con el equipo antes de adaptar el administrador persistente y sus flujos de importación/revisión. El prototipo no modifica el esquema ni los registros de producción.

### Ajuste de precios y compras (solo demo)

- Un insumo conserva una única ficha y sus compras relacionadas. Se muestran los precios en ARS/kg (stock/consumo en g), ARS/litro (ml) o ARS/unidad (u). No se supone una equivalencia entre masa y volumen. La carga de cantidades admite coma o punto decimal hasta seis decimales; las unidades contables siguen siendo enteras.
- El precio inicial puede ser una referencia sin compra, o registrarse con proveedor y fecha desde el alta. Una compra guarda el precio unitario ingresado, porcentaje de IVA, si está incluido, proveedor, fecha y cantidad opcional; se convierte a la unidad de stock solo cuando se confirma la recepción y hay conteo previo. Se puede dar de alta un proveedor desde la compra.
- El costo para cotizar es el máximo histórico comparable con IVA incluido (y la referencia inicial, si existe). Se muestra también la última compra, el mínimo histórico, último y mínimo de cada proveedor, variación respecto a la anterior de ese proveedor y el proveedor con menor último precio registrado, sin garantizar vigencia. Se conservan neto e IVA, sin duplicar el impuesto. El IVA propuesto de 21% es editable y no se infiere por insumo.
- La demo calcula en memoria con valores ficticios. Al validar el diseño se adaptarán las acciones, importación y esquema persistente usando Decimal, preservando los datos originales; no se asumirán tasas de IVA históricas o unidades de compra que no estén confirmadas. No se cambia ningún precio de venta.

### Compra rápida desde inventario (demo)

- El listado muestra una acción «Registrar compra» independiente del acceso al detalle. Se reutiliza el formulario de compra del detalle, con el mismo tratamiento del IVA, proveedor, fecha, precios y recepción de stock.
- Si no hay ningún insumo que coincida con la búsqueda (ignorando filtros de stock), se ofrece «Crear insumo y registrar compra», con el nombre buscado y la primera compra obligatoria. Se guarda el insumo y su historial juntos, en memoria. Si el precio es solo una referencia, sigue disponible el alta tradicional. No se inventa un conteo inicial.
- Después de guardar, se conserva la búsqueda y vuelve el foco al buscador para seguir cargando; si se dio de alta un insumo nuevo, se muestra ese resultado. La búsqueda y el control de duplicados normalizan mayúsculas, espacios y acentos. No se ofrece crear un insumo que solo está oculto por el filtro.

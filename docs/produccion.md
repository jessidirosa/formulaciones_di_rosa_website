# Laboratorio: primera entrega — checklist y agrupación

## Operación
- Administración > Producción (también desde Pedidos).
- Por pedido: solo órdenes confirmadas o en elaboración, por fecha estimada; un check confirma todas las unidades de esa línea. Se puede desmarcar. El estado del pedido, pago, stock, envíos y notificaciones al cliente no cambian.
- Por producto: solo cantidades positivas sin check; agrupa por identificador de producto y nombre exacto (incluye presentación). Las notas no vacías generan una línea individual; los productos sin identificador se muestran con indicación para verificar presentación. Se puede acceder a los pedidos correspondientes.
- El check se actualiza en el navegador inmediatamente, y se guarda con autor y fecha. Las demás sesiones se sincronizan cada 30 segundos estando visibles, al recuperar foco si corresponde, o con Actualizar. No es una reserva de trabajo: deben coordinar quién fabrica cada grupo.
- Editar datos comerciales o precios conserva los checks y notas de las líneas sin cambios. Si cambia nombre, producto, cantidad o nota, la línea se vuelve pendiente y debe verificarse de nuevo.
- Por ahora se usa el rol ADMIN existente; permisos operativos específicos, responsables, etiquetas, canales y auditoría completa serán otra entrega.

## Rendimiento
- 20 pedidos o 40 grupos por página. Solo se leen campos de producción.
- La suma y agrupación se ejecutan en PostgreSQL; no se carga todo el historial al navegador.
- Un check realiza un PATCH idempotente y no recarga el listado ni la tienda. Sin polling cuando la pestaña está oculta.
- Índices por estado/fecha de pedido y por pedidoId para las consultas.

## Despliegue (requiere aprobación)
La migración aditiva `prisma/migrations/20261226180000_checklist_produccion/migration.sql` añade una tabla (sin modificar campos existentes) y dos índices. Se probó sobre una copia vacía del esquema anterior, en PostgreSQL local, y el resultado coincide con el esquema Prisma nuevo. No se ejecutó en producción.

Antes de desplegar: verificar historial real de migraciones, backup y comparar esquema; comprobar que el preview usa una base de pruebas separada. No ejecutar un `prisma db push` indiscriminado ni aplicar todas las migraciones antiguas sin revisión. Aplicar únicamente el cambio compatible y planificar los índices para minimizar bloqueos; verificar tabla/FK/índices antes de fusionar. La versión anterior continúa funcionando con esta tabla adicional. Volver al código anterior si hay incidentes sin borrar datos de preparación.

## Validación local
Usar exclusivamente PostgreSQL desechable, base `dirosa_test`, host localhost/127.0.0.1. Configurar NextAuth y demás variables con valores ficticios, nunca credenciales reales. Iniciar Next.js local en puerto 3100.
- `node --test tests/catalog-search.test.cjs`
- `npm run build`
- `node tests/production.integration.cjs` (genera fixtures; no correr dos veces sobre la misma base)
- Opcional, prueba de navegador: `node tests/production.browser.mjs` después del test de integración. Requiere playwright-core y Chromium instalado (CHROME_PATH), o los paquetes opcionales @sparticuz/chromium y playwright-core en el entorno. No interactúa con dominios externos.

Las pruebas no ejecutan pagos, despachos ni envíos reales.

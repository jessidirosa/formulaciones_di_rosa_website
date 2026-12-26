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

## Segunda entrega: responsables, auditoría y prueba interactiva

- Asignación de un responsable por pedido, con opción de dejarlo sin asignar. Se utiliza el equipo de administradores existente; los clientes no son elegibles.
- Filtros Todos / Mis pedidos / Sin asignar / por integrante, disponibles también para el agrupado de productos. Si dos personas intentan tomar el mismo pedido desde una vista desactualizada, la segunda recibe un conflicto en vez de sobrescribir la asignación.
- Historial de asignación, reasignación, desasignación, marcado, desmarcado y reinicio de preparación por edición de una línea. El historial se carga solo al abrirlo, 20 eventos por página; cada evento conserva el nombre del actor de ese momento. No es una auditoría general de ventas/pagos.
- La segunda migración `20261226190000_asignacion_produccion` agrega dos tablas e índices. Está pendiente, igual que la primera, de validar y aplicar en la base de producción únicamente con aprobación.
- Ruta /prueba-laboratorio: solo habilitada cuando VERCEL_ENV=preview (o LAB_DEMO_ENABLED=true en una ejecución local no productiva). Usa fixtures y almacenamiento del navegador; no llama a la API de producción, asignación o historial. Reutiliza el componente de checklist/responsable. Permite simular 3 identidades y reiniciar. Es una prueba de interfaz, no una prueba de concurrencia entre dispositivos. Para usar los endpoints reales se necesita una base de datos de pruebas aislada con ambas migraciones.

## Tercera entrega: notas internas compartidas
- El componente Notas internas está en cada tarjeta de Producción y en el panel de Pedidos, con el mismo pedidoId y una tabla nueva, separada de notasCliente.
- Faltante de insumo, motivo de demora o nota general. Cada nota guarda texto, autor y fecha; puede resolverse o reabrirse sin borrarla. El historial de producción registra estas acciones (sin duplicar el texto).
- El contador de pendientes se consulta junto a los pedidos paginados; solo se descargan 20 notas por vez y bajo demanda al abrir la sección. Refresco en segundo plano solo de la sección abierta/visible, cada 30 s.
- El checklist no cambia estados automáticamente, y las notas no bloquean el flujo ni envían notificaciones. Los endpoints requieren ADMIN; ninguna ruta pública/cliente consulta las notas.
- La migración aditiva `20261226200000_notas_internas_produccion` agrega una tabla e índice. Aplique las tres migraciones a la base desechable antes de probar el flujo real; no aplicarlas a producción sin aprobación y revisión previa.
- La demo incorpora un panel de pedidos simulado: al escribir una nota en Producción se ve en ese panel, y viceversa. Los datos de prueba anteriores se conservan al incorporar el nuevo campo; Reiniciar prueba los restablece.

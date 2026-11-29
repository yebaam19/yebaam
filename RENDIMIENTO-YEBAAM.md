# Capacidad de YEBAAM y uso de Cloudflare

Mediciones del 29 de noviembre de 2026. Las lecturas puntuales de producción, las pruebas locales y las proyecciones responden a preguntas distintas. La concurrencia máxima sostenible requiere una prueba con sesiones autenticadas, duración y mezcla de tráfico definidas.

## Qué medimos

| Recorrido | Evidencia | Alcance |
|---|---|---|
| Galería del feed con diez fotos | 10 → 6 solicitudes iniciales y 368.590 → 221.154 bytes de imágenes | Chrome local a 390 × 844, misma imagen repetida y CSS del proyecto. Las diez siguen accesibles. |
| Tres videos MP4 heredados | 3 → 0 peticiones de video antes de reproducir | Chrome local. También se verificó la activación del iframe de Stream al pulsar. |
| Publicar diez medios | Máximo 3 trabajos de subida simultáneos por lote. En una transcodificación simulada de 120 s las consultas bajaron de 40 a 11 | Prueba con reloj simulado. El sondeo empieza a los 3 s y el intervalo llega a 15 s. Esto puede demorar la detección de un video listo. |
| Abrir el chat | Dos consumidores de la bandeja pasan de 4 a 2 suscripciones. La vista reciente obtiene 50 mensajes sin pedir un total | Pruebas de hooks y de la ruta con adaptadores instrumentados. |
| Historial largo | Mediana de 5 ejecuciones de SQL de 60,246 a 0,092 ms | PostgreSQL WASM local, caché caliente y 100.000 mensajes sintéticos por hilo. Excluye red, descifrado y RLS. |
| Catálogo público | Dos GET idénticos a `/api/cities?limit=12`, 5.797 bytes en ambos. Vercel MISS 710 ms y HIT 275 ms hasta el primer byte | Producción, una ubicación. Los manejadores de lista y detalle preparados aquí usan el cliente anónimo para llenar la caché pública. Se comprobaron permisos SELECT públicos para ciudades, países y estados. |
| Inicio de sesión público | LCP 1.732 ms y primer byte 316 ms en una visita con Chrome y viewport móvil | Producción, sin limitación artificial de red. El p75 de usuarios reales se consulta en Speed Insights. |

## Qué puede asumir Cloudflare

1. **Images ya puede entregar el tamaño final.** La API de la cuenta confirmó las variantes avatar 128 × 128, thumbnail 300 × 300, cover 1200 × 400, hero 1600 × 900 y public hasta 1366 × 768. El listado de tendencias mostraba una imagen de tamaño completo en un cuadro de 56 px. Ahora pide avatar. En una portada pública de muestra, Chrome decodificó 1024 × 768 y 128 × 128 respectivamente. Al solicitar AVIF, las respuestas de ese mismo activo pesaron 159.270 y 5.943 bytes. Las galerías con retratos conservan la proporción original. [Variantes de Images](https://developers.cloudflare.com/images/manage-images/create-variants/)
2. **Stream ya recibe el archivo directamente y transcodifica.** Next firma la subida y consulta el estado. El siguiente cambio de infraestructura sería recibir el webhook de Stream, validar firma y antigüedad, persistir por UID y propietario el estado terminal de manera idempotente y avisar a la sesión. Conservar una reconciliación limitada ante eventos perdidos. El repositorio contiene un verificador de firma y carece de un receptor conectado a este flujo. Medir tiempo subida → listo, avisos duplicados y consultas de respaldo antes de sustituir el sondeo. [Webhooks de Stream](https://developers.cloudflare.com/stream/manage-video-library/using-webhooks/)
3. **Una cola puede absorber ráfagas de trabajos de fondo.** El primer candidato es procesar avisos de videos listos cuando haya varios consumidores o efectos externos. Guardar primero el trabajo duradero, confirmar al terminar y deduplicar por UID y transición. Medir entrada/s, finalización/s, antigüedad del trabajo más viejo, reintentos y mensajes en la cola de fallos. La eliminación de medios comunitarios ya dispone de outbox SQL, leases, lotes y reintentos. La consulta en vivo dio cero trabajos pendientes, cron de cinco minutos inactivo, URL en Vault y secreto ausente. Para recuperar los reintentos desatendidos, configurar el secreto coincidente en Vercel y Vault y verificar primero con un objeto sintético en staging. La activación en producción habilita borrados reales. [Entrega de Cloudflare Queues](https://developers.cloudflare.com/queues/reference/delivery-guarantees/)
4. **El borde puede servir contenido público y bytes autorizados.** El catálogo ya devolvió HIT de Vercel. Añadir caché Cloudflare delante de esa ruta solo se justifica si los datos regionales muestran suficientes viajes al origen. El Worker de música del repo ya comprueba autorización y sirve rangos desde R2. Mantener historial, timeline personalizado, URLs firmadas y respuestas con cookies fuera de cachés compartidas. Medir aciertos por variante, errores y bytes desde origen antes de extender reglas.
5. **La presencia y la escritura efímera por sala son candidatas a Durable Objects** si la distribución de eventos se vuelve el límite medido. Hoy la sala pública actualiza presencia cada 30 s y cada actualización puede llegar a otros presentes. Medir por tamaño de sala, incluyendo una sala muy activa. En un piloto, dividir por sala, validar membresía y revocación al conectar y probar reconexiones. Los mensajes persistentes siguen la escritura única en Postgres y las políticas RLS del proyecto. [WebSockets y Durable Objects](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) · [Escalado de Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes/)

## Qué falta para acreditar concurrencia

Supabase reportó 149 perfiles y 172 mensajes estimados. `pg_stat_activity` tenía 29 procesos, 2 activos, y `max_connections=60`. Ese recuento incluye procesos de servicio. Las sesiones web comparten conexiones mediante servicios intermedios. En `pg_stat_statements`, los dos primeros grupos por tiempo acumulado correspondían a `realtime.list_changes`, con 4.924.342 y 1.527.596 llamadas. Son acumulados de SQL que incluyen el sondeo del servicio. Medir sus deltas y el retraso de entrega durante cada escalón.

Ejemplo de dimensionamiento, pendiente de confirmar con tráfico real. Con 10.000 conectados y el 10 % escribiendo una vez por minuto se generan unas 17 escrituras/s. Con 10 millones y la misma actividad se generan unas 16.667/s. Si también ve video el 5 % a 2 Mbit/s, el caudal de entrega es de aproximadamente 1 Gbit/s y 1 Tbit/s respectivamente. El tamaño y la distribución de destinatarios determinan las entregas por escritura. Medir por separado sockets conectados, sesiones que escriben y streams activos, además del coste por minuto de video y por millón de entregas.

Pruebas reproducibles desde la raíz del repositorio:

~~~sh
node scripts/measure-feed-media.mjs --check
pnpm exec vitest run src/lib/service/uploads/media-capacity.test.ts src/features/chat/hooks/useChat.inbox.test.tsx src/features/chat/services/chatHistory.test.ts
node --env-file=.env.local scripts/perf/cloudflare-media.mjs
~~~

La última herramienta consulta variantes, aciertos por estado HTTP y minutos de video de las últimas 24 h. El token disponible pudo leer variantes. Analytics respondió que la cuenta no autorizaba esa consulta; se requiere acceso de lectura de Analytics para obtener los totales actuales. El proyecto Supabase identificado en este checkout devolvió una lista vacía de ramas de desarrollo. Las sondas de navegador y WebSocket se probaron contra servicios simulados en loopback. Para el ensayo real hacen falta un despliegue y proyecto de datos aislados, cuentas sintéticas y presupuesto. Registrar p95 y p99 de entrega, errores, conexiones sostenidas, saturación del generador, hit ratio y colas al subir la carga y durante recuperación. [Guía de las sondas](scripts/perf/README.md)

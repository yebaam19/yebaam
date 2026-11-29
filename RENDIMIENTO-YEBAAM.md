# Capacidad de YEBAAM y uso de Cloudflare

Mediciones del 29 de noviembre de 2026. Las lecturas puntuales de producción, las pruebas locales y las proyecciones responden a preguntas distintas. La concurrencia máxima sostenible requiere una prueba con sesiones autenticadas, duración y mezcla de tráfico definidas.

## Reparto recomendado, con prioridad a Cloudflare

| Flujo de YEBAAM | Responsabilidad de Cloudflare | Responsabilidad de Supabase | Orden |
|---|---|---|---|
| Fotos y galerías | Images recibe directamente el archivo, procesa variantes y entrega bytes desde el borde. Pedir tamaños por superficie. | Guardar ID, autor, audiencia y estado de moderación. Aplicar RLS antes de divulgar el ID o emitir acceso privado. | Mantener y ampliar las variantes donde respeten la proporción del contenido. |
| Video | Stream recibe, codifica, sirve la reproducción adaptativa y puede avisar por webhook cuando está listo. | Guardar UID, propietario, asociación a la publicación y estado. Un evento repetido debe producir la misma transición. | Siguiente integración recomendada: webhook firmado, actualización idempotente y reconciliación. |
| Audio y documentos | R2 conserva bytes. El Worker comprueba las autorizaciones firmadas antes de usar la caché o servir rangos. | Metadatos, membresías y permisos para emitir la autorización. | Reutilizar el patrón de audio verificado en el runtime local. |
| Catálogos y búsquedas públicas | Una regla CDN o Worker puede absorber lecturas idénticas repetidas. Medir MISS/HIT por región y disponer de purga al retirar contenido. | SQL mantiene el catálogo. Construir respuestas compartibles con cliente anónimo y campos públicos. | Vercel ya respondió HIT en ciudades. Comparar tasa de solicitudes al origen y coste antes de añadir otra caché. |
| Presencia y «está escribiendo» | Un Durable Object por sala puede mantener WebSockets hibernables, distribuir señales efímeras y gestionar reconexión. | Identidad, autorización de entrada y cambios de membresía o bloqueo. Las bajas deben cortar las sesiones abiertas. | Primer piloto de chat en Cloudflare. Medir también una sala popular y reconexiones en ráfaga. |
| Mensajes privados y confirmaciones | Cloudflare puede entregar adjuntos y filtrar tráfico al borde. El acceso al texto y las confirmaciones siguen el flujo autorizado del chat. | Insertar el mensaje cifrado, aplicar RLS y distribuir los cambios de filas a las conversaciones del usuario. | Conservar una sola escritura durable y medir la entrega en el navegador y en el socket. |
| Notificaciones derivadas y limpieza | Queues puede distribuir los trabajos pesados entre consumidores, reintentar y separar fallos persistentes. | Insertar un outbox en la transacción que crea el trabajo, comprobar referencias y registrar la finalización por clave estable. | Empezar por un solo tipo de trabajo. Medir retraso y duplicados. La cola SQL de limpieza ya existe. |
| Llamadas | La ruta de ICE ya contempla TURN de Cloudflare para conexiones WebRTC que necesitan relay. | Autorizar participantes, gestionar estados persistidos de la llamada y conservar los controles de acceso. | Medir llamadas que usan relay, tiempo de conexión y fallos por red antes de ampliar. |

Criterio de adopción: mover a Cloudflare bytes, señales efímeras y trabajo asíncrono cuando se pueda medir reducción de carga o latencia. Conservar en Postgres las transacciones que deciden quién puede ver, escribir o eliminar contenido. En un medio restringido la revocación debe alcanzar tanto el permiso como la entrega en caché. El piloto de salas y una prueba de chat privado ejercitan productos y garantías distintas.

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

La última herramienta consulta variantes, aciertos por estado HTTP y minutos de video de las últimas 24 h. El token disponible pudo leer variantes. Analytics respondió que la cuenta no autorizaba esa consulta; se requiere acceso de lectura de Analytics para obtener los totales actuales. El proyecto Supabase identificado en este checkout devolvió una lista vacía de ramas de desarrollo. La sonda de navegador tiene una comprobación controlada en loopback. La sonda de WebSocket se ejecutó también sobre servicios reales de Supabase local, como se detalla abajo. Registrar p95 y p99 de entrega, errores, conexiones sostenidas, saturación del generador, hit ratio y colas al subir la carga y durante recuperación. [Guía de las sondas](scripts/perf/README.md)

## Prueba local con sesiones reales

Se compilaron en modo producción los manejadores de identidad y mensajes del checkout. Cada cuenta sintética inició sesión con GoTrue. Las escrituras recorrieron Next, PostgREST y PostgreSQL 17 con RLS, y la recepción se midió en el WebSocket del otro miembro. El esquema de prueba contiene mensajes, conversaciones, participantes, sus índices y el trigger de actualización de la bandeja. El modelo usa conversaciones privadas de dos personas, un socket y tres canales por sesión. Docker disponía de 18 CPU lógicas y 7,75 GiB de memoria. Los clientes y Next se ejecutaron en el mismo Mac.

| Usuarios conectados | Canales | Ventana | Entregados a 10 mensajes/s totales | p95 | p99 |
|---:|---:|---:|---:|---:|---:|
| 24 | 72 | 30 s | 300/300 | 512 ms | 532 ms |
| 100 | 300 | 30 s | 300/300 | 539 ms | 554 ms |
| 200 | 600 | 30 s | 300/300 | 560 ms | 584 ms |
| 204 | 612 | 30 s | 300/300 | 547 ms | 569 ms |
| 500 | 1.500 | 60 s | 600/600 | 635 ms | 679 ms |
| 1.000 | 3.000 | 60 s | 600/600 | 739 ms | 772 ms |

La configuración inicial rechazó la conexión 201 con `ConnectionRateLimitReached`. Las filas desde 204 corresponden a una cuota mayor en el entorno desechable. El participante recibió 50 mensajes descifrados al abrir el historial, una cuenta ajena recibió HTTP 403 y las 652 filas presentes al comprobar el almacenamiento tenían el prefijo de cifrado. Las ventanas miden entrega del evento de fila; el descifrado y el pintado del mensaje en el navegador requieren tiempo adicional.

En una corrida inicial en frío, 4 entregas expiraron al arrancar la ventana inmediatamente después de que Realtime aceptara el canal. La herramienta ahora espera tanto la aceptación de los filtros como el aviso de que Postgres Changes está suscrito. La medición de estado estable comienza después de ambas confirmaciones.

Cuatro procesos de Chrome en paralelo ejercitaron imágenes y video con los componentes reales del feed y medios locales controlados. Cada galería de diez fotos descargó inicialmente seis imágenes (221.154 bytes), llegó a la décima foto al navegar y reprodujo un MP4. El iframe de Stream se montó al activarlo. Este ensayo excluye la red y la transcodificación de Cloudflare.

Al filtrar la bandeja por las conversaciones cargadas, la repetición con 1.000 usuarios entregó 600 de 600 eventos, con p95 de 706 ms y p99 de 717 ms. Una sola comparación en loopback permite comprobar el recorrido y su orden de magnitud.

El piloto de presencia y escritura con Durable Objects usó 12 salas y 96 conexiones. De 192 señales se esperaban 1.344 entregas a otros clientes de la misma sala. Llegaron las 1.344, con p95 de 4,43 ms y cero cruces entre salas. También se verificaron la reconexión y el despertar desde hibernación. La integración de identidad real y revocación de membresía sigue siendo necesaria. [Resultado del piloto](scripts/perf/cloudflare-room/local-result.json)

El Worker de música pasó tres pruebas en Miniflare, incluidas lectura desde caché, rangos de audio y rechazo de accesos vencidos incluso después de calentar la caché. Este patrón permite descargar tráfico de archivos conservando el control de acceso antes de devolver bytes.

### Límite observado con 10.000 sesiones

Se conectaron 10.000 usuarios sintéticos distintos en 5.000 conversaciones privadas, con tres canales por usuario y cinco filtros de replicación por sesión. Para admitirlos hubo que ampliar en el laboratorio las cuotas de Realtime y el límite de conexiones del único worker de Kong de 16.384 a 65.536. El primer intento alcanzó el límite del proxy durante la rampa.

Con las 10.000 sesiones conectadas, a 50 mensajes/s totales, el banco confirmó 10 entregas y agotó su espera de diez segundos para otras 507. Los generadores interrumpieron la carga tras 10,2 segundos simultáneos de los 120 previstos. Los diez generadores registraron cero desconexiones y cero turnos de envío omitidos. El resultado mide la recepción del evento por el otro participante, y un vencimiento permite que la fila se haya guardado o el evento llegue después. El escalón de 10.000 **falló** el objetivo de entrega. El ensayo cambia a la vez concurrencia y tasa de mensajes respecto del escalón de 1.000. Para atribuir el retraso hay que mantener fija una variable y medir por separado confirmación HTTP, retraso de replicación y recepción. [Mediciones agregadas de chat](scripts/perf/local/result-2026-11-29.json)

# Capacidad de YEBAAM y uso de Cloudflare

## Decisión para 100.000 cuentas · 24 de diciembre de 2026

**Conservar Next.js 16.5.1 en Vercel, Supabase, Cloudflare y Sentry.** Para el pico previsto de 2.000 sesiones se necesita ampliar el plan de Supabase y validar el tamaño de la instancia. En local se sostuvieron 100 lecturas de feed y 10 envíos por segundo durante diez minutos sobre 100.000 perfiles sintéticos. Con 4.000 sesiones y el doble de lecturas hubo retrasos de chat. La capacidad simultánea de producción sigue sin acreditarse.

### Qué significa la meta

- **100.000 registros.** Con un pico supuesto del 2 % habría 2.000 personas conectadas. Una página de feed cada 30 s por persona exige unas 67 páginas/s. Una consulta adicional de sugerencias por minuto añade unas 33 solicitudes/s. Si el 5 % ve video a 2 Mbit/s, Stream sirve unos 200 Mbit/s. Son hipótesis para diseñar la prueba.
- **100.000 usuarios activos mensuales (MAU).** La organización de Supabase está en Free. Incluye 50.000 MAU, 500 MB de base y 5 GB de salida sin caché. El conjunto sintético reducido ya ocupó 544 MB antes de los nuevos índices. Pro incluye 100.000 MAU, 8 GB de disco por proyecto y 250 GB de salida sin caché. Dimensionar CPU, memoria y salida con mediciones en un entorno aislado. [Planes de Supabase](https://supabase.com/pricing)
- **100.000 conexiones simultáneas.** Superan los valores predeterminados. Free admite 200 conexiones Realtime y 100 mensajes/s. Pro tiene límites de 10.000 y 2.500/s. Solo incluye en la cuota 500 conexiones pico y 5 millones de mensajes al mes. Con un solo proyecto y 2.000 conexiones pico, el exceso de 1.500 se redondea a dos bloques de 1.000, unos 20 USD además de la base de Pro y del resto de consumo. Cada entrega cuenta para el volumen de mensajes. Para 100.000 simultáneas se necesitan acuerdos de capacidad, generadores distribuidos y otra validación. [Límites](https://supabase.com/docs/guides/realtime/limits) · [Facturación de picos](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-peak-connections) · [Mensajes](https://supabase.com/docs/guides/platform/manage-your-usage/realtime-messages)
- **Cuota de medios.** La [estadística de Images](https://developers.cloudflare.com/api/resources/images/subresources/v1/subresources/stats/methods/get/) devuelve 1.646 imágenes de 100.000 permitidas en la cuenta. Quedan 98.354. Un avatar por cada cuenta nueva, además de fotos del feed y galerías, agotaría esa capacidad. Revisar al 80 % y prever otro bloque de 100.000 imágenes, hoy 5 USD/mes adicionales de almacenamiento. Las entregas se cobran aparte. [Tarifas de Images](https://developers.cloudflare.com/images/pricing/)

### Presupuesto de tráfico

En doce sesiones sintéticas por recorrido se midieron los cuerpos JSON de Auth y PostgREST, incluidos perfiles, visibilidad cuando aplica y reacciones. El promedio sin comprimir fue de 15.662 bytes por página de timeline y 7.487 por página de sugerencias. Se usaron textos de 120 caracteres, sin archivos ni reacciones. Estas lecturas de diagnóstico se hicieron a baja frecuencia durante la prueba larga y se contabilizaron aparte.

Con dos lecturas de timeline por una de sugerencias y 100 solicitudes/s durante una hora al día, se procesarían unos 140 GB de JSON en 30 días. Como referencia, comprimir cada respuesta sintética con gzip daría unos 24 GB. La [salida facturable](https://supabase.com/docs/guides/platform/manage-your-usage/egress) depende del tráfico real de todos los servicios. Medir por separado lo que sale de Supabase, lo que entrega Vercel al navegador y los medios que sirve Cloudflare.

A 10 escrituras de chat por segundo con dos destinatarios conectados durante esa misma hora diaria, solo las inserciones generarían 2,16 millones de entregas al mes. Sumar ediciones, lecturas, grupos, otras pestañas y notificaciones. Antes de lanzar una campaña comprobar en el panel los límites efectivos de conexiones, altas de canales y eventos de ese proyecto.

### Arquitectura aplicada

1. [Design FB News Feed, desde 16 min 17 s](https://www.youtube.com/watch?v=Qj4-GruzyDU&t=977s) y su [guía de diseño](https://www.hellointerview.com/learn/system-design/problem-breakdowns/fb-news-feed) comparan preparar cada bandeja al publicar con reunir las publicaciones al leer. YEBAAM reúne por autor únicamente los identificadores y fechas que caben en la página, ordena por fecha e ID y carga el contenido al final. El cursor, la privacidad y el tope global de tres publicaciones por negocio se conservan.
2. [Designing Instagram, desde 21 min 32 s](https://www.youtube.com/watch?v=QmX2NPkJTKg&t=1292s) trata la distribución de publicaciones de cuentas populares. Probamos un autor con 50.000 publicaciones adicionales y un club de 50.000 miembros. Las sugerencias excluyen amistades y compañeros visibles dentro de SQL con los permisos del lector. Se eliminan las listas de usuarios en la URL y entre dos y tres consultas previas. Considerar bandejas precalculadas solo si el coste por lector con muchas conexiones sigue fuera de presupuesto.
3. [Timelines at Scale, QCon](https://www.infoq.com/presentations/twitter-timeline-scalability/) y [Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes) explican por qué importan los destinatarios por evento. En chat medimos por separado la confirmación HTTP y la recepción por el otro participante. La bandeja y las conversaciones abiertas del mismo usuario comparten las inserciones. Cada vista filtra sus conversaciones. El hilo recibe las ediciones y se mantiene una sola escritura cifrada con autorización de membresía. Al entrar, los canales de chat esperan el token de sesión antes del primer registro.
4. Sentry y los registros de Supabase mostraron muchas lecturas de álbumes y créditos. La consulta de detalle reúne álbum, artista, sello, pistas y créditos mediante [relaciones de PostgREST](https://supabase.com/docs/guides/database/joins-and-nesting). Pasa de hasta cinco peticiones a una con la sesión del usuario. Los archivos y el control de acceso siguen en su ruta actual.
5. La bandeja empieza por las membresías del usuario con el índice existente `idx_participants_user`. La [ordenación por la conversación relacionada](https://docs.postgrest.org/en/stable/references/api/resource_embedding.html#top-level-ordering) conserva las 100 más recientes y una vista previa por conversación. Los perfiles de otras personas se consultan en grupos de hasta 100 IDs. Las comprobaciones de sesión, RLS, historial borrado y descifrado siguen vigentes.

### Arranque del chat y navegación de álbumes

En `www.yebaam.com` con la versión `d8b25d3e`, los registros de Supabase mostraron tres lecturas completas de la bandeja al entrar. En `/musica/albumes` se consultaron doce fichas distintas antes de elegir una.

Las correcciones se probaron en local con Next.js en modo producción, el cliente de Supabase y datos sintéticos. Se mantuvieron las políticas de acceso del lector. Las pruebas de navegación usaron las tarjetas del proyecto y una ruta instrumentada que resolvía los metadatos de cada ficha.

| Prueba | Resultado local |
|---|---|
| Tres aperturas de una cuadrícula con doce tarjetas | Antes se leyeron doce fichas por apertura. Con la precarga desactivada no se leyó ninguna hasta hacer clic. El clic abrió solo la elegida. La primera carátula mantiene prioridad alta. |
| Dos vistas del chat con la misma sesión | Una lectura completa y una comprobación de identificadores y fechas. Si la bandeja cambió durante la conexión o falla la comprobación, se actualiza la lista completa. |
| Ocho cuentas, seis con cinco conversaciones visibles y dos con el límite de cien | Coincidieron las conversaciones, el orden y las vistas previas. Se respetaron las conversaciones ocultas y los mensajes borrados. El total de JSON sin comprimir fue de 218.120 bytes. Dos lecturas completas anteriores por cuenta habrían supuesto 303.464 bytes y tres, 455.196 bytes. |
| Corte de Realtime con cinco y con cien conversaciones | En ambos casos llegó el mensaje inicial, una lectura al reconectar recuperó el enviado durante el corte y el siguiente llegó en vivo sin volver a leer la lista. |

La comprobación usa la misma página filtrada que la bandeja y omite texto, archivos, perfiles y listas de participantes. Al reconectar se esperan los canales afectados. Si alguno tarda, la actualización se programa a los tres segundos de la primera confirmación. Los bytes son cuerpos de respuesta al navegador, sin cabeceras ni compresión. El ahorro en producción depende del número de conexiones, del tamaño de las conversaciones y de los cambios que ocurran durante el arranque.

### Primera carga de `/feed` · 25 de diciembre de 2026

Con Next.js 16.5.3 y el código de `25f9bfb4`, cambiar solo TypeScript de 6.0.2 a 7.1.2 redujo la fase de comprobación de tipos de 62 a 6,1 s en dos compilaciones limpias. En cinco visitas por versión, la mediana del tiempo hasta mostrar el elemento más grande (LCP) fue de 2.036 y 2.028 ms. La diferencia de 8 ms queda dentro de la variación entre visitas. Chrome recibió 553.105 y 553.101 bytes de JavaScript comprimido.

Para aislar los cambios de la interfaz, se mantuvo TypeScript 7.1.2 en ambas versiones. Se alternaron nueve visitas por versión con caché de navegador vacía en Chrome 159, 390 × 844, 1,6 Mbit/s de descarga, 100 ms de latencia y CPU ralentizada cuatro veces. Se usaron compilaciones de producción locales, una sesión sintética, respuestas simuladas de Supabase y 20 publicaciones de texto en español.

| Mediana por visita | Base `25f9bfb4` | Con los cambios |
|---|---:|---:|
| Primer contenido visible (FCP) | 1.724 ms | 1.088 ms |
| Elemento visible más grande (LCP) | 2.040 ms | 1.424 ms |
| Desplazamiento visual acumulado (CLS) | 0,089 | 0,008 |
| HTML comprimido | 100.462 B | 34.476 B |
| JavaScript comprimido | 553.101 B | 526.898 B |
| Cuerpos de respuesta medidos por Chrome | 873.339 B | 711.545 B |
| Solicitudes iniciales de notificaciones | 4 | 2 |

El feed incluye las traducciones que usa y carga el resto al cambiar de sección. La cabecera descarga el logotipo del tema visible. Al abrir la bandeja se prepara el chat. La primera página de notificaciones incluye el recuento de las que siguen sin leer. El formulario de publicación conserva su espacio durante la verificación de la sesión. En Chrome se comprobaron ambos idiomas, cambio de tema, paginación, chats y el retorno desde `/watch`, incluso al simular un fallo de los archivos de traducción.

En otra prueba, con una galería de diez imágenes en la primera publicación y una imagen en cada una de las otras diecinueve, Chrome cargó seis archivos de la galería al entrar. En móvil y escritorio se pudo abrir la décima imagen y llegar a la última publicación. Los archivos de prueba se sirvieron en local.

La medición local no permite estimar el efecto en producción. Sentry solo registró dos trazas distintas con LCP de `/feed` en los siete días previos al despliegue del 25 de diciembre a las 06:55 UTC. A las 07:30 UTC aún no había trazas posteriores con LCP. Para evaluar el cambio se necesita una muestra suficiente por versión, separada por dispositivo y tipo de conexión.

### Tráfico observado en producción

| Fuente | Medición | Interpretación |
|---|---|---|
| Supabase MCP | 150 cuentas no anónimas, 36 publicaciones, 32 amistades aceptadas, 97 membresías y 88 MB. PostgreSQL 17 en `us-west-2` con `max_connections=60`. | Las conexiones de Postgres se comparten entre peticiones. La muestra actual apenas ejercita el grafo y carece de publicaciones de negocio. |
| Chat, Supabase MCP | Entre los 45 usuarios con conversaciones, la mediana fue de 1 sala y el p95 de 8, con máximo de 26. Ningún mensaje en los últimos 28 días. | Las 10 escrituras/s son una hipótesis de carga. El ritmo real futuro sigue sin conocerse. |
| Vercel MCP | Pro, 881 páginas vistas y 81 visitantes del 17 al 24 de diciembre a las 00 UTC. Funciones en `iad1`. | Comparar `iad1` con `pdx1` en una vista previa aislada antes de cambiar de región. [Ubicación de las funciones](https://vercel.com/docs/functions/configuring-functions/region) |
| Vercel MCP, duración de funciones en producción en el mismo periodo | `/musica` tuvo 54.456 invocaciones y p95 de 380 ms. Detalle de álbum 4.723 y 1.357 ms. `/api/conversations` 666 y 1.594 ms. `/feed` 451 y 1.150 ms. | Una invocación puede corresponder a una precarga o una operación de servidor. Las visitas del navegador, las funciones y las trazas muestreadas tienen poblaciones y tiempos distintos. La API de timeline tuvo solo 5 invocaciones. |
| Sentry MCP, siete días hasta el 24 a las 23:50 UTC | GET de álbum por slug con p95 de 1.038 ms y `count()` de 8.159. GET de `/feed` con p95 de 239 ms y 420. GET de `/api/posts/timeline` con p95 de 1.051 ms y 10. | Las trazas tienen muestreo y los conteos pueden estar extrapolados. El último grupo es insuficiente. La página y su API miden recorridos diferentes. |
| Sentry en navegador, corte del 24 de diciembre | `/musica` registró LCP p75 de 3.356 ms (30) y CLS p75 de 0,238 (20). | En ese corte faltaban datos de INP y mediciones de campo de `/feed` y `/watch`. El SQL local por sí solo no acredita una mejora visual. |
| API de Cloudflare, siete días hasta el 24 a las 23:15 UTC | 5.838 HIT entre 7.306 solicitudes de Images (79,9 %, incluidas 304). Solo con HTTP 200 hubo 1.266 HIT de 2.681 (47,2 %). 1.646 imágenes, 19 videos y 11,9 min almacenados. Stream no devolvió filas de entrega. | Mantener las cargas directas y medir [imágenes entregadas](https://developers.cloudflare.com/images/pricing/) y [minutos de reproducción](https://developers.cloudflare.com/stream/pricing/) por separado. |
| R2 y Worker de música | 4,86 GB descargados y 1,18 GB subidos en el bucket. 383 solicitudes del Worker, cero errores de ejecución y 11 desconexiones. | Son métricas agregadas de los recursos, con alcances distintos. Conservar la autorización antes de acceder a la caché y excluir las respuestas personalizadas de cachés compartidas. |

Cloudflare Docs MCP sirvió para comprobar la integración. Los servidores MCP de cuenta y observabilidad rechazaron el token por falta de permisos de lectura de identidad o cuenta. Las métricas se obtuvieron por los permisos de Analytics del proyecto.

En Sentry MCP, el p95 de las llamadas HTTP salientes de los álbumes fue de 318 ms en la ventana de siete días consultada el 25 a las 00:15 UTC. No se suman los percentiles de llamadas que pueden solaparse. La búsqueda de errores para seis nombres de transacción no devolvió eventos. El proyecto devolvió dos reglas de incidencias y ningún monitor de métricas. Mantener el muestreo actual de trazas del 10 % y revisar su coste y cobertura al aumentar el tráfico. Comparar los percentiles por ruta y versión con los objetivos de despliegue de abajo.

Para repetir las lecturas agregadas desde la raíz con las credenciales locales del proyecto se usan estas órdenes.

```sh
node --env-file=.env.local scripts/perf/sentry-vitals.mjs
node --env-file=.env.local scripts/perf/sentry-vitals.mjs --server
node --env-file=.env.local scripts/perf/cloudflare-media.mjs --week
```

### Resultados reproducibles en local

[Guía del laboratorio](scripts/perf/local/README.md). Postgres 17.12 aislado con 4 CPU, 3 GiB de memoria, 100.000 identidades sintéticas, 1.000.000 de publicaciones y 1.000.521 amistades. Los seis pares de páginas comparadas coincidieron campo por campo para lectores con 1, 50 y 500 amigos, con y sin cursor.

| Prueba | Muestras | p95 | p99 |
|---|---:|---:|---:|
| Primera página SQL previa, 50 amigos y 4 clientes | 100 | 474,358 ms | 475,494 ms |
| Misma página con la migración | 100 | 2,092 ms | 6,803 ms |
| Primera página, 8 clientes | 1.000 | 2,231 ms | 49,983 ms |
| Cursor avanzado, 8 clientes | 1.000 | 1,954 ms | 53,020 ms |
| Sugerencias, 8 clientes | 1.000 | 1,034 ms | 4,064 ms |
| Primera página, 500 amigos y 8 clientes | 1.000 | 57,338 ms | 59,965 ms |
| Feed y sugerencias juntos, lectores aleatorios y 8 clientes | 10.000 | 2,363 ms | 50,979 ms |

La primera página pasó de 153.674 a 1.664 accesos a bloques compartidos y la avanzada de 120.431 a 1.354. El esquema es reducido y las mediciones SQL excluyen red, autenticación de Next y renderizado. Se probaron por separado 1.200 solicitudes locales con 4 identidades de GoTrue, PostgREST, RLS y 8 clientes sobre 108 publicaciones. Las 400 solicitudes de cada recorrido dieron p95 de 72 ms en la ruta de timeline, 62 ms en sugerencias y 34 ms en un manejador de prueba para la lectura de álbum. Cero fallos. Tres páginas consecutivas devolvieron 50 IDs distintos.

En la pila Supabase local, el plan genérico de sugerencias leyó más de 646.000 candidatos y ordenó 305.905 resultados para entregar diez. Aplicar un [plan según los parámetros](https://www.postgresql.org/docs/17/plpgsql-implementation.html) solo dentro de ese RPC redujo el p95 de 652 a 19 ms en la misma prueba corta a 30 solicitudes/s (20 de sugerencias por corrida). Con una estimación de caché de 128 MB la nueva consulta tocó 924 bloques. La página extrema de compatibilidad con desplazamiento 9.900 sigue siendo cara, unos 693 ms en una ejecución local. El cliente actual pide las primeras diez sugerencias.

### Apertura de la bandeja

El plan anterior verificaba la participación al recorrer el conjunto de conversaciones. Con 100.000 salas ajenas y 80 salas de prueba, la mediana local de PostgREST pasó de 838,8 ms (8 consultas) a 5,1 ms (24 consultas). Para los ocho usuarios coincidieron los datos, el orden y las 19 salas visibles de las 20 asociadas. La medición pequeña con solo 80 salas favoreció el camino previo en el primer arranque, 5,9 frente a 16,9 ms de mediana en ocho muestras.

Con 1.000.080 salas y 2.000.160 membresías, la consulta inicial agotó el límite local de 8 s del rol autenticado. La consulta nueva completó 200 lecturas secuenciales con p95 de 5,3 ms. A través de Next, con autenticación, nombres y vistas previas, 208 lecturas dieron p95 de 38 ms y p99 de 74,4 ms. Este ensayo separado usó ocho cuentas de GoTrue y salas de relleno con identificadores sintéticos, sin crear esas cuentas en Auth. Se reprodujeron las políticas de selección de salas, mensajes, participantes e historial borrado observadas en Supabase.

Para comparar las respuestas completas de Next se amplió exclusivamente en el laboratorio el tiempo máximo de consulta a 25 s y después se restauró. Los ocho resultados coincidieron con la versión anterior. Cuatro parejas comprobaron la vista previa descifrada, el cambio de orden y la exclusión de un tercero. Otra prueba cubrió el límite de 100 salas, una sala oculta, un grupo sin nombre de 125 miembros y la pérdida inmediata de acceso tras retirar la membresía.

### Mezcla de chat y feed

| Sesiones simultáneas | Carga total del feed | Mensajes por segundo | Duración | Entregas | p95 HTTP de escritura | p95 de entrega |
|---:|---:|---:|---:|---:|---:|---:|
| 3.000 con doble suscripción | 0 | 10 | 40 de 60 s | 364/400 | ≤ 50 ms | ≤ 10.000 ms entre entregados |
| 3.000 con inserciones compartidas | 0 | 10 | 60 s | 600/600 | ≤ 50 ms | ≤ 1.000 ms |
| 4.000 con inserciones compartidas | 0 | 10 | 120 s | 1.200/1.200 | ≤ 50 ms | ≤ 1.000 ms |
| 2.000 con inserciones compartidas | 100 solicitudes/s | 10 | 180 s | 1.800/1.800 | ≤ 50 ms | ≤ 750 ms |
| 2.000 con 20 IDs en el filtro | 100 solicitudes/s | 10 | 120 s | 1.200/1.200 | ≤ 50 ms | ≤ 1.000 ms |
| 4.000 con inserciones compartidas | 200 solicitudes/s | 10 | 30,7 de 120 s | 255/311 | ≤ 100 ms | ≤ 10.000 ms entre entregados |
| 4.000 con un filtro de igualdad experimental | 200 solicitudes/s | 10 | 40 de 120 s | 375/401 | ≤ 100 ms | ≤ 10.000 ms entre entregados |
| **2.000 con 20 membresías y cuatro canales por cuenta** | **100 solicitudes/s** | **10** | **600 s** | **6.000/6.000** | **≤ 50 ms** | **≤ 2.000 ms** |

Con 3.000 sesiones fallaron dos corridas de referencia. Vencieron 27 y 36 esperas de diez segundos. En la segunda se confirmaron por HTTP las 400 escrituras. Se redujeron de 6.000 a 3.000 los filtros de inserción. Las cifras de entrega son límites superiores de histogramas del evento en el socket receptor y no incluyen el pintado. Se probaron conversaciones privadas por parejas, con cuotas locales ampliadas. Las primeras siete pruebas usaron tres canales por cuenta.

**Prueba de diez minutos.** Se incluyeron el canal de borrado de historial y su política de acceso, 20.000 conversaciones, 40.000 membresías, 8.000 canales y 12.000 filtros. Se enviaron mensajes en 1.000 salas. Las 40.000 páginas de timeline dieron p95 de 48 ms y p99 de 100 ms. Las 20.000 de sugerencias dieron 39 y 81 ms. Cero respuestas inválidas, turnos omitidos, desconexiones o entregas vencidas. El p95 de cada generador fue de 1.645 y 1.643 ms. De las 6.000 entregas, 164 superaron dos segundos y seis superaron tres. El p95 global cumple el presupuesto con poco margen.

Para esta mezcla Docker disponía de 18 CPU y 7,75 GiB en el equipo local. El esquema reducido omite parte de las políticas, disparadores y suscripciones de producción. Los navegadores, las lecturas de apertura de bandeja, las confirmaciones de lectura, los grupos masivos y el video concurrente quedan fuera de esa ventana.

Con 2.000 sesiones durante tres minutos, las 12.000 respuestas de timeline dieron p95 de 32 ms y p99 de 35 ms. Las 6.000 de sugerencias dieron 27 y 29 ms. Las 18.000 superaron las comprobaciones de audiencia, unicidad y tamaño. No se perdieron turnos, conexiones o mensajes. En la variante de 20 IDs solo uno correspondía a una sala existente. Las 12.000 respuestas de feed fueron válidas con p95 de 36 y 31 ms.

**4.000 sesiones con el feed activo no superaron la prueba.** En las dos corridas se confirmaron todas las escrituras por HTTP, pero 56 y 26 entregas respectivamente excedieron los diez segundos. La medición termina al alcanzar el tiempo de espera y no determina si el evento llegó más tarde. En la primera prueba parcial el p95 del timeline fue de 78 ms y el de sugerencias de 65 ms. El cambio experimental de filtro tampoco resolvió el retraso y se descartó. Antes de ampliar el objetivo, medir el retraso de replicación y el coste de validar destinatarios en una instancia dedicada. Si persiste, evaluar por separado el transporte de eventos de chat con los mismos controles de membresía y reconexión.

En tres inicios en frío de Chrome se comprobó el transporte del cliente con cookies de GoTrue y un estado local de usuario sintético. La bandeja y el hilo recibieron el mismo mensaje con una consulta de descifrado. La edición llegó al hilo, la bandeja siguió recibiendo después de cerrarlo y una tercera cuenta recibió 404 al leer el mensaje. En el arranque previo los canales podían registrarse sin token y recibirlo después.

### Despliegue y reversión

- Se mantuvieron las pantallas y los flujos de usuario. Pasaron 1.248 pruebas de aplicación, 56 comprobaciones SQL en PostgreSQL 17 y 18, siete pruebas del generador, las sondas locales de Chrome y Realtime y cuatro pruebas del Worker de música. También pasaron TypeScript, lint y el build de producción de Next. El lint general conserva 284 avisos fuera de los cambios. Los archivos modificados se revisaron frente a `origin/main`.
- Supabase recibió las migraciones [20261224233515](supabase/migrations/20261224233515_scale_feed_reads.sql) y [20261224235827](supabase/migrations/20261224235827_plan_suggestions_by_page_size.sql). Se verificaron el SQL registrado, los dos índices válidos y los permisos. La comparación de las consultas con el grafo actual dio cero diferencias en 150 cuentas, incluidas páginas iniciales, páginas posteriores y sugerencias. La comparación consultó el grafo completo y se ensayaron los permisos por separado. Ambos RPC rechazaron el rol anónimo, el rol autenticado sin sujeto no obtuvo filas y un sujeto sintético solo recibió diez sugerencias públicas elegibles.
- La versión de Vercel examinada corresponde a `4d1f0001`. Los cambios de aplicación se prepararon en `main`. No se cambiaron el plan, las regiones ni la configuración de entrega. Al publicar, comprobar sesión, denegaciones, paginación y revocación en dos clientes con datos sintéticos antes de ampliar tráfico.
- Para la siguiente medición separar las rutas `/api/posts/timeline`, `/api/posts`, `/api/conversations` y `/musica/albumes/[slug]` por versión. Registrar por separado el p95 de la confirmación de escritura y el de la recepción en otro cliente. Omitir contenido, direcciones de correo, identificadores de usuarios y URL completas en la telemetría.
- En un entorno aislado con mezcla de feed, chat, reconexiones y video, sostener 200, 1.000 y 2.000 sesiones al menos 30 minutos por nivel y comprobar recuperación. Propuesta de aceptación para cada escalón con datos suficientes por ruta — p95 de API inferior a 500 ms, p99 inferior a 1.500 ms, errores de servidor por debajo de 0,1 %, p95 de chat hasta 2 s, cero pérdidas y cero cruces de audiencia. Detener la subida al fallar un objetivo o si crecen las colas. Comparar p95, p99, respuestas 5xx y trazas de Sentry con CPU, E/S, retraso de replicación, conexiones, salidas y aciertos de caché.
- Si se degrada una ruta, restaurar la versión anterior en Vercel. Para una regresión del timeline restaurar la función de [la migración previa](supabase/migrations/20261011082601_add_timeline_cursor_pagination.sql) mediante una nueva migración y mantener los permisos restringidos. Conservar el RPC de sugerencias mientras haya clientes que lo usen. Para revertir solo su plan, restaurar la definición de la primera migración. Revaluar los índices con tráfico representativo antes de retirarlos.

## Anexo histórico del 29 de noviembre de 2026

Los recorridos y pilotos siguientes documentan el punto de partida. Para dimensionar el servicio usar las mediciones más recientes de arriba.

### Reparto recomendado, con prioridad a Cloudflare

| Flujo de YEBAAM | Responsabilidad de Cloudflare | Responsabilidad de Supabase | Orden |
|---|---|---|---|
| Fotos y galerías | Images recibe directamente el archivo, procesa variantes y entrega bytes desde el borde. Pedir tamaños por superficie. | Guardar ID, autor, audiencia y estado de moderación. Aplicar RLS antes de divulgar el ID o emitir acceso privado. | Mantener y ampliar las variantes donde respeten la proporción del contenido. |
| Video | Stream recibe, codifica, sirve la reproducción adaptativa y puede avisar por webhook cuando está listo. | Guardar UID, propietario, asociación a la publicación y estado. Un evento repetido debe producir la misma transición. | Se recomendó un webhook firmado con actualización idempotente y reconciliación. |
| Audio y documentos | R2 conserva bytes. El Worker comprueba las autorizaciones firmadas antes de usar la caché o servir rangos. | Metadatos, membresías y permisos para emitir la autorización. | Reutilizar el patrón de audio verificado en el runtime local. |
| Catálogos y búsquedas públicas | Una regla CDN o Worker puede absorber lecturas idénticas repetidas. Medir MISS/HIT por región y disponer de purga al retirar contenido. | SQL mantiene el catálogo. Construir respuestas compartibles con cliente anónimo y campos públicos. | Vercel ya respondió HIT en ciudades. Comparar tasa de solicitudes al origen y coste antes de añadir otra caché. |
| Presencia y «está escribiendo» | Un Durable Object por sala puede mantener WebSockets hibernables, distribuir señales efímeras y gestionar reconexión. | Identidad, autorización de entrada y cambios de membresía o bloqueo. Las bajas deben cortar las sesiones abiertas. | Primer piloto de chat en Cloudflare. Medir también una sala popular y reconexiones en ráfaga. |
| Mensajes privados y confirmaciones | Cloudflare puede entregar adjuntos y filtrar tráfico al borde. El acceso al texto y las confirmaciones siguen el flujo autorizado del chat. | Insertar el mensaje cifrado, aplicar RLS y distribuir los cambios de filas a las conversaciones del usuario. | Conservar una sola escritura durable y medir la entrega en el navegador y en el socket. |
| Notificaciones derivadas y limpieza | Queues puede distribuir los trabajos pesados entre consumidores, reintentar y separar fallos persistentes. | Insertar un outbox en la transacción que crea el trabajo, comprobar referencias y registrar la finalización por clave estable. | Empezar por un solo tipo de trabajo. Medir retraso y duplicados. La cola SQL de limpieza ya existe. |
| Llamadas | La ruta de ICE ya contempla TURN de Cloudflare para conexiones WebRTC que necesitan relay. | Autorizar participantes, gestionar estados persistidos de la llamada y conservar los controles de acceso. | Medir llamadas que usan relay, tiempo de conexión y fallos por red antes de ampliar. |

Conviene mover a Cloudflare bytes, señales efímeras y trabajo asíncrono cuando se pueda medir reducción de carga o latencia. Conservar en Postgres las transacciones que deciden quién puede ver, escribir o eliminar contenido. En un medio restringido la revocación debe alcanzar tanto el permiso como la entrega en caché. El piloto de salas y una prueba de chat privado ejercitan productos y garantías distintas.

### Qué medimos

| Recorrido | Evidencia | Alcance |
|---|---|---|
| Galería del feed con diez fotos | 10 → 6 solicitudes iniciales y 368.590 → 221.154 bytes de imágenes | Chrome local a 390 × 844, misma imagen repetida y CSS del proyecto. Las diez siguen accesibles. |
| Tres videos MP4 heredados | 3 → 0 peticiones de video antes de reproducir | Chrome local. También se verificó la activación del iframe de Stream al pulsar. |
| Publicar diez medios | Máximo 3 trabajos de subida simultáneos por lote. En una transcodificación simulada de 120 s las consultas bajaron de 40 a 11 | Prueba con reloj simulado. El sondeo empieza a los 3 s y el intervalo llega a 15 s. Esto puede demorar la detección de un video listo. |
| Abrir el chat | Dos consumidores de la bandeja pasan de 4 a 2 suscripciones. La vista reciente obtiene 50 mensajes sin pedir un total | Pruebas de hooks y de la ruta con adaptadores instrumentados. |
| Historial largo | Mediana de 5 ejecuciones de SQL de 60,246 a 0,092 ms | PostgreSQL WASM local, caché caliente y 100.000 mensajes sintéticos por hilo. Excluye red, descifrado y RLS. |
| Catálogo público | Dos GET idénticos a `/api/cities?limit=12`, 5.797 bytes en ambos. Vercel MISS 710 ms y HIT 275 ms hasta el primer byte | Producción, una ubicación. Los manejadores de lista y detalle preparados aquí usan el cliente anónimo para llenar la caché pública. Se comprobaron permisos SELECT públicos para ciudades, países y estados. |
| Inicio de sesión público | LCP 1.732 ms y primer byte 316 ms en una visita con Chrome y viewport móvil | Producción, sin limitación artificial de red. El p75 de usuarios reales se consulta en Speed Insights. |

### Qué puede asumir Cloudflare

1. **Images ya puede entregar el tamaño final.** La API de la cuenta confirmó las variantes avatar 128 × 128, thumbnail 300 × 300, cover 1200 × 400, hero 1600 × 900 y public hasta 1366 × 768. El listado de tendencias mostraba una imagen de tamaño completo en un cuadro de 56 px. Ahora pide avatar. En una portada pública de muestra, Chrome decodificó 1024 × 768 y 128 × 128 respectivamente. Al solicitar AVIF, las respuestas de ese mismo activo pesaron 159.270 y 5.943 bytes. Las galerías con retratos conservan la proporción original. [Variantes de Images](https://developers.cloudflare.com/images/manage-images/create-variants/)
2. **Stream ya recibe el archivo directamente y transcodifica.** Next firma la subida y consulta el estado. El siguiente cambio de infraestructura sería recibir el webhook de Stream, validar firma y antigüedad, persistir por UID y propietario el estado terminal de manera idempotente y avisar a la sesión. Conservar una reconciliación limitada ante eventos perdidos. El repositorio contiene un verificador de firma y carece de un receptor conectado a este flujo. Medir tiempo subida → listo, avisos duplicados y consultas de respaldo antes de sustituir el sondeo. [Webhooks de Stream](https://developers.cloudflare.com/stream/manage-video-library/using-webhooks/)
3. **Una cola puede absorber ráfagas de trabajos de fondo.** El primer candidato es procesar avisos de videos listos cuando haya varios consumidores o efectos externos. Guardar primero el trabajo duradero, confirmar al terminar y deduplicar por UID y transición. Medir entrada/s, finalización/s, antigüedad del trabajo más viejo, reintentos y mensajes en la cola de fallos. La eliminación de medios comunitarios ya dispone de outbox SQL, leases, lotes y reintentos. La consulta en vivo dio cero trabajos pendientes, cron de cinco minutos inactivo, URL en Vault y secreto ausente. Para recuperar los reintentos desatendidos, configurar el secreto coincidente en Vercel y Vault y verificar primero con un objeto sintético en staging. La activación en producción habilita borrados reales. [Entrega de Cloudflare Queues](https://developers.cloudflare.com/queues/reference/delivery-guarantees/)
4. **El borde puede servir contenido público y bytes autorizados.** El catálogo ya devolvió HIT de Vercel. Añadir caché Cloudflare delante de esa ruta solo se justifica si los datos regionales muestran suficientes viajes al origen. El Worker de música del repo ya comprueba autorización y sirve rangos desde R2. Mantener historial, timeline personalizado, URLs firmadas y respuestas con cookies fuera de cachés compartidas. Medir aciertos por variante, errores y bytes desde origen antes de extender reglas.
5. **La presencia y la escritura efímera por sala son candidatas a Durable Objects** si la distribución de eventos se vuelve el límite medido. Hoy la sala pública actualiza presencia cada 30 s y cada actualización puede llegar a otros presentes. Medir por tamaño de sala, incluyendo una sala muy activa. En un piloto, dividir por sala, validar membresía y revocación al conectar y probar reconexiones. Los mensajes persistentes siguen la escritura única en Postgres y las políticas RLS del proyecto. [WebSockets y Durable Objects](https://developers.cloudflare.com/durable-objects/best-practices/websockets/) · [Escalado de Postgres Changes](https://supabase.com/docs/guides/realtime/postgres-changes/)

### Qué falta para acreditar concurrencia

Supabase reportó 149 perfiles y 172 mensajes estimados. `pg_stat_activity` tenía 29 procesos, 2 activos, y `max_connections=60`. Ese recuento incluye procesos de servicio. Las sesiones web comparten conexiones mediante servicios intermedios. En `pg_stat_statements`, los dos primeros grupos por tiempo acumulado correspondían a `realtime.list_changes`, con 4.924.342 y 1.527.596 llamadas. Son acumulados de SQL que incluyen el sondeo del servicio. Medir sus deltas y el retraso de entrega durante cada escalón.

Ejemplo de dimensionamiento, pendiente de confirmar con tráfico real. Con 10.000 conectados y el 10 % escribiendo una vez por minuto se generan unas 17 escrituras/s. Con 10 millones y la misma actividad se generan unas 16.667/s. Si también ve video el 5 % a 2 Mbit/s, el caudal de entrega es de aproximadamente 1 Gbit/s y 1 Tbit/s respectivamente. El tamaño y la distribución de destinatarios determinan las entregas por escritura. Medir por separado sockets conectados, sesiones que escriben y streams activos, además del coste por minuto de video y por millón de entregas.

Las pruebas se ejecutan desde la raíz del repositorio.

~~~sh
node scripts/measure-feed-media.mjs --check
pnpm exec vitest run src/lib/service/uploads/media-capacity.test.ts src/features/chat/hooks/useChat.inbox.test.tsx src/features/chat/services/chatHistory.test.ts
node --env-file=.env.local scripts/perf/cloudflare-media.mjs
~~~

La última herramienta consulta variantes, aciertos por estado HTTP y minutos de video de las últimas 24 h. En noviembre la cuenta solo permitió leer variantes. En diciembre se pudo consultar Analytics y se registraron arriba los totales semanales. El proyecto Supabase identificado en este checkout devolvió una lista vacía de ramas de desarrollo. La sonda de navegador tiene una comprobación controlada en loopback. La sonda de WebSocket se ejecutó también sobre servicios reales de Supabase local, como se detalla abajo. Registrar p95 y p99 de entrega, errores, conexiones sostenidas, saturación del generador, hit ratio y colas al subir la carga y durante recuperación. [Guía de las sondas](scripts/perf/README.md)

### Prueba local con sesiones reales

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

En noviembre el Worker de música pasó tres pruebas en Miniflare, incluidas lectura desde caché, rangos de audio y rechazo de accesos vencidos incluso después de calentar la caché. Este patrón permite descargar tráfico de archivos conservando el control de acceso antes de devolver bytes.

#### Límite observado con 10.000 sesiones

Se conectaron 10.000 usuarios sintéticos distintos en 5.000 conversaciones privadas, con tres canales por usuario y cinco filtros de replicación por sesión. Para admitirlos hubo que ampliar en el laboratorio las cuotas de Realtime y el límite de conexiones del único worker de Kong de 16.384 a 65.536. El primer intento alcanzó el límite del proxy durante la rampa.

Con las 10.000 sesiones conectadas, a 50 mensajes/s totales, el banco confirmó 10 entregas y agotó su espera de diez segundos para otras 507. Los generadores interrumpieron la carga tras 10,2 segundos simultáneos de los 120 previstos. Los diez generadores registraron cero desconexiones y cero turnos de envío omitidos. El resultado mide la recepción del evento por el otro participante, y un vencimiento permite que la fila se haya guardado o el evento llegue después. El escalón de 10.000 **falló** el objetivo de entrega. El ensayo cambia a la vez concurrencia y tasa de mensajes respecto del escalón de 1.000. Para atribuir el retraso hay que mantener fija una variable y medir por separado confirmación HTTP, retraso de replicación y recepción. [Mediciones agregadas de chat](scripts/perf/local/result-2026-11-29.json)

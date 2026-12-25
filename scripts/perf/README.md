# Medir sesiones concurrentes en YEBAAM

Ejecutar en un entorno de staging dedicado, con Next en modo producción, un proyecto Supabase separado y medios sintéticos que se puedan reproducir desde ese entorno. Ambos recorridos envían mensajes que quedan en las conversaciones de prueba. Una URL de preview que usa la base de producción sigue generando escrituras en producción.

Las dos sondas comparten un manifiesto local. Guardarlo fuera de Git con permisos de lectura sólo para su dueño. Usar un par de cuentas de prueba distintas por conversación privada y una conversación distinta por par. Cada cookie se obtiene iniciando sesión normalmente en el navegador de staging y copiando el valor del encabezado Cookie de una petición autenticada al mismo host. Las sondas descartan las cookies ajenas a Supabase y cotejan el proyecto, la cuenta y la expiración del token local antes de enviar la cookie. Contrastan el usuario y el token devueltos por la API antes de abrir la prueba. La duración de las sesiones debe cubrir la prueba. Usar la clave pública del proyecto de staging. Los resultados JSONL sólo contienen métricas y estados agregados, en línea con el artículo 2 del Macro Reglamento.

```json
{
  "environment": "staging",
  "origin": "https://staging.example.org",
  "projectOrigin": "https://STAGING_PROJECT.supabase.co",
  "publicKey": "CLAVE_PUBLICA_STAGING",
  "imagePost": "11111111-1111-4111-8111-111111111111",
  "imageId": "ID_CLOUDFLARE_IMAGES",
  "videoPost": "22222222-2222-4222-8222-222222222222",
  "videoUid": "UID_CLOUDFLARE_STREAM",
  "pairs": [
    {
      "conversation": "33333333-3333-4333-8333-333333333333",
      "accounts": [
        {"id": "44444444-4444-4444-8444-444444444444", "cookie": "sb-REF-auth-token=SESION_A"},
        {"id": "55555555-5555-4555-8555-555555555555", "cookie": "sb-REF-auth-token=SESION_B"}
      ]
    }
  ],
  "stages": [2],
  "rounds": 3,
  "p95Ms": {"chatDelivered": 2000, "videoPlaybackStarted": 4000},
  "socketStages": [2],
  "holdSeconds": 60,
  "messagesPerSecond": 1,
  "deliveryP95Ms": 2000
}
```

Añadir pares para incrementar los escalones. Los identificadores y presupuestos del ejemplo deben sustituirse por los del entorno y el objetivo de servicio acordado. Publicar una imagen y un video como **primer medio** de dos posts que los usuarios sintéticos puedan abrir. Elegir imágenes y clips representativos del móvil objetivo. El video debe estar listo en Stream. Para comparar cambios, conservar los mismos posts, región, mezcla de salas, tamaño del historial, dispositivo y estado de caché del CDN.

## Experiencia real en Chrome

```sh
export CHROME_BIN="/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
node scripts/perf/browser-capacity.mjs /ruta/privada/staging.json > browser.jsonl
```

Abre un contexto independiente por usuario y comprueba su identidad con `/api/auth/me`. Mide navegación a la publicación hasta imagen decodificada, clic en reproducir hasta avance del reloj del video, apertura del historial de chat, confirmación del POST y tiempo hasta observar el mensaje en el otro navegador. Cada par alterna emisor y receptor. Los tiempos de entrega de esta sonda incluyen esperar la confirmación HTTP. Los tiempos de imagen incluyen cargar el documento, sesión y consultas del post.

Cada escalón abre un Chrome nuevo, espera a que todos los usuarios abran el chat y luego ejecuta las rondas simultáneamente. El límite por generador es de 20 usuarios y 30 rondas. Un error de sesión, medio, historial o entrega, o un p95 superior al presupuesto, detiene los escalones y produce código de salida 1. Un fallo concurrente corta la fase y sus contadores reflejan lo observado hasta el corte. Leer siempre el número de muestras junto con cada percentil. Con dos muestras el p95 es el máximo.

## Conexiones sostenidas a Realtime

```sh
node scripts/perf/realtime-capacity.mjs /ruta/privada/staging.json > realtime.jsonl
```

Usa la versión de Node indicada en [`.nvmrc`](../../.nvmrc). Conserva los sockets al subir de escalón. Comprueba la identidad de cada cuenta con Next, verifica que el emisor del token corresponde a `projectOrigin` y exige que Supabase confirme los seis filtros de cambios del chat. Cada cliente conserva un WebSocket con heartbeat. Las escrituras usan la ruta de mensajes de Next, el token y RLS del usuario se aplican en la entrega y cada muestra enlaza el UUID de la escritura con su recepción en la otra cuenta. El p95 cubre desde el inicio del POST hasta el evento de fila observado. La sonda comprueba también la confirmación HTTP y el remitente. El escenario contabiliza desconexiones, mensajes perdidos y envíos que la máquina generadora no alcanzó a programar. Un fallo detiene la escalada. [Protocolo Realtime](https://supabase.com/docs/guides/realtime/protocol)

Cada cuenta admite en `otherConversations` hasta 99 UUID de otras conversaciones del mismo usuario. Se incluyen en el filtro de la bandeja. Solo se envían mensajes a la conversación principal de cada pareja.

Un proceso admite hasta 1.000 cuentas, 50 escrituras/s y escalones de hasta diez minutos. En cada escalón, los remitentes rotan entre las parejas. Para medir entrega en todas, programar al menos una escritura por pareja. Ejecutar durante al menos 60 s para observar más de un heartbeat. Cada conexión abre cuatro canales de chat. La bandeja y el hilo comparten un filtro de inserciones para sus conversaciones. El hilo escucha las ediciones de su conversación y la bandeja sigue las altas y actualizaciones de participación del usuario y el borrado de su historial. El campo `channels` cuenta los canales aceptados. Solo la entrega de la inserción al canal compartido del destinatario con el ID y remitente correctos completa la muestra. Las confirmaciones HTTP se cuentan también por separado. El navegador completo también monta las suscripciones del shell, historial, descifrado y notificaciones.

## Interpretación de capacidad

Registrar por escalón el número real de conexiones, duración, escrituras/s, tamaño de salas, geografías, bytes servidos y porcentaje de usuarios activos en chat y video. Repetir con un conjunto representativo de medios y conversaciones. Durante cada ventana, cotejar resultados con conexiones y retraso de replicación en Supabase, CPU e I/O de Postgres, solicitudes y duración en Next, y bytes y aciertos de caché de Cloudflare. Conservar SHA del build y hora UTC con las métricas. Si la CPU, ancho de banda o el número de descriptores del generador llegan al límite, repetir con generadores separados.

Para validar un objetivo mayor, repartir cuentas y conversaciones **disjuntas** entre generadores con relojes sincronizados. Superponer los intervalos sostenidos y comprobar en los informes del servicio cuántas conexiones estuvieron activas a la vez. Los p95 de distintas máquinas no se pueden promediar. Para estimar el percentil global de Realtime, sumar `bucketCounts` de escalones simultáneos con el mismo `bucketBoundsMs`; cada posición cuenta las entregas dentro del intervalo y la última cuenta las que superan el límite final. Ubicar el percentil en el histograma acumulado. `generator` registra memoria RSS, CPU consumida y retraso p99 del bucle de eventos durante el escalón. Las alertas locales por generador permiten detectar una región lenta. Las conexiones ociosas, el pico de usuarios, las entregas por segundo y los espectadores de video describen cargas distintas. Comparar con el tráfico de la app antes de asignar esas proporciones.

## Comprobación local de las sondas

Con la versión de Node indicada en [`.nvmrc`](../../.nvmrc), las dependencias del repositorio y `CHROME_BIN` configurado, ejecutar `node scripts/perf/local-smoke.mjs`. Arranca un servicio efímero en loopback, ejercita la imagen, la reproducción y la entrega en dos sesiones, y comprueba el rechazo de una identidad incorrecta y de un token emitido por otro proyecto. Los tiempos de esta corrida sólo describen el servidor de prueba local.

## Laboratorio local de chat y feed

Con Docker Desktop en ejecución, la versión de Node indicada en [`.nvmrc`](../../.nvmrc), pnpm y la CLI de Supabase 3.4.0, ejecutar desde la raíz del proyecto. Si la CLI se instaló como binario independiente, definir `SUPABASE_CLI` con su ruta absoluta. La primera ejecución descarga las imágenes del stack.

~~~sh
LOCAL_USERS=24 bash scripts/perf/local/run.sh
~~~

El script crea un proyecto temporal con GoTrue, PostgREST, Realtime y Postgres, crea cuentas sintéticas con sesiones auténticas y compila las rutas de identidad y mensajes del checkout en modo producción. Usa un esquema mínimo con RLS de membresía y clave de cifrado propia. Los puertos locales 3431, 54321 y 54322 deben estar libres. Los datos sintéticos se eliminan al terminar y la ruta impresa conserva los resultados agregados. Para medir el límite predeterminado de 200 conexiones usar `LOCAL_USERS=204`. Para medir por encima, usar por ejemplo `LOCAL_SOCKET_LIMIT=1000 LOCAL_USERS=500`, que cambia exclusivamente la cuota del contenedor temporal. Una prueba fallida sale con código 1.

El coordinador local incorpora por defecto 25 cuentas por segundo entre todos los procesos. La [guía de carga local](local/README.md) incluye la prueba SQL de 100.000 perfiles, la mezcla de lecturas del feed con mensajes y las cuotas para la rampa de 10.000 conexiones. Espera confirmación del canal y de la extensión de replicación antes de medir las entregas. Los navegadores y los componentes de medios se miden aparte con `node scripts/measure-feed-media.mjs --check`.

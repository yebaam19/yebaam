# Laboratorio local del feed y el chat

Usar la versión de Node indicada en [`.nvmrc`](../../../.nvmrc), Docker y las dependencias ya instaladas con pnpm. Las pruebas con sesiones también requieren la CLI de Supabase. El entorno desechable ejecuta GoTrue, Postgres, Realtime, PostgREST y los manejadores de Next compilados en modo producción. Aplica el esquema reducido de chat y la migración de borrado de historial por participante.

## Comparar el SQL con 100.000 perfiles

Desde la raíz, comprobar que Docker ya tenga la imagen de Postgres. Si falta, descargar esa versión una vez con `docker pull public.ecr.aws/supabase/postgres:17.12.0.002`. La prueba utiliza la imagen local sin red, puertos, volúmenes del equipo ni credenciales.

```sh
docker image inspect public.ecr.aws/supabase/postgres:17.12.0.002 --format '{{.Id}}'
node scripts/perf/local/feed-scale.mjs
pnpm --dir supabase/tests/timeline test
```

El contenedor desechable usa 4 CPU y 3 GiB. El esquema reducido incluye un millón de publicaciones, 1.000.521 amistades, 150.000 membresías y 100 negocios. Un autor concentra 50.000 publicaciones adicionales y hay empates de fecha. Se compara cada campo de seis páginas antes y después, se comprueban las exclusiones y se limita el trabajo a menos de 10.000 accesos a bloques compartidos en los cuatro planes revisados. Uno de ellos usa una estimación de caché de 128 MB y memoria de trabajo de 4 MB. Los percentiles de pgbench incluyen la transacción y el cambio de identidad sintética.

## Medir las rutas reales mientras se envían mensajes

```sh
LOCAL_USERS=2000 LOCAL_INBOX_SIZE=20 LOCAL_SOCKET_LIMIT=2500 LOCAL_STAGES=2000 \
LOCAL_TENANT_JOINS_PER_SECOND=300 LOCAL_TENANT_EVENTS_PER_SECOND=1000 \
LOCAL_JOIN_RATE=40 LOCAL_MESSAGE_RATE=10 LOCAL_HOLD_SECONDS=600 LOCAL_FEED_RPS=100 \
bash scripts/perf/local/run.sh
```

`LOCAL_INBOX_SIZE` controla la cantidad de conversaciones de cada cuenta entre 1 y 100. Por defecto crea una. Con 20 se crean 20.000 conversaciones y 40.000 membresías para 2.000 cuentas. Solo recibe tráfico la conversación principal de cada pareja. Las demás rotan participantes y ejercitan el filtro de inserciones sin añadir escrituras durante la medición.

`LOCAL_FEED_RPS` es opcional, entre 0 y 200. Un valor positivo prepara el mismo grafo y asocia las sesiones sintéticas de GoTrue a perfiles. Durante la ventana común, el coordinador reparte dos páginas de timeline por cada solicitud de sugerencias. Solo llama a loopback con las cuentas del escalón. Valida los autores, la privacidad, la exclusión de compañeros de club, la cantidad de filas, los IDs únicos y la caché privada. El resultado `feed` falla si falta una respuesta válida, hay turnos omitidos o algún recorrido llega a p95 de 500 ms o p99 de 1.500 ms. Para medir ambos recorridos programar al menos tres solicitudes en total.

Se mantiene la carga del feed fija entre escalones. El laboratorio incluye los manejadores Next, PostgREST y RLS sobre un esquema reducido. Para interpretar los resultados hay que medir aparte navegador, reproducción, cachés regionales y notificaciones del resto de la aplicación. Los accesos de laboratorio no se reutilizan en otros entornos.

## Medir solo chat

El siguiente ejemplo escala hasta un máximo de 10.000 conexiones. La prueba se detiene en el primer escalón que falle.

```sh
LOCAL_USERS=10000 LOCAL_SOCKET_LIMIT=10000 LOCAL_STAGES=200,1000,2000,5000,10000 \
LOCAL_TENANT_JOINS_PER_SECOND=300 LOCAL_TENANT_EVENTS_PER_SECOND=1000 \
LOCAL_JOIN_RATE=60 LOCAL_MESSAGE_RATE=50 LOCAL_HOLD_SECONDS=120 \
bash scripts/perf/local/run.sh
```

El script crea una pila con puertos locales libres, mide y la cierra al terminar. Para una CLI fuera del PATH establecer `SUPABASE_CLI`. `LOCAL_SOCKET_LIMIT` ajusta explícitamente el cupo del tenant Realtime desechable hasta 10.000. Para reproducir la carga de 60 conexiones nuevas/s y 50 escrituras/s, el ejemplo asigna explícitamente cuotas de 300 altas de canal/s (cuatro por conexión) y 1.000 eventos/s. Los valores efectivos aparecen en la salida SQL. Por encima de 7.000 conexiones solicitadas, el script también amplía a 65.536 las conexiones y descriptores del worker de Kong en el contenedor desechable. Las cuotas sin especificar conservan el valor del laboratorio. La configuración temporal de Auth, tanto en `config.jsonc` de la CLI 3 como en `config.toml`, permite hasta 20.000 verificaciones por intervalo para aprovisionar cuentas sintéticas. Documentar estos cambios al interpretar la prueba.

## Reutilizar un laboratorio que ya está activo

Desde la raíz del repositorio, con `lab` apuntando al directorio temporal que contiene `manifest.json`, `status.env` y el subdirectorio de la CLI:

```sh
LOCAL_STAGES=200,1000 LOCAL_MESSAGE_RATE=10 LOCAL_HOLD_SECONDS=60 \
node scripts/perf/local/cluster.mjs "$lab/manifest.json" | tee "$lab/results-cluster.jsonl"
```

Los escalones deben caber en las cuentas del manifiesto. En una pila de solo chat se pueden añadir cuentas sin cambiar el tamaño de la bandeja. Si se prepara el feed, definir todas las cuentas antes de sembrarlo porque los perfiles se asocian por el orden de sus IDs.

```sh
root="$PWD"
db="supabase_db_$(basename "$lab")"
(cd "$lab" && LOCAL_USERS=10000 LOCAL_SEED_CONCURRENCY=8 \
  node --env-file=status.env "$root/scripts/perf/local/seed.mjs" "$db")
```

La siembra genera enlaces locales con GoTrue y los canjea para obtener sesiones reales. Reutiliza el manifiesto, renueva las sesiones próximas a expirar y escribe un checkpoint atómico por cada 200 usuarios. El identificador estable por índice permite reanudar una creación interrumpida en el mismo laboratorio. Ejecutar una sola siembra por directorio. Conservar las cookies y `status.env` fuera de Git. La cuota de verificaciones de una pila antigua puede limitar el ritmo al ampliarla.

## Escalones y resultados

Cada escalón abre conexiones nuevas y reparte las parejas entre procesos disjuntos, con hasta 1.000 cuentas por proceso y 10.000 cuentas en total. `LOCAL_SHARD_USERS` reduce el máximo por proceso para ensayar el reparto. Un coordinador concede un permiso de alta por turno a todo el grupo, por defecto 25 por segundo. Cada generador verifica la identidad y las cuatro canales de cada cuenta. La barrera libera a todos tras el último alta y fija el mismo inicio UTC. La ventana observada es la intersección real de los intervalos de los generadores. Se toleran hasta 100 ms de diferencia en la duración y se informa el solapamiento exacto.

`LOCAL_MESSAGE_RATE` es la tasa total entre todos los generadores. Cada proceso admite entre 1 y 50 escrituras/s. Con 10.000 cuentas, el valor 10 distribuye 1 escritura/s a cada uno de diez procesos. Una carga de 10 escrituras/s durante 60 segundos comprueba 600 entregas. Para medir a todas las parejas en un escalón, asignar suficiente duración y tasa a **cada** generador. La prueba es de chat privado con pares, cuatro canales por usuario y una escritura por interacción. Los costos de un grupo numeroso, video concurrente y tiempo de interacción en la UI requieren sus propios recorridos.

Cada línea JSON incluye las cuentas y canales, ventana UTC, entregas, pérdida, desconexiones, turnos de envío omitidos, salud de cada generador y un histograma sumado. Los percentiles globales son límites superiores por intervalo. Los p95 de cada proceso también se conservan. Un escalón que no cumple el presupuesto local `LOCAL_DELIVERY_P95_MS` (2.000 por defecto), pierde conexiones o pierde la ventana detiene la ejecución. Un fallo durante el alta conserva el diagnóstico parcial de cada proceso.

`confirmed` y `httpUpperBoundP95Ms` describen los POST confirmados. `delivered` y `upperBoundP95Ms` exigen también la recepción del evento por el otro participante. Una confirmación puede llegar aunque el evento exceda el límite de espera de diez segundos.

Las comprobaciones locales del coordinador y de las reglas de audiencia se ejecutan con Node.

```sh
node --test scripts/perf/local/*.test.mjs
```

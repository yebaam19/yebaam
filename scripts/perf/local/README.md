# Laboratorio local de chat

La pila desechable se compone del esquema reducido en `schema.sql`, GoTrue, Postgres, Realtime y un build Next en modo producción con los handlers de identidad y mensajes de YEBAAM. Requiere Docker, la CLI de Supabase, Node 24 y las dependencias instaladas del repositorio.

```sh
LOCAL_USERS=10000 LOCAL_SOCKET_LIMIT=10000 LOCAL_STAGES=200,1000,2000,5000,10000 \
LOCAL_TENANT_JOINS_PER_SECOND=300 LOCAL_TENANT_EVENTS_PER_SECOND=1000 \
LOCAL_JOIN_RATE=60 LOCAL_MESSAGE_RATE=50 LOCAL_HOLD_SECONDS=120 \
bash scripts/perf/local/run.sh
```

El script crea una pila con puertos locales libres, mide y la cierra al terminar. Para una CLI fuera del PATH establecer `SUPABASE_CLI`. `LOCAL_SOCKET_LIMIT` ajusta explícitamente el cupo del tenant Realtime desechable hasta 10.000. Para reproducir la carga de 60 conexiones nuevas/s y 50 escrituras/s, el ejemplo asigna explícitamente cuotas de 300 altas de canal/s (tres por conexión) y 1.000 eventos/s. Los valores efectivos aparecen en la salida SQL. Por encima de 7.000 conexiones solicitadas, el script también amplía a 65.536 las conexiones y descriptores del worker de Kong en el contenedor desechable. Las cuotas sin especificar conservan el valor del laboratorio. La configuración temporal de Auth, tanto en `config.jsonc` de la CLI 3 como en `config.toml`, permite hasta 20.000 verificaciones por intervalo para aprovisionar cuentas sintéticas. Documentar estos cambios al interpretar la prueba.

## Reutilizar un laboratorio que ya está activo

Desde la raíz del repositorio, con `lab` apuntando al directorio temporal que contiene `manifest.json`, `status.env` y el subdirectorio de la CLI:

```sh
LOCAL_STAGES=200,1000 LOCAL_MESSAGE_RATE=10 LOCAL_HOLD_SECONDS=60 \
node scripts/perf/local/cluster.mjs "$lab/manifest.json" | tee "$lab/results-cluster.jsonl"
```

Los escalones deben caber en las cuentas del manifiesto. Si hacen falta más, ampliar una pila activa conservando sus conversaciones:

```sh
root="$PWD"
db="supabase_db_$(basename "$lab")"
(cd "$lab" && LOCAL_USERS=10000 LOCAL_SEED_CONCURRENCY=8 \
  node --env-file=status.env "$root/scripts/perf/local/seed.mjs" "$db")
```

La siembra genera enlaces locales con GoTrue y los canjea para obtener sesiones reales. Reutiliza el manifiesto, renueva las sesiones próximas a expirar y escribe un checkpoint atómico por cada 200 usuarios. El identificador estable por índice permite reanudar una creación interrumpida en el mismo laboratorio. Ejecutar una sola siembra por directorio. Conservar las cookies y `status.env` fuera de Git. La cuota de verificaciones de una pila antigua puede limitar el ritmo al ampliarla.

## Escalones y resultados

Cada escalón abre conexiones nuevas y reparte las parejas entre procesos disjuntos, con hasta 1.000 cuentas por proceso y 10.000 cuentas en total. `LOCAL_SHARD_USERS` reduce el máximo por proceso para ensayar el reparto. Un coordinador concede un permiso de alta por turno a todo el grupo, por defecto 25 por segundo. Cada generador verifica la identidad y las tres suscripciones de cada cuenta. La barrera libera a todos tras el último alta y fija el mismo inicio UTC. La ventana observada es la intersección real de los intervalos de los generadores. Se toleran hasta 100 ms de diferencia en la duración y se informa el solapamiento exacto.

`LOCAL_MESSAGE_RATE` es la tasa total entre todos los generadores. Cada proceso admite entre 1 y 50 escrituras/s. Con 10.000 cuentas, el valor 10 distribuye 1 escritura/s a cada uno de diez procesos. Una carga de 10 escrituras/s durante 60 segundos comprueba 600 entregas. Para medir a todas las parejas en un escalón, asignar suficiente duración y tasa a **cada** generador. La prueba es de chat privado con pares, tres canales por usuario y una escritura por interacción. Los costos de un grupo numeroso, video concurrente y tiempo de interacción en la UI requieren sus propios recorridos.

Cada línea JSON incluye las cuentas y canales, ventana UTC, entregas, pérdida, desconexiones, turnos de envío omitidos, salud de cada generador y un histograma sumado. Los percentiles globales son límites superiores por intervalo; los p95 de cada proceso también se conservan. Un escalón que no cumple el presupuesto local `LOCAL_DELIVERY_P95_MS` (2.000 por defecto), pierde conexiones o pierde la ventana detiene la ejecución. Un fallo durante el alta conserva el diagnóstico parcial de cada proceso.

La verificación de la coordinación utiliza loopback y un servidor de prueba en un puerto efímero:

```sh
node --test scripts/perf/local/cluster.test.mjs
```

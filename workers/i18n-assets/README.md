# Diccionarios públicos de YEBAAM

El build de producción genera los catálogos de los componentes compartidos, música, blogs y las demás traducciones en `public/i18n-assets/{es,en}/`. Cada nombre incluye un hash del contenido. El directorio sólo contiene traducciones públicas y reglas HTTP para Static Assets.

Para probar el origen Cloudflare en local, ejecutar desde la raíz:

```sh
NEXT_PUBLIC_I18N_ASSET_BASE=http://127.0.0.1:4513 pnpm build
pnpm exec wrangler dev --local --ip 127.0.0.1 --port 4513 -c workers/i18n-assets/wrangler.jsonc
```

Arrancar el mismo build con `pnpm start` en otra terminal. El navegador solicita los diccionarios al abrir `/musica`. Al entrar por las páginas dinámicas de acceso, registro, recuperación y presentación, el HTML incluye las cadenas de esas páginas. Al navegar desde allí al resto de la aplicación se cargan los catálogos correspondientes. Un fallo del origen externo permite recuperar el mismo archivo desde Next.js y, en último término, desde los módulos del build.

La variable es opcional y se fija en el build. Sin ella se usa el directorio público del mismo sitio. Para usar un origen externo en producción, ese origen debe servir los archivos de la misma compilación antes de promover la app. Conservar las versiones usadas por despliegues activos y sus rollbacks.

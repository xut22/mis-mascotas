# Mis Mascotas

App personal para llevar el control de las mascotas: vacunas, desparasitaciones, citas con el veterinario y demás. Se usa sobre todo en un **teléfono Android con Chrome**, instalada como app.

Estado: la versión local y el código de sincronización (`js/sync.js`) funcionan, probados con un Supabase simulado. Falta ejecutar `supabase.sql` en el proyecto real y publicar. Muchas piezas vienen de la app hermana `../Health APP` (Mi Salud). No la modifiques desde este proyecto sin pedir permiso.

## Cómo trabajar
- Responde en español, con palabras sencillas.
- Cuando haya que hacer algo a mano (Supabase, teléfono, GitHub), da **un solo paso por mensaje** y espera el "listo".
- Haz commit, push o publica solo cuando se pida. El push a `main` publica la app.
- Nunca pidas contraseñas ni la clave `sb_secret_` / `service_role`.
- Prioridad de diseño: **ligera, intuitiva y sin recargar la pantalla**.

## Qué debe hacer
Pedido:
- Varias mascotas, cada una con su ficha.
- Vacunas: cuál, fecha y próxima dosis.
- Desparasitaciones: producto, fecha y próxima.
- Citas con el veterinario.

Confirmado:
- Ficha: foto, especie, raza, sexo, nacimiento, color, microchip, esterilización, alergias.
- Desparasitación interna y externa por separado, con el peso al aplicarla.
- Registro de peso, medicamentos y exámenes.
- Catálogo de veterinarios que llene la clínica y el teléfono al crear una cita.
- Pantalla de inicio con lo vencido y lo próximo de todas las mascotas.
- Historial con búsqueda y filtro por mascota.

Descartado por ahora: adjuntos (fotos o PDF del carnet y resultados) y carnet imprimible.

La próxima fecha de una vacuna o desparasitación la indica el veterinario o el carnet. La app puede sugerir un intervalo editable, pero no presentarlo como indicación médica.

## Tecnología (igual que Mi Salud)
- PWA con HTML, CSS y JavaScript puro. Sin frameworks, dependencias ni build.
- **Primero local:** todo se lee y escribe en IndexedDB y funciona sin internet. Supabase es una copia sincronizada.
- Supabase por `fetch`, sin SDK. Entrada con correo y contraseña; registro de usuarios nuevos desactivado.
- GitHub Pages con repo público bajo `xut22`: ahí va solo código, nunca datos personales ni respaldos.

Qué reutilizar de `../Health APP`:

| Archivo | Para qué |
|---|---|
| `js/db.js` | IndexedDB y lista de cambios por subir (`outbox`) |
| `js/sync.js` | Sesión y sincronización; gana el cambio más reciente |
| `supabase.sql` | Tabla, reglas RLS y bucket privado |
| `js/app.js` | Hojas modales, adjuntos con compresión, catálogo con autollenado, exportación `.ics`, respaldo JSON |
| `css/styles.css` | Estilos, con modo claro y oscuro |
| `sw.js`, `manifest.webmanifest` | Modo sin conexión e instalación |

## Supabase
Decidido: el mismo proyecto `mi-salud`, con tabla propia (`pet_records`) y el mismo usuario. No hace falta bucket: la foto de la mascota va reducida dentro de su registro.

RLS activado, acceso solo para `authenticated` y cada quien ve solo sus filas. Cambia también los nombres de las políticas, la función y el trigger para no chocar con los existentes.

La clave `sb_publishable_` sí puede ir en el código público. El plan gratis pausa el proyecto tras una semana con poco uso; la app debe seguir funcionando localmente y avisar.

## Cuidados importantes
**Ambas apps comparten el origen `https://xut22.github.io`**, así que comparten el almacenamiento del navegador. Usa nombres propios:
- IndexedDB: `mismascotas`. `misalud` es de la otra app.
- `localStorage` y `navigator.locks`: prefijo `mismascotas-`, nunca `misalud-`.
- Caché del service worker: prefijo `mis-mascotas-`. En `activate`, borra **solo** las cachés con ese prefijo. El `sw.js` de Mi Salud ya lo hace así (desde v5) y sirve de modelo.
- `id` del manifiesto: la ruta completa, por ejemplo `/mis-mascotas/`. No copies `"./"`: se resuelve contra el origen y Android podría confundir las dos apps.

Otros aprendizajes:
- Sube `VERSION` en `sw.js` con cada cambio publicado y agrega los archivos nuevos a `ASSETS`; si no, el teléfono se queda con la versión anterior.
- Íconos del manifiesto: PNG separados para `any` y `maskable` (opaco), sin SVG. De otro modo falla la instalación en Android.
- Las notificaciones web solo avisan con la app abierta. Para recordatorios confiables, exporta `.ics` al calendario del teléfono.
- La sesión va en `localStorage`, no en IndexedDB, para que no termine en un respaldo exportado.
- Al cambiar la estructura de IndexedDB, sube `DB_VERSION` y conserva los datos existentes.
- Que editar o archivar una mascota no altere su historial. Ofrece archivar además de eliminar.

## Antes de dar algo por terminado
- Pruébalo en Chrome a 375 px de ancho, en modo claro y oscuro, y sin errores en consola.
- Prueba la sincronización con un Supabase simulado y dos dispositivos: conflicto, borrado, sin internet y sesión vencida.
- Di con claridad qué no se pudo probar.

## Orden sugerido
1. ~~Confirmar nombre, funciones propuestas y opción de Supabase.~~
2. ~~Mascotas, vacunas, desparasitaciones, citas e inicio, todo local.~~
3. ~~Historial, `.ics` y respaldo.~~
4. Supabase.
5. Publicar e instalar en el teléfono.

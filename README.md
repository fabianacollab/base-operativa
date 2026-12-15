# Base Operativa · Agencia Collab

App interna de operaciones. Los datos viven en Supabase con acceso por usuario; este repositorio solo tiene la página.

## Cómo está organizado el código

Sigue siendo una página estática sin compilar (se publica tal cual en GitHub Pages), pero ya no es un solo archivo:

- `index.html`: solo la estructura de la página y la lista de archivos que carga, en orden.
- `css/base.css`: todos los estilos.
- `js/datos.js`: conexión con Supabase (login, lectura y escritura, Pauta, Portal).
- `js/app/01-base.js` … `13-eventos-y-arranque.js`: la app, una parte por sección (equipo y tareas, audiovisual, eventos, influencers, administración, pauta, portal, clientes, mejoras de Inicio/avisos/buscador, celular, y al final los clics y el arranque). Comparten las mismas variables, así que **el orden de carga importa**: no lo cambies.
- `portal.html`: el portal del cliente (aparte).

Al cambiar un `.css` o `.js`, subí el número `?v=` de las etiquetas en `index.html` para que los navegadores no usen la versión vieja guardada.

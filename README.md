# Base Operativa · Agencia Collab

App interna de operaciones. Los datos viven en Supabase con acceso por usuario; este repositorio solo tiene la página.

## Cómo está organizado el código

Sigue siendo una página estática sin compilar (se publica tal cual en GitHub Pages), pero ya no es un solo archivo:

- `index.html`: solo la estructura de la página y la lista de archivos que carga, en orden.
- `css/base.css`: todos los estilos.
- `js/datos.js`: conexión con Supabase (login, lectura y escritura, Pauta, Portal).
- `js/app/01-base.js` … `30-eventos-y-arranque.js`: la app, una parte por sección (equipo y tareas, audiovisual, eventos, influencers, administración, pauta, portal, clientes, mejoras de Inicio/avisos/buscador, celular, y al final los clics y el arranque). Comparten las mismas variables, así que **el orden de carga importa**: no lo cambies.
- `portal.html`: el portal del cliente (aparte).

Al cambiar un `.css` o `.js`, subí el número `?v=` de las etiquetas en `index.html` para que los navegadores no usen la versión vieja guardada.

## Módulos de agencia (dic 2026)

Cada módulo es un archivo en `js/app/` que se registra en `AG` (vistas, colecciones, botones, alertas):

- `14-ventas.js`: Ventas (CRM). Colección `ventas`; el valor estimado va en `finanzas` (`vta_<id>`), solo Dirección.
- `15-contenidos.js`: Calendario de contenidos y aprobación del cliente desde el portal (función `portal`: `contenidos`, `contenido_responder`).
- `16-horas.js`: carga de horas (`horas`) y rentabilidad por cliente (solo Dirección).
- `17-capacidad.js`: carga del equipo por semana. Ajustes en `agcfg/capacidad`.
- `18-alta-brief.js`: alta de clientes nuevos (campo `alta` del cliente) y briefs (`briefs`).
- `19-plantillas.js`: plantillas de tareas (`plantillas`) y tareas repetidas (`recurrentes`, id fijo `rec_<id>_<fecha>`).
- `21-informe.js`: informe mensual único por cliente (pestaña para imprimir o guardar PDF).
- `22-redes.js`: redes orgánicas por Windsor (`pauta-sync` `{organico}`). **Apagado.**
- `23-ia.js` + función `base-ia`: Collab IA para el equipo. **Apagado.**
- `26-tarifario.js`: tarifario y presupuestos con planes, cupos, pauta y condiciones (Administración › Presupuestos). El catálogo se importa desde la pantalla y vive en `finanzas` (`cat_<código>`, `_tarifario`), solo Dirección. **Nunca poner precios en este repo, que es público.** Los presupuestos nuevos llevan `v:2` y al emitirse guardan una copia (`snap`).
- `24-encuesta.js`: encuesta mensual de satisfacción desde el portal (`encuestas`).

Para prender un módulo apagado: crear el doc `agcfg/modulos` con `{"redes": true}` o `{"ia": true}` (y desplegar `base-ia` para la IA).

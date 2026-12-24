# Jobhunter's Hoard

Espacio de trabajo local para buscar empleo con un asistente: perfil personal reutilizable, contextos de búsqueda separados, documentos fuente enlazados, preparación de candidaturas y registro de resultados, disponible por MCP.

[Read in English](README.md)

## Qué es

Jobhunter's Hoard guarda en tu ordenador el registro de tu búsqueda de empleo. Te describes una vez a ti y lo que buscas; un asistente de tu elección (con su propio modelo y navegador) lee ofertas, prepara candidaturas a partir de tus documentos reales y registra lo ocurrido mediante herramientas MCP. La app aporta el contexto y el registro de candidaturas; nunca inicia sesión en portales, supera CAPTCHAs, acepta acuerdos ni hace clics por sí misma. La interfaz está en español y en inglés.

## Qué hace

**Seguimiento**
- **Hoy** junta las entrevistas, los plazos de la semana, las tareas y las respuestas sin leer. Ahí mismo se marca una respuesta como leída y una tarea se da por hecha o se pospone a mañana.
- **Hoy y atrasadas**, **Entrevistas**, **Respuestas**, **Plazos**, **Programadas** y **Sin próxima acción** son las mismas candidaturas por lo que viene. Las que no tienen fecha se pueden repartir en los próximos días de una vez.
- Las fechas van a la agenda de la familia, o a otro calendario en un archivo ICS. Un cambio hecho en la agenda vuelve a la candidatura.

**Candidaturas**
- Una tabla con estado, modalidad, fecha de envío, encaje y lo próximo de cada una (entrevista, plazo o revisión); la ficha de cada candidatura se abre al lado. Se busca por palabras en cualquier orden y sin tildes, los filtros se guardan como vistas y las filas marcadas se puntúan, se redactan, se dan por aplicadas, se descartan o se comparan.
- **Propuestas**: lo que un asistente propone para una candidatura o para tu contexto aparece en su ficha, y se conserva o se descarta cambio a cambio.
- **Oferta**: lo que dice el anuncio, el salario confirmado y el **encaje**, requisito por requisito: cuánto pesa, qué línea del CV lo sostiene y qué falta. La app calcula la puntuación con los pesos y compara un segundo análisis con el anterior. Aquí están también las notas, las etiquetas, los documentos vinculados y los contactos.
- **Preparación**: el CV y la carta para esta oferta y lo que falta por saber. El CV se imprime a PDF, los dos se archivan en la app de documentos y se aprueban antes de enviar.
- **Actividad**: próxima acción y entrevista, tareas, preguntas y notas de la entrevista, envíos del asistente, respuestas de la empresa, mensaje de seguimiento e historial.
- Las **preguntas de la entrevista** salen de la oferta, cada una con la línea de tu perfil que la responde; las que no tienen respaldo quedan en blanco y arriba. Se corrigen, se añaden las que esperas y las que conviene preguntar tú. Con un botón se practican en la app de estudio, con la fecha de la entrevista como examen. No necesita modelo.
- **Añadir oferta** lee una página, o un enlace guardado en otra app, y rellena puesto, empresa, lugar, modalidad, salario, plazo y descripción. **Importar hoja** trae las que ya tenías, sin repetir.

**Lo que propone un asistente**
- Un asistente conectado puede cambiar una candidatura sin tocarla: el CV, la carta, los datos y las preguntas aparecen marcados en su sitio, y cada cambio se conserva, se descarta o se deshace.

**Perfil y búsquedas**
- Te describes una vez: datos, trayectoria e idiomas. Cada búsqueda tiene además lo que buscas, sus instrucciones, sus fuentes, sus respuestas y sus cartas.
- La interfaz está en español o en inglés: Ajustes, Idioma.
- **Fuentes**: carpetas, archivos, enlaces y notas. Los PDF, DOCX, Markdown, texto, CSV y archivos de código se leen en su versión actual; los escaneos pasan por la app de documentos. Se busca en ellas y se ve de dónde sale cada texto.
- **Respuestas** guarda lo que contestas en los formularios y deja pendiente lo que no sabes. Véase [docs/ANSWER-LIBRARY.md](docs/ANSWER-LIBRARY.md).
- **Cartas**: plantillas en español o inglés con `{{puesto}}` y `{{empresa}}`.

**Buscar ofertas y resultados**
- Busca en fuentes públicas de empleo, guarda las búsquedas y convierte las ofertas en candidaturas.
- **Resultados**: cuántas envías por semana frente a tu objetivo, cuántas contestan y hasta dónde llegan.

**Con el resto de la familia**
- Candidaturas, CV, cartas y búsquedas se ven y se usan desde las demás apps: un CV se convierte en documento, una entrevista en tarjetas de estudio. Aquí entran enlaces, tablas, documentos y personas.
- Espacio enseña lo elegido, Ctrl K actúa sobre ello o lleva a cualquier sitio, y las filas se arrastran a otras apps.
- Dos modos de envío: **revisar antes de enviar** o **avanzar automáticamente**, con las condiciones de la búsqueda, los datos pendientes y un límite diario. Un envío en curso o incierto para los siguientes. La confirmación es la que declara el asistente.
- **Ajustes** guarda el modelo de los botones que escriben, las fuentes de empleo, el objetivo semanal y una copia de seguridad completa. La exportación CSV neutraliza las fórmulas.

## Cómo arrancarlo

Necesita Node.js 22.13 o posterior. En Windows abre **Iniciar Jubhunter's Hoard.cmd**, o ejecuta:

```sh
git clone https://github.com/Luissalet/Jobhunter-s-Hoard.git
cd Jobhunter-s-Hoard
npm install
npm run build
npm start   # http://127.0.0.1:5178
```

El servidor escucha en `127.0.0.1`, usa el puerto `5178` por defecto y muestra el puerto elegido. Con `npm start`, `PORT` fija el puerto preferido y el servidor puede probar hasta 100 puertos superiores. Usa `PORT_STRICT=1` para exigir el puerto indicado. `npm run dev` arranca la API con un proxy de Vite y usa `VITE_PORT=5173` por defecto para la interfaz. `node scripts/ui-fixture.mjs` sirve una demostración con datos ficticios en un directorio temporal.

**Datos.** `JOBHUNT_DATA_DIR` cambia el directorio `data/` predeterminado. Contiene `db.json` (candidaturas, contextos, respuestas y ajustes), `profile.md` y `mcp-token` (creado al arrancar). La app escribe el registro de forma atómica y da un error en el primer acceso si el JSON es ilegible, dejando el archivo intacto. Los archivos se guardan en local sin cifrado propio. Al usar un botón interno de IA, el proveedor configurado recibe la oferta y el contexto pertinente del dossier. Un asistente conectado puede leer los datos de búsqueda que exponen las herramientas MCP. `GET /api/health` devuelve `{service, version, dataDirConfigured, hoard_link}` sin datos personales.

**Límites.** Los archivos enlazados tienen un límite de 8 MB y de los PDF se extraen las primeras 80 páginas. `read_source` lee 12.000 caracteres por página por defecto y admite hasta 20.000. El dossier incluye hasta 5.000 caracteres por fuente directa, con un presupuesto de 20.000 caracteres, y las carpetas se leen bajo demanda. El límite de intentos diarios se cuenta por contexto y fecha UTC. Editar el perfil, los datos personales o el contexto de búsqueda invalida las aprobaciones pendientes. Actualizar condiciones verificadas mediante `update_job_facts` retira la aprobación de esa oferta.

## Conectar un asistente

En **Conectar IA**, copia la configuración MCP por stdio en un cliente local compatible y mantén la app abierta para consultar y modificar candidaturas. El cliente aporta su modelo y navegador. MCP usa ese modelo sin necesidad de configurar otra API de IA. Los botones internos de análisis, generación, entrevista y seguimiento usan el proveedor configurado en **Ajustes**. El adaptador reenvía las llamadas autenticadas al servidor local, que es el único que escribe la base de datos. La configuración copiada usa el puerto y el directorio de datos seleccionados. Si configuras el adaptador a mano, `JOBHUNT_URL` debe ser una URL HTTP de bucle local. Usa `JOBHUNT_TOKEN_FILE` para indicar el archivo con la credencial o `JOBHUNT_TOKEN` para pasar directamente la credencial de la app.

Herramientas:

| Herramienta | Uso |
| --- | --- |
| `list_contexts`, `get_context` | elegir una búsqueda y obtener instrucciones, perfil, preferencias y referencias |
| `list_sources`, `list_source_files`, `read_source`, `search_context` | descubrir, leer y buscar evidencias enlazadas |
| `list_jobs`, `get_application`, `compare_jobs` | listar candidaturas (paginado), obtener un dossier con condiciones pendientes, comparar ofertas |
| `score_job_fit`, `get_job_fit`, `rank_jobs_by_fit` | guardar un encaje requisito por requisito (pesos, evidencia del CV y de la oferta, carencias, plan), leerlo y ordenar las ofertas por él |
| `capture_job`, `update_job_facts` | registrar una oferta leída en el navegador (URL deduplicadas) y guardar condiciones verificadas, salario, descripción, notas y próxima acción |
| `read_offer_address`, `capture_offer_address` | leer una oferta desde su página o desde la dirección de otra app, y guardarla con su origen |
| `remember_answer` | guardar una pregunta y su respuesta (o dejarla pendiente) sin sobrescribir variantes |
| `save_application_draft`, `start_application`, `record_application_result` | guardar documentos, reservar un intento tras comprobar condiciones, revisión y límite diario, y registrar una confirmación visible, un bloqueo o un resultado incierto |
| `interview_prepare`, `interview_get`, `interview_practise`, `application_interview_notes` | preparar las preguntas de la entrevista con la oferta y el perfil, leerlas, practicarlas en la app de estudio y guardar las notas |
| `import_applications` | traer candidaturas de una tabla |
| `proposal_open`, `proposal_ready`, `proposal_get`… | hacer los cambios aparte para que la persona conserve o descarte cada uno |
| `record_employer_response` | registrar un mensaje de la empresa por su id, de forma idempotente |
| `export_job_calendar` | ICS con las fechas de entrevista o revisión de las candidaturas indicadas |

Las herramientas no exponen claves de proveedores ni permiten cambiar instrucciones, preferencias o fuentes permanentes. Los documentos y las ofertas se identifican como datos de referencia, separados de las instrucciones del usuario. El catálogo de la app también está en `GET /api/agent/tools`. Consulta las rutas HTTP y la configuración en [docs/API.md](docs/API.md).

## Conexión con Faustus y el Hub

La app declara su conexión en `faustus-plugin.json`. `POST /api/agent/call` acepta `{name, arguments, caller}` con `Authorization: Bearer <data/mcp-token>`. La app intenta emitir `agent.call` al Hub por cada llamada tramitada. `HOARD_EVENTS=0` silencia los eventos y `HOARD_HUB_URL` fija la dirección del Hub. Si el Hub ha copiado skills junto a la credencial de la app, el puente stdio añade `skills_list`, `skill_read` y los prompts `skill-<slug>` a partir de esa copia local. El manifiesto solicita `job-application-tracking` y `pretask-interview`. `HOARD_SKILLS=0` desactiva la biblioteca.

El bloque `x-knowledge` del manifiesto dice a la memoria central de la familia qué sabe esta app: los tipos que escribe (`job`); no emite eventos. Ver docs/KNOWLEDGE.md del Hub.

**Copiloto de Faustus.** La interfaz compilada tiene un botón flotante de **Faustus** que abre un panel lateral. La conversación, el modelo, la memoria y las herramientas viven en Faustus. Si Faustus no está disponible, el panel permite reintentar cuando el servicio vuelva a responder. Cada turno envía la búsqueda activa (con una conversación por búsqueda), la vista, filtros y selección, la candidatura abierta y su búsqueda, y una vista previa de los campos de formulario admitidos y de lo que ha cambiado. Las claves de proveedor quedan fuera de ese contexto. Las fichas de candidatura se abren junto a la página, así que el botón y el panel siguen disponibles con una ficha abierta. Al terminar el turno, las vistas abiertas se recargan en su sitio. Se conservan las ediciones, y al guardar contextos y borradores se aplican los cambios sobre la última versión guardada. El cliente está en `client/src/copilot-context.js` y `client/src/copilot-hooks.js`. Consulta las rutas de retransmisión y sus ajustes en [docs/API.md](docs/API.md).

**Familia.** Cada oferta, con su candidatura, tiene la dirección `hoard://jobhunter/job/<id>`. El bloque `x-family.open` del manifiesto la traduce a `/#/job/<id>`, que abre la ficha de esa candidatura, de modo que el Hub y las demás apps abren la candidatura concreta. La pestaña de la oferta muestra **Relacionado en la familia**: lo que otras apps guardan sobre esa empresa, como análisis, papeles y personas. El servidor construye la consulta a partir de la oferta guardada y solo envía el nombre de la empresa, en todas las esferas. Cada coincidencia indica su proyecto o esfera. El puesto, la descripción, las notas, el salario, las respuestas, las cartas, el informe de encaje y el estado no salen de la app, se ignora cualquier otra cosa que envíe la página y una oferta sin empresa no consulta nada. Las direcciones de la familia escritas en una descripción o en una nota de actividad se convierten en enlaces que abren el elemento en su propia app. Rutas: `GET /api/family/related`, `GET /api/family/related/open`, `GET /api/family/related.js`, `GET` y `POST /api/family/open`, `GET /api/family/open/describe` y `GET /api/family/uri-links.js`. Sin el Hub o sin la memoria de la familia, el bloque lo indica y la ficha sigue funcionando. El código está en `server/related.js` y `client/src/family.js`.

## Estructura del proyecto

| Ruta | Contenido |
|---|---|
| `server/` | servidor Express, almacén, candidaturas, fuentes e ingesta, biblioteca de respuestas, calendario, comparación, herramientas MCP |
| `server/hoard-link.js`, `server/hoard-commons/` | biblioteca de la familia incluida |
| `client/` | interfaz React |
| `scripts/` | lanzador, ejecución de desarrollo, fixture de la interfaz |
| `docs/` | `API.md`, `ANSWER-LIBRARY.md` |
| `tests/` | batería de pruebas |
| `data/` | datos locales (no versionados) |

Las decisiones de producto y diseño están en `PRODUCT.md` y `DESIGN.md`.

## Pruebas

```sh
npm test
npm run build
npm audit
```

Las pruebas usan directorios temporales y un fixture de interfaz aislado.

La herramienta de solo lectura `jobhunter_link_health` acepta una llamada HTTP autenticada sin argumentos. Devuelve el ID y el estado de la app sin leer candidaturas ni consultar portales de empleo.

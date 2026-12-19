# Jobhunter's Hoard

Espacio de trabajo local para buscar empleo con un asistente: perfil personal reutilizable, contextos de búsqueda separados, documentos fuente enlazados, preparación de candidaturas y registro de resultados, disponible por MCP.

[Read in English](README.md)

## Qué es

Jobhunter's Hoard guarda en tu ordenador el registro de tu búsqueda de empleo. Te describes una vez a ti y lo que buscas; un asistente de tu elección (con su propio modelo y navegador) lee ofertas, prepara candidaturas a partir de tus documentos reales y registra lo ocurrido mediante herramientas MCP. La app aporta el contexto y el registro de candidaturas; nunca inicia sesión en portales, supera CAPTCHAs, acepta acuerdos ni hace clics por sí misma. La interfaz está en español.

## Qué hace

**Perfil y contextos**
- **Mi contexto → Perfil personal**: datos de contacto, trayectoria, disponibilidad y enlaces, comunes a todas las búsquedas.
- **Lo que busco**: puestos, ubicaciones, modalidad, objetivos salariales, empresas excluidas y prioridades.
- **Instrucciones**: cómo evaluar ofertas y redactar candidaturas. Cada contexto de búsqueda tiene sus propias instrucciones, preferencias y fuentes. Al cambiar de contexto, las candidaturas siguen en su búsqueda.
- **Fuentes**: enlaza carpetas, archivos y referencias web o añade notas. Los PDF, DOCX, Markdown, texto, CSV/TSV y archivos de código admitidos se leen en su versión actual. Se excluyen los archivos ocultos, las carpetas de dependencias y los nombres habituales de credenciales. Al guardar una referencia web se conserva la URL sin descargar la página. Para los PDF se intenta primero la extracción con Kafka a través del Hub, con OCR para los escaneos. El lector local de respaldo lee la capa de texto del PDF.
- **Ver** abre el texto extraído por fragmentos, con su procedencia, fecha de modificación y avisos de extracción cuando están disponibles. **Buscar en fuentes enlazadas** localiza la primera coincidencia literal en el texto local de cada fuente o archivo activo, sin distinguir mayúsculas de minúsculas. Recorre hasta 60 elementos y los primeros 20.000 caracteres de cada uno, con extractos e información de cobertura. Para las referencias web busca solo en el texto guardado con el enlace.
- **Respuestas**: guarda respuestas verificadas a preguntas repetidas y deja pendientes las que desconoces. La biblioteca conserva el ámbito (perfil o candidatura), la procedencia, la oferta de origen y la fecha, agrupa las variantes de una pregunta, filtra las pendientes y recupera respuestas de borradores. Véase [docs/ANSWER-LIBRARY.md](docs/ANSWER-LIBRARY.md).
- **Cartas**: plantillas de carta por contexto con texto en español o inglés y las variables `{{puesto}}` y `{{empresa}}`, vista previa y copia de la carta preparada.

**Candidaturas**
- Lista con búsqueda, filtros exactos de **Estado** y **Modalidad**, ordenación, cambio de estado por fila o en bloque, y **Comparar ofertas** lado a lado (ubicación, modalidad, salario, estado, puntuación de encaje, fechas de seguimiento y notas, copiable como texto; sin puntuación nueva ni conversión de moneda).
- **Encaje por criterio**: el análisis guardado recoge el peso de cada requisito, en qué se basa el peso, hasta qué punto lo cumple el CV, la evidencia de la oferta y del CV y lo que falta. La app calcula la puntuación ponderada. Los pesos deducidos del mercado tienen un máximo de medio. Un peso marcado como `stated` pasa a estructural si `jdSignal` falta, está vacío o solo contiene espacios en blanco. La comprobación se limita a ver si ese campo contiene texto. La ficha muestra la tabla por criterio, las carencias que bloquean y un plan de candidatura con acciones como destacar la evidencia más afín o cubrir las carencias. Usa `rank_jobs_by_fit` por MCP para ordenar las ofertas con un análisis guardado.
- **Comparar revisiones del encaje** aparece al guardar un segundo análisis por criterio. Elige dos revisiones para consultar cambios de puntuación, peso y citas. Se indica si cambió el texto de la oferta o del perfil y se señala la línea de cada cita que se pudo localizar una sola vez. El historial conserva los criterios y sus citas sin copiar el CV completo.
- Cada oferta tiene datos editables, incluida la fecha real de envío y un **rango salarial guardado** con mínimo, máximo, moneda y periodo. Los importes desconocidos pueden quedar en blanco. La oferta conserva notas, un borrador con CV, carta, respuestas con su procedencia y datos pendientes, y un historial de intentos y respuestas en **Actividad**.
- **Registrar respuesta recibida** en **Actividad** permite guardar un acuse, una petición de información, un rechazo, una entrevista, una oferta o un mensaje sin clasificar. Guarda la evidencia, la fecha y hora de recepción, la fecha opcional de entrevista y la referencia del mensaje. Reutiliza la referencia para evitar duplicados. Un acuse deja el estado como estaba. Despliega la entrada guardada para leer la evidencia extensa.
- Las direcciones de familia llevan directamente a una candidatura, un contexto, una fuente, una respuesta o una carta. En las candidaturas y las fuentes de texto puedes abrir también una sección o un fragmento. **Copiar dirección de familia** copia el enlace a la pestaña que estás viendo.
- Las ofertas que llegan de otras aplicaciones conservan el enlace **Origen en la familia**. Si la candidatura ya existe, se le añade el origen sin sustituir sus datos.
- Al **Añadir una oferta**, pega el enlace de la página o la dirección `hoard://` de un enlace guardado en otra aplicación y pulsa **Rellenar desde el enlace**. Se rellenan puesto, empresa, ubicación, modalidad, rango salarial, plazo y descripción con los datos que declara la página; si no los declara, se usa el modelo configurado o, sin modelo, el título y el texto. Si la descarga directa falla, la página se lee con el navegador de Magellan. Revisa los campos antes de guardar: lo que ya habías escrito se conserva.
- **Contactos de la candidatura** permite buscar personas en la agenda de la familia, vincularlas y abrir su ficha original. Puedes registrar el resumen de una conversación desde la candidatura y abrirlo en la agenda de contactos.
- Desde **Actividad**, añade tareas a la candidatura, cambia su fecha y márcalas como hechas o vuelve a abrirlas. Las tareas vencidas o de hoy tienen acceso directo en Seguimiento. Puedes compartir una tarea como compromiso con un contacto vinculado y abrir el registro en su agenda.
- Etiqueta candidaturas desde su ficha y pulsa una etiqueta en la lista para filtrar. Puedes guardar ese filtro como vista.
- Fija candidaturas desde su fila o ficha y recupéralas con el filtro **Fijadas**, que puedes guardar como vista.
- Desde **Preparación** puedes archivar una copia guardada del CV o de la carta. Conserva un enlace de vuelta a la candidatura y aparece en **Documentos vinculados**.
- **Documentos vinculados** reúne referencias enviadas por otras aplicaciones. Desde la ficha puedes pegar una dirección de familia o vincular un resultado de memoria. Cada referencia se abre en su origen y puedes quitar el vínculo desde la lista. El enlace de la entrega o el que copias desde el vínculo enfoca ese documento en la candidatura.
- **Guardar oferta en la memoria central** publica el puesto y la empresa de la oferta elegida, con la dirección de su ficha.
- En **Candidaturas**, **Buscar en la memoria central** consulta empresas o temas, permite ver el extracto y abre los resultados en su aplicación de origen. Pulsa Ctrl+K desde Candidaturas para enfocar el buscador. **Continuar en el Hub** abre esa consulta en una pestaña aparte.
- **Vistas guardadas** recupera los filtros, el texto de búsqueda y el orden de cada contexto de candidaturas.
- La búsqueda de candidaturas combina palabras de puesto y empresa aunque se escriban en otro orden o sin tildes. **Limpiar filtros** recupera la lista completa.
- En **Candidaturas**, selecciona varias ofertas y usa **Programar revisiones** para fijar la próxima revisión de todas a las 09:00. El resultado indica cuántas se actualizaron y cuáles ya tenían esa fecha.
- **Seguimiento → Hoy** reúne las entrevistas del día, las revisiones de hoy y atrasadas, los plazos vencidos o de los próximos siete días y las respuestas sin leer. Cada fila abre el elemento correspondiente. Puedes aplazar una revisión a mañana o darla por hecha desde Hoy. También puedes leer un extracto de las respuestas y marcarlas como leídas desde esa lista. Puedes copiar el enlace de cualquier lista y volver a ella al cerrar el elemento o recargar la página.
- La **fecha límite para presentarte** aparece en Candidaturas, en **Seguimiento → Plazos** y como día completo en la agenda familiar. Sale de los plazos abiertos cuando presentas o cierras la candidatura.
- **Seguimiento → Respuestas** muestra los mensajes registrados en el contexto, del más reciente al más antiguo, y abre la respuesta exacta en su candidatura. Abrirla desde la bandeja la marca como leída. Las respuestas recibidas de otra aplicación muestran el enlace al mensaje original. Puedes buscar por empresa, puesto, tipo o palabras del mensaje y combinar la búsqueda con el filtro de pendientes. Desde **Actividad** puedes copiar el enlace de una respuesta para abrir ese mensaje desde las aplicaciones de la familia.
- **Compartir fechas en la agenda familiar** envía juntas las entrevistas, las revisiones o los plazos de la vista actual de Seguimiento.
- **Envíos de agenda** en Seguimiento reúne los hitos pendientes del contexto y permite reintentarlos juntos o abrir su candidatura. Mientras la app está en marcha, los pendientes se reintentan solos cada pocos minutos.
- En **Actividad** puedes enviar la revisión, la entrevista o el plazo de presentación a la agenda de destino. Cada uno es un único recordatorio: los cambios de fecha, puesto o empresa lo actualizan, y mover o cerrar el recordatorio en la agenda cambia la candidatura. Al presentar la candidatura el plazo queda hecho; al cerrarla o borrarla se cancelan sus citas abiertas.
- **Abrir agenda de la familia**, en Seguimiento, muestra las revisiones y entrevistas activas junto a las fechas de otras aplicaciones. Cada fecha abre la actividad de su candidatura. Los cambios recibidos por la integración de agenda actualizan esa misma fecha.
- En **Seguimiento → Entrevistas** puedes cambiar la fecha y hora en la propia fila. Desde esa fila y desde la agenda familiar se abren las notas de entrevista en **Actividad**. Puedes guardar lo que quieres preparar y lo que acordaste después.
- **Seguimiento** permite programar la próxima revisión, redactar un mensaje para que lo envíes tú y previsualizar y descargar un ICS con las fechas de entrevista o revisión de la vista actual. La exportación usa las fechas guardadas para importarlas a mano en el calendario. Las marcas con desfase pasan a UTC, las horas sin zona quedan flotantes y las fechas sin hora ocupan todo el día.
- **Resultados**: rechazos, hitos de entrevista y oferta, comparación por estado, modalidad, actividad de ocho semanas y fuente. Los envíos sin fecha cuentan en los totales pero no en la actividad semanal.
- **Buscar ofertas** permite consultar fuentes públicas, guardar búsquedas, filtrar resultados por fecha de publicación e importar las ofertas seleccionadas. Una fuente opcional requiere credenciales en **Ajustes**. También puedes añadir una oferta a mano.
- Modos **Revisar antes de enviar** y **Avanzar automáticamente**. Los controles automáticos comprueban modalidad, traslado, mínimo salarial anual comparable, empresas excluidas, datos básicos, borrador y límite diario; los criterios de texto libre requieren el juicio del asistente. Un intento en curso o incierto bloquea otro envío, incluso tras reiniciar. Una confirmación es evidencia declarada por el asistente, no una verificación independiente del portal.
- **Preparación** permite redactar el CV y la carta en español o en inglés, o generarlos con el proveedor configurado en **Ajustes**. El CV y la carta generados y la preparación de entrevista tienen vistas HTML imprimibles.

**Importar y exportar**
- **Importar hoja**: pega un rango de Google Sheets o carga CSV/TSV (enlace, empresa, puesto, tipo, estado, ubicación, notas, fecha). La vista previa muestra duplicados y estados no reconocidos. La importación conserva la primera fila de cada duplicado y omite las candidaturas ya registradas. Si falta el enlace, la comparación de empresa y puesto unifica los espacios y las mayúsculas y conserva las tildes. Las fechas históricas ausentes quedan desconocidas. Hasta 2.000 filas por importación; sin sincronización continua.
- La exportación CSV incluye modalidad y contexto y neutraliza las fórmulas. En **Ajustes** puedes descargar y restaurar una copia JSON con el registro completo de candidaturas, ajustes (incluidas las credenciales de proveedores guardadas), perfil y contextos. La copia excluye los archivos fuente enlazados y la credencial MCP.

En móvil, Candidaturas y Seguimiento quedan a mano. Abre **Más** para acceder a las demás secciones. En Candidaturas, **Filtros y vistas** despliega las opciones avanzadas y las vistas guardadas.

## Cómo arrancarlo

Necesita Node.js 22.13 o posterior. En Windows abre **Iniciar Jubhunter's Hoard.cmd**, o ejecuta:

```sh
npm install
npm run build
npm start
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

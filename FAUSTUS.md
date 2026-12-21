# JobHunter's Hoard

Organiza contextos, ofertas y candidaturas locales. El catálogo MCP y las rutas HTTP existentes conservan su comportamiento.

La copia completa de Node commons se sincroniza desde Hoard Hub. El puente MCP entrega la biblioteca local de skills mediante `skills_list`, `skill_read`, instrucciones de conexión y prompts `skill-<slug>`; no necesita consultar la biblioteca original para leer la copia.

`schedule_job_reviews` actualiza la próxima revisión de varias candidaturas en una sola operación. Devuelve identificadores actualizados, sin cambios y no encontrados. El equivalente HTTP es `POST /api/jobs/reviews`.

`export_job_calendar` devuelve el snapshot completo de eventos y el ICS, incluso por encima del límite normal de respuesta. La marca interna `__uncapped` no se expone ni modifica el resultado original. Las herramientas ordinarias mantienen su límite. La exportación no modifica ofertas ni sincroniza calendarios externos.

`npm test` incluye una comprobación con cliente MCP real de 1.100 eventos y más de 500 KB. `npm run build` prepara la interfaz local.

`score_job_fit` guarda el encaje de una oferta requisito por requisito: peso de cada requisito en ese anuncio, de dónde sale el peso (cita literal, estructura o deducción del mercado), si el CV lo cumple con la cita que lo sostiene, y lo que falta. La puntuación la calcula la app con esos pesos; el modelo no escribe el número. Un peso deducido del mercado nunca es crítico ni alto, y un «obligatorio» sin su cita baja a estructural. El resultado incluye las carencias que bloquean con su riesgo en entrevista y su mitigación, y un plan de candidatura derivado de la puntuación. `get_job_fit` lo lee y `rank_jobs_by_fit` ordena las ofertas que ya lo tienen. La ficha de la oferta muestra la tabla por criterio, las carencias y el plan, y el botón «Analizar por criterio» usa el proveedor configurado en Ajustes.

`score_job_fit` localiza las citas literales en el perfil guardado. Con `cvSourceId` consulta también los primeros 20 000 caracteres de una fuente de CV o perfil activa del mismo contexto. La interfaz utiliza el material incluido en el análisis. `cvLocation` indica la línea si la cita es única. `get_job_fit` y `GET /api/jobs/:id/fit` devuelven las revisiones y comparan las dos últimas, o las seleccionadas con `beforeRevision` y `afterRevision`. En `comparison`, revisa `profileChanged` y `offerChanged` antes de interpretar el cambio de puntuación. Un valor nulo indica que falta una huella. `conflicting_assessments` indica valoraciones opuestas de la misma cita localizada para el mismo requisito y textos. La ausencia de una cita se indica por separado.

search_family_memory permite consultar la memoria central personal y devuelve referencias de familia, con el localizador y un extracto si están disponibles. También devuelve la dirección para continuar esa consulta en el Hub. Se ejecuta por MCP o POST /api/family/memory/search.

application_views guarda, lista y quita las vistas por contexto. Cada vista conserva filtros, consulta y orden. GET y POST /api/application-views dan acceso al mismo registro.

list_jobs combina términos de empresa, puesto y enlace en cualquier orden y admite consultas sin tildes. GET /api/jobs usa la misma búsqueda. Ambos admiten los filtros pinned y label. set_application_label y POST /api/jobs/:id/labels añaden o quitan una etiqueta. set_job_pin y POST /api/jobs/:id/pin fijan o desfijan una candidatura. En móvil, el menú Más reúne las secciones que siguen a Candidaturas y Seguimiento. Candidaturas permite desplegar sus filtros avanzados y vistas guardadas.

application_capture_offer y POST /api/family/application/capture reciben una oferta y conservan la referencia de la aplicación que la envió. Devuelven la candidatura creada o encontrada y su recibo confirmado.

find_application_contacts y GET /api/family/people buscan en la agenda de contactos. set_application_contact y POST /api/jobs/:id/contacts vinculan o quitan una persona. La candidatura conserva su nombre y su dirección de familia. log_application_contact y POST /api/jobs/:id/contacts/:personId/interactions registran un resumen en la agenda de contactos con un enlace de vuelta y conservan la referencia confirmada.

archive_application_draft y POST /api/jobs/:id/archive-draft archivan el CV o la carta guardados con un enlace de vuelta a Preparación. La referencia confirmada queda en los documentos vinculados. Repetir la misma versión devuelve la referencia existente.

link_application_reference y POST /api/jobs/:id/references vinculan una dirección de familia pegada en la ficha o un resultado de memoria. Conservan el localizador y la revisión cuando están disponibles. Sus resultados y los de application_attach_record pueden abrir el vínculo exacto con el localizador document:. unlink_application_reference y DELETE /api/jobs/:id/references quitan el vínculo de la candidatura.

application_capture_response y POST /api/family/application/response reciben una respuesta y devuelven un acuse con el localizador del mensaje. La referencia de origen se conserva en Actividad y en la bandeja.

application_attach_record vincula a una candidatura un documento recibido por referencia. family_delivery_get recupera el resultado por identificador de petición. HTTP ofrece POST /api/family/application/attach y GET /api/family/deliveries/:id.

publish_job_to_memory escribe el puesto y la empresa de una oferta seleccionada en la memoria central personal. Usa la dirección de la candidatura y una clave de idempotencia por contenido. Su equivalente es POST /api/jobs/:id/publish.

reschedule_job_interview y POST /api/jobs/:id/interview cambian la fecha de entrevista que comparten Actividad y Seguimiento. application_interview_notes y GET o POST /api/jobs/:id/interview/notes consultan o guardan la preparación y las notas posteriores. La dirección de la entrevista en la agenda lleva a esas notas.

send_agenda_milestone y POST /api/jobs/:id/agenda envían una fecha a agenda_put_milestone. El emisor conserva la referencia confirmada por candidatura y tipo de fecha. Si se aporta un proyecto usa su referencia. En su defecto conserva el proyecto asociado o emplea el contexto de búsqueda como origen de proyecto.

set_job_deadline y POST /api/jobs/:id/deadline guardan o quitan el último día de presentación. El plazo también se acepta al recibir una oferta y aparece como día completo en la agenda familiar mientras la candidatura siga abierta y sin presentar.

complete_job_review y POST /api/jobs/:id/review/complete completan la revisión y actualizan el hito enlazado si ya se compartió.

application_tasks y GET o POST /api/jobs/:id/tasks consultan o cambian las tareas de una candidatura. Cada tarea tiene una dirección de familia que abre su fila. share_application_task y POST /api/jobs/:id/tasks/:taskId/commitment crean un compromiso a partir de la tarea con un contacto y conservan la dirección confirmada.

list_followup_today y GET /api/agenda/today devuelven las prioridades de Hoy con su dirección de familia y los extractos de las respuestas sin leer. Admiten contextId y day. La respuesta incluye hoard://jobhunter/agenda/today. Cambiar today por due, interviews, responses, deadlines, future o unplanned abre esa lista en el contexto activo.

list_employer_responses y GET /api/employer-responses reúnen las respuestas por contexto, con extracto y localizador para abrir el mensaje exacto en Actividad. Admiten los filtros unread y query. set_employer_response_read y POST /api/jobs/:id/responses/:responseId/read cambian el estado de lectura. Actividad permite copiar la misma dirección de familia que devuelve el listado.

share_agenda_dates y POST /api/agenda/share envían juntos los hitos seleccionados y devuelven los confirmados, los pendientes y los omitidos.

list_pending_agenda y retry_pending_agenda consultan y reintentan los envíos de agenda, incluidos los que todavía no tienen un recordatorio confirmado. Sus equivalentes HTTP son GET /api/agenda/pending y POST /api/agenda/pending/retry.

Al modificar una fecha enlazada, JobHunter conserva el cambio local y actualiza la agenda en segundo plano. Actividad muestra los cambios pendientes y permite reintentar el envío.

agenda_apply_change aplica una reprogramación o cierre recibido a la revisión, la entrevista o el plazo original. Admite instantes con desfase y horas locales sin él. POST /api/family/agenda/change ofrece la misma operación y family_delivery_get recupera su recibo.

El hito se identifica por la dirección de la candidatura y su clave: review, interview o deadline. Presentar la candidatura marca el plazo como hecho, cerrarla cancela las citas abiertas y borrarla retira sus recordatorios. Los envíos pendientes se reintentan al arrancar y cada cinco minutos.

read_offer_address y POST /api/offers/read leen una oferta desde una página o desde la dirección de un enlace guardado en Links o de una cita de Magellan, sin guardarla. read_from indica si los datos proceden de la ficha (posting), del modelo (model), del texto de la página (page) o del registro de la otra app (record). capture_offer_address y POST /api/offers/capture la guardan con su origen; offer sustituye los campos leídos.

list_family_agenda lee revisiones y entrevistas de candidaturas abiertas. GET /api/family/agenda sirve la misma información al Hub, con identificador estable por candidatura y tipo de fecha y enlace a Actividad.

La ficha permite copiar la dirección completa de la pestaña abierta con su localizador section. Al pegarla en otra aplicación de la familia, el enlace lleva a esa pestaña.

Cada oferta tiene la dirección `hoard://jobhunter/job/<id>` y `x-family.open` la abre en `/#/job/<id>` (la ficha de la candidatura). Las herramientas de lectura devuelven direcciones para contextos, fuentes, respuestas y cartas. Una dirección puede llevar a una pestaña de candidatura o a un fragmento de una fuente de texto. La ficha muestra «Relacionado en la familia» con lo que otras apps guardan sobre la empresa: la consulta la construye el servidor y usa solo el nombre de la empresa para buscar en todas las esferas. Cada coincidencia indica su proyecto o esfera. Las direcciones `hoard://` escritas en la descripción o en las notas de actividad se convierten en enlaces. Código: `server/related.js`, `client/src/family.js`; pruebas: `tests/related.test.js`, `tests/open-uri.test.js`.

interview_prepare y POST /api/jobs/:id/interview/questions sacan de la oferta las preguntas de una entrevista, cada una con la línea del perfil que la responde. Las que no tienen respaldo quedan sin respuesta: complétalas solo con hechos del perfil o de sus fuentes. Con questions se añade, cambia (id) o quita (remove) una pregunta. Lo escrito a mano se conserva al volver a prepararlas. interview_get y GET /api/jobs/:id/interview/questions las leen.

interview_practise y POST /api/jobs/:id/interview/practise llevan a Hypatia las que tienen respuesta, con la fecha de la entrevista como examen. Repetirlo hace que Hypatia compare con lo que hay aquí y deje las correcciones como propuesta. Con look solo devuelve el avance.

import_applications añade las filas de una tabla como candidaturas, sin repetir las que ya están.

Propuestas: con proposal_open sobre hoard://jobhunter/job/ID (o context/ID) los cambios siguientes de la sesión quedan aparte. save_application_draft, update_job_facts, interview_prepare, application_interview_notes, application_tasks, set_job_deadline, set_application_label, set_job_pin y remember_answer se ensayan y se ven en su sitio; las demás herramientas quedan como llamadas que se ejecutan al conservarlas. proposal_ready entrega la propuesta.

Materiales: GET /api/family/things lista candidaturas (job), CV (cv), cartas (cover), plantillas (letter) y búsquedas (context). GET /api/family/material las exporta: una candidatura en Markdown, tarea, calendario, enlace o tarjetas (card/csv, las preguntas de su entrevista); un CV o una carta en Markdown o HTML.

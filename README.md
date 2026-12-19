# Jobhunter's Hoard

A local workspace for job searching with an assistant: a reusable personal profile, separate search contexts, linked source documents, application preparation and an outcome log, available over MCP.

[Leer en español](README.es.md)

## What it is

Jobhunter's Hoard keeps the record of your job search on your computer. You describe yourself and what you are looking for once; an assistant of your choice (with its own model and browser) reads offers, prepares applications from your real documents and records what happened, through MCP tools. The app supplies the context and the application record; it never logs in to portals, solves CAPTCHAs, accepts agreements or clicks for itself. The interface is in Spanish.

## What it does

**Profile and contexts**
- **My context → Personal profile**: contact information, work history, availability and links, shared across searches.
- **What I am looking for**: roles, locations, work mode, salary goals, excluded companies and priorities.
- **Instructions**: how offers should be assessed and applications written. Each search context has its own instructions, preferences and sources. Switching contexts leaves existing applications in their own search.
- **Sources**: link folders, files and web references or add notes. PDF, DOCX, Markdown, text, CSV/TSV and supported code files are read from their current version. Hidden files, dependency folders and common credential names are excluded. Saving a web reference keeps its URL without fetching the page. PDF extraction tries Kafka through the Hub first, with OCR for scans. The local fallback reads the PDF's existing text layer.
- **View** a source to read the extracted text in fragments with its origin, modification date and extraction notes when available. **Search linked sources** looks for the first literal match in the local text of each enabled source or file, ignoring case. It scans up to 60 items and the first 20,000 characters of each, with excerpts and coverage information. For web references, it searches only the text saved with the link.
- **Answers**: save verified responses to recurring questions and leave unknown answers pending. The library keeps scope (profile or application), provenance, original offer and date, groups variants of a question, can filter pending ones and recover answers from drafts. See [docs/ANSWER-LIBRARY.md](docs/ANSWER-LIBRARY.md).
- **Cartas**: cover-letter templates per context with Spanish/English text and `{{puesto}}` and `{{empresa}}` variables, a preview and copy of the prepared letter.

**Applications**
- A list with search, exact **Estado** and **Modalidad** filters, sorting, status changes per row or in bulk, and **Compare offers** side by side (location, work mode, salary, status, fit score, follow-up dates and notes, copyable as text; no new score or currency conversion).
- **Fit by criterion**: the saved analysis records each requirement's weight, the basis for that weight, how well the CV meets the requirement, evidence from the offer and CV, and any gap. The app computes the weighted score. Inferred weights are capped at medium. A weight marked `stated` becomes structural if `jdSignal` is missing, empty or whitespace-only. The check only tests whether that field contains text. The job detail shows the criterion table, blocking gaps and an application plan with actions such as evidence to lead with and gaps to address. Use `rank_jobs_by_fit` over MCP to order offers with saved fit analyses.
- **Compare fit revisions** after saving a second criterion analysis. Choose any two revisions to see changes to scores, weights and quotations. The comparison flags changes to the posting or profile text and shows the line of each uniquely located excerpt. History retains the criteria and their quotations without copying the entire CV.
- Each offer has editable data, including the actual submission date and a **saved salary range** with minimum, maximum, currency and period. Unknown amounts can stay blank. The offer keeps notes, a draft with CV, letter, answers with their sources and missing information, and an **Activity** history of attempts and responses.
- **Record employer response** under **Activity**: log an acknowledgment, information request, rejection, interview, offer or unclassified message with evidence, reception date and time, optional interview date and message reference. Reusing the reference avoids a duplicate. An acknowledgment leaves the status unchanged. Expand the saved entry to read long evidence.
- Family addresses open a specific application, context, source, answer or letter. An application can open on a specific tab, and a text source can open at a fragment. **Copiar dirección de familia** (Copy family address) copies a link to the current tab.
- Offers sent by other apps retain a **Family source** link. When the application already exists, the source is added and the saved application data is kept.
- In **Añadir una oferta** (Add an offer), paste the page link or the `hoard://` address of a link saved in another app and press **Rellenar desde el enlace** (Fill in from the link). Title, company, location, work mode, salary range, deadline and description come from the data the page states; otherwise from the configured model or, without one, from the page title and text. When a direct download fails, the page is read through Magellan's browser. Review the fields before saving; what you had already typed is kept.
- **Contactos de la candidatura** (Application contacts) lets you find and link people from the family address book and open their original records. You can log a conversation from the application and open it in the address book.
- Add, reschedule, complete or reopen application tasks from **Actividad** (Activity). Follow-up opens tasks due today or overdue directly. You can share a task as a commitment with a linked contact and open the record in their address book.
- Add application labels from the details. Select a label in the list to filter and save it as a view.
- Pin applications from their row or details, then use **Fijadas** (Pinned) as a filter or save it as a view.
- From **Preparación** (Preparation), archive a saved copy of the CV or cover letter. The copy links back to the application and appears under **Documentos vinculados**.
- **Documentos vinculados** (Linked documents) displays references received from other apps. Paste a family address or link a memory result from the application itself. Each reference opens at its source and can be unlinked from the list. The delivery address or the address copied from the attachment focuses that document in the application.
- **Guardar oferta en la memoria central** (Save job to central memory) publishes the selected job title and company with a link back to its application.
- **Buscar en la memoria central** (Search central memory) finds companies or topics, previews excerpts, and opens results in their original app. Press Ctrl+K in the applications list to focus the search. **Continuar en el Hub** (Continue in the Hub) opens the same query in a separate tab.
- **Vistas guardadas** (Saved views) restores the filters, search text and order for each application context.
- Application search matches words in the role and company in any order, with or without accents. **Limpiar filtros** (Clear filters) restores the full list.
- In **Candidaturas**, select several applications and choose **Programar revisiones** to set their next review at 09:00. The result reports how many dates changed and how many already matched.
- **Seguimiento → Hoy** (Follow-up → Today) brings together today's interviews, due reviews, overdue or upcoming deadlines within seven days, and unread responses. Each row opens the matching item. You can move a review to tomorrow or complete it from Today. Preview responses and mark them as read from the same list. Copy a list address and return to it after closing an item or reloading.
- The **application deadline** appears in Applications, **Seguimiento → Plazos** (Follow-up → Deadlines), and as an all-day family agenda item. It leaves the open deadlines when the application is submitted or closed.
- **Seguimiento → Respuestas** (Follow-up → Responses) lists recorded employer messages newest first and opens the exact message in its application. Opening from the inbox marks it as read. Responses received from another app include a link to the original message. Search by company, role, type or words in the message and combine the search with the unread filter. Copy a response address from **Actividad** (Activity) to open the same message from family apps.
- **Compartir fechas en la agenda familiar** (Share dates in the family agenda) shares interviews, reviews or deadlines from the current Follow-up view together.
- **Envíos de agenda** (Agenda deliveries) in Follow-up lists pending milestones for the current context and lets you retry them together or open an application. While the app runs, pending deliveries are retried on their own every few minutes.
- From **Actividad** (Activity), send the review, the interview or the application deadline to the destination agenda. Each one is a single reminder: changes to the date, title or company update it, and moving or closing the reminder in the agenda changes the application. Submitting the application marks its deadline as done; closing or deleting it cancels its open appointments.
- **Abrir agenda de la familia** (Open family agenda) shows active job reviews and interviews alongside dates from other apps. Each date links to its application activity. Changes received through the agenda integration update that same date.
- In **Seguimiento → Entrevistas** (Follow-up → Interviews), reschedule in the same row or open the interview notes in the application's Activity tab. The family agenda also opens these notes, where you can save your preparation and debrief.
- **Follow-up**: schedule the next review, draft a follow-up message to send yourself, and preview and download an ICS for the interviews or review dates in the current view. The export uses saved dates for manual import into a calendar. Offset timestamps become UTC, times without a zone remain floating, and date-only entries are all-day.
- **Resultados**: rejections, interview and offer milestones, comparison by status, work mode, eight-week activity and source. Undated submissions count in totals but not in weekly activity.
- **Find offers**: search public job sources, save queries, filter results by publication date and import selected offers. One optional search source requires credentials configured in **Settings**. You can also add an offer manually.
- **Review before sending** or **advance automatically** modes. Automatic checks cover work mode, relocation, comparable annual salary minimum, excluded companies, basic data, draft and a daily limit; free-text criteria need the assistant's judgement. A pending or uncertain attempt blocks another submission, even after a restart. A confirmation is evidence declared by the assistant, not independent verification of the portal.
- **Preparation**: draft a CV and cover letter in Spanish or English, or generate them with the provider configured in **Settings**. The generated CV, letter and interview preparation have printable HTML views.

**Import and export**
- **Importar hoja**: paste a Google Sheet range or load CSV/TSV (link, company, role, type, status, location, notes, date). A preview shows duplicates and unrecognised states. Import keeps the first row of each duplicate and skips jobs already tracked. For rows without a link, company and role matching ignores differences in case and spacing and preserves accents. Missing historical dates stay unknown. Up to 2,000 rows per import; no continuous sync.
- CSV export includes work mode and context and neutralises formulas. **Settings** can download and restore a JSON backup with the full application record, settings (including saved provider credentials), profile and contexts. The backup excludes linked source files and the MCP credential.

On mobile, Applications and Follow-up stay in the top navigation. Open **Más** (More) for the other sections. In Applications, **Filtros y vistas** (Filters and views) expands the additional filters and saved views.

## How to run it

Requires Node.js 22.13 or newer. On Windows open **Iniciar Jubhunter's Hoard.cmd**, or run:

```sh
npm install
npm run build
npm start
```

The server listens on `127.0.0.1`, defaults to port `5178` and reports the port it selected. With `npm start`, `PORT` sets the preferred port and the server can try up to 100 higher ports. Set `PORT_STRICT=1` to require the chosen port. `npm run dev` starts the API with a Vite proxy and defaults to `VITE_PORT=5173` for the interface. `node scripts/ui-fixture.mjs` serves a demo with fictitious data in a temporary directory.

**Data.** `JOBHUNT_DATA_DIR` changes the default `data/` directory. It holds `db.json` (applications, contexts, answers and settings), `profile.md` and `mcp-token` (created on startup). The app writes the record atomically and reports an error on first access if the JSON is unreadable, leaving the file intact. Files are stored locally without app-level encryption. When you use an internal AI button, the configured provider receives the job and relevant dossier context. A connected assistant can read the job-search data exposed by the MCP tools. `GET /api/health` returns `{service, version, dataDirConfigured, hoard_link}` without personal data.

**Limits.** Linked files are limited to 8 MB and PDF extraction to the first 80 pages. `read_source` defaults to 12,000 characters per page and accepts up to 20,000. The dossier includes up to 5,000 characters per direct source within a 20,000-character budget, and folders are read on demand. The daily attempt limit is counted per context and UTC date. Edits to the profile, personal data or search context invalidate pending approvals. Updating verified offer conditions with `update_job_facts` clears that offer's approval.

## Connecting an assistant

In **Conectar IA** (Connect AI), copy the MCP stdio settings into a compatible local client and keep the app open for calls about your applications. The client brings its own model and browser. MCP uses that model without a separate AI API configuration. The app's internal analysis, generation, interview and follow-up buttons use the provider configured in **Settings**. The adapter forwards authenticated calls to the loopback server, which is the sole database writer. The copied configuration uses the selected port and data directory. For manual configuration, `JOBHUNT_URL` must be a loopback HTTP URL. Use `JOBHUNT_TOKEN_FILE` to select the token file or `JOBHUNT_TOKEN` to provide the app token directly.

Tools:

| Tool | Use |
| --- | --- |
| `list_contexts`, `get_context` | choose a search and get instructions, profile, preferences and references |
| `list_sources`, `list_source_files`, `read_source`, `search_context` | discover, read and search linked evidence |
| `list_jobs`, `get_application`, `compare_jobs` | list applications (paginated), get a dossier with pending conditions, compare offers |
| `score_job_fit`, `get_job_fit`, `rank_jobs_by_fit` | save a requirement-by-requirement fit (weights, CV and posting evidence, gaps, plan), read it back and order offers by it |
| `capture_job`, `update_job_facts` | register an offer read in the browser (URLs deduplicated) and save verified conditions, salary, description, notes and next action |
| `read_offer_address`, `capture_offer_address` | read an offer from its page or from another app's address, and save it with its source |
| `remember_answer` | save a question and its answer (or leave it pending) without overwriting variants |
| `save_application_draft`, `start_application`, `record_application_result` | save documents, reserve an attempt after checking conditions, review and daily limit, and record a visible confirmation, block or uncertain result |
| `record_employer_response` | record an employer message by id, idempotently |
| `export_job_calendar` | ICS of interview or review dates for the given applications |

Tools do not expose provider keys and cannot change permanent instructions, preferences or sources. Documents and offers are labelled as reference data, separate from the user's instructions. The domain catalogue is also available at `GET /api/agent/tools`. See [docs/API.md](docs/API.md) for the HTTP routes and configuration.

## Connection with Faustus and the Hub

The app declares its connection in `faustus-plugin.json`. `POST /api/agent/call` accepts `{name, arguments, caller}` with `Authorization: Bearer <data/mcp-token>`. The app attempts to emit `agent.call` to the Hub for each dispatched call. `HOARD_EVENTS=0` silences events and `HOARD_HUB_URL` sets the Hub address. If the Hub has copied skills alongside the app token, the stdio bridge adds `skills_list`, `skill_read` and `skill-<slug>` prompts from that local copy. The manifest requests `job-application-tracking` and `pretask-interview`. `HOARD_SKILLS=0` disables the shelf.

The manifest's `x-knowledge` block tells the family's central memory what this app knows: the kinds it writes (`job`); it emits no event. See the Hub's docs/KNOWLEDGE.md.

**Faustus copilot.** The compiled interface has a floating **Faustus** button that opens a side panel. Faustus owns the conversation, model, memory and tools. If Faustus is unavailable, the panel explains how to retry once the service is back. Each turn sends the active search (with a conversation per search), the current view, filters and selection, the open application and its search, and previews of supported form fields and what changed. Provider keys are excluded from this context. Application dialogs open beside the page, so the button and panel stay usable with an application open. When a turn ends, the open views refresh in place. Edits are preserved, and context and draft saves merge them over the latest stored values. The client is in `client/src/copilot-context.js` and `client/src/copilot-hooks.js`. See [docs/API.md](docs/API.md) for the relay routes and settings.

**Family.** A job (the offer and its application) has the address `hoard://jobhunter/job/<id>`. The manifest's `x-family.open` maps it to `/#/job/<id>`, which opens that application's sheet, so the Hub and the other apps open the exact application. The offer tab shows **Related across the family**: what other apps keep about that company, such as analyses, papers and people. The server builds the question from the stored job and sends only the company name, across all spheres. Each result shows its project or sphere. The position, description, notes, salary, answers, letters, fit report and status stay in the app, anything else the page sends is ignored, and a job without a company asks nothing. Family addresses written in a description or an activity note become links that open the item in its own app. Routes: `GET /api/family/related`, `GET /api/family/related/open`, `GET /api/family/related.js`, `GET` and `POST /api/family/open`, `GET /api/family/open/describe` and `GET /api/family/uri-links.js`. Without the Hub or the family memory the block says so and the sheet keeps working. The code is in `server/related.js` and `client/src/family.js`.

## Project layout

| Path | Contents |
|---|---|
| `server/` | Express server, store, applications, sources and ingestion, answer library, calendar, comparison, MCP tools |
| `server/hoard-link.js`, `server/hoard-commons/` | vendored family library |
| `client/` | React interface |
| `scripts/` | launcher, dev runner, UI fixture |
| `docs/` | `API.md`, `ANSWER-LIBRARY.md` |
| `tests/` | test suite |
| `data/` | local data (not tracked) |

Product and design decisions are in `PRODUCT.md` and `DESIGN.md`.

## Tests

```sh
npm test
npm run build
npm audit
```

Tests use temporary directories and an isolated UI fixture.

The read-only `jobhunter_link_health` tool takes no arguments. Its authenticated HTTP call returns the app ID and status without reading applications or contacting job sites.

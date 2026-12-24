# Jobhunter's Hoard

A local workspace for job searching with an assistant: a reusable personal profile, separate search contexts, linked source documents, application preparation and an outcome log, available over MCP.

[Leer en español](README.es.md)

## What it is

Jobhunter's Hoard keeps the record of your job search on your computer. You describe yourself and what you are looking for once; an assistant of your choice (with its own model and browser) reads offers, prepares applications from your real documents and records what happened, through MCP tools. The app supplies the context and the application record; it never logs in to portals, solves CAPTCHAs, accepts agreements or clicks for itself. The interface is in Spanish and English.

## What it does

**Follow-up**
- **Today** joins the interviews, this week's deadlines, tasks and unread responses. A response is marked as read and a task is done or put off to tomorrow right there.
- **Today and overdue**, **Interviews**, **Responses**, **Deadlines**, **Scheduled** and **No next action** are the same applications by what comes next. Those without a date can be spread over the next days at once.
- Dates go to the family agenda, or to another calendar as an ICS file. A change made in the agenda comes back to the application.

**Applications**
- A table with status, work mode, sending date, fit and what comes next for each one (interview, deadline or review); the sheet of an application opens at the side. Search takes words in any order and without accents, filters can be kept as views, and the selected rows can be scored, drafted, marked as applied, discarded or compared.
- **Proposals**: what an assistant proposes for an application or for your context shows on its sheet, and is kept or discarded change by change.
- **Offer**: what the posting says, the confirmed salary and the **fit**, requirement by requirement: how much it weighs, which line of the CV supports it and what is missing. The app computes the score from the weights, and a second analysis is compared with the first. Also here: notes, labels, linked documents and contacts.
- **Preparation**: the CV and the letter for this offer and what is still unknown. The CV can be printed to PDF, both can be archived in the documents app, and they are approved before sending.
- **Activity**: next action and interview dates, tasks, interview questions and notes, the assistant's sendings, employer responses, follow-up message and history.
- **Interview questions** come from the offer, each with the line of your profile that answers it; those with nothing to support them stay blank, on top. You edit them, add the ones you expect, and there are some for you to ask. One button takes them to the study app to practise, with the interview date as the exam. It needs no model.
- **Add offer** reads a page, or a link kept in another app, and fills in role, company, place, work mode, salary, deadline and description. **Import sheet** brings the ones you had, without repeating them.

**What an assistant suggests**
- A connected assistant can change an application without touching it: the CV, the letter, the details and the questions are marked where they go, and each change is kept, discarded or undone.

**Profile and searches**
- You describe yourself once: details, career and languages. Each search also has what you want, its instructions, its sources, its answers and its letters.
- The interface is in Spanish or English: Settings, Language.
- **Sources**: folders, files, links and notes. PDF, DOCX, Markdown, text, CSV and code files are read as they are now; scans go through the documents app. You can search them and see where each text comes from.
- **Answers** keeps what you answer in forms and leaves pending what you do not know. See [docs/ANSWER-LIBRARY.md](docs/ANSWER-LIBRARY.md).
- **Letters**: templates in Spanish or English with `{{puesto}}` and `{{empresa}}`.

**Finding offers and results**
- Searches public job sources, keeps the searches and turns offers into applications.
- **Results**: how many you send each week against your goal, how many answer and how far they go.

**With the rest of the family**
- Applications, CVs, letters and searches can be seen and used from the other apps: a CV becomes a document, an interview becomes study cards. Links, tables, documents and people come in.
- Space shows what is selected, Ctrl K acts on it or goes anywhere, and rows can be dragged to other apps.
- Two sending modes: **review before sending** or **advance automatically**, with the conditions of the search, the pending details and a daily limit. A sending in progress or uncertain stops the next ones. The confirmation is the one the assistant declares.
- **Settings** keeps the model of the buttons that write, the job sources, the weekly goal and a full backup. The CSV export neutralises formulas.

## How to run it

Requires Node.js 22.13 or newer. On Windows open **Iniciar Jubhunter's Hoard.cmd**, or run:

```sh
git clone https://github.com/Luissalet/Jobhunter-s-Hoard.git
cd Jobhunter-s-Hoard
npm install
npm run build
npm start   # http://127.0.0.1:5178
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
| `interview_prepare`, `interview_get`, `interview_practise`, `application_interview_notes` | prepare the interview questions from the offer and the profile, read them, practise them in the study app and keep the notes |
| `import_applications` | bring applications from a table |
| `proposal_open`, `proposal_ready`, `proposal_get`… | make the changes apart, for the person to keep or discard each one |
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

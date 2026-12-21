# API and assistant integration

The application serves its compiled client and native API from the same origin. `GET /api/health` reports service availability without personal data. The server binds to `127.0.0.1`. `PORT` sets the preferred port (default `5178`) and `PORT_STRICT=1` makes `npm start` use that port exactly. `JOBHUNT_DATA_DIR` selects the data folder. `JOBHUNT_ALLOWED_HOSTS` adds allowed Host names as a comma-separated list. The request guard also checks browser origins. For development, `VITE_PORT` sets the preferred Vite port (default `5173`). If running Vite directly, `JOBHUNT_API_PORT` selects its API proxy target port, falling back to `PORT` and then `5178`.

## Native tools

`GET /api/agent/tools` returns the native catalogue and instructions. `POST /api/agent/call` accepts `{name, arguments, caller}` with `Authorization: Bearer <data/mcp-token>`. `GET /api/agent/config` returns the stdio configuration shown in **Conectar IA**, with the selected URL and token file path. For manual setup, `node server/mcp.js` uses `JOBHUNT_URL` (loopback HTTP only) or `http://127.0.0.1:<PORT>`, defaulting to port `5178`. `JOBHUNT_TOKEN` takes precedence over `JOBHUNT_TOKEN_FILE`. If neither is set, the bridge uses `mcp-token` in `JOBHUNT_DATA_DIR` or the default data folder. The bridge can expose its catalogue while the app is closed. Calls about applications and other app data require the running server.

The catalogue includes `read_offer_address`, `capture_offer_address`, `send_agenda_milestone`, `agenda_apply_change`, `export_job_calendar`, `compare_jobs`, `score_job_fit`, `get_job_fit`, `rank_jobs_by_fit`, `remember_answer`, `list_contexts`, `get_context`, `list_sources`, `list_source_files`, `read_source`, `search_context`, `list_jobs`, `capture_job`, `update_job_facts`, `get_application`, `save_application_draft`, `start_application`, `record_application_result` and `record_employer_response`. Their current schemas are available from the native catalogue. Saving a draft does not send an application; recording a submitted result requires observed confirmation.

`score_job_fit {jobId, analysis}` stores a requirement-by-requirement fit. Each criterion carries `requirement`, `importance` (`critical|high|meaningful|preferred|low_signal`), `evidence` (`stated|structural|inferred`), `jdSignal`, `match` (`strong|partial|missing|na`), `cvEvidence`, `gap`, `risk` and `mitigation`. The app computes the score as the weighted mean of the matches (strong 1, partial 0.5, missing 0, `na` excluded), so the model never supplies the number. Before scoring, a criterion with `evidence: "stated"` is changed to `structural` if `jdSignal` is omitted, empty or whitespace-only. The check only tests for text in that field. An `inferred` weight marked `critical` or `high` is reduced to `meaningful`. The stored `fit` holds the score, the decision band (80+ apply, 60-79 doubtful, below 60 skip), the criteria with their weight and value, the blocking gaps (missing or partial at critical/high), the plan derived from the score and the corrected weights. `score` and `scoreDetails` are kept in step for the existing views. `get_job_fit {jobId}` reads it back and `rank_jobs_by_fit {contextId?, limit?}` orders the offers that have one. `POST /api/jobs/:id/fit` runs the configured provider with the fit prompt and stores the result; `GET /api/jobs/:id/fit` and `POST /api/jobs/fit/rank` serve the two read tools. Nothing is sent and no application state changes.

`export_job_calendar {jobIds, kind}` (`kind: interview|review`) and `POST /api/jobs/calendar` share a read-only handler. Each distinct requested ID contributes its current `interviewAt` or `nextActionAt`; absent/invalid dates or missing jobs are returned in `skipped` with a reason. `events`, `generatedAt` and `ics` form one snapshot for preview/download. The UI submits only the IDs in its current Follow-up list. The API does not discover or add other candidates. Offset/Z values become UTC, no-zone times remain floating, and date-only values are all-day. UID is stable per job/type, with UTF-8 folding/escaping/CRLF per [RFC5545](https://www.rfc-editor.org/rfc/rfc5545.html). No duration, alarm, attendees, calendar invitation or remote synchronization is created; original fractional seconds remain in `original`, while ICS uses whole seconds. No job or setting is written.

The native tool router targets a 500,000-byte JSON limit and can report truncated results. Calendar export bypasses that limit so its snapshot and ICS stay complete; the exception applies only to its own result, and its internal marker is never included in UI, API or MCP responses. The separate `read_source` page limit is 20,000 characters, with a default of 12,000.

## Interview

- `GET /api/jobs/:id/interview/questions` (`interview_get`) returns the questions with their answers, the date, the people and the practice.
- `POST /api/jobs/:id/interview/questions` (`interview_prepare`) works them out from the offer and the profile, or edits the given `questions` (`{id?, question, answer?, remove?}`). `kind`: `offer`, `gap` (nothing in the profile supports it), `you`, `ask` (for the person to ask), `model`, `own`.
- `POST /api/jobs/:id/interview/practise` (`interview_practise`) sends the answered ones to the study app as cards whose source is the application, or makes it compare them again. `look: true` only reads the progress.

## Proposals and materials

- `/api/family/proposals` keeps what an agent changes in a `job` or a `context` until each change is kept or discarded (`docs/commons/proposals.md` of the Hub).
- `/api/family/things`, `/api/family/things/preview` and `/api/family/material` list, show and export applications, CVs, letters, templates and searches (`docs/commons/materials.md` of the Hub).

## Source reading and backup

`GET /api/contexts/:id/search?query=…` uses the same bounded search as `search_context`. `GET /api/contexts/:id/sources/:sourceId/files` lists readable files inside a linked folder. `GET /api/contexts/:id/sources/:sourceId/read` uses `read_source` with optional `file`, `offset` and `limit` query parameters. For a folder, `file` is the relative path. Offsets count UTF-16 code units. Use the returned `nextOffset` for the next fragment, or stop when it is `null`.

`GET /api/backup` returns the JSON backup, including provider settings and any credentials stored in them. `POST /api/restore` accepts that backup and replaces the current application list. `GET /api/export.csv` downloads the application list as CSV.

## Shared Faustus assistant

The compiled client mounts the common HoardLink relay and launcher:

| Route | Purpose |
| --- | --- |
| `GET /api/copilot/info` | Return the app and stable origin without contacting upstream services. The settings URL uses the last working endpoint or the configured default. |
| `GET /api/copilot/panel.js` | Serve the shared assistant component. |
| `GET /api/copilot/launcher.js` | Serve the common Faustus icon and launcher. |
| `POST /api/copilot/proxy` | Relay assistant requests and streaming responses. |

Faustus owns conversations, drafts and model turns. The backend keeps its credentials out of the browser. `JOBHUNTER_FAUSTUS_URL` takes precedence over `HOARD_FAUSTUS_URL`. With neither set, the relay tries `http://127.0.0.1:7000` and `http://127.0.0.1:7001`. `HOARD_FAUSTUS_TOKEN` supplies the relay credential when the upstream requires it. `HOARD_COPILOT=0` disables the relay and launcher. If Faustus is unavailable, the launcher reports it and the compiled interface remains usable.

`window.hoardCopilot.context()` reads the current native state. `project` identifies the active search; `active_objects` identifies real jobs, contexts and answers. The view includes selection, filters, open detail and pending editor fields. Creation forms and missing or `new` identifiers produce no corresponding object. Stored descriptions and notes use concise previews; pending context fields may also use display limits. Provider keys are represented as changed or cleared rather than copied into context.

`onTurnEnd()` and `hoard:copilot-turn-end` refresh mounted views without replacing the open forms. Job, notes, settings, personal-data and profile saves send changed fields. Context and application-draft saves read the current server value and overlay the edited fields; this client-side merge retains the small concurrency window documented in the approved review. This is not a server-side compare-and-swap operation.

See [README.es.md](../README.es.md) for the Spanish user workflow and [README.md](../README.md) for installation.

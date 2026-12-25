# IELTS Writing & Reading — mock test

Live: <https://ielts-writingmock.netlify.app/> (administrator console at `/admin`). Hosted on Netlify; Vercel
still works as a fallback.

A computer-delivered IELTS **Academic Writing** and **Academic Reading** test with an administrator console.
Each administrator signs up and runs an independent site: their own students, questions, batches and submissions
inbox, reached through their own student link. Candidates sign in with their own ID and password; their batch
determines whether they take a Writing test or a 3-passage / 40-question Reading test.

- **Writing** — candidates watch a one-minute introduction, get a server-issued deadline, and submit a PDF answer sheet that appears in the Submissions tab (and can optionally be emailed).
- **Reading (Academic)** — candidates see a computer-delivered IELTS split-pane interface (resizable divider, passage highlighting, text-size controls, Part 1–3 tabs, 1–40 question navigator, flagging, autosave). Answer keys stay strictly on the server; on submit every question is checked automatically, scored out of 40 with an estimated Academic band score, saved as a printable report, and sent to the administrator's Submissions tab (and optionally emailed).

- `/` — student test (add `?site=<slug>` for a non-default site)
- `/admin` — administrator console: sign in or create an account

Everything is stored server-side, so an admin change applies on the next sign-in — no redeploy.

## What the administrator controls

- **Batches** — each batch has a name, a test type (**Writing** or **Reading**), an opening time, a closing time, a duration and its assigned paper (Task 1 + Task 2 for Writing, or a 3-passage test for Reading). A student can only sign in while their batch window is open; the countdown is shown before it opens.
- **Question bank** —
  - **Writing:** any number of saved Task 1 questions (with an optional chart image) and Task 2 questions. Chart images are regenerated from `tools/make-charts.py`.
  - **Reading (Academic):** ships with two built-in Cambridge-style Academic Reading practice tests (original passages, 3 passages / 40 questions each, covering True/False/Not Given, Yes/No/Not Given, Multiple Choice single & multi-select, Matching Headings / Information / Features / Sentence Endings, and Note / Summary / Table Completion). Administrators can edit, duplicate, export, or import additional tests as `.json` (including their own personal Cambridge tests) right in the **Questions → Reading** tab.
- **Students** — ID, name, candidate number, batch and password. Passwords are hashed on the server and cannot be read back; an admin can set a new one at any time.
- **Submissions** — filterable inbox (**All / Writing / Reading**). Writing entries open the answer-sheet PDF; Reading entries show the auto-checked raw score, estimated Academic band, per-passage breakdown, an interactive Q1–40 results dialog (with *Incorrect only* filter), and a printable report link.
- **Evaluation email (optional)** — evaluator address plus the site's own EmailJS service, template and keys.
- **Your site** — test title, site name, student link, and an optional toggle to show or hide the auto-checked Reading score to candidates immediately after submission (hidden by default so results go exclusively to the administrator).

## Architecture

Static HTML/CSS/JS plus one serverless function that serves every API route. No framework, no build step, no
runtime dependencies. The same code runs on Netlify (primary) and Vercel.

| Path | Purpose |
| --- | --- |
| `GET /api/config?site=` | title, enabled test types and whether any batch window is open for that site |
| `POST /api/login` | site + student ID + password → session, sanitized batch paper (no Reading answer keys), or window times |
| `POST /api/session` | re-checks a saved session on page load against the batch window |
| `POST /api/start` | called after the intro / instructions; issues the real deadline (capped by the batch close time) |
| `POST /api/submit` | validates the session; stores Writing PDF or auto-grades Reading answers & stores report; updates inbox; optionally emails evaluator |
| `GET /api/file?id=` | returns a stored Writing answer-sheet PDF |
| `GET /api/report?id=` | returns a stored auto-checked Reading report (printable HTML, or JSON with `&format=json`) |
| `POST /api/admin/signup` | creates a site and its first administrator → token |
| `POST /api/admin/login` | email + password → token |
| `POST /api/admin/logout` | invalidates the token |
| `POST /api/admin/config` | full settings for the console (bearer token in the body) |
| `POST /api/admin/save` | saves settings (bearer token in the body) |

- **Tenants:** every site stores its own settings under `config:<slug>`, and its students, question bank (Writing + Reading), batches and inbox live inside that record. Admin accounts are `admin:<email>`; tokens are `adminsession:<token>` and last seven days. The original single-site settings under `config` are mirrored for backwards compatibility with the older Vercel deployment.
- **Storage:** Upstash Redis via its REST API, so the store is independent of the host. In local development it falls back to `.data/kv/`, `.data/config.json`, `.data/sheets/`, `.data/reports/` and in-memory sessions.
- **Writing PDF:** built in the candidate's browser with jsPDF and posted as base64.
- **Reading auto-grading:** performed strictly on the server against a session-scoped snapshot of the test's answer key (`api/_reading.js`), so answer keys are never sent to candidates and mid-exam bank edits do not affect in-progress tests. Reports are stored for 30 days.
- **Email:** optional, sent from the server only, with the site's own EmailJS keys. EmailJS attachments are a paid feature, so the server keeps the PDF / report for 30 days and passes `{{pdf_url}}` / `{{report_url}}` instead.

## Reading JSON format

Custom Reading tests imported via **Admin → Questions → Reading** use:

- `title`, `source` (optional), `passages` (array of 3 passages for Academic)
- Each passage: `part` (`1`–`3`), `label` (`"Passage 1"`), `title`, `subtitle` (optional), `paragraphs` (`[{ label: "A", text: "..." }]`), `groups`
- Supported group `type` values: `tfng`, `ynng`, `mcq`, `mcq_multi`, `matching`, `gap_fill` (inline `{{num}}` placeholders in `blocks[].lines` or `blocks[].table`), and `short_answer`.
- Answer keys (`answer`) accept a string or an array of accepted alternatives (case-insensitive, trimmed). Multi-select (`mcq_multi`) accepts an array of letters regardless of order and deduplicates picks.

## Deploy to Netlify

`netlify.toml` already sets the publish directory (`.`) and the functions directory (`netlify/functions`); the
single function in there routes every `/api/*` call to the handlers in `api/`.

1. Push this repo, then **Add new site → Import an existing project** in Netlify and pick the GitHub repo.
2. Leave the build command empty. Publish directory and functions directory come from `netlify.toml`.
3. **Site configuration → Environment variables**: add `KV_REST_API_URL` and `KV_REST_API_TOKEN` with the values
   from the existing Upstash database (Vercel → Storage → your store, or the Upstash console). The names
   `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` also work.
4. Optional: `EMAILJS_PRIVATE_KEY`, `EMAILJS_PUBLIC_KEY`, `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`.
   These only feed the original site; every other site stores its own EmailJS settings in the console.
5. Deploy, then either sign in with the existing site's evaluator email and old admin password (it is adopted as
   the first admin account) or use **New here? Create an account**. Netlify rewrites `/admin` to `admin.html`.

Existing data is migrated automatically: settings saved under the old single `config` key become the `default`
site, existing batches default to `writing`, and the built-in Academic Reading tests are seeded automatically
if a site does not have any yet.

### Vercel (still supported)

`api/` keeps the Vercel handler signature, so the old project keeps working: import the repo, connect
**Upstash for Redis**, deploy. Both hosts can point at the same Redis database.

## EmailJS setup

Submissions always appear in the console. To also email them, each administrator uses their own EmailJS account:

1. Create an account, add an email service and a template.
2. Account → Security: enable **hybrid API access**. Copy the **public key** and **private key** into the site's
   Evaluation email settings.
3. Template: **To email** = `{{to_email}}`, **Subject** = `IELTS submission — {{candidate_name}}`.
4. Paste this body (HTML view) and link the PDF/report with `{{pdf_url}}`:

```html
<p><strong>{{test_title}}</strong></p>
<p>Candidate: {{candidate_name}} ({{candidate_number}})<br>
Batch: {{batch_name}} · Submitted: {{submitted_at}}</p>
<p><a href="{{pdf_url}}"><strong>Open the script / auto-checked report</strong></a></p>
<h3>Task 1 / Summary — {{task1_words}}</h3>
<p><em>{{task1_prompt}}</em></p>
<pre style="white-space:pre-wrap;font-family:inherit">{{task1_answer}}</pre>
<h3>Task 2 — {{task2_words}}</h3>
<p><em>{{task2_prompt}}</em></p>
<pre style="white-space:pre-wrap;font-family:inherit">{{task2_answer}}</pre>
```

Writing variables: `to_email`, `evaluator_name`, `test_type`, `candidate_name`, `candidate_number`, `batch_name`,
`test_title`, `submitted_at`, `task1_prompt`, `task1_answer`, `task1_words`, `task2_prompt`, `task2_answer`,
`task2_words`, `pdf_name`, `pdf_url`.

Reading variables: `test_type`, `reading_score`, `reading_total`, `reading_band`, `reading_breakdown`,
`report_url` (also mapped into `pdf_url` and `task1_*` so existing templates keep working without edits).

## The intro video (Writing)

`assets/intro.mp4` is a ~59 second spoken introduction shown after sign-in for Writing batches (Reading batches
show a dedicated instructions card instead). It is generated from `tools/make-intro.py`:

```sh
pip install --user edge-tts      # once
python3 tools/make-intro.py      # rewrites assets/intro.mp4
```

## Local development

```sh
npm run dev          # http://localhost:3000, admin at /admin
```

No install needed. Copy `.env.example` to `.env.local` for the EmailJS key. Local settings go to `.data/`
(git-ignored); sessions live in memory.

## Behaviour details

- The deadline comes from the server and is capped by the batch closing time. The intro video / Reading instructions do not consume test time; the clock starts when the test begins.
- Reloading, closing the tab or sleeping the laptop does not stop the clock; at zero the test submits itself.
- Answers (plus Reading flags, highlights, font size and split-pane position) are saved automatically in the browser, so a refresh resumes the same test.
- Submitting twice is blocked server-side; a session lasts 24 hours and accepts a submission up to 10 minutes after the deadline.
- A student who signs in again before submitting starts a fresh session.

## Limits

- The student password is a gate, not real security. Admin passwords use scrypt and tokens are random and server-side, but this is still a practice-test tool, not a high-stakes exam platform.
- Each site's settings are isolated; server-level EmailJS keys exist only for the original `default` site.
- The answer-sheet PDF / Reading report link is the only credential for that file: anyone with the link (or forwarded email) can open it.
- EmailJS free-plan limits apply. Very large custom reading banks could increase Redis value sizes; the built-in tests are compact (~30 KB each).

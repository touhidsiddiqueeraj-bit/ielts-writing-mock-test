# IELTS Writing & Reading — mock test

Live: <https://ielts-writingmock.netlify.app/> (administrator console at `/admin`). Hosted on Netlify; Vercel
still works as a fallback.

A computer-delivered IELTS **Academic Writing** and **Academic Reading** mock test platform with a multi-tenant
administrator console. Each administrator signs up and runs an independent site with their own students,
questions, batches and submissions inbox, reached through their own student link. Candidates sign in with their
own ID and password; their assigned batch determines whether they take a Writing test or a 3-passage /
40-question Academic Reading test.

- `/` — student test (add `?site=<slug>` for a non-default site)
- `/admin` — administrator console: sign in or create an account
- **Writing** — candidates watch a one-minute introduction, get a server-issued deadline, and submit a PDF answer sheet (with an examiner marking page) that appears in the Submissions tab and can optionally be emailed.
- **Reading (Academic)** — candidates take the test in a computer-delivered IELTS split-pane interface (resizable divider, passage highlighting, text-size controls, Part 1–3 tabs, 1–40 question navigator, flagging, autosave). Answer keys stay strictly on the server; on submit every question is checked automatically, scored out of 40 with an estimated Academic band score, saved as a printable report, and sent to the administrator's Submissions tab (and optionally emailed).

Everything is stored server-side, so an admin change applies on the next sign-in — no redeploy.

## Quick start: enable a Reading test

The student login page shows **Writing test** until at least one batch is configured as **Reading**.

1. Sign in at `/admin` and open **Questions → Reading** to confirm the built-in Academic Reading tests (if your site already existed before an update, click **Load new built-in tests** and then **Save settings**). You can also import your own `.json` test.
2. Open **Batches & portal**, add a new batch (or switch an existing batch's **Test type** dropdown to **Reading**), choose the Reading test paper, and set the duration (default `60` minutes) and optional open/close times.
3. Open **Students**, assign one or more students to that Reading batch, and click **Save settings**.
4. When those students sign in at `/` (or `/?site=<slug>`), they see the Academic Reading instructions screen and test automatically.

## What the administrator controls

- **Batches & portal** — responsive batch cards with name, test type (**Writing** or **Reading**), duration, opening time, closing time and assigned paper (Task 1 + Task 2 for Writing, or one Reading test for Reading). Students can only sign in while their batch window is open; a countdown is shown before it opens.
- **Question bank** —
  - **Writing:** any number of saved Task 1 questions (with an optional chart image) and Task 2 questions. Chart images can be regenerated from `tools/make-charts.py`.
  - **Reading (Academic):** ships with **6 built-in tests** (3 passages / 40 questions each) — **4 tests built from real, human-written Public Domain / CC BY 2.0 articles** (each audited by an independent Cambridge-style judge agent and blind-verified 40/40 by a student agent) plus 2 original Cambridge-style tests:
    - *Academic Reading — Real Texts 1* (`real-academic-1`): *Melting Glacier Exposes Ichthyosaur Fossils* (Kathryn Hansen, NASA Earth Observatory, U.S. Public Domain), *What Are the Steps of an Archeological Project?* (U.S. National Park Service, U.S. Public Domain), *Painted Glaciers* (NASA Earth Observatory, U.S. Public Domain)
    - *Academic Reading — Real Texts 2* (`real-academic-2`): *Today’s Glacial Retreat Is a Recent Phenomenon* (Karin Kirk, NASA Earth Observatory, U.S. Public Domain), *The Human Fingerprint on Earth’s Water Cycle* (Lindsey Doermann, NASA Earth Observatory, U.S. Public Domain), *Tailored, Targeted AI Apps Pave Way for Smart Farming* (Gareth Willmer, SciDev.Net, CC BY 2.0)
    - *Academic Reading — Real Texts 3* (`real-academic-3`): *Roiling Poás Volcano* (Lindsey Doermann, NASA Earth Observatory, U.S. Public Domain), *Humans and Climate Destroy a Reef Ecosystem* (NASA Earth Observatory, U.S. Public Domain), *Ocean Science for Sustainable Development* (Sarah Grimes, SciDev.Net, CC BY 2.0)
    - *Academic Reading — Real Texts 4* (`real-academic-4`): *The Development of the Electric Telegraph* (U.S. National Park Service, U.S. Public Domain), *Bright Lights, Big City* (John Weier, NASA Earth Observatory, U.S. Public Domain), *Beating the Heat in the World’s Big Cities* (Michon Scott, NASA Earth Observatory, U.S. Public Domain)
    - *Academic Reading — Practice Test 1* (`cam-academic-1`): Stepwells, Urban Rewilding, Digital Preservation (original passages)
    - *Academic Reading — Practice Test 2* (`cam-academic-2`): John Harrison & Longitude, Sleep & Memory, Mapping the Deep Ocean Floor (original passages)
    - Admins can edit JSON, duplicate, export, remove, load any newly added built-in tests (**Load new built-in tests**), or import additional tests from a `.json` file (up to 25 Reading tests per site, 1–5 passages per test, question numbers `1–100`).
- **Students** — ID, name, candidate number, batch and password. Passwords are hashed on the server and cannot be read back; an admin can set a new one at any time.
- **Submissions** — filterable inbox (**All / Writing / Reading**).
  - **Writing:** opens the stored answer-sheet PDF.
  - **Reading:** shows the auto-checked raw score, estimated Academic band, per-passage breakdown, an interactive Q1–40 **View results** dialog (with an **Incorrect only** filter and server-only **Evidence** quotes when provided), and a **Printable** report link.
- **Settings** — test title, site name, student link, admin password rotation, optional **Show auto-checked Reading score & band to candidates immediately after submission** toggle (off by default so results go exclusively to the administrator), and optional EmailJS delivery settings.

## Architecture

Static HTML/CSS/JS plus one serverless function that serves every API route. No framework, no build step, no
runtime dependencies. The same code runs on Netlify (primary) and Vercel.

| Path | Purpose |
| --- | --- |
| `GET /api/config?site=` | title, enabled test types (`hasWriting`, `hasReading`) and whether any batch window is open |
| `POST /api/login` | site + student ID + password → session, sanitized batch paper (no Reading answer keys), or window times |
| `POST /api/session` | re-checks a saved session on page load against the batch window |
| `POST /api/start` | called after the intro video / Reading instructions; issues the real deadline (capped by the batch close time) |
| `POST /api/submit` | validates the session; stores Writing PDF or auto-grades Reading answers & stores report; updates inbox; optionally emails evaluator |
| `GET /api/file?id=` | returns a stored Writing answer-sheet PDF |
| `GET /api/report?id=` | returns a stored auto-checked Reading report (printable HTML, or `{ report }` JSON with `&format=json`) |
| `POST /api/admin/signup` | creates a site and its first administrator → token |
| `POST /api/admin/login` | email + password → token |
| `POST /api/admin/logout` | invalidates the token |
| `POST /api/admin/config` | full settings for the console (bearer token in the body) |
| `POST /api/admin/save` | validates and saves settings (bearer token in the body) |

- **Tenants:** every site stores its own settings under `config:<slug>`, and its students, question bank (Writing + Reading), batches and inbox live inside that record. Admin accounts are `admin:<email>`; tokens are `adminsession:<token>` and last seven days. The original single-site settings under `config` are mirrored for backwards compatibility with the older Vercel deployment.
- **Storage:** Upstash Redis via its REST API, so the store is independent of the host. In local development it falls back to `.data/kv/`, `.data/config.json`, `.data/sheets/`, `.data/reports/` and in-memory sessions.
- **Writing PDF:** built in the candidate's browser with jsPDF and posted as base64. Includes candidate details, both prompts (with Task 1 chart as JPEG) and answers with word counts, plus an examiner assessment page with criteria tables (TA/TR, CC, LR, GRA, bands 4–9), task and overall band boxes, a three-column evaluation box (strengths, areas to improve, next steps), signature and date.
- **Reading auto-grading:** performed strictly on the server (`api/_reading.js`) against a snapshot of the test's answer key saved in the server-side session at login time, so answer keys are never sent to candidates and mid-exam bank edits do not affect in-progress tests. Reports are stored for 30 days.
- **Email:** optional, sent from the server only, with the site's own EmailJS keys. EmailJS attachments are a paid feature, so the server keeps the PDF / report for 30 days and passes `{{pdf_url}}` / `{{report_url}}` instead.

### Auto-grading rules & band conversion

- `tfng` / `ynng`: case-insensitive; accepts `T`/`F`/`NG`, `Y`/`N`/`NG`, `NOT-GIVEN`, `NOTGIVEN`, and trailing punctuation.
- `mcq` / `matching`: case-insensitive, trimmed match (handles `iii` or `III`, `a` or `A`).
- `mcq_multi`: order-independent; duplicate selections count only once (e.g., if the key is `["B", "D"]`, selecting `D, B` earns 2 marks and selecting `B, B` earns 1 mark).
- `gap_fill` / `short_answer`: case-insensitive, normalizes smart quotes and whitespace, strips edge punctuation; `answer` may be a string or an array of accepted variants (e.g., `["two thousand", "2000", "2,000"]`).

Estimated **Academic Reading band score** (`rawToAcademicBand` in `api/_reading.js`, scaled to 40 if a custom test has a different question count):

| Raw score (/40) | Band | Raw score (/40) | Band |
| --- | --- | --- | --- |
| 39–40 | 9.0 | 15–18 | 5.0 |
| 37–38 | 8.5 | 13–14 | 4.5 |
| 35–36 | 8.0 | 10–12 | 4.0 |
| 33–34 | 7.5 | 8–9 | 3.5 |
| 30–32 | 7.0 | 6–7 | 3.0 |
| 27–29 | 6.5 | 4–5 | 2.5 |
| 23–26 | 6.0 | 3 | 2.0 |
| 19–22 | 5.5 | 2 / 1 / 0 | 1.5 / 1.0 / 0.0 |

## Reading JSON format

Custom Reading tests imported via **Admin → Questions → Reading** (paste in editor or upload `.json`) follow this structure. Supported group `type` values: `tfng`, `ynng`, `mcq`, `mcq_multi`, `matching`, `gap_fill`, and `short_answer`.

```json
{
  "id": "custom-reading-1",
  "title": "Academic Reading — Custom Test",
  "source": "Personal Practice Set",
  "passages": [
    {
      "part": 1,
      "label": "Passage 1",
      "title": "Passage Title",
      "subtitle": "Optional subtitle",
      "paragraphs": [
        { "label": "A", "text": "Paragraph A text..." },
        { "label": "B", "text": "Paragraph B text..." }
      ],
      "groups": [
        {
          "id": "p1-g1",
          "type": "tfng",
          "range": "1–2",
          "title": "Questions 1–2",
          "instructions": "Choose TRUE, FALSE or NOT GIVEN.",
          "items": [
            { "num": 1, "text": "Statement one.", "answer": "TRUE" },
            { "num": 2, "text": "Statement two.", "answer": "NOT GIVEN" }
          ]
        },
        {
          "id": "p1-g2",
          "type": "gap_fill",
          "range": "3–4",
          "title": "Questions 3–4",
          "instructions": "Write ONE WORD ONLY from the passage.",
          "blocks": [
            { "heading": "Summary", "lines": ["First blank: {{3}}. Second: {{4}}."] }
          ],
          "items": [
            { "num": 3, "answer": "example" },
            { "num": 4, "answer": ["colour", "color"] }
          ]
        }
      ]
    }
  ]
}
```

- For `gap_fill` tables, replace `lines` with `"table": { "headers": ["Col 1", "Col 2"], "rows": [["Row 1", "{{5}}"]] }`.
- For `mcq_multi`, set `"numbers": [20, 21]`, `"pick": 2`, `"prompt": "..."`, `"options": [...]`, and `"answer": ["B", "D"]` (no `items` array needed).
- For `matching`, provide group-level `"optionsLabel"` and `"options": [{ "value": "A", "text": "..." }]`, plus `"items": [{ "num": 14, "text": "...", "answer": "C" }]`.
- Optional passage `"attribution": { "author", "source", "date", "url", "license" }` renders a clickable source footer below the passage (only `http://`/`https://` URLs are allowed).
- Optional item- or group-level `"evidence": "Exact passage quote..."` is stripped by `sanitizeReadingPaper` before student papers are returned and shown exclusively in the admin **View results** dialog and printable report.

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

The script requires `ffmpeg`, Pillow and a network connection for the voice. Edit the `SLIDES` list to change the
wording; each slide carries its own narration and timing follows the audio.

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
- EmailJS free-plan limits apply. Very large custom reading banks could increase Redis value sizes; each built-in test is ~20–58 KB (~260 KB total for all 6).


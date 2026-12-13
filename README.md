# IELTS Writing — mock test

Live: <https://ielts-writingmock.netlify.app/> (administrator console at `/admin`). Hosted on Netlify; Vercel
still works as a fallback.

A computer-delivered IELTS writing test with an administrator console. Candidates sign in with their own ID and
password, watch a one-minute introduction, then get a server-issued deadline for their batch. On submit the answers
become a PDF answer sheet, are stored for 30 days and a private link is emailed to the evaluator.

- `/` — student test
- `/admin` — administrator console

Everything is stored server-side, so an admin change applies on the next sign-in — no redeploy.

## What the administrator controls

- **Batches** — each batch has a name, an opening time, a closing time, a duration and its own Task 1 / Task 2
  questions. A student can only sign in while their batch window is open; the countdown is shown before it opens.
- **Question bank** — any number of saved Task 1 questions (with an optional chart image) and Task 2 questions.
  It ships with real Cambridge prompts: coffee and tea habits (15/1), UK telephone calls (9/2), further education
  (official sample) and Fairtrade sales (10/2), plus five classic Task 2 essays. Chart images are regenerated from
  `tools/make-charts.py`.
- **Students** — ID, name, candidate number, batch and password. Passwords are hashed on the server and cannot be
  read back; an admin can set a new one at any time.
- **Evaluation email** — evaluator address, EmailJS service / template IDs and the private key.
- **Test title** and the admin password.

## Architecture

Static HTML/CSS/JS plus one serverless function that serves every API route. No framework, no build step, no
runtime dependencies. The same code runs on Netlify (primary) and Vercel.

| Path | Purpose |
| --- | --- |
| `GET /api/config` | title and whether any batch window is open |
| `POST /api/login` | student ID + password → session, batch paper, or the window times |
| `POST /api/session` | re-checks a saved session on page load against the batch window |
| `POST /api/start` | called after the intro video; issues the real deadline (capped by the batch close time) |
| `POST /api/submit` | validates the session, stores the PDF, emails the evaluator a link |
| `GET /api/file?id=` | returns a stored answer-sheet PDF |
| `POST /api/admin/config` | full settings for the console (admin password) |
| `POST /api/admin/save` | saves settings (admin password) |

- **Storage:** Upstash Redis via its REST API, so the store is independent of the host. In local development it
  falls back to `.data/config.json`, `.data/sheets/` and in-memory sessions.
- **PDF:** built in the candidate's browser with jsPDF and posted as base64.
- **Email:** sent from the server only. EmailJS attachments are a paid feature, so the server keeps the PDF for
  30 days and passes `{{pdf_url}}` instead.

## Deploy to Netlify

`netlify.toml` already sets the publish directory (`.`) and the functions directory (`netlify/functions`); the
single function in there routes every `/api/*` call to the handlers in `api/`.

1. Push this repo, then **Add new site → Import an existing project** in Netlify and pick the GitHub repo.
2. Leave the build command empty. Publish directory and functions directory come from `netlify.toml`.
3. **Site configuration → Environment variables**: add `KV_REST_API_URL` and `KV_REST_API_TOKEN` with the values
   from the existing Upstash database (Vercel → Storage → your store, or the Upstash console). The names
   `UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN` also work.
4. Optional: `EMAILJS_PRIVATE_KEY`, `EMAILJS_PUBLIC_KEY`, `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`,
   `ADMIN_PASSWORD`. Everything except the private/public key can also live in the admin console, and the saved
   settings are in Redis — so a new host keeps your batches, questions, students and email settings.
5. Deploy, open `/admin`, sign in and check the evaluator address. Netlify rewrites `/admin` to `admin.html`.

### Vercel (still supported)

`api/` keeps the Vercel handler signature, so the old project keeps working: import the repo, connect
**Upstash for Redis**, deploy. Both hosts can point at the same Redis database.

## EmailJS setup

1. Create an account, add an email service and a template.
2. Account → Security: enable **hybrid API access**. Copy the **private key** into the admin console.
3. Template: **To email** = `{{to_email}}`, **Subject** = `IELTS Writing submission — {{candidate_name}}`.
4. Paste this body (HTML view) and link the PDF with `{{pdf_url}}`:

```html
<p><strong>{{test_title}}</strong></p>
<p>Candidate: {{candidate_name}} ({{candidate_number}})<br>
Batch: {{batch_name}} · Submitted: {{submitted_at}}</p>
<p><a href="{{pdf_url}}"><strong>Open the writing script (PDF)</strong></a></p>
<h3>Task 1 — {{task1_words}} words</h3>
<p><em>{{task1_prompt}}</em></p>
<pre style="white-space:pre-wrap;font-family:inherit">{{task1_answer}}</pre>
<h3>Task 2 — {{task2_words}} words</h3>
<p><em>{{task2_prompt}}</em></p>
<pre style="white-space:pre-wrap;font-family:inherit">{{task2_answer}}</pre>
```

Variables: `to_email`, `evaluator_name`, `candidate_name`, `candidate_number`, `batch_name`, `test_title`,
`submitted_at`, `task1_prompt`, `task1_answer`, `task1_words`, `task2_prompt`, `task2_answer`, `task2_words`,
`pdf_name`, `pdf_url`.

The PDF contains the candidate details, both questions and answers with word counts, and an examiner assessment
page: per task, a criteria table (TA/TR, CC, LR, GRA) with bands 4–9 to circle and a comment box, task and overall
band boxes, and a three-column evaluation box (strengths, areas to improve, next steps) with signature and date.

## The intro video

`assets/intro.mp4` is a ~59 second spoken introduction shown after sign-in. It is generated from
`tools/make-intro.py`:

```sh
pip install --user edge-tts      # once
python3 tools/make-intro.py      # rewrites assets/intro.mp4
```

The script needs `ffmpeg`, Pillow and a network connection for the voice. Edit the `SLIDES` list to change the
wording; each slide carries its own narration and the timing follows the audio.

## Local development

```sh
npm run dev          # http://localhost:3000, admin at /admin
```

No install needed. Copy `.env.example` to `.env.local` for the EmailJS key. Local settings go to `.data/`
(git-ignored); sessions live in memory.

## Behaviour details

- The deadline comes from the server and is capped by the batch closing time. The intro video does not consume test
  time; the clock starts when the video ends or is skipped.
- Reloading, closing the tab or sleeping the laptop does not stop the clock; at zero the test submits itself.
- Answers are saved on every keystroke in the browser, so a refresh resumes the same test.
- Submitting twice is blocked server-side; a session lasts 24 hours and accepts a submission up to 10 minutes after
  the deadline.
- A student who signs in again before submitting starts a fresh session.

## Limits

- The password is a gate, not real security. Fine for practice tests, not for high-stakes exams.
- One Redis store holds one set of settings — this is a single-centre mock test, not a multi-tenant product.
- The answer-sheet link is the only credential for that PDF: anyone the email is forwarded to can open it.
- EmailJS free-plan limits apply. A very large PDF could exceed the Redis value limit; the email still carries both
  answers in the body.

# IELTS Writing — mock test (Vercel)

A computer-delivered IELTS writing test with an admin console. Candidates get a server-issued 60-minute
deadline, a live word counter, autosave and a review screen; on submit the answers are turned into a PDF answer
sheet and emailed to the evaluator. Settings are stored server-side, so a change made by the administrator applies
to every candidate on the next login — no redeploy.

- `/` — student test
- `/admin` — administrator console

Default passwords: student `ielts2026`, admin `admin123`. Change both from the admin console.

## Architecture

Static HTML/CSS/JS plus four Vercel Node functions. No framework, no build step, no dependencies.

| Path | Purpose |
| --- | --- |
| `GET /api/config` | public paper, title, duration, whether a password / email is set |
| `POST /api/login` | checks the student password, creates a session with the server deadline |
| `POST /api/submit` | validates the session, stores the PDF, emails the evaluator a link via EmailJS |
| `GET /api/file?id=` | returns a stored answer-sheet PDF |
| `POST /api/admin/config` | returns the full settings for the admin console (admin password) |
| `POST /api/admin/save` | saves settings (admin password) |

- **Storage:** Upstash Redis (Vercel Marketplace) through its REST API; in local development it falls back to
  `.data/config.json` and in-memory sessions.
- **PDF:** built in the candidate's browser with jsPDF, uploaded as base64 on submit.
- **Email:** sent from the server only. The EmailJS private key never reaches the browser, so the browser cannot
  send mail on its own.
- **Answer sheet link:** the submitted PDF is kept in Redis (or `.data/sheets/` in dev) for 30 days and served at
  `/api/file?id=<random 128-bit id>`. The link is the only credential, so treat the email as confidential.

## Deploy to Vercel

1. Push this repo, then **Add New → Project** in Vercel and import it. Framework preset: **Other**, no build
   command, root directory `/`.
2. **Storage → Create Database → Upstash for Redis** (free plan) and connect it to the project. Vercel injects
   `KV_REST_API_URL` and `KV_REST_API_TOKEN`; the app picks them up on redeploy.
3. **Settings → Environment Variables**: add
   `EMAILJS_PRIVATE_KEY` = the private key from EmailJS → Account → API keys. Alternatively, paste the key
   into the admin console (*Evaluation email → EmailJS private key*) — it is stored server-side and never
   exposed to candidates.
   Optional: `EMAILJS_PUBLIC_KEY` (the public key is already the built-in default),
   `EMAILJS_SERVICE_ID`, `EMAILJS_TEMPLATE_ID`, `STUDENT_PASSWORD`, `ADMIN_PASSWORD`.
4. Deploy, open `https://<project>.vercel.app/admin`, sign in with `admin123`, set the student password and the
   evaluator address, then save.
5. Open `/` and take the test once with the student password to confirm the email arrives.

Without a Redis store the student flow still works with the built-in paper, but saving settings from the admin
console fails with a clear message. Connecting a store or changing environment variables only takes effect on a
new deployment — push any commit (or hit Redeploy in Vercel) to rebuild.

## EmailJS setup

1. Create an account at <https://www.emailjs.com>, add an email service and a template.
2. Account → Security: enable **hybrid API access** (this is what lets the server send with the private key).
   Copy the **private key** from Account → API keys into the admin console (or `EMAILJS_PRIVATE_KEY`).
3. Template: **To email** = `{{to_email}}`, **Subject** = `IELTS Writing submission — {{candidate_name}}`,
   body = whatever you like using the variables below.
4. Attachments are a paid EmailJS feature, so the PDF is not attached. The server stores each answer sheet for 30
   days and passes a private link as `{{pdf_url}}`; add `<a href="{{pdf_url}}">Open the writing script (PDF)</a>`
   to the body. Anyone with the link can open the PDF.
5. Paste the **template ID** into the admin console. The service ID defaults to `ielts`; change it there or with
   `EMAILJS_SERVICE_ID` if yours differs.

Template variables: `to_email`, `evaluator_name`, `candidate_name`, `candidate_number`, `test_title`,
`submitted_at`, `task1_prompt`, `task1_answer`, `task1_words`, `task2_prompt`, `task2_answer`, `task2_words`,
`pdf_name`, `pdf_url`.

The PDF contains the candidate details, both questions and answers with word counts, and an examiner assessment
sheet: Task Achievement / Task Response, Coherence and Cohesion, Lexical Resource, Grammatical Range and Accuracy,
band boxes, overall comments and signature — ready to mark and return.

## Local development

```sh
npm run dev          # http://localhost:3000, admin at /admin
```

No install needed. Copy `.env.example` to `.env.local` and put the EmailJS private key there. Local settings are
written to `.data/config.json` (git-ignored); sessions live in memory.

## Behaviour details

- The deadline comes from the server. Reloading, closing the tab or sleeping the laptop does not stop the clock;
  when it reaches zero the test submits itself.
- Answers are saved on every keystroke in the candidate's browser, so a refresh resumes the same test.
- Submitting twice is blocked server-side; a session stays valid for 24 hours and accepts a submission up to
  10 minutes after the deadline as a grace period.
- The admin can change the paper, the image, the password and the evaluator while someone is mid-test; the
  candidate keeps the paper they started with.

## Limits

- The password is a gate, not real security: it is checked server-side against a SHA-256 hash, but anyone with the
  paper can still hand their login to someone else. Fine for practice tests, not for high-stakes exams.
- One Redis store holds a single test paper — this is a single-class mock test, not a multi-tenant product.
- EmailJS free-plan limits and attachment support apply; if the attachment variable is missing, the evaluator still
  receives both answers in the email body.

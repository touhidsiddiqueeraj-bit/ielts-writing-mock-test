# IELTS Writing — mock test (static site)

A computer-delivered IELTS writing test for one or more candidates, running entirely on GitHub Pages.
No server, no database, no build step.

- **Student page** — `index.html`: password entry, 60-minute countdown, Task 1 / Task 2 panes, live word count,
  autosave, review screen, PDF + email on submit.
- **Admin page** — `admin.html`: set the student password, edit both questions, upload the Task 1 chart,
  set the evaluator's email, configure EmailJS, and export a test pack.

Default passwords: student `ielts2026`, admin `admin123`. Change both after the first sign-in.

## How it works

- The paper is read from `data/test.json` (published pack), then overridden by settings saved in the admin's
  browser (`localStorage`).
- The student's session (name, deadline, answers) is saved in their browser, so a refresh or an accidental tab
  close does not lose the test. The deadline is absolute — closing the tab does not stop the clock.
- On submit (or when the clock reaches zero) the page builds a PDF answer sheet with the IELTS assessment grid,
  downloads it, and posts it to EmailJS, which emails it to the evaluator. If email is not configured or fails,
  the candidate gets a download link plus a pre-filled mail draft.
- Everything is client-side, so the password is a gate, not real security — anyone who reads the repo can see
  the question text and the hashed password. Keep this for practice tests, not high-stakes exams.

## Admin workflow

1. Open `admin.html`, sign in with the admin password.
2. Set the test title, questions, Task 1 image, student password and evaluator email.
3. **Save settings** — applies to this browser immediately, so you can test as a student on the same machine.
4. **Download test pack** — saves `test.json`.
5. Put that file at `data/test.json` in the repo and push. Every candidate, on any device, then gets those
   questions, that password and that evaluator address. Without the pack the built-in sample questions are used.

To reset a browser to the published pack: **Reset to published pack**. To move settings between machines,
**Import test pack**.

## EmailJS setup (free tier)

1. Create an account at <https://www.emailjs.com>, add an email service and a template.
2. Template settings: **To email** = `{{to_email}}`, **Subject** = `IELTS Writing submission — {{candidate_name}}`,
   **Body** = anything you like using the variables below.
3. Add an attachment variable named `pdf_base64` to attach the PDF (EmailJS attachment feature).
4. Copy the public key, service ID and template ID into the admin page's *Evaluation email* section.

Template variables: `to_email`, `evaluator_name`, `candidate_name`, `candidate_number`, `test_title`,
`submitted_at`, `task1_prompt`, `task1_answer`, `task1_words`, `task2_prompt`, `task2_answer`, `task2_words`,
`pdf_name`, `pdf_base64`.

The PDF includes candidate details, both questions and answers with word counts, and an examiner assessment
sheet (TR/TA, CC, LR, GRA per task, bands, comments), so marking needs nothing more than the file.

## Run locally

```sh
python3 -m http.server 8000
# http://localhost:8000
```

`http://localhost` is a secure context, so password hashing works. Opening `index.html` straight from disk also
works in Chrome, but a local server is closer to the real deployment.

## Deploy (already the target)

The site is plain static files; GitHub Pages serves it from the repository root. Push to `main` and enable
Pages → *Deploy from a branch* → `main` / `/ (root)`. No build, no `.nojekyll` needed.

## Files

```
index.html          student test
admin.html          admin console
assets/config.js    built-in default paper and password hashes
assets/exam.js      timer, editor, word count, PDF, email
assets/admin.js     settings, test pack import/export
assets/style.css    interface
data/test.json      published test pack (created by the admin export)
```

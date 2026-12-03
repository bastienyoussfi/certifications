# Developing Let’s Get Certified

## Public preparation guides

The [preparation directory](https://letsgetcertified.com/guides) brings together exam study plans, worked questions and comparisons. A course can publish a study plan and a practice walkthrough by adding a `preparation.json` file beside its manifest. The [DP-900 editorial file](../courses/microsoft-azure-data-fundamentals/preparation.json) shows the format. Each stage and example refers to an existing lesson ID. Write fresh scenarios for these public pages so learners can still take the timed mocks unseen. The catalog checks references and answer choices when it loads. Courses without this optional file keep their existing routes.

A [comparison](../guides/comparisons.json) names two courses and a practical decision for each. The app publishes it when both guides are available. The directory, article pages, structured data, internal links, sitemap and `llms.txt` use the same catalog.

### Publish a lesson or exam revision

A lesson with an exercise under a heading with `id="local-lab"` or `id="python-lab"` appears in the lab directory. Its title, introduction and subject headings are available in course search. Keep an existing fragment stable when editing the exercise.

For a substantive lesson edit, record the date in the module’s optional `modified` field. An exam brief can record a `revision` with its publication date in `modified`, the provider’s `effective` date, a short `summary`, and the ID of the supporting fact in `sourceFact`. The app uses that evidence for the visible change note, article metadata and sitemap modification date. A routine source check belongs in `reviewed`. The [CCAR-P brief](../courses/anthropic-claude-certified-architect-professional/preparation.json) shows a change with a future effective date.

## Run locally

Use Node.js 24 or later. The app uses Node’s HTTP, crypto, and SQLite libraries. Playwright runs the browser tests. Wrangler runs the Cloudflare version locally and publishes it.

```sh
npm start
```

Open [the local app](http://127.0.0.1:3000). Use `npm run dev` for server-code changes and `npm test` for the automated learner journeys. Restart the server after editing a course package.

## Host on Cloudflare

Let’s Get Certified runs as a Worker named `strata`. Its `StrataStorage` Durable Object owns one SQLite database for accounts, sessions, completions, and attempts. The Worker builds the validated course catalog into its server bundle. Cloudflare serves the styles, client script, artwork, and lesson screenshots as static assets. A separate D1 database stores daily anonymous learner counts. [Measurement rules and reporting queries](learning-metrics.md)

### Test the Cloudflare build locally

Use Node.js 24 or later. Run these commands in the project directory.

```sh
npm ci
npm run test:cloudflare
npx wrangler d1 migrations apply LEARNING_METRICS --local
npm run dev:cloudflare
```

Open [the local Worker](http://127.0.0.1:8787). Wrangler keeps development records under `.wrangler/state/` between runs. The integration test uses a separate temporary database and exercises HTTPS cookies, account registration and login, quiz scoring, exam autosave, and recovery after a runtime restart.

### Deploy

Publish from the same directory.

```sh
npx wrangler login
npx wrangler d1 migrations apply LEARNING_METRICS --remote
npm run deploy:cloudflare
```

Deploy from the Cloudflare account that owns the domain. Wrangler connects the app to [letsgetcertified.com](https://letsgetcertified.com) and its `www` alias. The alias redirects to the apex domain. The original Workers address continues to serve existing study sessions and points search engines to the new domain. Both addresses use the same learner database.

The first deployment starts with an empty learner database. Existing Node and Wrangler development records stay on this computer. For updates, rerun `npm run deploy:cloudflare` in the same Cloudflare account. Keep the Worker name, Durable Object class, and instance name stable so the new version uses the same learner records. To check a release bundle locally, run `npm run deploy:cloudflare -- --dry-run`.

## Accounts and storage

A visitor can read, complete lessons, and take assessments as a guest. Registering keeps that work. Signing in merges work from the current guest session into the existing account. The dashboard lists module completion, active assessments, scores, and history. Results show a per-objective breakdown and the reasoning behind each answer.

The standalone Node server stores accounts, hashed passwords, sessions, completions, and assessment attempts in `data/strata.sqlite`. A session lasts 30 days. Registered accounts retain their records after sign-out or session expiry. Anonymous records are cleaned up after their guest session expires. Each attempt stores the question set and option order it started with, so later editorial changes preserve historical scores. Exam deadlines and grades are enforced on the server.

| Setting | Purpose |
| --- | --- |
| `HOST`, `PORT` | Defaults to `127.0.0.1` and `3000`. |
| `DATABASE_PATH` | Sets the SQLite file location. Mount a persistent writable volume when hosting. |
| `PUBLIC_ORIGIN` | Set to the public HTTPS origin behind the reverse proxy. Used for canonical URLs, the sitemap, form-origin validation, and secure cookies. |
| `TRUSTED_PROXY_IP` | Optional exact IP of the immediate reverse proxy. When set, have that proxy overwrite `X-Real-IP` with the client address for sign-in rate limiting. |

For self-hosting the Node version, run one service with a persistent SQLite volume and an HTTPS reverse proxy for a shared installation. Use a SQLite-aware backup process or stop the service before copying the database. Account sign-in currently uses an email address and password. Email delivery, address verification, and password recovery are outside this pilot.

## Add a course

Each directory directly under `courses/` is a course package. Use the [Databricks manifest](../courses/databricks-data-engineer-associate/course.json) as a populated example.

```text
courses/<course-id>/
  course.json
  modules/<module-id>.html
  modules/<module-id>.json
  exams/<exam-id>.json
```

1. Define the certification title, provider, course type (`type`, for example `Certification prep` or `Skills course`), level, version, review date (`YYYY-MM-DD`), objective names, and source links in `course.json`. For a certification, start with the provider’s exam objectives and link the original guide and practice materials. Set `logo` to a supported provider or technology mark and set `official: true` on the source to feature on the course page. Set an optional positive integer `catalogOrder` to append courses in an explicit sequence after the default entries. Older manifests default to `Certification prep`. Filter options come directly from the installed packages. A skills course can omit mocks.
2. For certification courses, review the complete transcript of an exam-specific YouTube course or series against the current official objectives. Record the edition, source, transcript method and timestamped coverage in the orientation module. When a recording uses an older blueprint, identify the differences and link a current recording for the missing material. Write original explanations and practice scenarios.
   Set `transcriptReview.recording` to the course recording in `sources`, `transcriptReview.anchor` to the orientation map’s heading ID, and `transcriptReview.edition` to the learner-facing edition note. The Resources tab uses these fields to link the official guide and recording map.
3. List the modules in reading order. Each module has `id`, `title`, `group`, `domain`, and `description`. An optional `videoUrl` can point to the relevant timestamp. Write the lesson as a trusted editorial HTML fragment beginning beneath its title and introduction. Shared layouts supply the heading, navigation, completion control, and quiz entry. Existing screenshots live under `screenshots/` and are served at `/screenshots/<filename>.png`.
4. Give each module a JSON question bank. For each mock, add an entry with `id`, `title`, `description`, and `minutes`, plus its own held-out question bank. Each question has a stem `q`, choices `o`, a zero-based correct answer `a`, and an explanation `e`. An exam question must specify `domain`. Module questions inherit their module’s domain by default. For a multiple-response item, use an array of distinct correct option indices for `a`. Learners select the indicated number and receive credit for an exact match. An optional `scenario` names the case heading. An exam item with `unscored: true` is included in timing, navigation, and answer review and excluded from the score and domain breakdown. The AWS and Claude packages also record exam task IDs on questions and use matching anchors in lessons so coverage can be verified.
5. Run `npm test` and restart. Course discovery generates the catalogue entry, lesson pages, assessments, progress views, canonical links, structured data, and sitemap. With one course the home page opens that course. With multiple courses it opens the library.

```json
{
  "q": "Which layer preserves incoming records for replay?",
  "o": ["Bronze", "Silver", "Gold"],
  "a": 0,
  "e": "Bronze retains the incoming records. Silver cleans them and gold serves business aggregates.",
  "domain": "ingestion"
}
```

Keep published course and module IDs stable. They anchor links and learner records. The loader checks IDs, references, answer indices, option uniqueness, repeated stems, and required files at startup. The original standalone guide and transcript remain available as editorial inputs. The running app reads its curriculum from the course packages.

## Verification

The test suite uses temporary SQLite databases and isolated sessions to exercise the HTTP handlers. It covers course discovery, public indexing, lesson completion, sign-up, sign-in from another session, guest progress transfer, persistence after a restart, scoring, timeouts, and access to private attempts. It also loads a second course from a temporary content package.

Run the browser regressions in Chromium with the commands below. Each test starts Let’s Get Certified on a free local port with an in-memory database. The suite checks first-tap exam navigation, 320px layouts in both themes, desktop question placement, and button contrast during theme changes.

```sh
npm ci
npx playwright install chromium
npm run test:browser
```

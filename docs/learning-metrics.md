# Learning funnel measurement

The production Worker writes to the dedicated Cloudflare D1 database `letsgetcertified-learning-metrics` through the `LEARNING_METRICS` binding. The Node application collects events only when a `recordMetric` callback is supplied. Removing the D1 binding from a deployment disables collection.

The `daily_learning_counts` table has one row per UTC day, event, public landing path, public destination path and educator referral label. Each accepted event increments the matching counter atomically. Both paths must belong to the published catalog. Browser event requests omit cookies and the HTTP referrer. D1 stores no individual event records, account IDs, attempt IDs, IP addresses, answers, query parameters or external URLs. [Counter schema](../cloudflare/migrations/learning-metrics/0001_daily_counts.sql)

## Counting rules

A qualifying entrance starts when someone opens a supported public study page in a new tab journey, arrives from outside the site, or loads a page after 30 minutes of inactivity. The browser keeps the landing path and previously counted interactions in session storage for the tab. A visible landing page records an entrance. Disabled JavaScript, unavailable session storage, Do Not Track and Global Privacy Control exclude that journey. Link-click and page-open counts are browser observations and can be lost when a browser blocks a request.

| Event | When it counts | Destination |
| --- | --- | --- |
| `entrance` | The first visible landing in a tab journey. Refreshing during the journey retains its original source. | Landing path |
| `sample_click` | A click on a native link to a worked-question guide. Repeat clicks to the same guide count once per tab journey. | Worked-question guide |
| `qualified_lesson_open` | A lesson stays visible for ten continuous seconds. Each lesson counts once per tab journey. | Lesson |
| `mock_start` | The server commits a new mock attempt with an attributed landing path. Duplicate submissions and resuming an existing paper reuse its attempt. Deliberately starting a new retake counts again. | Course exam page |
| `first_lesson_complete` | A learner with an attributed landing path completes their first lesson in that course. The check and completion write share a transaction. The learner can start with any lesson. Repeat submissions, further lessons in that course and transferred completion records do not trigger another event. | First completed lesson |

Use the first 28 complete days after activation and an equivalent measured comparison period. For each landing path, use its `entrance` count as the denominator. A ratio such as mock starts divided by entrances describes **starts per entrance**. A learner can start multiple papers and open several lessons. Journeys and events are anonymous, so these ratios cannot determine a unique-person conversion rate. For the DP-900 lab, a qualified lesson open measures time on the relational-design lesson.

## Private aggregate query

Run the following SQL in the D1 console for `letsgetcertified-learning-metrics` or with `npx wrangler d1 execute LEARNING_METRICS --remote --command "<SQL>"`. The query sums counts over the last 28 complete UTC days. Keep account access and exports private. [D1 query documentation](https://developers.cloudflare.com/d1/wrangler-commands/#d1-execute)

```sql
SELECT landing_path, event, destination_path, SUM(event_count) AS events
FROM daily_learning_counts
WHERE day_utc >= date('now', '-28 days') AND day_utc < date('now')
GROUP BY landing_path, event, destination_path
ORDER BY landing_path, event, events DESC;
```

For current-day counts use `day_utc = date('now')`. To inspect one pilot, filter `landing_path` to its exact public path before grouping. Collection starts when the production binding and browser script are active.

## Educator referrals

For the DP-900 outreach pilot, group qualified lesson opens by `referral`. The browser maps the two exact HTTPS origins `microsoftlearning.github.io` and `swcarpentry.github.io` to `microsoftlearning_pages` and `software_carpentry_pages`. All other or withheld referrers receive `unattributed`. These labels identify an originating website when the browser supplies it. They cannot distinguish particular repositories, instructors or pages on that website. The labels also travel with attributed mock starts and first completions in the same tab journey.

Use the verified site's Bing Webmaster Tools Backlinks report to check whether either specific resource lists the lab. Keep confirmed referring-page URLs and observation dates in the private campaign report. Backlink discovery and learner activity are separate measurements. [MicrosoftLearning DP-900 lab list](https://microsoftlearning.github.io/DP-900T00A-Azure-Data-Fundamentals/) · [Software Carpentry SQL lessons](https://swcarpentry.github.io/sql-novice-survey/)

```sql
SELECT referral, SUM(event_count) AS qualified_lesson_opens
FROM daily_learning_counts
WHERE day_utc >= date('now', '-28 days') AND day_utc < date('now')
  AND event = 'qualified_lesson_open'
  AND destination_path = '/courses/microsoft-azure-data-fundamentals/modules/relational-design'
GROUP BY referral
ORDER BY qualified_lesson_opens DESC;
```

## Lab discovery and lesson-title pilot

The pilot keeps the existing lesson URLs. Compare the first 28 complete UTC days after release with the previous 28 complete days and record the actual days each page was published and measured. For a December 3 release the first full window runs December 4–31 inclusive. The new lab directory and Network+ comparison start with their release date. PL-300 is also newly published, so its early impressions can reflect initial indexing.

| Course | Updated lessons | Same-course comparison lessons with unchanged titles |
| --- | --- | --- |
| PL-300 | `connect-to-source`, `shape-tables`, `test-viewer-access` | `publish-and-refresh`, `profile-and-repair`, `navigation-and-accessibility` |
| DP-900 | `relational-design`, `streaming-data` | `azure-relational-services`, `analytical-pipelines` |

For each lesson, divide qualified opens with that lesson as both landing and destination by entrances to the lesson. For `/labs`, divide all qualified lesson opens attributed to that landing path by its entrances. One visit can reach several lessons. A zero denominator has no rate. The DP-900 relational-design lesson joined the intervention on December 3, ending its period as an unchanged control for the earlier editorial pilot.

Record non-branded web impressions and clicks by page in Search Console, and cited lesson URLs and citation counts in Bing AI Performance. Keep Google’s generative AI impressions in their own column. Record withheld rows and report lag explicitly. A change in one of these measures alone cannot establish that the lesson rewrite caused it.

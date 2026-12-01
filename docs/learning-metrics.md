# Learning funnel measurement

The standard Cloudflare release configuration binds `LEARNING_METRICS` to the `learning_funnel` Analytics Engine dataset. A deployment needs an account with Workers Analytics Engine available. Cloudflare creates the dataset on the first write. The Free plan includes Analytics Engine. To opt out of collection in a deployment, remove the `analytics_engine_datasets` binding in that deployment’s Wrangler configuration. The Node application collects events only when a `recordMetric` callback is supplied. [Cloudflare setup](https://developers.cloudflare.com/analytics/analytics-engine/get-started/) · [Plans and pricing](https://developers.cloudflare.com/analytics/analytics-engine/pricing/)

The dataset contains the event name (`blob1`), public landing path (`blob2`), public destination path (`blob3`) and a coarse educator referral label (`blob4`). Both paths must belong to the published catalog. The first 96 ASCII bytes of the landing path are the sampling index. The complete paths remain available for grouping. Browser event requests omit cookies and the HTTP referrer. The event data excludes query strings, fragments, external URLs, IP addresses, account identifiers, assessment attempt IDs and answers. [Analytics Engine limits](https://developers.cloudflare.com/analytics/analytics-engine/limits/)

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

Run this query against the account’s Workers Analytics Engine SQL API using an account analytics read token. Keep the token and any private exports in the owner’s reporting environment. The sampling weight reconstructs event counts when the dataset is sampled. [SQL API](https://developers.cloudflare.com/analytics/analytics-engine/sql-api/)

```sql
SELECT
  blob2 AS landing_page,
  blob1 AS event,
  blob3 AS destination,
  SUM(_sample_interval) AS estimated_events
FROM learning_funnel
WHERE timestamp >= NOW() - INTERVAL '28' DAY
GROUP BY landing_page, event, destination
ORDER BY landing_page, event, estimated_events DESC
```

For a pilot landing page, filter `blob2` to its exact public path before grouping. To measure openings of the DP-900 lab from all landing pages, filter `blob1` to `qualified_lesson_open` and `blob3` to `/courses/microsoft-azure-data-fundamentals/modules/relational-design`. Data collection begins when the binding and script are active.

## Educator referrals

For the DP-900 outreach pilot, group qualified lesson opens by `blob4`. The browser maps the two exact HTTPS origins `microsoftlearning.github.io` and `swcarpentry.github.io` to `microsoftlearning_pages` and `software_carpentry_pages`. All other or withheld referrers receive `unattributed`. These labels identify an originating website when the browser supplies it. They cannot distinguish particular repositories, instructors or pages on that website. The labels also travel with attributed mock starts and first completions in the same tab journey.

Use the verified site's Bing Webmaster Tools Backlinks report to check whether either specific resource lists the lab. Keep confirmed referring-page URLs and observation dates in the private campaign report. Backlink discovery and learner activity are separate measurements. [MicrosoftLearning DP-900 lab list](https://microsoftlearning.github.io/DP-900T00A-Azure-Data-Fundamentals/) · [Software Carpentry SQL lessons](https://swcarpentry.github.io/sql-novice-survey/)

```sql
SELECT blob4 AS educator_source, SUM(_sample_interval) AS qualified_lesson_opens
FROM learning_funnel
WHERE timestamp >= NOW() - INTERVAL '28' DAY
  AND blob1 = 'qualified_lesson_open'
  AND blob3 = '/courses/microsoft-azure-data-fundamentals/modules/relational-design'
GROUP BY educator_source
ORDER BY qualified_lesson_opens DESC
```

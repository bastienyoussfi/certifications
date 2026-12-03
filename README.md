<p align="center"><img src="public/mark.svg" width="56" height="56" alt=""></p>
<h1 align="center">Let’s Get Certified</h1>
<p align="center">Free, independent certification prep with worked examples, hands-on labs and timed mock exams.</p>

<p align="center">
  <a href="https://letsgetcertified.com/courses"><img alt="Study app status" src="https://img.shields.io/website?url=https%3A%2F%2Fletsgetcertified.com%2Fcourses&amp;label=study%20app&amp;up_message=online&amp;color=635bdb"></a>
  <a href="https://github.com/bastienyoussfi/certifications/actions/workflows/checks.yml"><img alt="Study app checks on main" src="https://github.com/bastienyoussfi/certifications/actions/workflows/checks.yml/badge.svg?branch=main"></a>
  <a href="https://nodejs.org/"><img alt="Requires Node.js 24 or later" src="https://img.shields.io/badge/Node.js-24%2B-417e38?logo=nodedotjs&amp;logoColor=white"></a>
  <a href="https://github.com/bastienyoussfi/certifications/commits/main/"><img alt="Latest commit" src="https://img.shields.io/github/last-commit/bastienyoussfi/certifications?color=635bdb"></a>
</p>

<p align="center"><a href="https://letsgetcertified.com/courses"><strong>Browse courses</strong></a> · <a href="https://letsgetcertified.com/labs">Try a lab</a> · <a href="https://letsgetcertified.com/guides">Compare certifications</a> · <a href="https://letsgetcertified.com/exams">Take a mock exam</a></p>

<a href="https://letsgetcertified.com/courses/microsoft-power-bi-data-analyst-associate">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="docs/assets/course-preview-dark.png">
    <img src="docs/assets/course-preview-light.png" alt="The Power BI Data Analyst Associate course with links to its lessons, timed mock exams and official Microsoft study guide." width="1180">
  </picture>
</a>

## Find a place to start

| If you want to… | Try this |
| --- | --- |
| Understand why a SQL join doubled a sales total | [Run the five-row SQLite lab](https://letsgetcertified.com/courses/microsoft-azure-data-fundamentals/modules/relational-design#local-lab). Predict the total, run the query, then fix the grain. |
| Choose your first networking certification | [Compare Network+ and CCNA](https://letsgetcertified.com/guides/compare/network-plus-vs-ccna). Design two subnets and diagnose a missing VLAN before picking a path. |
| Choose a Power BI connection | [Compare Import and DirectQuery](https://letsgetcertified.com/courses/microsoft-power-bi-data-analyst-associate/modules/connect-to-source) for an inventory dashboard and a month-end report. |
| Practise under exam conditions | [Choose a timed paper](https://letsgetcertified.com/exams). Start as a guest and review the reasoning and your score by objective afterwards. |

Each certification links to its provider’s exam objectives. Course maps connect recording timestamps to original exercises and practice questions. You can study as a guest and create an account later to keep your progress across devices. [Certification sources](docs/certification-source-index.md) · [Course coverage notes](docs/course-coverage.md) · [Editorial policy](https://letsgetcertified.com/editorial)

## Run locally

With Node.js 24 or later and Git installed, run the following commands.

```sh
git clone https://github.com/bastienyoussfi/certifications.git
cd certifications
npm ci
npm start
```

Open [localhost on port 3000](http://127.0.0.1:3000). The app renders HTML on the server and saves local progress in SQLite. Run `npm test` to check the catalog and learner journeys.

## Contribute

Found a changed exam objective or an ambiguous question? Include the lesson URL, the relevant passage and a provider source in a [correction issue](https://github.com/bastienyoussfi/certifications/issues/new). To add a course, run browser tests or deploy your own instance, see the [development guide](docs/development.md).

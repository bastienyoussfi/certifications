import { examBriefPath } from './guides.js';
import { brand, crumbs, editorialPath, esc, layout, publisher } from './ui.js';

const project = 'https://github.com/bastienyoussfi/certifications';
const correctionUrl = project + '/issues/new';

export function editorialPage(ctx, catalog) {
  const title = 'Editorial policy and corrections';
  const description = 'How Let’s Get Certified builds its independent study materials, checks exam editions and accepts corrections.';
  const breadcrumbs = [['Course library', '/courses'], [title]];
  const professional = catalog.get('anthropic-claude-certified-architect-professional');
  const editionLink = professional?.preparation?.examBrief
    ? ' The <a href="' + esc(examBriefPath(professional)) + '">CCAR-P edition guide</a> links to both provider editions.'
    : '';
  return layout(ctx, {
    title, description, breadcrumbs, publicPage: true,
    schema: {
      '@context': 'https://schema.org', '@type': 'AboutPage', name: title,
      url: ctx.origin + editorialPath, mainEntity: publisher(ctx.origin),
    },
    content: `<div class="inner directory">${crumbs(breadcrumbs)}
      <article class="reader" id="publisher"><h1>${title}</h1>
      <p class="lead">${brand} is an independent study project. Its course material, question banks and revision history are maintained in the <a href="${project}">public project repository</a>.</p>
      <div class="prose"><h2 id="sources">How to check a study guide</h2>
      <p>Each certification course links to its provider’s exam objectives and identifies the edition it covers. Exam-facts guides cite the provider beside facts such as price, testing time and question count. Check your appointment date, language and market when you compare editions or book an exam.</p>
      <p>Open a course’s Resources tab to find its full recording or series and follow the transcript map to a lesson timestamp. The <a href="${project}/blob/main/docs/certification-source-index.md">certification source index</a> lists the official guides, recording editions and transcript review methods across the catalog.</p>
      <h2 id="questions">How the practice material is checked</h2>
      <p>The project publishes worked cases with explanations and separate timed practice papers. Automated checks validate answer choices, correct-answer indices and links between lessons and objectives. The course sources and revision history let readers check the evidence behind a decision.</p>
      <h2 id="editions">How edition changes are recorded</h2>
      <p>On December 1, 2026, the project published a <a href="${project}/commit/d4dc234">dated exam-format comparison</a> distinguishing the November Claude Architect Professional guide’s 63 questions from the 70 questions in the guide effective December 7. Both specify 120 minutes.${editionLink}</p>
      <h2 id="corrections">Request a correction</h2>
      <p><a href="${correctionUrl}">Open a correction in the project’s GitHub issue tracker</a>. Include the page or section link, the statement or question, and the provider source or steps that demonstrate the discrepancy. Issues are public. Keep personal details and private exam material out of your report. You can follow the discussion and any linked revision in the <a href="${project}/issues">issue tracker</a>.</p>
      </div></article></div>`,
  });
}

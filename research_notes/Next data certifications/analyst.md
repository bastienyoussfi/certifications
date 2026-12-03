# Power BI analyst and catalog fit

## Which role does each credential add?

### Takeaway

PL-300 is the strongest option for a new business-analyst audience. DP-600 is the closest continuation of DP-700 for engineers who serve semantic models. MLA-C02 adds the biggest change in technical role, moving from data pipelines and introductory AI into production ML. These are editorial judgments based on the objectives and current library. [Catalog](https://letsgetcertified.com/courses) · [PL-300](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/pl-300) · [DP-600](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/dp-600) · [MLA-C02](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.html)

### Cited findings

- The library includes Azure Data Fundamentals, Fabric Data Engineer Associate, AWS Data Engineer Associate, Databricks Data Engineer Associate, AWS AI Practitioner, a SQL workshop and two Claude architecture courses. [Catalog](https://letsgetcertified.com/courses)
- The April 20, 2026 English PL-300 outline calls for Power Query and DAX, interactive reporting for business stakeholders, self-service analytics and governance. Its 11 skill groups contain 78 listed bullets. The October 19, 2026 DP-600 outline emphasizes analytics lifecycle, data preparation and enterprise semantic models. AWS’s current MLA-C02 covers traditional and foundation models, deployment and operational monitoring on AWS. [PL-300](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/pl-300) · [DP-600](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/dp-600) · [MLA-C02](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.html)

### Inferences

- A PL-300 practice project should start with an analyst’s question, carry a messy dataset through Power Query and DAX, and end with an accessible report, publication and role testing. DP-600 could pick up that same model downstream for source control, deployment, XMLA and performance. An MLA-C02 project belongs on the AWS data/AI pathway and should follow a deployed model through monitoring. [PL-300](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/pl-300) · [DP-600](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/dp-600) · [MLA-C02](https://docs.aws.amazon.com/aws-certification/latest/machine-learning-engineer-associate-02/machine-learning-engineer-associate-02.html)

### Gaps

- Relative learner demand and search volume were outside this evidence check.

## Which recordings have usable English transcripts?

### Takeaway

The four Microsoft Learn Exam Readiness Zone episodes each provide a publicly downloadable, complete en-US WebVTT file. These are publisher-served captions. The identification of human versus machine authorship is unavailable. Cert Espresso supplies a longer, current worked-example course and 15 public lesson summaries. [Microsoft series](https://learn.microsoft.com/en-us/shows/exam-readiness-zone/preparing-for-pl-300-prepare-the-data) · [Cert Espresso series](https://certespresso.com/pl-300/)

### Cited findings

- All four Microsoft tracks were downloaded and parsed. They respectively contain 197, 141, 244 and 179 cues, 761 total. The recordings last 10:46, 7:43, 13:42 and 9:46 (41:57 combined). Speech starts near 00:05 in each. Final captions end at 10:35.840, 07:32.850, 13:32.620 and 09:35.910, roughly ten seconds before each file ends. Microsoft’s player metadata dates all four to December 13, 2024. [Prepare captions](https://videoencodingpublic-hgeaeyeba8gycee3.b01.azurefd.net/public-3a7bceac-80d6-4542-a33a-bb215420c74e/caption-en-us.vtt) · [Model captions](https://videoencodingpublic-hgeaeyeba8gycee3.b01.azurefd.net/public-e92bcbf2-c7fb-485d-ae5f-de18c3150abb/caption-en-us.vtt) · [Visualize captions](https://videoencodingpublic-hgeaeyeba8gycee3.b01.azurefd.net/public-d494b8df-f450-4ffe-8647-a2f5bbffec0d/caption-en-us.vtt) · [Manage captions](https://videoencodingpublic-hgeaeyeba8gycee3.b01.azurefd.net/public-d11ad03e-0add-4620-88bb-879d52115719/caption-en-us.vtt) · [Player metadata](https://learn.microsoft.com/api/video/public/v1/entries/3a7bceac-80d6-4542-a33a-bb215420c74e)
- Three verified examples are the creation of a DAX calculation group and items at 04:02 in episode 2, visual calculations scoped to the visual at 02:52 in episode 3, and when a local data source requires a gateway at 04:47 in episode 4. [Model example](https://learn.microsoft.com/en-us/shows/exam-readiness-zone/preparing-for-pl-300-model-the-data#time=04m02s) · [Visual example](https://learn.microsoft.com/en-us/shows/exam-readiness-zone/preparing-for-pl-300-visualize-and-analyze-the-data#time=02m52s) · [Gateway example](https://learn.microsoft.com/en-us/shows/exam-readiness-zone/preparing-for-pl-300-manage-and-secure-power-bi#time=04m47s)
- The Cert Espresso compilation is 2:00:08, published October 16, 2026. Its public chapter list identifies 15 lessons and 51 practice questions across four review blocks. Normal player metadata advertised en-US and automatically generated English. Retrieving the actual published caption payload returned HTTP 429 on December 1, so that track was not available to inspect. The original English audio was retrieved. A separate local Whisper tiny.en transcription covered the full recording in contiguous ten-minute blocks. After excluding a punctuation-only outro segment it contains 1,660 speech segments from 00:00:00 to 01:59:51.34. All 15 lessons, four review blocks and the opening have speech, with at most 12 seconds between successive segment starts. [Source video](https://www.youtube.com/watch?v=et7yc_LEooc) · [Publisher course](https://certespresso.com/pl-300/)

- Verified in the local Cert Espresso transcript: the Azure SQL example requires current data without copying it, making DirectQuery suitable, at 04:43. At 53:16 the narrator separates a slow DAX query from time spent drawing the visual in Performance Analyzer. At 1:12:40 the analyst reviews a Copilot draft and distinguishes a DAX calculation scoped to one visual from a reusable model calculation. The security review at 1:57:25 selects role testing to see the filtered report. [Storage decision](https://www.youtube.com/watch?v=et7yc_LEooc&t=283s) · [Performance diagnosis](https://www.youtube.com/watch?v=et7yc_LEooc&t=3196s) · [Visual calculation](https://www.youtube.com/watch?v=et7yc_LEooc&t=4360s) · [Role testing](https://www.youtube.com/watch?v=et7yc_LEooc&t=7045s)

### Inferences

- Use Microsoft’s captioned series as a source of verifiable concise explanations and the October course to check newer decisions through the Contoso Coffee teaching scenario. The chapter entries and publisher-authored lesson descriptions can orient a source review. [Microsoft series](https://learn.microsoft.com/en-us/shows/exam-readiness-zone/preparing-for-pl-300-prepare-the-data) · [October course](https://www.youtube.com/watch?v=et7yc_LEooc)

### Gaps

- A complete caption file enables transcript review. It does not independently verify every visual demonstration or establish reuse rights for a publisher’s dialogue, illustrations or question bank.

## How well do the sources cover the current outline?

### Takeaway

The four official episodes touch all 11 groups. Their age creates material gaps. The newer Cert Espresso chapters and full local speech transcript align to all 11 at the topic level. Hands-on data, reports, governance exercises and fresh assessment items are still needed to demonstrate proficiency. [Official blueprint](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/pl-300) · [Publisher’s course](https://certespresso.com/pl-300/)

### Cited findings

| Domain and official weight | Groups checked and bullet counts | Relevant Cert Espresso lessons |
| --- | --- | --- |
| Data preparation, 25–30% | Connections 4, profile/clean 3, transform/load 10 | [Connections](https://certespresso.com/pl-300/lesson/1/), [profiling](https://certespresso.com/pl-300/lesson/2/), [transforms](https://certespresso.com/pl-300/lesson/3/), [table shaping](https://certespresso.com/pl-300/lesson/4/) |
| Modeling, 25–30% | Model design 5, DAX calculations 8, performance 3 | [Relationships](https://certespresso.com/pl-300/lesson/5/), [measures](https://certespresso.com/pl-300/lesson/6/), [time intelligence](https://certespresso.com/pl-300/lesson/7/), [performance](https://certespresso.com/pl-300/lesson/8/) |
| Visualization and analysis, 25–30% | Report creation 11, usability/storytelling 13, trends 6 | [Report design](https://certespresso.com/pl-300/lesson/9/), [Copilot and visual calculations](https://certespresso.com/pl-300/lesson/10/), [navigation](https://certespresso.com/pl-300/lesson/11/), [accessibility and mobile](https://certespresso.com/pl-300/lesson/12/), [trends](https://certespresso.com/pl-300/lesson/13/) |
| Management and security, 15–20% | Workspace/asset management 9, securing/governing items 6 | [Distribution and refresh](https://certespresso.com/pl-300/lesson/14/), [item access, RLS and labels](https://certespresso.com/pl-300/lesson/15/) |

- The April outline names Direct Lake storage decisions, DAX query view for performance, automatic page refresh and several Copilot tasks. Those names do not appear in the four normalized official English tracks. Cert Espresso addresses Direct Lake, performance, Copilot and page refresh explicitly in its published lesson summaries. [Guide](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/pl-300) · [Storage modes](https://certespresso.com/pl-300/lesson/1/) · [Performance](https://certespresso.com/pl-300/lesson/8/) · [Copilot](https://certespresso.com/pl-300/lesson/10/) · [Refresh](https://certespresso.com/pl-300/lesson/12/)

- A check of all 15 Cert Espresso lesson pages found no direct PBIX, PBIP, CSV or ZIP download link. Microsoft Learning publishes downloadable lab files and exercises for DAX filter context, visual calculations, report accessibility and data security. [Cert Espresso lesson index](https://certespresso.com/pl-300/) · [Microsoft lab exercises](https://microsoftlearning.github.io/PL-300-Microsoft-Power-BI-Data-Analyst/) · [Microsoft lab files](https://github.com/MicrosoftLearning/PL-300-Microsoft-Power-BI-Data-Analyst)

### Inferences

- Write original cases for a per-visual running calculation versus a reusable DAX measure, a storage-mode decision from refresh constraints, and testing RLS under workspace roles. Verify each currently listed skill against an exercise and separate scored items before describing a course as exam-complete. [PL-300 blueprint](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/pl-300)

### Gaps

- Reach across all 11 groups is established here. An individual demonstration, graded measure and held-out mock item for each of the 78 bullets have not been independently established from either video series.

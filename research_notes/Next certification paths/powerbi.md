# Power BI Data Analyst Associate

## Which edition belongs in the catalog?

### Takeaway

PL-300 is an active Microsoft associate certification. The current English guide specifies skills effective April 20, 2026. Microsoft’s credential page offers scheduling and 100 minutes of assessment time. [Current study guide](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/pl-300#skills-measured-as-of-april-20-2026) · [Credential and exam scheduling](https://learn.microsoft.com/en-us/credentials/certifications/data-analyst-associate/)

### Cited Findings

- Counting the English guide’s skill headings and bullets gives 11 functional groups and 78 bullets. Data preparation, data modeling, and visualization/analysis each carry 25–30%. Managing and securing Power BI carries 15–20%. [Microsoft weighting and objectives](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/pl-300#skills-at-a-glance)
- The analyst connects stakeholder questions to self-service reporting, collaborating with the engineers who build the data. The site already teaches Fabric analytics engineering, including shared semantic models. [Microsoft role description](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/pl-300#audience-profile) · [Live DP-600 course](https://letsgetcertified.com/courses/microsoft-fabric-analytics-engineer-associate)

### Inferences

- Publish PL-300 to add a report-author path into existing DP-600. A shared retail model can support two different learning goals: PL-300 readers build a report and make it accessible, while DP-600 readers manage the upstream model, security and refresh.

### Gaps

- The current credential page confirms scheduling. Appointment availability in a particular testing center was outside this review. [Microsoft credential](https://learn.microsoft.com/en-us/credentials/certifications/data-analyst-associate/)

## What evidence supports the full YouTube transcript?

### Takeaway

Cert Espresso’s complete English recording was published October 16, 2026. Its 15 lessons and 51 domain-review questions all appear within the same two-hour video. The description identifies the April edition and discloses synthetic narration. [Full YouTube course](https://www.youtube.com/watch?v=et7yc_LEooc) · [Publisher’s course and lesson index](https://certespresso.com/pl-300/)

### Cited Findings

- Runtime is 2:00:08 in YouTube player metadata (2:00:07.741 measured in the original English soundtrack). The player advertises an English automatic track and a separate English (United States) track. Both direct caption requests returned HTTP 429 on December 2. Transcript verification used local Whisper tiny.en, on the full English audio with consecutive ten-minute chunks and the final remainder. [Course recording](https://www.youtube.com/watch?v=et7yc_LEooc)
- 1,714 time-aligned segments were returned across 13 consecutive chunks. The first spoken segment starts at 0:00 and the final one begins at 1:59:51. The latter covers the closing of the fourth review and the full recording includes the 51 domain questions. [Opening](https://www.youtube.com/watch?v=et7yc_LEooc&t=0s) · [1:59:51](https://www.youtube.com/watch?v=et7yc_LEooc&t=7191s)
- Microsoft also publishes an instructor-led PL-300 YouTube playlist. It provides optional demonstrations to pair with the primary recording. [Microsoft course-video catalog](https://learn.microsoft.com/en-us/training/course-videos-on-shows) · [Microsoft Learn playlist](https://www.youtube.com/playlist?list=PLahhVEj9XNTdg4FnhAo_OQ-bSDd86VBcH)

### Inferences

- The recording is a good sourcing anchor because it calls out the edition, follows all four domains in sequence and uses a worked retail example across lessons. [Full course](https://www.youtube.com/watch?v=et7yc_LEooc)

### Gaps

- Local speech recognition occasionally mishears product and function names such as Direct Lake or USERELATIONSHIP. Use Microsoft’s spelling and the creator’s written lesson notes when authoring code or naming features. [Current Microsoft guide](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/pl-300) · [Modeling lesson](https://certespresso.com/pl-300/lesson/5/)

## Which objectives receive spoken instruction?

### Takeaway

All 11 groups receive spoken instruction. The links below jump to explanations or worked decisions within the full course. [Current objectives](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/pl-300#skills-at-a-glance)

### Cited Findings

- **Connect.** Pick DirectQuery for live Azure SQL inventory where copying is prohibited. [4:46](https://www.youtube.com/watch?v=et7yc_LEooc&t=286s)
- **Profile and clean.** A preview of 1,000 valid prices can conceal later errors. Switch profiling to the whole dataset. [9:40](https://www.youtube.com/watch?v=et7yc_LEooc&t=580s)
- **Transform and load.** Keep the product identifier fixed and unpivot the other fields so future month columns are included. [17:22](https://www.youtube.com/watch?v=et7yc_LEooc&t=1042s)
- **Design the model.** Activate the inactive shipping-date relationship inside CALCULATE for a ship-date measure. [36:53](https://www.youtube.com/watch?v=et7yc_LEooc&t=2213s)
- **DAX calculations.** A month ending on Sunday has no recorded balance. Find the last date with a balance for a semi-additive measure. [47:36](https://www.youtube.com/watch?v=et7yc_LEooc&t=2856s)
- **Optimize performance.** Use the 1,800 ms display versus 200 ms DAX breakdown to decide whether to simplify the visual. [54:35](https://www.youtube.com/watch?v=et7yc_LEooc&t=3275s)
- **Create reports.** Copilot can suggest page content or build a page from a regional sales request. A later example applies visual calculations. [1:12:20](https://www.youtube.com/watch?v=et7yc_LEooc&t=4340s)
- **Usability and storytelling.** Save a layout bookmark without its data state if applying it should preserve the reader’s slicer selection. [1:17:10](https://www.youtube.com/watch?v=et7yc_LEooc&t=4630s)
- **Patterns and trends.** Use key influencers to rank factors associated with low store ratings, and distinguish that question from finding an exceptional point in a time series. [1:28:15](https://www.youtube.com/watch?v=et7yc_LEooc&t=5295s)
- **Workspaces and assets.** Choose a shared on-premises gateway when the service must refresh a database behind the company network. The preceding example uses app audiences for distribution. [1:44:11](https://www.youtube.com/watch?v=et7yc_LEooc&t=6251s)
- **Secure and govern items.** Filter manager rows using the signed-in identity in a single dynamic role, test the role and assign membership after publication. [1:49:22](https://www.youtube.com/watch?v=et7yc_LEooc&t=6562s)

### Inferences

- The domain reviews contain 12, 12, 15 and 12 items. That assigns the fourth domain approximately 24% of the video questions, above Microsoft’s 15–20% weighting. Build any independent mock against the guide weights. [Recording chapters](https://www.youtube.com/watch?v=et7yc_LEooc) · [Official exam weights](https://learn.microsoft.com/en-us/credentials/certifications/resources/study-guides/pl-300#skills-at-a-glance)

### Gaps

- The mapping establishes coverage at the functional-group level. A complete hands-on demonstration for each individual bullet was not established. Microsoft offers separate executable labs for DAX filter context, visual calculations, report accessibility and row-level security. Useful additions are to measure a report before and after a DAX change and test RLS with a genuine viewer identity. [Microsoft labs and demos](https://microsoftlearning.github.io/PL-300-Microsoft-Power-BI-Data-Analyst/)

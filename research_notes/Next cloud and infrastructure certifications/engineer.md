# Google Cloud Associate Cloud Engineer

## Which guide is current?

### Takeaway

Google’s English standard exam uses the guide introduced June 30, 2026. Its four sections contain 12 numbered objectives. Setting up the environment accounts for about 20%, planning and implementation 30%, operating the solution 30%, and configuring access and security 20%. Google recommends six or more months of hands-on Google Cloud experience. [Registration and current guide link](https://cloud.google.com/learn/certification/cloud-engineer) · [Current English guide](https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf) · [Google’s dated release edition](https://services.google.com/fh/files/misc/063026_associate_cloud_engineer_exam_guide_english.pdf)

### Cited findings

- The guide includes resizing subnets, configuring Cloud NGFW with secure tags, using AI-assisted planning tools and deploying an agent to Agent Runtime. [Current guide](https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf)

### Inferences

- The existing Network+ course teaches addressing, routing and diagnosis. ACE lets those learners apply the same decisions to Google VPCs, firewall policies and managed applications. [Network+ catalog course](https://letsgetcertified.com/courses/comptia-network-plus) · [Google’s role description](https://cloud.google.com/learn/certification/cloud-engineer)

### Gaps

- This is a curriculum-fit judgment. No enrollment or search volume was measured.

## Is the entire teaching course transcribed?

### Takeaway

Yes. Aliaksandr Arashkevich’s ten-part **GCP Associated Cloud Engineer (ACE) Exam Guide** has an accessible, automatically generated English YouTube caption track for every video. The ten player durations sum to **6:16:14**. The first video was published November 9, 2026. [Creator’s playlist](https://www.youtube.com/playlist?list=PLfRBIDGccslM) · [First video](https://www.youtube.com/watch?v=JK5Eq4qD9yM)

### Cited findings

- The playlist returned all ten video IDs in course order. The complete English caption tracks yielded **8,880 timed cues**. Every first cue begins between 0 and 0.1 seconds and every final cue starts within four seconds of its video’s duration. Parts 2–9 combine instruction and scenario questions. Part 10 is the revision and mock session. Part 1 describes the synthetic narration. [First video](https://www.youtube.com/watch?v=JK5Eq4qD9yM) · [Networking instruction](https://www.youtube.com/watch?v=6fu3VBFhqig&t=696s) · [Final video](https://www.youtube.com/watch?v=L9CYENRl6UM)

### Inferences

- Direct caption timestamps are usable even where the author’s chapter time differs from the spoken example. [Cloud Asset Inventory example at 21:02 in part 2](https://www.youtube.com/watch?v=UQ1NsnDG9Mk&t=1262s)

### Gaps

- The creator describes the series as 5.1 hours. The measured 6:16:14 includes all revision and question sections. The series uses narrated slides. [Creator description](https://www.youtube.com/watch?v=JK5Eq4qD9yM)

## What instruction matches the current guide?

### Takeaway

Each of the 12 numbered objectives has a substantive passage in the English captions, including current-edition material. The map uses the numbers in Google’s standard English guide. [Google’s complete outline](https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf)

### Cited findings

| Google objective | Paraphrased spoken example | Timed source |
| --- | --- | --- |
| 1.1 Projects and accounts | Ask Gemini Cloud Assist which finance-folder VMs have external IPs. Its answer draws on the asset inventory and the operator’s permissions. | [Part 2, 21:02](https://www.youtube.com/watch?v=UQ1NsnDG9Mk&t=1262s) |
| 1.2 Billing | Configure thresholds on actual or forecast spend and send a notification to email or Pub/Sub. A budget leaves services running. | [Part 2, 15:34](https://www.youtube.com/watch?v=UQ1NsnDG9Mk&t=934s) |
| 2.1 Implement compute | Choose regional Hyperdisk Balanced High Availability to survive a zone failure, then attach the disk to a standby VM. | [Part 5, 7:06](https://www.youtube.com/watch?v=OTgPlTCldKY&t=426s) |
| 2.2 Implement storage and data | Choose Spanner for strongly consistent relational writes that must scale beyond a single primary across continents. | [Part 7, 8:46](https://www.youtube.com/watch?v=OtndnqaulAg&t=526s) |
| 2.3 Implement networking | Apply an IAM-controlled secure tag so Cloud NGFW can select the intended VMs or node pools. | [Part 4, 11:36](https://www.youtube.com/watch?v=6fu3VBFhqig&t=696s) |
| 2.4 Infrastructure tooling | Review the plan before applying AI-generated infrastructure changes, and use the normal review pipeline and least-privilege permissions. | [Part 8, 6:54](https://www.youtube.com/watch?v=tU43qCj8Bcs&t=414s) |
| 3.1 Operate compute | Package an agent, deploy it to a region with a service identity limited to its tools, declare its dependencies, then update the same resource for a new release. | [Part 8, 9:19](https://www.youtube.com/watch?v=tU43qCj8Bcs&t=559s) |
| 3.2 Operate storage and data | Use a retention policy to block early deletions. Locking it allows later extensions but prevents shortening it. | [Part 7, 4:16](https://www.youtube.com/watch?v=OtndnqaulAg&t=256s) |
| 3.3 Operate networking | Expand an exhausted subnet’s primary IPv4 range with a shorter prefix after checking for overlap. | [Part 4, 2:14](https://www.youtube.com/watch?v=6fu3VBFhqig&t=134s) |
| 3.4 Monitor and log | Use Gemini Cloud Assist to draft a PromQL alert or explain a chart and correlate changes during an incident. | [Part 9, 15:58](https://www.youtube.com/watch?v=gxvxCYvGdk4&t=958s) |
| 4.1 Manage IAM | Work through an employee’s effective access to a bucket by combining organization, folder, group and project bindings. | [Part 3, 7:59](https://www.youtube.com/watch?v=dYjNcYWj6d0&t=479s) |
| 4.2 Manage service accounts | Impersonate a service account with the Token Creator role, request a short-lived access token and trace both identities in the audit log. | [Part 3, 22:58](https://www.youtube.com/watch?v=dYjNcYWj6d0&t=1378s) |

### Inferences

- Prefer the November series over the older freeCodeCamp course when a single source must cover the current outline. The 2025 video has a complete English track, but review of its 18,432 cues found no comparable Agent Runtime deployment passage. [November Agent Runtime example](https://www.youtube.com/watch?v=tU43qCj8Bcs&t=559s) · [FreeCodeCamp’s August 2025 course description](https://www.freecodecamp.org/news/pass-the-google-cloud-associate-cloud-engineer-exam)

### Gaps

- The check establishes spoken instruction for each numbered objective. It does not establish a console demonstration or assessed lab for every individual consideration. [Current guide](https://services.google.com/fh/files/misc/associate_cloud_engineer_exam_guide_english.pdf)

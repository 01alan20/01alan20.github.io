# What turns an enquiry into enrolment?

[Open the dashboard](https://01alan20.github.io/projects/admissions-analytics/)

The dashboard leads with enquiries, ever enrolled, enquiry-to-enrolment conversion and recorded visits. The story compares community recommendations, paid and organic search, and attendance outcomes. The organisation has approved publication of anonymous aggregate results. The source CSV remains private.

## Definitions

- Enquiries: 7,559 eligible contact records after excluding B2B Non-Marketing, Career, Agent, Duplicate and Suspicious statuses. Only B2B meaning was explicitly confirmed; the remaining exclusions follow their recorded labels.
- Currently enrolled: current Enrolled status.
- Enrolment history: current Enrolled, Withdrawn or Graduated status. Withdrawn means a student left the school, so this category provides evidence of earlier enrolment. This is a historical-evidence measure, not a reconstructed conversion rate.
- Visit or event recorded: at least one tour date, completion flag, open-house date, attendance flag, or current tour/event status. Dates may refer to bookings. A missing event does not prove that the family never visited. Contacts are counted once across campuses.
- Parents and word of mouth: Word of Mouth plus I am an existing parent. Percentages use the 973 answered discovery questions; coverage is 12.9% of eligible contacts. The combined category has 342 answers, compared with 339 for Google. Their enquiry volumes are almost level; their enrolment conversion differs.
- Channel charts: original recorded traffic source. Email Marketing, Organic Social, Other Campaigns and Paid Social are pooled into Other channels to avoid small outcome cells. Smaller named discovery sources are pooled separately from the literal Others answer.

## Journey

```mermaid
flowchart LR
    A[Enquiry] --> B[Follow-up]
    B --> C[Visit or open house]
    C --> D[Application]
    D --> E[Enrolment]
    B --> D
    A --> F[Inactive prospect]
    C --> F
    D --> F
    E --> G[Withdrawn: left school]
```

Records combine marketing, admissions and retention. Statuses and repeat-event details can be overwritten. The page retains one brief note; this document holds the analytical detail.

## Timing

Create Date represents first contact. Tour and application fields are paired in their original, matching campus order. Use calendar days and the shortest valid interval per contact for each measure. Tour-to-application pairs stay within one campus. Negative intervals, including tours before first contact, are excluded. Valid contact samples: enquiry to tour 1,244 (median 7 days); enquiry to application 621 (median 29 days); tour to application 194 (median 13 days). Respectively 145, 1,416 and 82 inconsistent campus pairs are excluded. These selected samples do not represent every enquiry or time to enrolment. Enrolment dates are unavailable.

Quarterly counts use first-contact dates across the full period. The first and last quarters are partial. Cohorts have different observation time. No comparison is described as a causal effect or an industry benchmark.

## Engagement

Compare recorded email clicks, contact attempts, total form submissions and unique forms across Enrolled, Drop and Withdrawn outcomes. Blank counters remain missing; recorded zero remains zero. Medians use records with a count and show coverage. No dated interaction trail is available; counters may include later activity. Site visits and unique email-click counts are absent. The data cannot establish the number of touches required to enrol.

## Public data boundary

aggregates.js contains only approved aggregate statistics. No contact records, names, email addresses, phones, source IDs, messages, organisation names, campus identifiers or exact event dates are published. Small discovery groups and channels are pooled; no interactive filter exposes finer subgroups. The source file, generator, source EDA and logs remain outside the release.

## Files and checks

index.html defines the page; styles.css the presentation; app.js the interactions; aggregates.js the anonymous statistics. core.js and core.test.cjs preserve the private analysis calculations and analytical checks without embedding source data. Run `node core.test.cjs` and `node aggregate.test.cjs`. Preview with `python -m http.server 8793 --bind 127.0.0.1`. No build dependencies, uploads, tracking or browser storage are used.


## Conversion comparisons

The primary measure is ever-enrolled contacts / eligible enquiries. Ever enrolled includes current Enrolled, Withdrawn and Graduated statuses. Count each contact once; no enrolment timestamp is reconstructed.

Self-reported discovery: parent/word-of-mouth enquiries 49/342 (14.3%); Google 23/339 (6.8%); other named sources 18/174 (10.3%); unclassified Other 24/118 (20.3%). Unknown discovery remains outside this comparison and accounts for 2,040 enrolment outcomes. Original Traffic Source independently distinguishes Paid Search, 65/1,078 (6.0%), from Organic Search, 56/586 (9.6%). Search-source labels do not establish the search provider. Rates describe observed outcomes, not causal effects or cost efficiency.

The first-contact-year control changes community and search comparisons only. It leaves the all-period dashboard and attendance view unchanged. In 2023 and 2024 the parent/community advantage persists within years, and organic search has the higher conversion share. Recent 2025 records have shorter follow-up; small nonzero outcome counts are withheld below 10 and groups below 20 are withheld. No source ranking is inferred for 2025. Cohorts still have unequal observation periods and are not controlled experiments.

Attendance groups are mutually exclusive: tour attendance only (154/1,046); open-house attendance only (45/446); both (41/148); neither recorded (1,914/5,919). Use completion/attendance flags and current attendance statuses, not scheduled dates, for these comparisons. 88.9% of ever-enrolled contacts have no attendance recorded; the recording gap prevents an effectiveness ranking. Enrolment dates are absent, so attendance cannot consistently be established as preceding enrolment. The page proposes improved tracking and a search-message/visit-invitation test, not a proven lift from attendance.

Family conversations outside the CRM are business context supplied by the owner. Low recorded activity alone does not establish communication channels or low family engagement. CRM engagement is therefore a short measurement observation rather than a principal analysis chapter.

The chosen palette is ink navy, warm ivory and burnt orange. The temporary palette selector was removed after the owner selected this direction.


## Editorial refinement

The public page ends with school experiences and a short community narrative. Chart notes, the search-test panel, the repeated journey section and the closing measurement section were removed to keep the page focused. Analytical definitions and limitations remain documented here. Parent recommendations are described as a strong recorded discovery-to-enrolment association, not proof of cost efficiency or families’ prior intentions.

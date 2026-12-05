# What brings families into the school community?

[Open the dashboard](https://01alan20.github.io/projects/admissions-analytics/)

The dashboard leads with enquiries, visits and events, current enrolment and evidence of enrolment history. The story then follows the family journey, acquisition channels, parent recommendations and engagement. The organisation has approved publication of anonymous aggregate results. The source CSV remains private.

## Definitions

- Enquiries: 7,559 eligible contact records after excluding B2B Non-Marketing, Career, Agent, Duplicate and Suspicious statuses. Only B2B meaning was explicitly confirmed; the remaining exclusions follow their recorded labels.
- Currently enrolled: current Enrolled status.
- Enrolment history: current Enrolled, Withdrawn or Graduated status. Withdrawn means a student left the school, so this category provides evidence of earlier enrolment. This is a historical-evidence measure, not a reconstructed conversion rate.
- Visit or event recorded: at least one tour date, completion flag, open-house date, attendance flag, or current tour/event status. Dates may refer to bookings. A missing event does not prove that the family never visited. Contacts are counted once across campuses.
- Parents and word of mouth: Word of Mouth plus I am an existing parent. Percentages use the 973 answered discovery questions; coverage is 12.9% of eligible contacts. The combined category has 342 answers, compared with 339 for Google. These sources are almost level.
- Channel charts: original recorded traffic source. Email Marketing, Organic Social, Other Campaigns and Paid Social are pooled into Other channels to avoid small outcome cells. Other discovery answers are pooled together.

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

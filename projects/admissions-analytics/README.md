# Admissions analytics: from enquiry to enrolment

## Start with the database limitation

The source combines marketing, admissions, and student retention in one database. A single status field mixes different lifecycle concepts and is overwritten as records change. It is a current-state snapshot, not a complete event history.

This project begins with exploratory data analysis, then presents visual questions for leaders, admissions, and marketing. Findings are descriptive; associations do not establish causation.

## Agreed business definitions

- Non-Marketing: B2B enquiries; exclude from the admissions analysis.
- Future Prospect: in the pipeline, with no action yet. Retain as a distinct pipeline category.
- Withdrawn: a student who has left the school. Treat as a retention outcome, not a failed admissions enquiry. This implies prior enrolment, but does not supply an enrolment date.
- Success: enrolled. Current Enrolled status measures recorded current enrolment, not all historical enrolments. Any inferred historical enrolment must be reported separately and explicitly.
- Create Date: first contact.
- A person can express interest in several campuses. Report unique contacts separately from campus opportunities; campus totals need not sum to unique people.
- Use the full available historical period. Exclusions concern eligibility, not recency. Note unequal follow-up time as a limitation.
- Missing fields indicate unknown recording, unless another field provides evidence. Do not equate blanks with zero or No.

## Validated journey

```mermaid
flowchart LR
    A[Enquiry] --> B[Follow-up]
    B --> C[Tour or open house]
    C --> D[Application]
    D --> E[Enrolment]
    B --> D
    A --> F[Inactive prospect]
    C --> F
    D --> F
    E --> G[Withdrawn: left school]
```

The operational journey is validated by the business owner. The dataset does not necessarily record every transition. Withdrawal appears after enrolment to reflect its confirmed meaning; prospect inactivity remains separate.

## EDA sequence

1. Profile fields, date ranges, missingness, and unusual values locally.
2. Inventory all status labels and agree eligibility and lifecycle mappings. Do not assume similarly named statuses mean the same thing.
3. Separate B2B and other confirmed non-admissions records. Preserve an exclusion reconciliation. Identify potential duplicates without merging people based only on names.
4. Compare contact-level and campus-level coverage, conflicts, and overlap. Avoid inventing a primary campus.
5. Examine first-contact trends, recorded source mix, and attribution completeness across all available data.
6. Examine recorded milestones and current outcomes. A milestone coverage chart is not a verified sequential conversion funnel.
7. Examine pipeline age from first contact to the export snapshot, not today's date. Last activity is not a first-response timestamp.
8. Present findings, confidence, alternative explanations, and questions requiring better tracking.

## Audience questions and visuals

| Audience | Questions | Visuals | Decisions |
| --- | --- | --- | --- |
| Leaders | How do demand and current outcomes vary over time and across campuses? What is uncertain? | Trends, cohort snapshot matrix, campus comparisons, data confidence panel | Priorities and further investigation |
| Admissions | Where is the open pipeline concentrated? Which records have little recorded contact? How do visits and applications overlap? | Age bands, contact distributions, milestone overlap | Follow-up priorities and recording improvements |
| Marketing | Which sources bring eligible enquiries and recorded enrolments? How much attribution is unknown? | Source volume and outcome proportions with counts, source mix, attribution coverage | Channel tests and tracking improvements |

## Interpretation limits

- Status overwriting prevents reliable time-in-stage and historical transition analysis.
- Current enrolment proportions must not be described as lifetime conversion rates.
- Withdrawn students must not be counted as prospects lost before enrolment.
- Use all available cohorts, with an explicit unequal-observation-time caveat.
- Missing milestone records do not prove milestones did not occur.
- No spend or revenue: no acquisition cost or return-on-investment claims.
- Additional data availability is unknown. Document useful future fields without assuming access.

## Public presentation and data boundary

Public files may include this methodology, diagrams, sanitised code, and clearly labelled synthetic examples. The original dataset stays outside the public repository. Do not publish transformed person-level source data, real organisation or campus identifiers, messages, exact source statistics, raw notebook outputs, logs, or embedded chart data without a separate disclosure review. Synthetic examples must not reproduce source rows.

Before publishing, review the exact files and repository history being uploaded. An ignore file is an additional guard, not proof that a repository is safe.

## Planned walkthrough

Understand the data → See demand → Explore recorded progression → Investigate gaps → Choose an action.

Each view states its business question, visual, metric denominator, interpretation, limitation, and next action. The dashboard is implemented in index.html, with a synthetic public demonstration and optional private CSV analysis. The source EDA is stored privately and is not included in this repository.


## Use the dashboard

Open [the live dashboard](https://01alan20.github.io/projects/admissions-analytics/). The dashboard is first; the EDA walkthrough follows. Filter by first-contact year and recorded traffic source, switch audience questions, and explore engagement measures. Public numbers are fictional, not source findings.

To view your own export, choose Analyse a private CSV. Parsing and calculations run in browser memory. The page uses no remote chart libraries, telemetry, upload endpoint, localStorage or sessionStorage; a Content Security Policy blocks connections. Reset or reload to clear. Do not share private screenshots or save the page with source results embedded.

Tour and application columns are paired by their original campus order. Confirm matching order before interpreting timing. Whole calendar dates are used; negative intervals and tours before first contact are excluded from timing. For each metric, take the shortest valid interval per contact across campuses and report the valid contact count and inconsistent campus-pair count. These are selected observed intervals, not estimated time to enrolment.

The analysis is high-level: there are no detailed admissions assessment records. Available activity counters are marketing emails clicked, number of times contacted, total form submissions, and unique forms submitted. Site visits and unique email clicks are absent. Counter activity is not a chronological customer journey and cannot establish a causal touch threshold.

## Validation

Run `node core.test.cjs` for analytical checks. Serve this directory with `python -m http.server 8793 --bind 127.0.0.1` to preview. No build dependencies are required. Source files: index.html (structure), styles.css (presentation), core.js (analysis), app.js (demo and interaction).

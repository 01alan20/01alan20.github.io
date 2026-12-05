# What turns an enquiry into enrolment?

[Live dashboard](https://01alan20.github.io/projects/admissions-analytics/)

**Version 1 complete — 5 December 2026.** An exploratory analytics and communication project using organisation-approved anonymous aggregates. The original contact dataset remains private.

## Business question

Which recorded discovery sources and school experiences are associated with enrolment, and where should leadership, marketing and admissions focus their next investigation?

## Approach

Define eligible enquiries, count former students as enrolment successes, distinguish self-reported discovery from recorded traffic source, compare first-contact years, and examine attendance evidence and valid milestone dates. Present a concise dashboard in navy, ivory and burnt orange.

## Findings

| Comparison | Ever enrolled / enquiries | Observed conversion |
| --- | ---: | ---: |
| Overall | 2,154 / 7,559 | 28.5% |
| Parents and word of mouth | 49 / 342 | 14.3% |
| Self-reported Google | 23 / 339 | 6.8% |
| Paid Search | 65 / 1,078 | 6.0% |
| Organic Search | 56 / 586 | 9.6% |

Community recommendations have higher recorded conversion than self-reported Google in both 2023 and 2024. Organic search has a higher conversion share than paid search, while paid search produces more total enrolments. Discovery is answered for only 12.9% of eligible contacts. Unclassified Other converts at 20.3% and the broad Offline Sources category at 41.8%; their origins need clarification before investment decisions.

Most historical enrolments lack recorded attendance. Statuses and repeat-event details may be overwritten, dates can conflict, and cohorts have unequal follow-up. The analysis does not establish the effectiveness of visits, an optimal number of touches, cost efficiency or causal marketing lift.

## Recommendations

Support parent introductions; test a clearer post-enquiry invitation for search leads; improve discovery classification and dated event/outcome capture. The proposed experiment has not been run.

## Documentation

- [Field definitions and calculation rules](FIELD-DEFINITIONS.md)
- [Proposed search follow-up experiment](EXPERIMENT.md)
- [Reproducible analysis script](analyse.cjs)

## Reproduce

Use Node.js 18 or later; no third-party packages. Obtain authorised access to the source CSV privately and keep it outside this repository. From this project directory:

```powershell
node analyse.cjs C:/private/input.csv C:/private/reproduced-aggregates.js
node core.test.cjs
node aggregate.test.cjs
```

The example paths are placeholders, not supplied data. The script emits only aggregate JavaScript and leaves the public site unchanged. With the original snapshot, the generated REPORT object matches aggregates.js exactly. Column groups must retain matching campus order; years and pooling rules are snapshot-specific. Review disclosure risk before publishing a new export.

Preview the public snapshot with `python -m http.server 8793 --bind 127.0.0.1`, then open http://127.0.0.1:8793/. No build dependencies, uploads, tracking or browser storage are used.

## Files and privacy

index.html, styles.css and app.js define the dashboard. aggregates.js contains reviewed statistics. core.js holds parsing/calculation logic; analyse.cjs regenerates aggregates from a separately obtained private export. The test scripts check calculations and reconciliations. Source contacts, identifiers, messages, organisation/campus labels and private EDA outputs are not published. Pooling and suppression are safeguards, not a universal anonymity guarantee.

## Completion

The dashboard, field definitions, reproducible analysis and proposed experiment complete this version. The experiment is proposed follow-on work, not an unfinished implementation. A future version should add independently observed intervention results rather than more descriptive charts from this export.

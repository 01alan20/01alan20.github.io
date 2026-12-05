# Field definitions and calculation rules

| Source field or pattern | Meaning and analytical use |
| --- | --- |
| Create Date | First contact according to the business owner; first-contact quarter and year. Some historical milestones predate this field. |
| Enquiry Status | Current status, which may overwrite previous states. Used for eligibility and observed enrolment evidence. |
| Enquiry Status (campus suffix) | Evidence of campus interest; multiple interests per contact are possible. |
| Original Traffic Source | Recorded acquisition category. Paid Search and Organic Search remain distinct; the labels do not establish a search provider. |
| How did you hear about us? | Self-reported discovery; Google is independent of recorded traffic source. Blank means Unknown. |
| Date of Tour (campus suffix) | Recorded date, possibly a booking; used for timing and broad visit evidence. |
| Tour Completed (campus suffix) | Yes provides attendance evidence. |
| Application Submit Date (campus suffix) | Application date; paired with the matching campus tour field. |
| Date of Open House (campus suffix) | Recorded event date, possibly a booking; not attendance proof. |
| Attended Open House and campus variants | Yes provides attendance evidence. |
| Marketing emails clicked | Recorded click count, not unique clicks. Blank remains missing. |
| Number of times contacted | Recorded contact counter; missing differs from zero. External conversations may be absent. |
| Number of Form Submissions | Total recorded form submissions. |
| Number of Unique Forms Submitted | Distinct forms recorded, not unique email clicks or site visits. |
| Last Activity Date | Not used to reconstruct first response or time in stage. |
| Names, emails, phones, IDs, owners, messages, form labels | Excluded from public output. |

## Population and outcomes

Start with 9,084 contact records. Exclude Non-Marketing (946), Career (405), Agent (97), Duplicate (61) and Suspicious (16), leaving 7,559. B2B meaning for Non-Marketing was explicitly confirmed; other exclusions follow their labels and remain an analytical choice.

Ever enrolled means current Enrolled, Withdrawn or Graduated status: 2,154 contacts. Withdrawn means a former student left the school. Observed conversion is ever enrolled / eligible enquiries: 28.5%. These are historical-evidence labels, not a reconstruction of all earlier outcomes. Future Prospect stays in the denominator. Application Withdrawn is not student withdrawal. Count each contact once across campuses.

## Grouping and denominators

Word of Mouth plus I am an existing parent becomes Parents & word of mouth. Google stays separate. Literal Others becomes Unclassified (Other). Smaller named discovery sources become Other named sources. Missing discovery remains Unknown. Discovery is answered for 973/7,559 contacts (12.9%); each conversion row divides enrolments by enquiries in that row, not all discovery respondents.

Email Marketing, Organic Social, Other Campaigns and Paid Social are pooled as Other channels. Paid Search and Organic Search stay separate. First-contact-year comparisons cover the snapshot years 2023–2025 and do not filter the all-period dashboard or attendance comparison.

Attendance groups are mutually exclusive: tour only, open house only, both, neither recorded. Use completion/attendance flags plus current Tour Completed or Attended Open House statuses. Scheduled dates alone are not attendance. Neither recorded does not mean never attended. The dashboard's broader visit/event count also accepts dates and booking statuses.

## Dates and missingness

Tour, application, status and completion column groups are matched by their original campus order. Confirm matching order before using another export. Use calendar days; for each metric take the shortest valid campus interval per contact. Tour-to-application pairs stay within a campus. Exclude negative intervals and tours before first contact. Medians use selected valid pairs, not all enquiries. Enrolment dates are absent, preventing consistent ordering of attendance before enrolment.

Blank counters remain missing, while recorded zero remains zero. No dated engagement trail, site visits, unique email clicks, campaign spend or revenue is available. Statuses and repeat-event details may be overwritten. The first and last quarters are partial; cohorts have unequal follow-up.

## Interpretation and publication

Source differences describe associations, not causal lift, cost efficiency or an optimal touch count. The statement that conversations occur outside the CRM is business context from the owner, not a conclusion established by low counters alone.

Publish aggregates only, without source rows, organisation/campus identifiers, messages or exact event dates. Small source categories are pooled; nonzero outcomes below 10 and cohort groups below 20 are withheld. These safeguards are not a formal anonymity guarantee: review combined tables, differencing and external information before releasing another export. The script's years and pooling rules are snapshot-specific.

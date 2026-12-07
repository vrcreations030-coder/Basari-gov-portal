# Structured article content contract

Migration `0003_structured_content.sql` adds bilingual editorial fields to `content_items`:

- `title_hi` and `summary_hi`: optional Hindi title and summary. The English fields remain the canonical fallback.
- `article_body`: optional plain-text article body. Newlines are preserved by the public UI.
- `details_json`: optional JSON object for type-specific factual sections.

The JSON column must contain valid JSON. The application must still validate the object shape, field types, item counts and text lengths before any future write endpoint is enabled. Do not accept HTML or render untrusted markup.

Supported list keys (all values are arrays of plain-text strings):

| Key | Intended content |
| --- | --- |
| `eligibility` | Eligibility and beneficiary conditions |
| `benefits` | Officially documented benefits |
| `documents` | Required documents |
| `applicationSteps` | Application steps and channel |
| `importantDates` | Announcement, opening and closing dates |
| `vacancies` | Vacancy counts and post names |
| `qualifications` | Educational / professional qualifications |
| `ageLimit` | Age criteria and relaxations |
| `fees` | Application fees and exemptions |
| `examDates` | Exam / admit-card dates |
| `resultInstructions` | Official result-checking steps |

Example:

```json
{
  "eligibility": ["Applicant must meet the criteria in the official notification."],
  "benefits": ["Benefit amount as stated in the official scheme guideline."],
  "documents": ["Identity proof", "Bank account details"],
  "applicationSteps": ["Open the official portal", "Follow the department instructions"],
  "importantDates": ["Closing date: verify the latest official notice"]
}
```

Only include values supported by the cited government source. If a fact is absent or ambiguous, omit it rather than infer it. Store the official source URL and preserve revisions whenever editorial content changes. High-impact changes (eligibility, benefit amount, deadline, vacancy count, result status) must remain approval-gated.

The public detail API returns these fields only for published content. The public React view renders text as text nodes; it does not interpret HTML.


## Draft editor fields

The protected draft composer and revision-checked editor accept a plain-text `article_body` (maximum 20,000 characters; HTML is not accepted as markup) and optional `details_json` (maximum 12 KB). The JSON object is restricted to the keys above; each value must be an array of at most 30 plain-text strings, each no longer than 500 characters. Draft snapshots retain the previous article body and structured details when a new revision is saved. These fields remain unpublished until a future separately authorized review and publication workflow is implemented.

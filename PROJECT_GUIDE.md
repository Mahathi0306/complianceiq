# Understand your project

## The story in one line
Onboard a customer -> watch their transactions -> rules raise alerts -> analyst opens a case -> AI drafts -> reviewer approves.

React (screens) -> Express API (logic) -> MongoDB (data). Express calls FastAPI only for AI drafts.

## Roles
| Action | Admin | Analyst | Reviewer |
|---|---|---|---|
| Onboard customer, record transaction | yes | yes | |
| Triage alerts, open case, escalate, generate AI draft | yes | yes | |
| Approve pending customer, approve AI draft, close case | yes | | yes |
| Add users, change rules (API only, no screen) | yes | | |

## 1. Onboarding and risk (server/src/modules/customers, risk)
Form is validated (PAN format, age 18+), the name is screened, then points are added: risky country, risky occupation, politically exposed person, expected volume far above income, watchlist match.
Score 65+ is HIGH, 35+ is MEDIUM. HIGH risk or a strong name match waits for a reviewer; others become active.

## 2. Fuzzy name matching (modules/screening)
Levenshtein distance = number of single letter edits to turn one name into another.
Similarity = 1 - distance / longer length. Words are also sorted so swapped name order still matches.
0.75+ is a possible match, 0.85+ is strong.

## 3. Transaction monitoring (modules/rules, transactions)
Each saved transaction is checked against every enabled rule.
- High value: amount >= 10,00,000
- Structuring: 3+ deposits between 9,00,000 and 10,00,000 within 72 hours
- Unusual frequency: more than 5 transactions in 10 minutes
- Dormant: 2,00,000+ after 90 days of no activity

## 4. API, JWT, RBAC (middleware/auth.js, modules/*)
Login checks the bcrypt password hash and returns a signed JWT holding the role.
`authenticate` verifies the token; `authorize(roles)` returns 403 for the wrong role.
Case flow: OPEN -> INVESTIGATING -> ESCALATED -> CLOSED or REPORT_FILED.

## 5. AI (ai-service, modules/cases)
- PII masking: caseContext.js sends no name, PAN, date of birth or account number; the customer is "Customer-1".
- Schema validation: the model must reply in JSON matching a Pydantic class (schemas.py), else a template is used.
- Human approval: every draft is DRAFT until a reviewer or admin approves it. Approving the report files it.

## 6. Dashboards (client/src/pages)
Dashboard (charts), Alerts (triage), Cases and CaseDetail (decisions), Customers (risk and reasons).

## Likely interview questions
- Why rules and not machine learning? Rules are explainable to auditors and need no labelled data.
- Limits of your monitoring? It runs inside the request; at high volume you would move it to a queue.
- Limits of screening? It compares against every watchlist entry, which is slow for large lists.
- Why is approval mandatory? An LLM can state wrong things, so a person is accountable.
- Limits of JWT here? A token stays valid until it expires (8 hours).

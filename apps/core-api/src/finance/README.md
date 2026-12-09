# Finance

Two areas share this module.

## Payables and recurring expenses

A **payment request** is only what the short form holds: pictures and a note, or
a title, amount and account, plus the «رسمی» flag. There is no approval step.

- Status: `approved` (ready to pay) → `paid`, or `cancelled` (removed, kept on record).
- Paying means recording a cash-ledger transaction and linking it
  (`POST finance/requests/:id/transactions`). One request may have several; it
  becomes `paid` when one is marked as settling it.
- A request can be edited or removed only before any money is linked to it.
- `amountMinor = 0` means unknown (raised from a picture); it is filled from the
  ledger when settled.

| Method | Path (`finance/requests`, finance + admin)   |
| ------ | -------------------------------------------- |
| GET    | `/`, `/requesters`, `/:id`                   |
| POST   | `/`, `/:id/transactions`, `/:id/attachments` |
| PATCH  | `/:id`                                       |
| DELETE | `/:id`, `/attachments/:attachmentId`         |

A recurring expense never creates a payment request on its own. Within
`leadDays` of its due date (or past it) it counts as due: the menu shows how many
are due. On the last day Finance and the owner are told once. Someone presses
«پرداخت», which creates the request. The schedule moves one cycle on only when
that cycle's request is paid in full. The confirm toggle («بابت سررسید», on by
default within 10 days of it) says whether it pays the coming cycle; off, it is a
payment of its own, dated today. While a request is unpaid, «پرداخت» opens it
again and the schedule stays counted as due.

## Payroll

Payroll, payroll settings, salary history and final settlement
(`admin/finance/{payroll,payroll-settings,salary-changes,final-settlements}`).
Independent of payment requests.

Seniority (whole years) counts from the user's insurance start date, or from the
start of cooperation when there is none, and insurance is charged only from the
month it starts. Eidi's and severance's months of the year still follow
`hireDate`, and the final settlement keeps its own dates.

## Money

Amounts are integers in the currency's minor unit — **rial** for IRR. Toman is a
display concern; never store it.

## Verifying a change

`pnpm --filter core-api lint`, then boot the API against a Postgres and exercise
the screens.

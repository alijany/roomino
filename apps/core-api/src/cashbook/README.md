# حسابداری نقدی (cashbook)

A cash ledger for what the company pays and receives **outside the system**.
It is independent of the payment-request flow in `finance/`.

## Model

- **Account** — bank account, deposit, fund or petty cash, with an opening balance.
- **Category (سرفصل)** — keeps the numeric codes the finance sheet has always used
  (`222` rent, `227` tech subscriptions…). Each has a direction (in/out) and a
  cash-flow class: operating, investing, financing. Seeded from `cashbook.catalog.ts`.
- **Counterparty** — one row per person/company; partners are counterparties of kind
  `partner`, not separate codes.
- **Tag** — free label; the affiliated businesses are the tag «کسب‌وکار اقماری».
- **Transaction** — `in`, `out` or `transfer`. Amount in **rial**, the date it moved,
  and the Jalali month it belongs to (`periodYear`/`periodMonth`, may differ from the
  date). Never deleted — only voided, so balances can always be re-derived.

## Rules

- A category's direction must match the transaction kind; transfers have no category and
  need two different accounts.
- Balance = opening balance + receipts − payments ± transfers, voided rows excluded.
- Entries marked **غیررسمی** are visible/creatable only to `admin` and `senior_finance`,
  enforced in the controller. Everyone else sees official entries only.
- The module is open to `finance` and `admin`; the sheet import to `admin` and `senior_finance`.

## Import from the old sheet

`POST admin/cashbook/import` takes sheet rows (Jalali date, amount in **toman**, code…).
Old codes `401–403` fold into `400` (the partner is the counterparty) and `701–704` map to
`211/212/213/234` plus the affiliate tag. Each row gets a hash key, so importing again
skips what is already in. Use `dryRun` first.

## Report

`GET admin/cashbook/reports/monthly?year=1405` — per section (operating / investing /
financing), per category, per month, with net flow and running cash.

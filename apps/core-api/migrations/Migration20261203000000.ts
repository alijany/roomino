'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

/**
 * The old request → approve → pay flow is gone. A payment request is now only
 * what the short form holds; payments live in the cash ledger.
 * Irreversible: the removed tables and columns are not kept anywhere.
 */
class Migration20261203000000 extends Migration {

  async up() {
    this.addSql(`drop table if exists "payment_entity", "approval_step_entity", "approval_rule_entity", "finance_activity_entity" cascade;`);

    // Requests that never got approved have nowhere to be in the new flow.
    const gone = `select "id" from "payment_request_entity" where "status" in ('draft', 'pending_approval', 'needs_info', 'rejected')`;
    this.addSql(`delete from "request_attachment_entity" where "request_id" in (${gone});`);
    this.addSql(`delete from "payment_request_entity" where "id" in (${gone});`);

    this.addSql(`alter table "payment_request_entity" drop constraint if exists "payment_request_entity_status_check";`);
    this.addSql(`update "payment_request_entity" set "status" = 'approved' where "status" in ('scheduled', 'failed');`);
    this.addSql(`alter table "payment_request_entity" alter column "status" set default 'approved';`);
    this.addSql(`alter table "payment_request_entity" add constraint "payment_request_entity_status_check" check ("status" in ('approved', 'paid', 'cancelled'));`);

    // Keep where the money goes for the ones still to be paid.
    this.addSql(`alter table "payment_request_entity" add column "account_name" varchar(255) null, add column "account_number" varchar(255) null;`);
    this.addSql(`update "payment_request_entity" set "account_name" = coalesce(nullif("payee_account_holder", ''), nullif("payee_name", '—')), "account_number" = coalesce(nullif("payee_account_details", ''), "payee_sheba", "payee_card_number");`);

    this.addSql(`drop index if exists "payment_request_entity_paid_at_index";`);
    this.addSql(`drop index if exists "payment_request_entity_requester_id_status_index";`);
    for (const column of ['origin', 'category_id', 'cash_category_id', 'counterparty_id', 'vendor_id', 'payee_account_id', 'payee_name', 'payee_account_type', 'payee_account_holder', 'payee_sheba', 'payee_card_number', 'payee_account_details', 'destination_kind', 'destination_url', 'destination_account', 'destination_credential_enc', 'pending_role', 'pending_sequence', 'cost_center', 'last_decision_comment', 'submitted_at', 'decided_at']) {
      this.addSql(`alter table "payment_request_entity" drop column "${column}";`);
    }
    this.addSql(`alter table "payment_request_entity" alter column "description" type text;`);

    for (const column of ['vendor_id', 'category_id', 'payee_account_id', 'default_payment_source_id']) {
      this.addSql(`alter table "recurring_expense_entity" drop column "${column}";`);
    }
    this.addSql(`alter table "request_attachment_entity" drop column "kind";`);

    this.addSql(`drop table if exists "payee_account_entity", "payment_source_entity", "vendor_entity", "expense_category_entity" cascade;`);
  }

  async down() {
    throw new Error('Migration20261203000000 cannot be reverted: restore a database backup.');
  }

}
exports.Migration20261203000000 = Migration20261203000000;

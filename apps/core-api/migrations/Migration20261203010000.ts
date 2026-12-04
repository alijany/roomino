'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

/** A recurring expense has a description instead of the ledger's counterparty and category. */
class Migration20261203010000 extends Migration {

  async up() {
    this.addSql(`alter table "recurring_expense_entity" rename column "notes" to "description";`);
    this.addSql(`alter table "recurring_expense_entity" alter column "description" type text;`);
    this.addSql(`alter table "recurring_expense_entity" drop column "counterparty_id", drop column "cash_category_id";`);
  }

  async down() {
    this.addSql(`alter table "recurring_expense_entity" add column "counterparty_id" int null, add column "cash_category_id" int null;`);
    this.addSql(`alter table "recurring_expense_entity" rename column "description" to "notes";`);
  }

}
exports.Migration20261203010000 = Migration20261203010000;

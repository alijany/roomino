'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261203203826 extends Migration {

  async up() {
    this.addSql(`alter table "cash_counterparty_entity" add column "account_number" varchar(34) null;`);

    this.addSql(`alter table "cash_transaction_entity" add column "account_number" varchar(34) null, add column "national_id" varchar(20) null;`);
  }

  async down() {
    this.addSql(`alter table "cash_counterparty_entity" drop column "account_number";`);

    this.addSql(`alter table "cash_transaction_entity" drop column "account_number", drop column "national_id";`);
  }

}
exports.Migration20261203203826 = Migration20261203203826;

'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261202002525 extends Migration {

  async up() {
    this.addSql(`alter table "cash_counterparty_entity" add column "bank_name" varchar(255) null, add column "account_holder" varchar(255) null, add column "sheba" varchar(34) null, add column "card_number" varchar(16) null, add column "phone" varchar(20) null, add column "national_id" varchar(20) null;`);
  }

  async down() {
    this.addSql(`alter table "cash_counterparty_entity" drop column "bank_name", drop column "account_holder", drop column "sheba", drop column "card_number", drop column "phone", drop column "national_id";`);
  }

}
exports.Migration20261202002525 = Migration20261202002525;

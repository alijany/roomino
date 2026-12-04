'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261203204833 extends Migration {

  async up() {
    this.addSql(`alter table "cash_counterparty_entity" add column "insurance_workshop_code" varchar(20) null;`);
  }

  async down() {
    this.addSql(`alter table "cash_counterparty_entity" drop column "insurance_workshop_code";`);
  }

}
exports.Migration20261203204833 = Migration20261203204833;

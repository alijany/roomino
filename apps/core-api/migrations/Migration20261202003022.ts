'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261202003022 extends Migration {

  async up() {
    this.addSql(`alter table "cash_counterparty_entity" add column "official" boolean not null default true;`);
  }

  async down() {
    this.addSql(`alter table "cash_counterparty_entity" drop column "official";`);
  }

}
exports.Migration20261202003022 = Migration20261202003022;

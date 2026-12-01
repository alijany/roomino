'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261126222409 extends Migration {

  async up() {
    this.addSql(`alter table "cash_account_entity" add column "official" boolean not null default true;`);
  }

  async down() {
    this.addSql(`alter table "cash_account_entity" drop column "official";`);
  }

}
exports.Migration20261126222409 = Migration20261126222409;

'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261203202116 extends Migration {

  async up() {
    this.addSql(`alter table "cash_transaction_entity" add column "payee_name" varchar(200) null;`);
  }

  async down() {
    this.addSql(`alter table "cash_transaction_entity" drop column "payee_name";`);
  }

}
exports.Migration20261203202116 = Migration20261203202116;

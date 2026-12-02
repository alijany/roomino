'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261201233625 extends Migration {

  async up() {
    this.addSql(`alter table "cash_account_entity" add column "sort_order" int not null default 0;`);
  }

  async down() {
    this.addSql(`alter table "cash_account_entity" drop column "sort_order";`);
  }

}
exports.Migration20261201233625 = Migration20261201233625;

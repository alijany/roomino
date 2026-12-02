'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261202182704 extends Migration {

  async up() {
    this.addSql(`alter table "recurring_expense_entity" add column "start_date" timestamptz null;`);
  }

  async down() {
    this.addSql(`alter table "recurring_expense_entity" drop column "start_date";`);
  }

}
exports.Migration20261202182704 = Migration20261202182704;

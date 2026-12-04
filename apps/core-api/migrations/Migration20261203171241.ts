'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261203171241 extends Migration {

  async up() {
    this.addSql(`alter table "recurring_expense_entity" alter column "lead_days" type int using ("lead_days"::int);`);
    this.addSql(`alter table "recurring_expense_entity" alter column "lead_days" set default 4;`);
  }

  async down() {
    this.addSql(`alter table "recurring_expense_entity" alter column "lead_days" type int4 using ("lead_days"::int4);`);
    this.addSql(`alter table "recurring_expense_entity" alter column "lead_days" set default 7;`);
  }

}
exports.Migration20261203171241 = Migration20261203171241;

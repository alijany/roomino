'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261201140245 extends Migration {

  async up() {
    this.addSql(`alter table "payroll_line_entity" add column "insurance_paid_on" date null;`);
  }

  async down() {
    this.addSql(`alter table "payroll_line_entity" drop column "insurance_paid_on";`);
  }

}
exports.Migration20261201140245 = Migration20261201140245;

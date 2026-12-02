'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261202003520 extends Migration {

  async up() {
    this.addSql(`alter table "cash_counterparty_entity" alter column "official" type boolean using ("official"::boolean);`);
    this.addSql(`alter table "cash_counterparty_entity" alter column "official" set default false;`);
  }

  async down() {
    this.addSql(`alter table "cash_counterparty_entity" alter column "official" type bool using ("official"::bool);`);
    this.addSql(`alter table "cash_counterparty_entity" alter column "official" set default true;`);
  }

}
exports.Migration20261202003520 = Migration20261202003520;

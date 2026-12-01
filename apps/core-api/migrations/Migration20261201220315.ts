'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261201220315 extends Migration {

  async up() {
    this.addSql(`alter table "cash_account_entity" drop constraint if exists "cash_account_entity_type_check";`);

    this.addSql(`alter table "cash_account_entity" add column "tasmino_code" varchar(255) null;`);
    this.addSql(`alter table "cash_account_entity" add constraint "cash_account_entity_type_check" check("type" in ('current', 'savings', 'fund', 'petty', 'gateway', 'terminal'));`);
    this.addSql(`alter table "cash_account_entity" add constraint "cash_account_entity_tasmino_code_unique" unique ("tasmino_code");`);
  }

  async down() {
    this.addSql(`alter table "cash_account_entity" drop constraint if exists "cash_account_entity_type_check";`);

    this.addSql(`alter table "cash_account_entity" drop constraint "cash_account_entity_tasmino_code_unique";`);
    this.addSql(`alter table "cash_account_entity" drop column "tasmino_code";`);

    this.addSql(`alter table "cash_account_entity" add constraint "cash_account_entity_type_check" check("type" in ('current', 'savings', 'fund', 'petty'));`);
  }

}
exports.Migration20261201220315 = Migration20261201220315;

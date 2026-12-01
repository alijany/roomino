'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261130215950 extends Migration {

  async up() {
    this.addSql(`create table "cash_reconciliation_entity" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "account_id" int not null, "date" date not null, "bank_balance" bigint not null, "book_balance" bigint not null, "note" varchar(500) null, "created_by_id" int null);`);
    this.addSql(`create index "cash_reconciliation_entity_date_index" on "cash_reconciliation_entity" ("date");`);
    this.addSql(`alter table "cash_reconciliation_entity" add constraint "cash_reconciliation_entity_account_id_date_unique" unique ("account_id", "date");`);

    this.addSql(`alter table "cash_reconciliation_entity" add constraint "cash_reconciliation_entity_account_id_foreign" foreign key ("account_id") references "cash_account_entity" ("id") on update cascade;`);
    this.addSql(`alter table "cash_reconciliation_entity" add constraint "cash_reconciliation_entity_created_by_id_foreign" foreign key ("created_by_id") references "user_entity" ("id") on update cascade on delete set null;`);
  }

  async down() {
    this.addSql(`drop table if exists "cash_reconciliation_entity" cascade;`);
  }

}
exports.Migration20261130215950 = Migration20261130215950;

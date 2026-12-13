'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261213131612 extends Migration {

  async up() {
    this.addSql(`alter table "cash_transaction_entity" add column "review" varchar(10) null, add column "reviewed_by_id" int null, add column "reviewed_at" timestamptz null;`);
    this.addSql(`alter table "cash_transaction_entity" add constraint "cash_transaction_entity_reviewed_by_id_foreign" foreign key ("reviewed_by_id") references "user_entity" ("id") on update cascade on delete set null;`);

    this.addSql(`alter table "cash_transaction_line_entity" add column "review" varchar(10) null, add column "reviewed_by_id" int null, add column "reviewed_at" timestamptz null;`);
    this.addSql(`alter table "cash_transaction_line_entity" add constraint "cash_transaction_line_entity_reviewed_by_id_foreign" foreign key ("reviewed_by_id") references "user_entity" ("id") on update cascade on delete set null;`);
  }

  async down() {
    this.addSql(`alter table "cash_transaction_entity" drop constraint "cash_transaction_entity_reviewed_by_id_foreign";`);

    this.addSql(`alter table "cash_transaction_line_entity" drop constraint "cash_transaction_line_entity_reviewed_by_id_foreign";`);

    this.addSql(`alter table "cash_transaction_entity" drop column "review", drop column "reviewed_by_id", drop column "reviewed_at";`);

    this.addSql(`alter table "cash_transaction_line_entity" drop column "review", drop column "reviewed_by_id", drop column "reviewed_at";`);
  }

}
exports.Migration20261213131612 = Migration20261213131612;

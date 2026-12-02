'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261201224217 extends Migration {

  async up() {
    this.addSql(`create table "cash_transaction_line_entity" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "transaction_id" int not null, "source_id" varchar(255) not null, "payee" varchar(255) null, "amount" bigint not null, "note" varchar(500) null, "operator" varchar(255) null, "source_created_at" varchar(255) null);`);
    this.addSql(`alter table "cash_transaction_line_entity" add constraint "cash_transaction_line_entity_source_id_unique" unique ("source_id");`);
    this.addSql(`create index "cash_transaction_line_entity_transaction_id_index" on "cash_transaction_line_entity" ("transaction_id");`);

    this.addSql(`alter table "cash_transaction_line_entity" add constraint "cash_transaction_line_entity_transaction_id_foreign" foreign key ("transaction_id") references "cash_transaction_entity" ("id") on update cascade;`);
  }

  async down() {
    this.addSql(`drop table if exists "cash_transaction_line_entity" cascade;`);
  }

}
exports.Migration20261201224217 = Migration20261201224217;

'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261201234907 extends Migration {

  async up() {
    this.addSql(`create table "cash_transaction_attachment_entity" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "transaction_id" int not null, "storage_key" varchar(255) not null, "filename" varchar(255) not null, "mime_type" varchar(255) not null, "size_bytes" int not null, "uploaded_by_id" int null);`);
    this.addSql(`create index "cash_transaction_attachment_entity_transaction_id_index" on "cash_transaction_attachment_entity" ("transaction_id");`);

    this.addSql(`alter table "cash_transaction_attachment_entity" add constraint "cash_transaction_attachment_entity_transaction_id_foreign" foreign key ("transaction_id") references "cash_transaction_entity" ("id") on update cascade;`);
    this.addSql(`alter table "cash_transaction_attachment_entity" add constraint "cash_transaction_attachment_entity_uploaded_by_id_foreign" foreign key ("uploaded_by_id") references "user_entity" ("id") on update cascade on delete set null;`);
  }

  async down() {
    this.addSql(`drop table if exists "cash_transaction_attachment_entity" cascade;`);
  }

}
exports.Migration20261201234907 = Migration20261201234907;

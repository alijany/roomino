'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261126220927 extends Migration {

  async up() {
    this.addSql(`create table "cash_account_entity" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "name" varchar(255) not null, "type" text check ("type" in ('current', 'savings', 'fund', 'petty')) not null default 'current', "bank_name" varchar(255) null, "account_number" varchar(255) null, "opening_balance" bigint not null default 0, "notes" varchar(255) null, "active" boolean not null default true);`);

    this.addSql(`create table "cash_category_entity" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "code" varchar(255) not null, "name" varchar(255) not null, "group_name" varchar(255) not null, "direction" text check ("direction" in ('in', 'out', 'transfer')) not null default 'out', "flow_class" text check ("flow_class" in ('operating', 'investing', 'financing')) not null default 'operating', "sort_order" int not null default 0, "active" boolean not null default true);`);
    this.addSql(`alter table "cash_category_entity" add constraint "cash_category_entity_code_unique" unique ("code");`);

    this.addSql(`create table "cash_counterparty_entity" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "name" varchar(255) not null, "kind" text check ("kind" in ('person', 'company', 'bank', 'partner', 'employee')) not null default 'person', "notes" varchar(255) null, "active" boolean not null default true);`);

    this.addSql(`create table "cash_tag_entity" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "name" varchar(255) not null, "active" boolean not null default true);`);
    this.addSql(`alter table "cash_tag_entity" add constraint "cash_tag_entity_name_unique" unique ("name");`);

    this.addSql(`create table "cash_transaction_entity" ("id" serial primary key, "created_at" timestamptz not null, "updated_at" timestamptz not null, "kind" text check ("kind" in ('in', 'out', 'transfer')) not null, "date" date not null, "period_year" int not null, "period_month" int not null, "amount" bigint not null, "account_id" int not null, "to_account_id" int null, "category_id" int null, "counterparty_id" int null, "description" varchar(500) null, "reference" varchar(255) null, "official" boolean not null default true, "voided" boolean not null default false, "void_reason" varchar(255) null, "created_by_id" int null, "voided_by_id" int null, "import_key" varchar(255) null);`);
    this.addSql(`alter table "cash_transaction_entity" add constraint "cash_transaction_entity_import_key_unique" unique ("import_key");`);
    this.addSql(`create index "cash_transaction_entity_period_year_period_month_index" on "cash_transaction_entity" ("period_year", "period_month");`);
    this.addSql(`create index "cash_transaction_entity_date_index" on "cash_transaction_entity" ("date");`);

    this.addSql(`create table "cash_transaction_entity_tags" ("cash_transaction_entity_id" int not null, "cash_tag_entity_id" int not null, constraint "cash_transaction_entity_tags_pkey" primary key ("cash_transaction_entity_id", "cash_tag_entity_id"));`);

    this.addSql(`alter table "cash_transaction_entity" add constraint "cash_transaction_entity_account_id_foreign" foreign key ("account_id") references "cash_account_entity" ("id") on update cascade;`);
    this.addSql(`alter table "cash_transaction_entity" add constraint "cash_transaction_entity_to_account_id_foreign" foreign key ("to_account_id") references "cash_account_entity" ("id") on update cascade on delete set null;`);
    this.addSql(`alter table "cash_transaction_entity" add constraint "cash_transaction_entity_category_id_foreign" foreign key ("category_id") references "cash_category_entity" ("id") on update cascade on delete set null;`);
    this.addSql(`alter table "cash_transaction_entity" add constraint "cash_transaction_entity_counterparty_id_foreign" foreign key ("counterparty_id") references "cash_counterparty_entity" ("id") on update cascade on delete set null;`);
    this.addSql(`alter table "cash_transaction_entity" add constraint "cash_transaction_entity_created_by_id_foreign" foreign key ("created_by_id") references "user_entity" ("id") on update cascade on delete set null;`);
    this.addSql(`alter table "cash_transaction_entity" add constraint "cash_transaction_entity_voided_by_id_foreign" foreign key ("voided_by_id") references "user_entity" ("id") on update cascade on delete set null;`);

    this.addSql(`alter table "cash_transaction_entity_tags" add constraint "cash_transaction_entity_tags_cash_transaction_entity_id_foreign" foreign key ("cash_transaction_entity_id") references "cash_transaction_entity" ("id") on update cascade on delete cascade;`);
    this.addSql(`alter table "cash_transaction_entity_tags" add constraint "cash_transaction_entity_tags_cash_tag_entity_id_foreign" foreign key ("cash_tag_entity_id") references "cash_tag_entity" ("id") on update cascade on delete cascade;`);
  }

  async down() {
    this.addSql(`alter table "cash_transaction_entity" drop constraint "cash_transaction_entity_account_id_foreign";`);

    this.addSql(`alter table "cash_transaction_entity" drop constraint "cash_transaction_entity_to_account_id_foreign";`);

    this.addSql(`alter table "cash_transaction_entity" drop constraint "cash_transaction_entity_category_id_foreign";`);

    this.addSql(`alter table "cash_transaction_entity" drop constraint "cash_transaction_entity_counterparty_id_foreign";`);

    this.addSql(`alter table "cash_transaction_entity_tags" drop constraint "cash_transaction_entity_tags_cash_tag_entity_id_foreign";`);

    this.addSql(`alter table "cash_transaction_entity_tags" drop constraint "cash_transaction_entity_tags_cash_transaction_entity_id_foreign";`);

    this.addSql(`drop table if exists "cash_account_entity" cascade;`);

    this.addSql(`drop table if exists "cash_category_entity" cascade;`);

    this.addSql(`drop table if exists "cash_counterparty_entity" cascade;`);

    this.addSql(`drop table if exists "cash_tag_entity" cascade;`);

    this.addSql(`drop table if exists "cash_transaction_entity" cascade;`);

    this.addSql(`drop table if exists "cash_transaction_entity_tags" cascade;`);
  }

}
exports.Migration20261126220927 = Migration20261126220927;

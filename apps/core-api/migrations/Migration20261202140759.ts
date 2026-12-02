'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261202140759 extends Migration {

  async up() {
    this.addSql(`alter table "recurring_expense_entity" drop constraint "recurring_expense_entity_category_id_foreign";`);
    this.addSql(`alter table "recurring_expense_entity" drop constraint "recurring_expense_entity_vendor_id_foreign";`);

    this.addSql(`alter table "recurring_expense_entity" add column "counterparty_id" int null, add column "cash_category_id" int null;`);
    this.addSql(`alter table "recurring_expense_entity" alter column "vendor_id" type int using ("vendor_id"::int);`);
    this.addSql(`alter table "recurring_expense_entity" alter column "vendor_id" drop not null;`);
    this.addSql(`alter table "recurring_expense_entity" alter column "category_id" type int using ("category_id"::int);`);
    this.addSql(`alter table "recurring_expense_entity" alter column "category_id" drop not null;`);
    this.addSql(`alter table "recurring_expense_entity" add constraint "recurring_expense_entity_counterparty_id_foreign" foreign key ("counterparty_id") references "cash_counterparty_entity" ("id") on update cascade on delete set null;`);
    this.addSql(`alter table "recurring_expense_entity" add constraint "recurring_expense_entity_cash_category_id_foreign" foreign key ("cash_category_id") references "cash_category_entity" ("id") on update cascade on delete set null;`);
    this.addSql(`alter table "recurring_expense_entity" add constraint "recurring_expense_entity_category_id_foreign" foreign key ("category_id") references "expense_category_entity" ("id") on update cascade on delete set null;`);
    this.addSql(`alter table "recurring_expense_entity" add constraint "recurring_expense_entity_vendor_id_foreign" foreign key ("vendor_id") references "vendor_entity" ("id") on update cascade on delete set null;`);

    this.addSql(`alter table "payment_request_entity" add column "cash_category_id" int null, add column "counterparty_id" int null;`);
    this.addSql(`alter table "payment_request_entity" add constraint "payment_request_entity_cash_category_id_foreign" foreign key ("cash_category_id") references "cash_category_entity" ("id") on update cascade on delete set null;`);
    this.addSql(`alter table "payment_request_entity" add constraint "payment_request_entity_counterparty_id_foreign" foreign key ("counterparty_id") references "cash_counterparty_entity" ("id") on update cascade on delete set null;`);
  }

  async down() {
    this.addSql(`alter table "payment_request_entity" drop constraint "payment_request_entity_cash_category_id_foreign";`);
    this.addSql(`alter table "payment_request_entity" drop constraint "payment_request_entity_counterparty_id_foreign";`);

    this.addSql(`alter table "recurring_expense_entity" drop constraint "recurring_expense_entity_counterparty_id_foreign";`);
    this.addSql(`alter table "recurring_expense_entity" drop constraint "recurring_expense_entity_cash_category_id_foreign";`);
    this.addSql(`alter table "recurring_expense_entity" drop constraint "recurring_expense_entity_vendor_id_foreign";`);
    this.addSql(`alter table "recurring_expense_entity" drop constraint "recurring_expense_entity_category_id_foreign";`);

    this.addSql(`alter table "payment_request_entity" drop column "cash_category_id", drop column "counterparty_id";`);

    this.addSql(`alter table "recurring_expense_entity" drop column "counterparty_id", drop column "cash_category_id";`);

    this.addSql(`alter table "recurring_expense_entity" alter column "vendor_id" type int4 using ("vendor_id"::int4);`);
    this.addSql(`alter table "recurring_expense_entity" alter column "vendor_id" set not null;`);
    this.addSql(`alter table "recurring_expense_entity" alter column "category_id" type int4 using ("category_id"::int4);`);
    this.addSql(`alter table "recurring_expense_entity" alter column "category_id" set not null;`);
    this.addSql(`alter table "recurring_expense_entity" add constraint "recurring_expense_entity_vendor_id_foreign" foreign key ("vendor_id") references "vendor_entity" ("id") on update cascade on delete no action;`);
    this.addSql(`alter table "recurring_expense_entity" add constraint "recurring_expense_entity_category_id_foreign" foreign key ("category_id") references "expense_category_entity" ("id") on update cascade on delete no action;`);
  }

}
exports.Migration20261202140759 = Migration20261202140759;

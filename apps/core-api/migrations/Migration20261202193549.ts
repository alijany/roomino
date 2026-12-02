'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261202193549 extends Migration {

  async up() {
    this.addSql(`alter table "payment_request_entity" drop constraint "payment_request_entity_cash_transaction_id_foreign";`);

    this.addSql(`alter table "payment_request_entity" drop column "cash_transaction_id";`);

    this.addSql(`alter table "cash_transaction_entity" add column "payment_request_id" int null;`);
    this.addSql(`alter table "cash_transaction_entity" add constraint "cash_transaction_entity_payment_request_id_foreign" foreign key ("payment_request_id") references "payment_request_entity" ("id") on update cascade on delete set null;`);
  }

  async down() {
    this.addSql(`alter table "cash_transaction_entity" drop constraint "cash_transaction_entity_payment_request_id_foreign";`);

    this.addSql(`alter table "cash_transaction_entity" drop column "payment_request_id";`);

    this.addSql(`alter table "payment_request_entity" add column "cash_transaction_id" int4 null;`);
    this.addSql(`alter table "payment_request_entity" add constraint "payment_request_entity_cash_transaction_id_foreign" foreign key ("cash_transaction_id") references "cash_transaction_entity" ("id") on update cascade on delete set null;`);
  }

}
exports.Migration20261202193549 = Migration20261202193549;

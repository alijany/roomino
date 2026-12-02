'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261202184928 extends Migration {

  async up() {
    this.addSql(`alter table "payment_request_entity" add column "cash_transaction_id" int null;`);
    this.addSql(`alter table "payment_request_entity" add constraint "payment_request_entity_cash_transaction_id_foreign" foreign key ("cash_transaction_id") references "cash_transaction_entity" ("id") on update cascade on delete set null;`);
  }

  async down() {
    this.addSql(`alter table "payment_request_entity" drop constraint "payment_request_entity_cash_transaction_id_foreign";`);

    this.addSql(`alter table "payment_request_entity" drop column "cash_transaction_id";`);
  }

}
exports.Migration20261202184928 = Migration20261202184928;

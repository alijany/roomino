'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261203204446 extends Migration {

  async up() {
    // Keep what was recorded: شبا (else card) becomes the account number, and a
    // card that does not fit there moves to the notes.
    this.addSql(`update "cash_counterparty_entity" set "notes" = left(concat_ws(' · ', nullif("notes", ''), 'کارت: ' || "card_number"), 255) where nullif("card_number", '') is not null and (nullif("account_number", '') is not null or nullif("sheba", '') is not null);`);
    this.addSql(`update "cash_counterparty_entity" set "account_number" = coalesce(nullif("sheba", ''), nullif("card_number", '')) where nullif("account_number", '') is null;`);

    this.addSql(`alter table "cash_counterparty_entity" drop column "sheba", drop column "card_number";`);
  }

  async down() {
    this.addSql(`alter table "cash_counterparty_entity" add column "sheba" varchar(34) null, add column "card_number" varchar(16) null;`);
  }

}
exports.Migration20261203204446 = Migration20261203204446;

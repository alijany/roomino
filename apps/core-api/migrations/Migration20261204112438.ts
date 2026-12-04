'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261204112438 extends Migration {

  async up() {
    this.addSql(`alter table "payment_request_entity" add column "link" text null;`);
  }

  async down() {
    this.addSql(`alter table "payment_request_entity" drop column "link";`);
  }

}
exports.Migration20261204112438 = Migration20261204112438;

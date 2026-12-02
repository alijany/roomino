'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261202214648 extends Migration {

  async up() {
    this.addSql(`alter table "payment_request_entity" add column "official" boolean not null default false;`);
  }

  async down() {
    this.addSql(`alter table "payment_request_entity" drop column "official";`);
  }

}
exports.Migration20261202214648 = Migration20261202214648;

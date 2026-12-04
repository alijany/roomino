'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261203194708 extends Migration {

  async up() {
    this.addSql(`alter table "payment_request_entity" add column "covers_cycle" boolean not null default true;`);
  }

  async down() {
    this.addSql(`alter table "payment_request_entity" drop column "covers_cycle";`);
  }

}
exports.Migration20261203194708 = Migration20261203194708;

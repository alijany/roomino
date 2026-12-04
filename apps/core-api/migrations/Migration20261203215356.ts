'use strict';
Object.defineProperty(exports, '__esModule', { value: true });
const { Migration } = require('@mikro-orm/migrations');

class Migration20261203215356 extends Migration {

  async up() {
    this.addSql(`alter table "payment_request_entity" add column "self_service" boolean not null default false;`);
  }

  async down() {
    this.addSql(`alter table "payment_request_entity" drop column "self_service";`);
  }

}
exports.Migration20261203215356 = Migration20261203215356;

import { EntityManager } from '@mikro-orm/postgresql';
import { ForbiddenException, Injectable } from '@nestjs/common';
import { SiteSettingEntity } from '../../settings/site-setting.entity';
import { UserEntity } from '../../user/user.entity';

const KEY = 'cashbook.recurringRegistrars';

/**
 * Who, outside the finance roles, may register recurring expenses from their
 * own panel. A grant is given to a person, not to a role, so it is kept as a
 * list of user ids in one site setting.
 */
@Injectable()
export class RecurringAccessService {
  constructor(private readonly em: EntityManager) {}

  private async ids(): Promise<number[]> {
    const row = await this.em.fork().findOne(SiteSettingEntity, { key: KEY });
    const value = row?.value as { userIds?: number[] } | undefined;
    return value?.userIds ?? [];
  }

  async has(userId: number) {
    return (await this.ids()).includes(userId);
  }

  async assertGranted(userId: number) {
    if (!(await this.has(userId))) {
      throw new ForbiddenException('دسترسی به این بخش مجاز نیست');
    }
  }

  /** The people holding the grant, as the settings screen lists them. */
  async list() {
    const ids = await this.ids();
    if (ids.length === 0) return { items: [] };

    const users = await this.em
      .fork()
      .find(UserEntity, { id: { $in: ids }, cooperationEnded: false });
    return { items: users.map((user) => this.summary(user)) };
  }

  /** Active people matching what was typed, for picking one to add. */
  async search(text?: string, limit = 8) {
    const like = text?.trim() ? `%${text.trim()}%` : null;
    const users = await this.em.fork().find(
      UserEntity,
      {
        cooperationEnded: false,
        ...(like
          ? {
              $or: [
                { firstName: { $ilike: like } },
                { lastName: { $ilike: like } },
                { displayName: { $ilike: like } },
                { personnelCode: { $ilike: like } },
                { phone: { $ilike: like } },
              ],
            }
          : {}),
      },
      { limit, orderBy: { firstName: 'ASC' } },
    );
    return { items: users.map((user) => this.summary(user)) };
  }

  async set(userIds: number[]) {
    const em = this.em.fork();
    const value = { userIds: [...new Set(userIds)] };
    const row =
      (await em.findOne(SiteSettingEntity, { key: KEY })) ??
      em.create(SiteSettingEntity, { key: KEY, value } as never);
    row.value = value;
    await em.flush();
    return this.list();
  }

  private summary(user: UserEntity) {
    return {
      id: user.id,
      name: user.name ?? null,
      personnelCode: user.personnelCode ?? null,
      jobTitle: user.jobTitle ?? null,
      profilePicture: user.profilePicture ?? null,
    };
  }
}

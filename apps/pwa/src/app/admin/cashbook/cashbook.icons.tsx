import {
  IconArrowDownLeft,
  IconArrowUpRight,
  IconArrowsExchange,
  IconBriefcase,
  IconBuilding,
  IconCashBanknote,
  IconCoffee,
  IconCloud,
  IconDeviceDesktop,
  IconHandStop,
  IconReceiptTax,
  IconSpeakerphone,
  IconTag,
  IconTrendingUp,
  IconUsers,
} from '@tabler/icons-react';
import { ReactNode } from 'react';
import { CashKind } from './cashbook.types';

/** One icon per category heading. Unknown headings fall back to a tag. */
const GROUP_ICONS: Record<string, typeof IconTag> = {
  'حقوق و دستمزد': IconUsers,
  'دفتر و ساختمان': IconBuilding,
  'فنی و آی‌تی': IconCloud,
  'بازاریابی و توسعه': IconSpeakerphone,
  'پذیرایی و رفت‌وآمد': IconCoffee,
  'اداری و مالی': IconBriefcase,
  'مالیات و عوارض': IconReceiptTax,
  'دارایی‌ها': IconDeviceDesktop,
  'تأمین مالی': IconCashBanknote,
  'وام و امانی': IconHandStop,
  'درآمدها': IconTrendingUp,
};

export function CategoryIcon({ group, className }: { group?: string | null; className?: string }) {
  const Icon = (group && GROUP_ICONS[group]) || IconTag;
  return <Icon className={className ?? 'size-4'} />;
}

/** Round badge showing the direction of a transaction. */
export function KindIcon({ kind }: { kind: CashKind }): ReactNode {
  const style =
    kind === 'in'
      ? { Icon: IconArrowDownLeft, tone: 'bg-emerald-50 text-emerald-600' }
      : kind === 'out'
        ? { Icon: IconArrowUpRight, tone: 'bg-rose-50 text-rose-600' }
        : { Icon: IconArrowsExchange, tone: 'bg-slate-100 text-slate-500' };
  return (
    <span className={`inline-flex size-7 shrink-0 items-center justify-center rounded-full ${style.tone}`}>
      <style.Icon className="size-4" />
    </span>
  );
}

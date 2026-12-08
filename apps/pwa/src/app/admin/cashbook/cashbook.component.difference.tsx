import { formatMoney } from '@/libs/format/format.util';
import { Badge } from '@/ui/atoms';
import { IconArrowDown, IconArrowUp } from '@tabler/icons-react';

/**
 * The bank against the books: more in the bank (something not yet recorded
 * came in) reads differently from less (something left unrecorded).
 */
export function DifferenceBadge({ difference }: { difference: number }) {
  if (difference === 0) return <Badge tone="success">بدون مغایرت</Badge>;
  const more = difference > 0;
  const Icon = more ? IconArrowUp : IconArrowDown;
  return (
    <span title={more ? 'بانک بیشتر از دفتر' : 'بانک کمتر از دفتر'}>
      <Badge tone={more ? 'warning' : 'danger'} withDot={false}>
        <Icon className="size-3" />
        {more ? 'مازاد' : 'کسری'}
        <span dir="ltr" className="tabular-nums">
          {formatMoney(Math.abs(difference), { withUnit: false })}
        </span>
      </Badge>
    </span>
  );
}

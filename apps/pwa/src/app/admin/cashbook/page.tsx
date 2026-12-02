import { redirect } from 'next/navigation';

export default function CashbookHomePage() {
  redirect('/admin/cashbook/transactions');
}

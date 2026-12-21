import { Payslip } from './payroll.types';

/**
 * A hybrid salary takes the other deductions (سایر کسورات) off the extras, as
 * the bonus joins them; what the extras cannot cover stays with the legal
 * package. The legal total holds only the part left there, so the split is read
 * back from it.
 */
export function otherDeductionsSplit(slip: Pick<Payslip, 'agreement' | 'otherDeductions' | 'totalDeductions' | 'deficit' | 'workerInsurance' | 'tax' | 'advance' | 'loan' | 'supplementaryInsurance'>) {
  if (slip.agreement !== 'hybrid') return { legal: slip.otherDeductions, extras: 0 };
  const legal = slip.totalDeductions - slip.deficit - slip.workerInsurance - slip.tax - slip.advance - slip.loan - slip.supplementaryInsurance;
  const extras = slip.otherDeductions - legal;
  // Rounded figures can differ by a rial; that is not a share.
  return Math.abs(extras) <= 1 ? { legal: slip.otherDeductions, extras: 0 } : { legal, extras };
}

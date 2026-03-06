/**
 * Staff salary calculation:
 * monthlySalary + (dailyAllowance × workingDays) + commission
 *
 * commission = commissionPerSale × phonesSold (when allowStaffCommission is enabled)
 */

export type StaffSalaryInput = {
  monthlySalary?: number | null;
  dailyAllowance?: number | null;
  commissionPerSale?: number | null;
  workingDays: number;
  phonesSold?: number;
  allowCommission?: boolean;
};

export function calculateStaffSalary(input: StaffSalaryInput): number {
  const {
    monthlySalary = 0,
    dailyAllowance = 0,
    commissionPerSale = 0,
    workingDays,
    phonesSold = 0,
    allowCommission = false,
  } = input;

  const base = Number(monthlySalary) || 0;
  const allowance = (Number(dailyAllowance) || 0) * workingDays;
  const commission = allowCommission ? (Number(commissionPerSale) || 0) * phonesSold : 0;

  return base + allowance + commission;
}

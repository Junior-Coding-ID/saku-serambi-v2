// Saku Serambi — seed data for November 2026.
// Every figure below is the FINAL LOCK v2.2 baseline: 40 transactions,
// income Rp12,500,000, expenses Rp8,700,000, savings transfers Rp1,500,000.
// Bills are a schedule view of expense transactions tagged with billId —
// never a separate expense source. Amounts are integer rupiah.

export const META = {
  brand: 'Saku Serambi',
  descriptor: 'Family Money Desk',
  tagline: 'Plan together. Spend with clarity.',
  household: 'Arif & Maya',
  currency: 'Rupiah Household (IDR)',
  period: 'Nov 2026',
  through: '27 Nov 2026',
  datasetText: '4-month historical summary (Aug–Nov 2026) + active Nov 2026 ledger (40 transactions through 27 Nov 2026).',
};

export const CATEGORIES = [
  { id: 'housing', name: 'Housing', limit: 3000000 },
  { id: 'groceries', name: 'Groceries', limit: 2300000 },
  { id: 'utilities', name: 'Utilities', limit: 1050000 },
  { id: 'transport', name: 'Transport', limit: 1150000 },
  { id: 'education', name: 'Education', limit: 900000 },
  { id: 'healthcare', name: 'Healthcare', limit: 450000 },
  { id: 'household', name: 'Household', limit: 500000 },
  { id: 'leisure', name: 'Leisure', limit: 400000 },
  { id: 'debt', name: 'Debt repayment', limit: 750000 },
];

export const BILLS = [
  { id: 'bill-rent', name: 'House Rent', sub: 'Sewa Rumah', categoryId: 'housing', amount: 3000000, due: '2026-11-01' },
  { id: 'bill-spp', name: 'School Fee', sub: 'SPP', categoryId: 'education', amount: 900000, due: '2026-11-05' },
  { id: 'bill-pln', name: 'PLN Electricity', sub: null, categoryId: 'utilities', amount: 420000, due: '2026-11-10' },
  { id: 'bill-pdam', name: 'PDAM Water', sub: null, categoryId: 'utilities', amount: 150000, due: '2026-11-12' },
  { id: 'bill-mobile', name: 'Mobile Plan', sub: null, categoryId: 'utilities', amount: 150000, due: '2026-11-15' },
  { id: 'bill-debt', name: 'Equipment Installment', sub: null, categoryId: 'debt', amount: 750000, due: '2026-11-20', debtId: 'debt-equip' },
  { id: 'bill-net', name: 'Home Fiber Internet', sub: null, categoryId: 'utilities', amount: 330000, due: '2026-11-28' },
];

export const GOALS = [
  { id: 'emergency', name: 'Emergency Fund', openingBalance: 8000000, target: 18000000, monthlyTarget: 1000000 },
  { id: 'school', name: 'School Fund', openingBalance: 1900000, target: 6000000, monthlyTarget: 500000 },
];

export const DEBTS = [
  { id: 'debt-equip', name: 'Equipment Installment', openingBalance: 6750000, apr: 0, installment: 750000, schedule: 'Dec 2026–Jul 2027' },
];

// Closed history: Aug–Oct 2026. November is live, derived from the ledger.
export const HISTORY = [
  { month: 'Aug 2026', income: 12000000, expenses: 10100000, savings: 1200000, cashLeft: 700000 },
  { month: 'Sep 2026', income: 12500000, expenses: 9850000, savings: 1500000, cashLeft: 1150000 },
  { month: 'Oct 2026', income: 12500000, expenses: 10300000, savings: 1400000, cashLeft: 800000 },
];

// type: 'income' | 'expense' | 'goalTransfer'
// expense rows carry categoryId; paid-bill rows also carry billId (and debtId for the linked debt payment).
export const TRANSACTIONS = [
  { id: 't01', date: '2026-11-01', type: 'income', description: 'Arif — November salary', amount: 8500000 },
  { id: 't02', date: '2026-11-03', type: 'income', description: 'Maya — November salary', amount: 4000000 },
  { id: 't03', date: '2026-11-05', type: 'goalTransfer', goalId: 'emergency', description: 'Transfer to Emergency Fund', amount: 1000000 },
  { id: 't04', date: '2026-11-05', type: 'goalTransfer', goalId: 'school', description: 'Transfer to School Fund', amount: 500000 },
  { id: 't05', date: '2026-11-01', type: 'expense', categoryId: 'housing', billId: 'bill-rent', description: 'House Rent (Sewa Rumah)', amount: 3000000 },
  { id: 't06', date: '2026-11-05', type: 'expense', categoryId: 'education', billId: 'bill-spp', description: 'School Fee (SPP)', amount: 900000 },
  { id: 't07', date: '2026-11-10', type: 'expense', categoryId: 'utilities', billId: 'bill-pln', description: 'PLN Electricity', amount: 420000 },
  { id: 't08', date: '2026-11-12', type: 'expense', categoryId: 'utilities', billId: 'bill-pdam', description: 'PDAM Water', amount: 150000 },
  { id: 't09', date: '2026-11-15', type: 'expense', categoryId: 'utilities', billId: 'bill-mobile', description: 'Mobile Plan', amount: 150000 },
  { id: 't10', date: '2026-11-20', type: 'expense', categoryId: 'debt', billId: 'bill-debt', debtId: 'debt-equip', description: 'Equipment Installment', amount: 750000 },
  { id: 't11', date: '2026-11-02', type: 'expense', categoryId: 'groceries', description: 'Pasar Minggu — produce & staples', amount: 185000 },
  { id: 't12', date: '2026-11-04', type: 'expense', categoryId: 'groceries', description: 'Warung — daily groceries', amount: 95000 },
  { id: 't13', date: '2026-11-06', type: 'expense', categoryId: 'groceries', description: 'Supermarket — pantry & milk', amount: 240000 },
  { id: 't14', date: '2026-11-08', type: 'expense', categoryId: 'groceries', description: 'Warung — daily groceries', amount: 110000 },
  { id: 't15', date: '2026-11-10', type: 'expense', categoryId: 'groceries', description: 'Pasar Minggu — produce & staples', amount: 175000 },
  { id: 't16', date: '2026-11-12', type: 'expense', categoryId: 'groceries', description: 'Supermarket — pantry & milk', amount: 210000 },
  { id: 't17', date: '2026-11-14', type: 'expense', categoryId: 'groceries', description: 'Warung — daily groceries', amount: 85000 },
  { id: 't18', date: '2026-11-16', type: 'expense', categoryId: 'groceries', description: 'Pasar Minggu — produce & staples', amount: 165000 },
  { id: 't19', date: '2026-11-18', type: 'expense', categoryId: 'groceries', description: 'Warung — daily groceries', amount: 120000 },
  { id: 't20', date: '2026-11-20', type: 'expense', categoryId: 'groceries', description: 'Supermarket — pantry & milk', amount: 195000 },
  { id: 't21', date: '2026-11-23', type: 'expense', categoryId: 'groceries', description: 'Pasar Minggu — produce & staples', amount: 120000 },
  { id: 't22', date: '2026-11-26', type: 'expense', categoryId: 'groceries', description: 'Warung — daily groceries', amount: 80000 },
  { id: 't23', date: '2026-11-03', type: 'expense', categoryId: 'transport', description: 'Pertamina — commuter fuel', amount: 150000 },
  { id: 't24', date: '2026-11-05', type: 'expense', categoryId: 'transport', description: 'KRL & Toll — weekday commute', amount: 85000 },
  { id: 't25', date: '2026-11-09', type: 'expense', categoryId: 'transport', description: 'Pertamina — commuter fuel', amount: 140000 },
  { id: 't26', date: '2026-11-13', type: 'expense', categoryId: 'transport', description: 'KRL & Toll — weekday commute', amount: 90000 },
  { id: 't27', date: '2026-11-17', type: 'expense', categoryId: 'transport', description: 'Pertamina — commuter fuel', amount: 135000 },
  { id: 't28', date: '2026-11-21', type: 'expense', categoryId: 'transport', description: 'KRL & Toll — weekday commute', amount: 80000 },
  { id: 't29', date: '2026-11-25', type: 'expense', categoryId: 'transport', description: 'Pertamina — commuter fuel', amount: 120000 },
  { id: 't30', date: '2026-11-04', type: 'expense', categoryId: 'household', description: 'Toko Bangunan — household supplies', amount: 85000 },
  { id: 't31', date: '2026-11-11', type: 'expense', categoryId: 'household', description: 'Toko Bangunan — household supplies', amount: 65000 },
  { id: 't32', date: '2026-11-15', type: 'expense', categoryId: 'household', description: 'Toko Bangunan — household supplies', amount: 70000 },
  { id: 't33', date: '2026-11-19', type: 'expense', categoryId: 'household', description: 'Toko Bangunan — household supplies', amount: 45000 },
  { id: 't34', date: '2026-11-24', type: 'expense', categoryId: 'household', description: 'Toko Bangunan — household supplies', amount: 45000 },
  { id: 't35', date: '2026-11-07', type: 'expense', categoryId: 'leisure', description: 'Kopi & Family Weekend Outing', amount: 75000 },
  { id: 't36', date: '2026-11-14', type: 'expense', categoryId: 'leisure', description: 'Kopi & Family Weekend Outing', amount: 60000 },
  { id: 't37', date: '2026-11-21', type: 'expense', categoryId: 'leisure', description: 'Kopi & Family Weekend Outing', amount: 65000 },
  { id: 't38', date: '2026-11-27', type: 'expense', categoryId: 'leisure', description: 'Kopi & Family Weekend Outing', amount: 50000 },
  { id: 't39', date: '2026-11-06', type: 'expense', categoryId: 'healthcare', description: 'Apotek — family medicine & vitamins', amount: 110000 },
  { id: 't40', date: '2026-11-18', type: 'expense', categoryId: 'healthcare', description: 'Apotek — family medicine & vitamins', amount: 80000 },
];

// Canonical Scenario A (Dec 2026 plan — never changes November cash).
// Inputs are the locked scenario; every output below is computed by ledger.js.
export const SCENARIO_A = {
  groceriesLimit: 2100000,
  emergencyMonthly: 1300000,
  schoolMonthly: 500000,
};

export const SEED = {
  schemaVersion: 1,
  activeMonth: '2026-11',
  meta: META,
  categories: CATEGORIES,
  bills: BILLS,
  goals: GOALS,
  debts: DEBTS,
  history: HISTORY,
  transactions: TRANSACTIONS,
  scenarioA: SCENARIO_A,
};

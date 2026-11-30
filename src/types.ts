export type PaymentMethod = 'CASH' | 'UPI';

export type ExpenseCategory =
  | 'Raw Materials & Milk'
  | 'Bakery & Snacks'
  | 'Utilities & Gas'
  | 'Staff & Wages'
  | 'Maintenance & Cleaning'
  | 'Packaging Supplies'
  | 'Miscellaneous';

export interface ExpenseItem {
  id: string;
  name: string;
  category: ExpenseCategory | string;
  amount: number;
  paymentMethod: PaymentMethod;
  time: string;
  notes?: string;
}

export interface DateRecord {
  date: string; // YYYY-MM-DD format
  openingCash: number;
  openingUpi: number;
  openingSaved: boolean; // True once opening balance is committed
  salesCash: number;
  salesUpi: number;
  salesZomato?: number;
  expenses: ExpenseItem[];
  isFinalSaved: boolean; // True once day is closed and locked
  createdAt: string;
  updatedAt: string;
  notes?: string;
}

export interface CalculatedTotals {
  openingCash: number;
  openingUpi: number;
  totalOpening: number;
  salesCash: number;
  salesUpi: number;
  totalSales: number;
  expensesCash: number;
  expensesUpi: number;
  totalExpenses: number;
  closingCash: number;
  closingUpi: number;
  totalClosing: number;
  netDayChange: number; // totalSales - totalExpenses
}

export type ActiveTab = 'home' | 'live_orders' | 'billing' | 'invoices' | 'opening' | 'expenses' | 'vendors' | 'closing' | 'reports' | 'qr_manager' | 'menu_manager';

export type ThemeMode = 'indigo' | 'amber' | 'dark' | 'emerald' | 'purple';

export interface ThemeOption {
  id: ThemeMode;
  name: string;
  description: string;
  badgeBg: string;
  previewColor: string;
}

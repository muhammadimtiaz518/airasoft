import Link from "next/link";

export default function ReportsPage() {
  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold text-slate-900">Reports</h2>
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Link
          href="/reports/sales"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Daily Sales</h3>
          <p className="text-sm text-slate-500 mt-1">
            Date, invoice, customer, items, total, profit
          </p>
        </Link>
        <Link
          href="/reports/profit"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Profit Report</h3>
          <p className="text-sm text-slate-500 mt-1">
            Total sales, profit, average, profit by day chart
          </p>
        </Link>
        <Link
          href="/reports/stock-value"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Stock Value</h3>
          <p className="text-sm text-slate-500 mt-1">
            Product, stock qty, cost price, total value
          </p>
        </Link>
        <Link
          href="/reports/dead-stock"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Dead Stock</h3>
          <p className="text-sm text-slate-500 mt-1">
            Products not sold in last 30 days
          </p>
        </Link>
        <Link
          href="/reports/customer-due"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Customer Due</h3>
          <p className="text-sm text-slate-500 mt-1">
            Khata: customer, balance, last payment
          </p>
        </Link>
        <Link
          href="/reports/supplier-due"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Supplier Due</h3>
          <p className="text-sm text-slate-500 mt-1">
            Supplier, total purchase, paid, remaining
          </p>
        </Link>
        <Link
          href="/reports/trial-balance"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Trial Balance</h3>
          <p className="text-sm text-slate-500 mt-1">
            Debits and credits by account
          </p>
        </Link>
        <Link
          href="/reports/profit-loss"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Profit & Loss</h3>
          <p className="text-sm text-slate-500 mt-1">
            Income, expenses, and net profit
          </p>
        </Link>
        <Link
          href="/reports/balance-sheet"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Balance Sheet</h3>
          <p className="text-sm text-slate-500 mt-1">
            Assets, liabilities, and equity
          </p>
        </Link>
        <Link
          href="/reports/cash-flow"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Cash Flow</h3>
          <p className="text-sm text-slate-500 mt-1">
            Operating, investing, financing
          </p>
        </Link>
        <Link
          href="/reports/stock-summary"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Stock Summary</h3>
          <p className="text-sm text-slate-500 mt-1">
            Product stock levels and inventory value
          </p>
        </Link>
        <Link
          href="/reports/audit"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Stock Audit Report</h3>
          <p className="text-sm text-slate-500 mt-1">
            Missing phones, audit history, staff verification
          </p>
        </Link>
        <Link
          href="/reports/warranty"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Warranty</h3>
          <p className="text-sm text-slate-500 mt-1">
            IMEI warranty status and expiry tracking
          </p>
        </Link>
        <Link
          href="/reports/receivable-aging"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Receivable Aging</h3>
          <p className="text-sm text-slate-500 mt-1">
            Unpaid invoices by aging bucket (0-30, 31-60, 61-90, 90+ days)
          </p>
        </Link>
        <Link
          href="/reports/dealers"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Dealer Reports</h3>
          <p className="text-sm text-slate-500 mt-1">
            Sales, outstanding, profit by dealer
          </p>
        </Link>
        <Link
          href="/reports/dealer-outstanding"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Dealer Outstanding</h3>
          <p className="text-sm text-slate-500 mt-1">
            Dealers with balance due, total debit, credit
          </p>
        </Link>
        <Link
          href="/reports/ledger"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Global Ledger</h3>
          <p className="text-sm text-slate-500 mt-1">
            Unified ledger for customers, dealers, suppliers
          </p>
        </Link>
        <Link
          href="/reports/ai-daily"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Daily AI Report</h3>
          <p className="text-sm text-slate-500 mt-1">
            Fast/slow selling, stock alerts, profit, dealer patterns, forecast
          </p>
        </Link>
        <Link
          href="/reports/imei-profit"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">IMEI Profit</h3>
          <p className="text-sm text-slate-500 mt-1">
            Per-phone profit: IMEI, product, purchase, sale, profit
          </p>
        </Link>
        <Link
          href="/reports/top-profit-models"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Top Profit Models</h3>
          <p className="text-sm text-slate-500 mt-1">
            Model, units sold, total profit
          </p>
        </Link>
        <Link
          href="/reports/daily-closing"
          className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm hover:border-slate-300 hover:shadow-md transition-all"
        >
          <h3 className="font-semibold text-slate-900">Daily Closing</h3>
          <p className="text-sm text-slate-500 mt-1">
            Sales, collections, cash reconciliation for the day
          </p>
        </Link>
      </div>
    </div>
  );
}

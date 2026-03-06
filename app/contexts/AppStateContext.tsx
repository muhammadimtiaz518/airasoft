"use client";

import {
  createContext,
  useContext,
  useState,
  useCallback,
  ReactNode,
} from "react";

export const SUPPLIERS = [
  { id: "1", name: "ABC Traders" },
  { id: "2", name: "Mobile World" },
  { id: "3", name: "Tech Distributors" },
];

export type PaymentMethod = "Cash" | "Bank" | "Credit";
export type Condition = "New" | "Used" | "Refurbished";
export type PurchaseStatus = "Paid" | "Unpaid" | "Partial";

export interface ProductLineRecord {
  id: string;
  variantId?: number;
  variantDisplay?: string;
  modelName?: string; // Legacy
  purchasePrice: number;
  quantity: number;
  imeis: string[];
  condition: Condition;
  warrantyDays: number;
  boxStatus: boolean;
}

export interface PurchaseRecord {
  id: string;
  supplierId: string;
  supplierName: string;
  invoiceNumber: string;
  date: string;
  productLines: ProductLineRecord[];
  paidAmount: number;
  paymentMethod: PaymentMethod;
  totalAmount: number;
  dueAmount: number;
  status: PurchaseStatus;
  isLocked: boolean;
  isCancelled: boolean;
}

export interface InventoryItem {
  id: string;
  modelName: string;
  imei: string;
  purchasePrice: number;
  status: string;
  supplier: string;
  purchaseDate: string;
  purchaseId: string;
}

export interface LedgerEntry {
  date: string;
  invoiceNumber: string;
  debit: number;
  credit: number;
  balance: number;
}

interface AppStateContextType {
  purchases: PurchaseRecord[];
  inventory: InventoryItem[];
  supplierLedger: Record<string, LedgerEntry[]>;
  getGlobalImeis: (excludePurchaseId?: string) => Set<string>;
  savePurchase: (purchase: Omit<PurchaseRecord, "id" | "isLocked" | "isCancelled" | "status" | "totalAmount" | "dueAmount">) => string;
  cancelPurchase: (purchaseId: string) => void;
}

const AppStateContext = createContext<AppStateContextType | null>(null);

export function AppStateProvider({ children }: { children: ReactNode }) {
  const [purchases, setPurchases] = useState<PurchaseRecord[]>([]);
  const [inventory, setInventory] = useState<InventoryItem[]>([]);
  const [supplierLedger, setSupplierLedger] = useState<
    Record<string, LedgerEntry[]>
  >({});

  const getGlobalImeis = useCallback(
    (excludePurchaseId?: string): Set<string> => {
      const imeis = new Set<string>();
      purchases
        .filter((p) => !p.isCancelled && p.id !== excludePurchaseId)
        .forEach((p) => {
          p.productLines.forEach((pl) =>
            pl.imeis.forEach((imei) => imeis.add(imei))
          );
        });
      return imeis;
    },
    [purchases]
  );

  const savePurchase = useCallback(
    (purchase: Omit<PurchaseRecord, "id" | "isLocked" | "isCancelled" | "status" | "totalAmount" | "dueAmount">): string => {
      const totalAmount = purchase.productLines.reduce(
        (sum, pl) => sum + pl.purchasePrice * pl.quantity,
        0
      );
      const dueAmount = Math.max(0, totalAmount - purchase.paidAmount);
      const status: PurchaseStatus =
        dueAmount === 0 ? "Paid" : purchase.paidAmount === 0 ? "Unpaid" : "Partial";

      const newPurchase: PurchaseRecord = {
        ...purchase,
        id: crypto.randomUUID(),
        totalAmount,
        dueAmount,
        status,
        isLocked: true,
        isCancelled: false,
      };

      setPurchases((prev) => [...prev, newPurchase]);

      // Add to inventory
      const newItems: InventoryItem[] = [];
      newPurchase.productLines.forEach((pl) => {
        pl.imeis.forEach((imei) => {
          newItems.push({
            id: crypto.randomUUID(),
            modelName: pl.variantDisplay ?? pl.modelName ?? "",
            imei,
            purchasePrice: pl.purchasePrice,
            status: "Available",
            supplier: newPurchase.supplierName,
            purchaseDate: newPurchase.date,
            purchaseId: newPurchase.id,
          });
        });
      });
      setInventory((prev) => [...prev, ...newItems]);

      // Add ledger entry
      const prevEntries = supplierLedger[newPurchase.supplierId] ?? [];
      const prevBalance = prevEntries.length > 0 ? prevEntries[prevEntries.length - 1].balance : 0;
      const newBalance = prevBalance + newPurchase.totalAmount - newPurchase.paidAmount;

      setSupplierLedger((prev) => ({
        ...prev,
        [newPurchase.supplierId]: [
          ...(prev[newPurchase.supplierId] ?? []),
          {
            date: newPurchase.date,
            invoiceNumber: newPurchase.invoiceNumber,
            debit: newPurchase.totalAmount,
            credit: newPurchase.paidAmount,
            balance: newBalance,
          },
        ],
      }));
      return newPurchase.id;
    },
    [supplierLedger]
  );

  const cancelPurchase = useCallback((purchaseId: string) => {
    const purchase = purchases.find((p) => p.id === purchaseId);
    if (!purchase || purchase.isCancelled) return;

    setPurchases((prev) =>
      prev.map((p) =>
        p.id === purchaseId ? { ...p, isCancelled: true } : p
      )
    );

    // Remove from inventory
    setInventory((prev) =>
      prev.filter((item) => item.purchaseId !== purchaseId)
    );

    // Reverse ledger: add reversal entry (credit total, debit paid)
    setSupplierLedger((prev) => {
      const entries = prev[purchase.supplierId] ?? [];
      const lastBalance = entries.length > 0 ? entries[entries.length - 1].balance : 0;
      const reversalBalance = lastBalance - purchase.totalAmount + purchase.paidAmount;

      return {
        ...prev,
        [purchase.supplierId]: [
          ...entries,
          {
            date: new Date().toISOString().split("T")[0],
            invoiceNumber: purchase.invoiceNumber + " (Cancelled)",
            debit: purchase.paidAmount,
            credit: purchase.totalAmount,
            balance: reversalBalance,
          },
        ],
      };
    });
  }, [purchases]);

  const value: AppStateContextType = {
    purchases,
    inventory,
    supplierLedger,
    getGlobalImeis,
    savePurchase,
    cancelPurchase,
  };

  return (
    <AppStateContext.Provider value={value}>
      {children}
    </AppStateContext.Provider>
  );
}

export function useAppState() {
  const ctx = useContext(AppStateContext);
  if (!ctx) throw new Error("useAppState must be used within AppStateProvider");
  return ctx;
}

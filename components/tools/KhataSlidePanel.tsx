/*
 * Airasoft Khata System
 * Status: LOCKED MODULE
 * Version: v1.0
 *
 * This module is finalized and should not be modified unless fixing bugs.
 * Do not change database schema or core logic without version upgrade.
 */
"use client";

import React, { useState, useEffect, useCallback } from "react";

type KhataTransaction = {
  id: number;
  type: string;
  amount: number;
  balance: number;
  note: string | null;
  date: string | null;
  createdAt: string;
};

type KhataCustomer = {
  id: number;
  name: string;
  phone: string | null;
  balance: number;
  transactions?: KhataTransaction[];
};

function formatCurrency(n: number): string {
  return Number.isFinite(n)
    ? n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "0.00";
}

function formatDate(d: string): string {
  try {
    return new Date(d).toLocaleDateString("en-PK", { day: "numeric", month: "short", year: "numeric" });
  } catch {
    return d;
  }
}

function todayISO(): string {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
}

const ENTRY_TYPES = [
  { id: "baqaya" as const, label: "Baqaya", sub: "Customer owes money" },
  { id: "mobile_diya" as const, label: "Mobile Diya", sub: "Phone given to customer" },
  { id: "cash_diya" as const, label: "Cash Diya", sub: "Cash given to customer" },
  { id: "payment_mila" as const, label: "Payment Mila", sub: "Payment received" },
  { id: "mobile_wasool" as const, label: "Mobile Wasool", sub: "Mobile received back" },
];

const TX_LABEL: Record<string, string> = {
  baqaya: "Baqaya",
  mobile_diya: "Mobile Diya",
  cash_diya: "Cash Diya",
  payment_mila: "Payment Mila",
  mobile_wasool: "Mobile Wasool",
  credit: "Baqaya",
  debit: "Payment Mila",
  amanat: "Amanat",
  withdraw: "Withdraw",
  note: "Note",
  pos_sale: "POS",
};

const RECEIVED_TYPES = ["payment_mila", "mobile_wasool", "debit", "amanat"];

type Props = {
  onClose: () => void;
};

export function KhataSlidePanel({ onClose }: Props) {
  const [customers, setCustomers] = useState<KhataCustomer[]>([]);
  const [selected, setSelected] = useState<KhataCustomer | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newCustomerOpen, setNewCustomerOpen] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newInitialDate, setNewInitialDate] = useState("");
  const [newInitialAmount, setNewInitialAmount] = useState("");
  const [newInitialNote, setNewInitialNote] = useState("");
  const [newCustomerSaving, setNewCustomerSaving] = useState(false);
  const [newCustomerError, setNewCustomerError] = useState<string | null>(null);
  const [editingTx, setEditingTx] = useState<KhataTransaction | null>(null);
  const [editType, setEditType] = useState<"baqaya" | "mobile_diya" | "cash_diya" | "payment_mila" | "mobile_wasool">("payment_mila");
  const [editDate, setEditDate] = useState("");
  const [editAmount, setEditAmount] = useState("");
  const [editNote, setEditNote] = useState("");
  const [editSaving, setEditSaving] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);
  const [deleteTx, setDeleteTx] = useState<KhataTransaction | null>(null);
  const [deleteSaving, setDeleteSaving] = useState(false);
  const [receivePaymentOpen, setReceivePaymentOpen] = useState(false);
  const [receivePaymentAmount, setReceivePaymentAmount] = useState("");
  const [receivePaymentDate, setReceivePaymentDate] = useState("");
  const [receivePaymentNote, setReceivePaymentNote] = useState("");
  const [receivePaymentSaving, setReceivePaymentSaving] = useState(false);
  const [receivePaymentError, setReceivePaymentError] = useState<string | null>(null);
  const [receivePaymentSuccess, setReceivePaymentSuccess] = useState(false);
  const [receivePaymentLastAmount, setReceivePaymentLastAmount] = useState(0);
  const [activeTab, setActiveTab] = useState<"khata" | "active" | "paid" | "amanat">("khata");
  type AmanatRow = { id: number; customerName: string; customerPhone: string | null; amount: number; description: string | null; date: string; status: string; createdAt: string };
  const [amanatList, setAmanatList] = useState<AmanatRow[]>([]);
  const [amanatLoading, setAmanatLoading] = useState(false);
  const [addAmanatOpen, setAddAmanatOpen] = useState(false);
  const [addAmanatCustomerName, setAddAmanatCustomerName] = useState("");
  const [addAmanatPhone, setAddAmanatPhone] = useState("");
  const [addAmanatAmount, setAddAmanatAmount] = useState("");
  const [addAmanatDescription, setAddAmanatDescription] = useState("");
  const [addAmanatDate, setAddAmanatDate] = useState("");
  const [addAmanatSaving, setAddAmanatSaving] = useState(false);
  const [addAmanatError, setAddAmanatError] = useState<string | null>(null);
  const [returningId, setReturningId] = useState<number | null>(null);
  const [shopName, setShopName] = useState("");

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [settingsRes, meRes] = await Promise.all([
          fetch("/api/settings", { credentials: "include" }),
          fetch("/api/auth/me", { credentials: "include" }),
        ]);
        const settings = await settingsRes.json().catch(() => ({}));
        const general = settings?.general ?? {};
        const nameFromSettings = general.shopName && String(general.shopName).trim();
        if (cancelled) return;
        if (nameFromSettings) {
          setShopName(nameFromSettings);
          return;
        }
        const me = await meRes.json().catch(() => null);
        const currentShopId = me?.currentShopId ?? me?.shopId;
        if (currentShopId == null) return;
        const shopsRes = await fetch("/api/shops", { credentials: "include" });
        const shops = await shopsRes.json().catch(() => []);
        if (cancelled) return;
        const shop = Array.isArray(shops) ? shops.find((s: { id: number }) => s.id === currentShopId) : null;
        setShopName(shop?.name ?? "");
      } catch {
        if (!cancelled) setShopName("");
      }
    })();
    return () => { cancelled = true; };
  }, []);

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      const res = await fetch(`/api/khata/customers?${params}`, { credentials: "include" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to load");
      setCustomers(Array.isArray(data) ? data : []);
    } catch (e) {
      setError((e as Error).message);
      setCustomers([]);
    } finally {
      setLoading(false);
    }
  }, [search]);

  const fetchCustomer = useCallback(async (id: number) => {
    try {
      const res = await fetch(`/api/khata/customers/${id}`, { credentials: "include" });
      if (!res.ok) throw new Error("Failed");
      const data = await res.json();
      setSelected(data);
    } catch {
      setError("Failed to load");
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  const fetchAmanat = useCallback(async () => {
    setAmanatLoading(true);
    try {
      const res = await fetch("/api/amanat?status=ACTIVE", { credentials: "include" });
      const data = await res.json().catch(() => []);
      if (!res.ok) throw new Error(Array.isArray(data) ? "Failed" : data?.error || "Failed");
      setAmanatList(Array.isArray(data) ? data : []);
    } catch {
      setAmanatList([]);
    } finally {
      setAmanatLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activeTab === "amanat") fetchAmanat();
  }, [activeTab, fetchAmanat]);

  const openAddAmanat = () => {
    setAddAmanatOpen(true);
    setAddAmanatError(null);
    setAddAmanatCustomerName("");
    setAddAmanatPhone("");
    setAddAmanatAmount("");
    setAddAmanatDescription("");
    setAddAmanatDate(todayISO());
  };

  const handleAddAmanat = async (e: React.FormEvent) => {
    e.preventDefault();
    const customerName = addAmanatCustomerName.trim();
    if (!customerName) {
      setAddAmanatError("Customer name is required");
      return;
    }
    const amount = parseFloat(addAmanatAmount) || 0;
    if (amount <= 0) {
      setAddAmanatError("Amount must be greater than 0");
      return;
    }
    setAddAmanatSaving(true);
    setAddAmanatError(null);
    const formData = {
      customerName,
      phone: addAmanatPhone.trim() || null,
      amount,
      description: addAmanatDescription.trim() || null,
      date: addAmanatDate || todayISO(),
    };
    try {
      const res = await fetch("/api/amanat/create", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(formData),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to add amanat");
      setAddAmanatOpen(false);
      fetchAmanat();
      window.dispatchEvent(new CustomEvent("amanat-updated"));
    } catch (err) {
      console.error(err);
      setAddAmanatError(err instanceof Error ? err.message : "Failed to add amanat");
    } finally {
      setAddAmanatSaving(false);
    }
  };

  const handleReturnAmanat = async (id: number) => {
    setReturningId(id);
    try {
      const res = await fetch(`/api/amanat/${id}/return`, { method: "PATCH", credentials: "include" });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to return");
      fetchAmanat();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setReturningId(null);
    }
  };

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose]);

  const handleNewCustomer = async (e: React.FormEvent) => {
    e.preventDefault();
    const name = newName.trim();
    if (!name) {
      setNewCustomerError("Name is required");
      return;
    }
    const initialAmount = parseFloat(newInitialAmount) || 0;
    if (newInitialAmount.trim() !== "" && initialAmount <= 0) {
      setNewCustomerError("Amount must be greater than 0");
      return;
    }
    setNewCustomerSaving(true);
    setNewCustomerError(null);
    try {
      const res = await fetch("/api/khata/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ name, phone: newPhone.trim() || null }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to create customer");

      if (initialAmount > 0) {
        const txRes = await fetch("/api/khata/transactions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            customerId: data.id,
            type: "baqaya",
            amount: initialAmount,
            note: newInitialNote.trim() || null,
            date: newInitialDate.trim() || todayISO(),
          }),
        });
        const txData = await txRes.json().catch(() => ({}));
        if (!txRes.ok) throw new Error(txData.error || "Failed to add first entry");
      }

      setNewName("");
      setNewPhone("");
      setNewInitialDate("");
      setNewInitialAmount("");
      setNewInitialNote("");
      setNewCustomerOpen(false);
      await fetchCustomers();
      await fetchCustomer(data.id);
    } catch (e) {
      setNewCustomerError((e as Error).message);
    } finally {
      setNewCustomerSaving(false);
    }
  };

  const openReceivePayment = () => {
    setReceivePaymentOpen(true);
    setReceivePaymentError(null);
    setReceivePaymentSuccess(false);
    setReceivePaymentLastAmount(0);
    setReceivePaymentAmount("");
    setReceivePaymentDate(todayISO());
    setReceivePaymentNote("");
  };

  const handleReceivePaymentConfirm = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    const amt = parseFloat(receivePaymentAmount) || 0;
    if (amt <= 0) {
      setReceivePaymentError("Amount must be greater than 0");
      return;
    }
    setReceivePaymentSaving(true);
    setReceivePaymentError(null);
    try {
      const res = await fetch("/api/khata/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          customerId: selected.id,
          type: "payment_mila",
          amount: amt,
          date: receivePaymentDate.trim() || todayISO(),
          note: receivePaymentNote.trim() || null,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to record payment");
      setReceivePaymentSuccess(true);
      setReceivePaymentLastAmount(amt);
      setReceivePaymentAmount("");
      setReceivePaymentDate(todayISO());
      setReceivePaymentNote("");
      setReceivePaymentError(null);
      await fetchCustomer(selected.id);
      await fetchCustomers();
    } catch (e) {
      setReceivePaymentError((e as Error).message);
    } finally {
      setReceivePaymentSaving(false);
    }
  };

  /** Normalize phone for WhatsApp: digits only; Pakistan 92 prefix if needed */
  const normalizePhoneForWhatsApp = (phone: string | null | undefined): string | null => {
    if (!phone || !String(phone).trim()) return null;
    const digits = String(phone).replace(/\D/g, "");
    if (digits.length < 10) return null;
    if (digits.startsWith("92") && digits.length >= 12) return digits;
    if (digits.startsWith("0")) return "92" + digits.slice(1);
    if (digits.length === 10 && digits.startsWith("3")) return "92" + digits;
    if (!digits.startsWith("92")) return "92" + digits;
    return digits;
  };

  const openWhatsAppLink = (msg: string, phoneNum: string | null) => {
    const encoded = encodeURIComponent(msg);
    const url = phoneNum
      ? `https://wa.me/${phoneNum}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
    window.open(url, "_blank", "noopener,noreferrer");
  };

  /** WhatsApp Receipt after payment: customer name, amount received, shop name */
  const sendWhatsAppReceipt = () => {
    if (!selected) return;
    const customerName = selected.name.trim() || "Customer";
    const amountStr = formatCurrency(receivePaymentLastAmount);
    const displayShopName = shopName.trim() || "Shop";
    const msg = `Assalamualaikum ${customerName}\n\nAap ki payment ${amountStr} PKR receive ho gayi hai.\n\nShukriya\n${displayShopName}`;
    openWhatsAppLink(msg, normalizePhoneForWhatsApp(selected.phone));
  };

  const closeReceivePaymentModal = () => {
    setReceivePaymentOpen(false);
    setReceivePaymentSuccess(false);
    setReceivePaymentLastAmount(0);
  };

  /** WhatsApp Reminder: customer name, balance, shop name */
  const openWhatsAppReminder = () => {
    if (!selected) return;
    const customerName = selected.name.trim() || "Customer";
    const balance = formatCurrency(selected.balance);
    const displayShopName = shopName.trim() || "Shop";
    const msg = `Assalamualaikum\n\n${customerName} bhai\n\nAap ka khata balance:\n\n${balance} PKR\n\nMeharbani kar ke payment kar dein.\n\nShukriya\n${displayShopName}`;
    openWhatsAppLink(msg, normalizePhoneForWhatsApp(selected.phone));
  };

  /** Send Full Ledger: all entries + total balance */
  const openWhatsAppFullLedger = () => {
    if (!selected) return;
    const customerName = selected.name.trim() || "Customer";
    const displayShopName = shopName.trim() || "Shop";
    const balance = formatCurrency(selected.balance);
    const lines = ledgerEntries.map((tx) => {
      const d = formatDate(tx.date ?? tx.createdAt);
      const t = TX_LABEL[tx.type] ?? tx.type;
      const amt =
        tx.type === "note"
          ? "—"
          : RECEIVED_TYPES.includes(tx.type)
            ? `−${formatCurrency(tx.amount)}`
            : `+${formatCurrency(tx.amount)}`;
      return `${d}  ${t}  ${amt}`;
    });
    const detailBlock = lines.length ? lines.join("\n") : "No entries yet.";
    const msg = `Assalamualaikum\n\n${customerName} bhai\n\nAap ka khata detail:\n\n${detailBlock}\n\nTotal Balance:\n${balance} PKR\n\nShukriya\n${displayShopName}`;
    openWhatsAppLink(msg, normalizePhoneForWhatsApp(selected.phone));
  };

  const openEdit = (tx: KhataTransaction) => {
    const shopTypes = ["baqaya", "mobile_diya", "cash_diya", "payment_mila", "mobile_wasool"] as const;
    const type = shopTypes.includes(tx.type as typeof shopTypes[number]) ? (tx.type as typeof shopTypes[number]) : "payment_mila";
    const d = tx.date ?? tx.createdAt;
    const yyyy = new Date(d).getFullYear();
    const mm = String(new Date(d).getMonth() + 1).padStart(2, "0");
    const dd = String(new Date(d).getDate()).padStart(2, "0");
    setEditingTx(tx);
    setEditType(type);
    setEditDate(`${yyyy}-${mm}-${dd}`);
    setEditAmount(String(tx.amount));
    setEditNote(tx.note ?? "");
    setEditError(null);
  };

  const handleEditEntry = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingTx) return;
    const amt = parseFloat(editAmount) || 0;
    if (editingTx.type !== "note" && amt <= 0) return;
    setEditSaving(true);
    setEditError(null);
    try {
      const res = await fetch(`/api/khata/transactions/${editingTx.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          type: editType,
          amount: amt,
          note: editNote.trim() || null,
          date: editDate.trim() || todayISO(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error || "Failed to update");
      setEditingTx(null);
      if (selected) {
        fetchCustomer(selected.id);
        fetchCustomers();
      }
    } catch (e) {
      setEditError((e as Error).message);
    } finally {
      setEditSaving(false);
    }
  };

  const handleDeleteEntry = async () => {
    if (!deleteTx || !selected) return;
    setDeleteSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/khata/transactions/${deleteTx.id}`, {
        method: "DELETE",
        credentials: "include",
      });
      if (!res.ok) throw new Error("Failed to delete");
      setDeleteTx(null);
      fetchCustomer(selected.id);
      fetchCustomers();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setDeleteSaving(false);
    }
  };

  // Ledger: oldest first for natural running balance reading; API returns newest first
  const ledgerEntries = selected?.transactions
    ? [...selected.transactions].sort(
        (a, b) =>
          new Date(a.date ?? a.createdAt).getTime() - new Date(b.date ?? b.createdAt).getTime() || a.id - b.id
      )
    : [];

  return (
    <>
      <div
        className="fixed inset-0 z-[9997] bg-black/25 transition-opacity"
        onClick={onClose}
        aria-hidden
      />
      <div
        className="fixed right-0 top-0 bottom-0 z-[9998] w-full max-w-[720px] bg-white border-l border-slate-200 shadow-2xl flex flex-col"
        onClick={(e) => e.stopPropagation()}
        style={{ animation: "slideInRight 0.25s ease-out" }}
      >
        {/* Tab navigation */}
        <div className="flex items-center shrink-0 border-b border-slate-200 bg-slate-50">
          <div className="flex flex-1 min-w-0">
            {(["khata", "active", "paid", "amanat"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setActiveTab(tab)}
                className={`shrink-0 px-4 py-3 text-sm font-medium transition-colors border-b-2 ${
                  activeTab === tab
                    ? "border-slate-900 text-slate-900 bg-white"
                    : "border-transparent text-slate-600 hover:text-slate-800 hover:bg-slate-100/80"
                }`}
              >
                {tab === "khata" ? "KhataBook" : tab === "active" ? "Active" : tab === "paid" ? "Paid" : "Amanat-Dari"}
              </button>
            ))}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-2 m-1 rounded-lg text-slate-500 hover:bg-slate-200 hover:text-slate-800 transition-colors shrink-0"
            aria-label="Close"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
              <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <div className="mx-3 mt-2 p-2 rounded-lg bg-rose-50 text-rose-700 text-sm shrink-0">{error}</div>
        )}

        <div className="flex-1 flex min-h-0">
          {activeTab === "amanat" ? (
            /* Amanat-Dari tab: simple list + Add / Return */
            <div className="flex-1 flex flex-col min-w-0 bg-white">
              <div className="shrink-0 px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-2 flex-wrap">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900">Amanat-Dari (Deposit records)</h3>
                  <p className="text-xs text-slate-500 mt-0.5">Money left with the shop by customers</p>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={openAddAmanat}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                    </svg>
                    Add Amanat
                  </button>
                </div>
              </div>
              <div className="flex-1 min-h-0 overflow-auto p-4">
                {amanatLoading ? (
                  <p className="text-slate-500 text-sm">Loading…</p>
                ) : amanatList.length === 0 ? (
                  <p className="text-slate-500 text-sm">No active amanat. Use &quot;Add Amanat&quot; to record a deposit.</p>
                ) : (
                  <table className="w-full text-sm border-collapse">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="text-left px-3 py-2.5 font-medium text-slate-600">Customer</th>
                        <th className="text-right px-3 py-2.5 font-medium text-slate-600">Amount</th>
                        <th className="text-left px-3 py-2.5 font-medium text-slate-600 max-w-[200px]">Description</th>
                        <th className="text-left px-3 py-2.5 font-medium text-slate-600">Date</th>
                        <th className="text-right px-2 py-2.5 font-medium text-slate-600 w-[100px]">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {amanatList.map((row) => (
                        <tr key={row.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                          <td className="px-3 py-2 text-slate-700">
                            <div className="font-medium">{row.customerName}</div>
                            {row.customerPhone && (
                              <div className="text-xs text-slate-500">{row.customerPhone}</div>
                            )}
                          </td>
                          <td className="px-3 py-2 text-right font-semibold text-emerald-600">
                            {formatCurrency(row.amount)} PKR
                          </td>
                          <td className="px-3 py-2 text-slate-600 max-w-[200px] truncate" title={row.description ?? undefined}>
                            {row.description || "—"}
                          </td>
                          <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                            {formatDate(row.date)}
                          </td>
                          <td className="px-2 py-2 text-right">
                            <button
                              type="button"
                              onClick={() => handleReturnAmanat(row.id)}
                              disabled={returningId === row.id}
                              className="px-2 py-1.5 text-xs font-medium rounded-lg bg-amber-100 text-amber-800 hover:bg-amber-200 disabled:opacity-50 transition-colors"
                            >
                              {returningId === row.id ? "…" : "Return Amanat"}
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          ) : (
            <>
              {/* LEFT: Customer list */}
              <div className="w-[280px] shrink-0 flex flex-col border-r border-slate-200 bg-slate-50/50">
                <div className="shrink-0 p-3 border-b border-slate-200 space-y-2">
                  <input
                    type="search"
                    placeholder="Search customer"
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setNewCustomerOpen(true);
                      setNewCustomerError(null);
                      setNewName("");
                      setNewPhone("");
                      setNewInitialDate("");
                      setNewInitialAmount("");
                      setNewInitialNote("");
                    }}
                    className="w-full py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 transition-colors flex items-center justify-center gap-2"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                      <path strokeLinecap="round" strokeLinejoin="round" d="M12 4v16m8-8H4" />
                    </svg>
                    New Customer
                  </button>
                </div>

                <div className="flex-1 min-h-0 overflow-y-auto p-2">
                  {loading ? (
                    <p className="text-slate-500 text-sm p-4">Loading…</p>
                  ) : customers.length === 0 ? (
                    <p className="text-slate-500 text-sm p-4">No customers</p>
                  ) : (
                    <div className="space-y-4">
                      {(() => {
                        const active = customers
                          .filter((c) => c.balance !== 0)
                          .sort((a, b) => Math.abs(b.balance) - Math.abs(a.balance) || a.name.localeCompare(b.name));
                        const paid = customers
                          .filter((c) => c.balance === 0)
                          .sort((a, b) => a.name.localeCompare(b.name));
                        const renderCustomer = (c: KhataCustomer) => (
                          <button
                            key={c.id}
                            type="button"
                            onClick={() => fetchCustomer(c.id)}
                            className={`w-full px-3 py-2.5 rounded-lg text-left transition-all ${
                              selected?.id === c.id
                                ? "bg-slate-900 text-white"
                                : "bg-white border border-slate-200 hover:bg-slate-100"
                            }`}
                          >
                            <div className="font-medium truncate text-sm">{c.name}</div>
                            <div className={`text-xs mt-0.5 truncate ${selected?.id === c.id ? "text-slate-300" : "text-slate-500"}`}>
                              {c.phone || "—"}
                            </div>
                            <div className={`text-sm font-semibold mt-1 ${selected?.id === c.id ? "text-white" : c.balance > 0 ? "text-rose-600" : c.balance < 0 ? "text-emerald-600" : "text-slate-600"}`}>
                              {formatCurrency(c.balance)}
                            </div>
                          </button>
                        );
                        const showActive = activeTab === "khata" || activeTab === "active";
                        const showPaid = activeTab === "khata" || activeTab === "paid";
                        return (
                          <>
                            {showActive && (
                              <div>
                                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide px-2 mb-1.5">
                                  Active Customers {active.length > 0 && `(${active.length})`}
                                </h3>
                                <div className="space-y-1">
                                  {active.length === 0 ? (
                                    <p className="text-slate-400 text-xs px-2 py-1">None</p>
                                  ) : (
                                    active.map(renderCustomer)
                                  )}
                                </div>
                              </div>
                            )}
                            {showPaid && (
                              <div>
                                <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wide px-2 mb-1.5">
                                  Paid Customers {paid.length > 0 && `(${paid.length})`}
                                </h3>
                                <div className="space-y-1">
                                  {paid.length === 0 ? (
                                    <p className="text-slate-400 text-xs px-2 py-1">None</p>
                                  ) : (
                                    paid.map(renderCustomer)
                                  )}
                                </div>
                              </div>
                            )}
                          </>
                        );
                      })()}
                    </div>
                  )}
                </div>
              </div>

              {/* RIGHT: Ledger entries */}
              <div className="flex-1 flex flex-col min-w-0 bg-white">
            {selected ? (
              <>
                <div className="shrink-0 px-4 py-3 border-b border-slate-200 space-y-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div>
                      <h3 className="text-sm font-semibold text-slate-900">Customer: {selected.name}</h3>
                      <p className="text-xs text-slate-500 mt-0.5">{selected.phone || "—"}</p>
                    </div>
                    <div className="flex items-center gap-2 flex-wrap">
                      <button
                        type="button"
                        onClick={openReceivePayment}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 transition-colors"
                        title="Record payment received"
                      >
                        <svg className="w-4 h-4 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                          <path strokeLinecap="round" strokeLinejoin="round" d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
                        </svg>
                        Receive Payment
                      </button>
                      <button
                        type="button"
                        onClick={openWhatsAppReminder}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                        title="Send balance reminder via WhatsApp"
                      >
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                        </svg>
                        Reminder
                      </button>
                      <button
                        type="button"
                        onClick={openWhatsAppFullLedger}
                        className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg bg-emerald-700 text-white hover:bg-emerald-800 transition-colors"
                        title="Send full ledger via WhatsApp"
                      >
                        <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                          <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                        </svg>
                        Full Ledger
                      </button>
                    </div>
                  </div>
                </div>
                <div className="flex-1 min-h-0 overflow-auto">
                  {ledgerEntries.length === 0 ? (
                    <div className="p-6 text-center text-slate-500 text-sm">
                      No entries yet.
                    </div>
                  ) : (
                    <table className="w-full text-sm border-collapse">
                      <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 z-10">
                        <tr>
                          <th className="text-left px-3 py-2.5 font-medium text-slate-600">Date</th>
                          <th className="text-left px-3 py-2.5 font-medium text-slate-600">Type</th>
                          <th className="text-right px-3 py-2.5 font-medium text-slate-600">Amount</th>
                          <th className="text-left px-3 py-2.5 font-medium text-slate-600 max-w-[140px]">Description</th>
                          <th className="text-right px-2 py-2.5 font-medium text-slate-600 w-[100px]">Actions</th>
                        </tr>
                      </thead>
                      <tbody>
                        {ledgerEntries.map((tx) => (
                          <tr key={tx.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                            <td className="px-3 py-2 text-slate-700 whitespace-nowrap">
                              {formatDate(tx.date ?? tx.createdAt)}
                            </td>
                            <td className="px-3 py-2 text-slate-700">
                              {TX_LABEL[tx.type] ?? tx.type}
                            </td>
                            <td className="px-3 py-2 text-right font-medium">
                              {tx.type === "note" ? (
                                "—"
                              ) : RECEIVED_TYPES.includes(tx.type) ? (
                                <span className="text-emerald-600">−{formatCurrency(tx.amount)}</span>
                              ) : (
                                <span className="text-rose-600">+{formatCurrency(tx.amount)}</span>
                              )}
                            </td>
                            <td className="px-3 py-2 text-slate-600 max-w-[140px] truncate" title={tx.note ?? undefined}>
                              {tx.note || "—"}
                            </td>
                            <td className="px-2 py-2">
                              <div className="flex items-center justify-end gap-0.5">
                                <button
                                  type="button"
                                  onClick={() => openEdit(tx)}
                                  className="p-1.5 rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-700 transition-colors"
                                  title="Edit entry"
                                  aria-label="Edit"
                                >
                                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                                  </svg>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setDeleteTx(tx)}
                                  className="p-1.5 rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-600 transition-colors"
                                  title="Delete entry"
                                  aria-label="Delete"
                                >
                                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                                  </svg>
                                </button>
                              </div>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
                <div className="shrink-0 w-full flex justify-end mt-4 px-4 py-3 border-t border-slate-200 bg-slate-50">
                  <div className="text-right">
                    <div className="text-sm text-slate-500">Remaining Balance</div>
                    <div className={`text-xl font-bold ${selected.balance > 0 ? "text-rose-600" : selected.balance < 0 ? "text-emerald-600" : "text-slate-700"}`}>
                      PKR {formatCurrency(selected.balance)}
                    </div>
                  </div>
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-slate-400 text-sm p-6">
                Select a customer from the list to view their ledger
              </div>
            )}
              </div>
            </>
          )}
        </div>
      </div>
      {/* New Customer modal */}
      {newCustomerOpen && (
        <>
          <div
            className="fixed inset-0 z-[9999] bg-black/30"
            onClick={() => !newCustomerSaving && setNewCustomerOpen(false)}
            aria-hidden
          />
          <div
            className="fixed left-1/2 top-1/2 z-[10000] w-full max-w-sm -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-xl border border-slate-200 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900">New Customer</h3>
              <button
                type="button"
                onClick={() => !newCustomerSaving && setNewCustomerOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleNewCustomer} className="space-y-3">
              {newCustomerError && (
                <p className="text-sm text-rose-600 bg-rose-50 px-3 py-2 rounded-lg">{newCustomerError}</p>
              )}
              <div>
                <label htmlFor="khata-new-name" className="block text-xs font-medium text-slate-500 mb-1">Name</label>
                <input
                  id="khata-new-name"
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Customer name"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                  autoFocus
                />
              </div>
              <div>
                <label htmlFor="khata-new-phone" className="block text-xs font-medium text-slate-500 mb-1">Phone</label>
                <input
                  id="khata-new-phone"
                  type="text"
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="Phone (optional)"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                />
              </div>

              <div className="border-t border-slate-200 pt-3 mt-1">
                <p className="text-xs font-medium text-slate-500 uppercase tracking-wide mb-2">First ledger entry (optional)</p>
                <p className="text-xs text-slate-500 mb-2">Leave amount empty to create customer only. If entered, a Baqaya entry is added and balance updated.</p>
                <div className="space-y-2">
                  <div>
                    <label htmlFor="khata-new-initial-date" className="block text-xs font-medium text-slate-500 mb-1">Date</label>
                    <input
                      id="khata-new-initial-date"
                      type="date"
                      value={newInitialDate || todayISO()}
                      onChange={(e) => setNewInitialDate(e.target.value)}
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                    />
                  </div>
                  <div>
                    <label htmlFor="khata-new-initial-amount" className="block text-xs font-medium text-slate-500 mb-1">Amount</label>
                    <input
                      id="khata-new-initial-amount"
                      type="number"
                      step="0.01"
                      min="0"
                      value={newInitialAmount}
                      onChange={(e) => setNewInitialAmount(e.target.value)}
                      placeholder="0.00"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                    />
                  </div>
                  <div>
                    <label htmlFor="khata-new-initial-note" className="block text-xs font-medium text-slate-500 mb-1">Description</label>
                    <input
                      id="khata-new-initial-note"
                      type="text"
                      value={newInitialNote}
                      onChange={(e) => setNewInitialNote(e.target.value)}
                      placeholder="Optional"
                      className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                    />
                  </div>
                </div>
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => !newCustomerSaving && setNewCustomerOpen(false)}
                  className="flex-1 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={newCustomerSaving || !newName.trim()}
                  className="flex-1 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {newCustomerSaving ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </>
      )}

      {/* Receive Payment modal */}
      {receivePaymentOpen && (
        <>
          <div
            className="fixed inset-0 z-[9999] bg-black/30"
            onClick={() => (receivePaymentSuccess || !receivePaymentSaving) && closeReceivePaymentModal()}
            aria-hidden
          />
          <div
            className="fixed left-1/2 top-1/2 z-[10000] w-full max-w-sm -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-xl border border-slate-200 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900">Receive Payment</h3>
              <button
                type="button"
                onClick={() => (receivePaymentSuccess || !receivePaymentSaving) && closeReceivePaymentModal()}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            {receivePaymentSuccess ? (
              <div className="space-y-4">
                <p className="text-sm font-medium text-emerald-700 bg-emerald-50 px-3 py-3 rounded-lg">
                  Payment received successfully.
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={sendWhatsAppReceipt}
                    className="flex-1 inline-flex items-center justify-center gap-1.5 py-2.5 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 transition-colors"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
                      <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z"/>
                    </svg>
                    Send WhatsApp Receipt
                  </button>
                  <button
                    type="button"
                    onClick={closeReceivePaymentModal}
                    className="flex-1 py-2.5 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    Close
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleReceivePaymentConfirm} className="space-y-3">
                {receivePaymentError && (
                  <p className="text-sm text-rose-600 bg-rose-50 px-3 py-2 rounded-lg">{receivePaymentError}</p>
                )}
                <div>
                  <label htmlFor="receive-payment-amount" className="block text-xs font-medium text-slate-500 mb-1">Amount (required)</label>
                  <input
                    id="receive-payment-amount"
                    type="number"
                    step="0.01"
                    min="0"
                    value={receivePaymentAmount}
                    onChange={(e) => setReceivePaymentAmount(e.target.value)}
                    placeholder="0.00"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                    autoFocus
                  />
                </div>
                <div>
                  <label htmlFor="receive-payment-date" className="block text-xs font-medium text-slate-500 mb-1">Date</label>
                  <input
                    id="receive-payment-date"
                    type="date"
                    value={receivePaymentDate || todayISO()}
                    onChange={(e) => setReceivePaymentDate(e.target.value)}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                  />
                </div>
                <div>
                  <label htmlFor="receive-payment-note" className="block text-xs font-medium text-slate-500 mb-1">Description (optional)</label>
                  <input
                    id="receive-payment-note"
                    type="text"
                    value={receivePaymentNote}
                    onChange={(e) => setReceivePaymentNote(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                  />
                </div>
                <div className="flex gap-2 pt-1">
                  <button
                    type="button"
                    onClick={closeReceivePaymentModal}
                    className="flex-1 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={receivePaymentSaving || !receivePaymentAmount || parseFloat(receivePaymentAmount) <= 0}
                    className="flex-1 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    {receivePaymentSaving ? "Saving…" : "Confirm"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </>
      )}

      {/* Edit entry modal */}
      {editingTx && (
        <>
          <div
            className="fixed inset-0 z-[9999] bg-black/30"
            onClick={() => !editSaving && setEditingTx(null)}
            aria-hidden
          />
          <div
            className="fixed left-1/2 top-1/2 z-[10000] w-full max-w-sm -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-xl border border-slate-200 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900">Edit entry</h3>
              <button
                type="button"
                onClick={() => !editSaving && setEditingTx(null)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleEditEntry} className="space-y-3">
              {editError && (
                <p className="text-sm text-rose-600 bg-rose-50 px-3 py-2 rounded-lg">{editError}</p>
              )}
              <div>
                <label className="block text-xs font-medium text-slate-500 mb-1">Type</label>
                <div className="flex flex-wrap gap-1.5">
                  {ENTRY_TYPES.map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setEditType(t.id)}
                      className={`px-2.5 py-1.5 text-xs font-medium rounded-lg transition-colors ${
                        editType === t.id
                          ? ["payment_mila", "mobile_wasool"].includes(t.id)
                            ? "bg-emerald-100 text-emerald-800"
                            : "bg-rose-100 text-rose-800"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
              </div>
              <div>
                <label htmlFor="khata-edit-date" className="block text-xs font-medium text-slate-500 mb-1">Date</label>
                <input
                  id="khata-edit-date"
                  type="date"
                  value={editDate || todayISO()}
                  onChange={(e) => setEditDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                />
              </div>
              <div>
                <label htmlFor="khata-edit-amount" className="block text-xs font-medium text-slate-500 mb-1">Amount</label>
                <input
                  id="khata-edit-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={editAmount}
                  onChange={(e) => setEditAmount(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                />
              </div>
              <div>
                <label htmlFor="khata-edit-note" className="block text-xs font-medium text-slate-500 mb-1">Description</label>
                <input
                  id="khata-edit-note"
                  type="text"
                  value={editNote}
                  onChange={(e) => setEditNote(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => !editSaving && setEditingTx(null)}
                  className="flex-1 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={editSaving || (editingTx.type !== "note" && (!editAmount || parseFloat(editAmount) <= 0))}
                  className="flex-1 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {editSaving ? "Saving…" : "Update"}
                </button>
              </div>
            </form>
          </div>
        </>
      )}

      {/* Delete confirmation modal */}
      {deleteTx && (
        <>
          <div
            className="fixed inset-0 z-[9999] bg-black/30"
            onClick={() => !deleteSaving && setDeleteTx(null)}
            aria-hidden
          />
          <div
            className="fixed left-1/2 top-1/2 z-[10000] w-full max-w-sm -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-xl border border-slate-200 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-base font-semibold text-slate-900 mb-2">Delete entry?</h3>
            <p className="text-sm text-slate-600 mb-4">
              This will remove the ledger entry. Customer balance will be recalculated automatically.
            </p>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => !deleteSaving && setDeleteTx(null)}
                className="flex-1 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteEntry}
                disabled={deleteSaving}
                className="flex-1 py-2 text-sm font-medium rounded-lg bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {deleteSaving ? "Deleting…" : "Delete"}
              </button>
            </div>
          </div>
        </>
      )}

      {/* Add Amanat modal */}
      {addAmanatOpen && (
        <>
          <div
            className="fixed inset-0 z-[9999] bg-black/30"
            onClick={() => !addAmanatSaving && setAddAmanatOpen(false)}
            aria-hidden
          />
          <div
            className="fixed left-1/2 top-1/2 z-[10000] w-full max-w-sm -translate-x-1/2 -translate-y-1/2 bg-white rounded-xl shadow-xl border border-slate-200 p-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-base font-semibold text-slate-900">Add Amanat</h3>
              <button
                type="button"
                onClick={() => !addAmanatSaving && setAddAmanatOpen(false)}
                className="p-1.5 rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-700"
                aria-label="Close"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                  <path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <form onSubmit={handleAddAmanat} className="space-y-3">
              {addAmanatError && (
                <p className="text-sm text-rose-600 bg-rose-50 px-3 py-2 rounded-lg">{addAmanatError}</p>
              )}
              <div>
                <label htmlFor="add-amanat-customer-name" className="block text-xs font-medium text-slate-500 mb-1">Customer Name</label>
                <input
                  id="add-amanat-customer-name"
                  type="text"
                  value={addAmanatCustomerName}
                  onChange={(e) => setAddAmanatCustomerName(e.target.value)}
                  placeholder="Enter customer name"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                  required
                />
              </div>
              <div>
                <label htmlFor="add-amanat-phone" className="block text-xs font-medium text-slate-500 mb-1">Phone (optional)</label>
                <input
                  id="add-amanat-phone"
                  type="text"
                  value={addAmanatPhone}
                  onChange={(e) => setAddAmanatPhone(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                />
              </div>
              <div>
                <label htmlFor="add-amanat-amount" className="block text-xs font-medium text-slate-500 mb-1">Amount (PKR)</label>
                <input
                  id="add-amanat-amount"
                  type="number"
                  step="0.01"
                  min="0"
                  value={addAmanatAmount}
                  onChange={(e) => setAddAmanatAmount(e.target.value)}
                  placeholder="0.00"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                  required
                />
              </div>
              <div>
                <label htmlFor="add-amanat-description" className="block text-xs font-medium text-slate-500 mb-1">Description</label>
                <input
                  id="add-amanat-description"
                  type="text"
                  value={addAmanatDescription}
                  onChange={(e) => setAddAmanatDescription(e.target.value)}
                  placeholder="Optional"
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                />
              </div>
              <div>
                <label htmlFor="add-amanat-date" className="block text-xs font-medium text-slate-500 mb-1">Date</label>
                <input
                  id="add-amanat-date"
                  type="date"
                  value={addAmanatDate || todayISO()}
                  onChange={(e) => setAddAmanatDate(e.target.value)}
                  className="w-full px-3 py-2 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300"
                />
              </div>
              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => !addAmanatSaving && setAddAmanatOpen(false)}
                  className="flex-1 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={addAmanatSaving || !addAmanatCustomerName.trim() || !addAmanatAmount || parseFloat(addAmanatAmount) <= 0}
                  className="flex-1 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
                >
                  {addAmanatSaving ? "Saving…" : "Add"}
                </button>
              </div>
            </form>
          </div>
        </>
      )}

      <style dangerouslySetInnerHTML={{ __html: `
        @keyframes slideInRight {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
      `}} />
    </>
  );
}

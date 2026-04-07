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
import Link from "next/link";

const TX_LABEL: Record<string, string> = {
  credit: "Credit",
  debit: "Payment",
  amanat: "Amanat",
  withdraw: "Withdraw",
  note: "Note",
  pos_sale: "POS Sale",
};

type KhataCustomer = {
  id: number;
  name: string;
  phone: string | null;
  address?: string | null;
  notes?: string | null;
  balance: number;
  transactions?: {
    id: number;
    type: string;
    amount: number;
    balance: number;
    note?: string | null;
    source?: string | null;
    createdAt: string;
  }[];
};

function formatCurrency(n: number): string {
  return Number.isFinite(n)
    ? n.toLocaleString("en-PK", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
    : "0.00";
}

type Props = {
  onClose: () => void;
  /** When true, render as full-page content (no overlay); header shows Back instead of close */
  embedded?: boolean;
};

export function KhataPopup({ onClose, embedded }: Props) {
  const [customers, setCustomers] = useState<KhataCustomer[]>([]);
  const [selected, setSelected] = useState<KhataCustomer | null>(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // AI Alerts
  const [alerts, setAlerts] = useState<{
    overdue: { id: number; name: string; phone: string | null; balance: number; daysSinceLastPayment: number | null }[];
    highBalance: { id: number; name: string; phone: string | null; balance: number }[];
    topDebtors: { id: number; name: string; phone: string | null; balance: number }[];
  } | null>(null);
  const [showAlerts, setShowAlerts] = useState(true);

  // Add customer form
  const [showAddCustomer, setShowAddCustomer] = useState(false);
  const [newName, setNewName] = useState("");
  const [newPhone, setNewPhone] = useState("");
  const [newAddress, setNewAddress] = useState("");
  const [newNotes, setNewNotes] = useState("");

  // Edit customer form
  const [showEditCustomer, setShowEditCustomer] = useState(false);
  const [editName, setEditName] = useState("");
  const [editPhone, setEditPhone] = useState("");
  const [editAddress, setEditAddress] = useState("");
  const [editNotes, setEditNotes] = useState("");

  // Entry modal
  const [showEntryModal, setShowEntryModal] = useState<"credit" | "debit" | "amanat" | "withdraw" | "note" | null>(null);
  const [activeTab, setActiveTab] = useState<"ledger" | "add" | "summary">("ledger");
  const [entryAmount, setEntryAmount] = useState("");
  const [entryNote, setEntryNote] = useState("");

  const inputClass =
    "w-full px-3 py-2.5 text-sm rounded-lg border border-slate-200 focus:outline-none focus:ring-2 focus:ring-slate-300";
  const btnClass =
    "px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50";

  const fetchCustomers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set("q", search.trim());
      const [custRes, alertsRes] = await Promise.all([
        fetch(`/api/khata/customers?${params}`, { credentials: "include" }),
        fetch("/api/khata/alerts", { credentials: "include" }),
      ]);
      const custData = await custRes.json().catch(() => ({}));
      if (!custRes.ok) throw new Error(custData.error || "Failed to load");
      setCustomers(Array.isArray(custData) ? custData : []);

      if (alertsRes.ok) {
        const alertsData = await alertsRes.json();
        setAlerts(alertsData);
      } else {
        setAlerts(null);
      }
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
      setError("Failed to load ledger");
    }
  }, []);

  useEffect(() => {
    fetchCustomers();
  }, [fetchCustomers]);

  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.preventDefault();
        if (showEntryModal) setShowEntryModal(null);
        else if (showAddCustomer) setShowAddCustomer(false);
        else if (showEditCustomer) setShowEditCustomer(false);
        else onClose();
      }
    };
    window.addEventListener("keydown", h);
    return () => window.removeEventListener("keydown", h);
  }, [onClose, showEntryModal, showAddCustomer, showEditCustomer]);

  const handleAddCustomer = async () => {
    if (!newName.trim()) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/khata/customers", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: newName.trim(),
          phone: newPhone.trim() || null,
          address: newAddress.trim() || null,
          notes: newNotes.trim() || null,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed");
      setNewName("");
      setNewPhone("");
      setNewAddress("");
      setNewNotes("");
      setShowAddCustomer(false);
      fetchCustomers();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const handleEditCustomer = async () => {
    if (!selected) return;
    setSaving(true);
    setError(null);
    try {
      const res = await fetch(`/api/khata/customers/${selected.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          name: editName.trim(),
          phone: editPhone.trim() || null,
          address: editAddress.trim() || null,
          notes: editNotes.trim() || null,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      setShowEditCustomer(false);
      fetchCustomer(selected.id);
      fetchCustomers();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const openEdit = () => {
    if (!selected) return;
    setEditName(selected.name);
    setEditPhone(selected.phone || "");
    setEditAddress(selected.address || "");
    setEditNotes(selected.notes || "");
    setShowEditCustomer(true);
  };

  const handleAddEntry = async () => {
    if (!selected || !showEntryModal) return;
    const amt = parseFloat(entryAmount) || 0;
    if (amt <= 0 && showEntryModal !== "note") return;
    if (!["credit", "debit", "amanat", "withdraw", "note"].includes(showEntryModal)) return;

    const type = showEntryModal;
    const amount = showEntryModal === "note" ? 0 : amt;

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/khata/transactions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          customerId: selected.id,
          type,
          amount: type === "note" ? 0 : amount,
          note: entryNote.trim() || null,
        }),
      });
      if (!res.ok) throw new Error("Failed");
      setEntryAmount("");
      setEntryNote("");
      setShowEntryModal(null);
      fetchCustomer(selected.id);
      fetchCustomers();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const whatsappReminder = () => {
    if (!selected?.phone) {
      alert("No phone number");
      return;
    }
    const msg = encodeURIComponent(
      `Assalam-o-Alaikum! Your balance in Khata is Rs ${formatCurrency(selected.balance)}. Please clear at your earliest.`
    );
    window.open(`https://wa.me/${selected.phone.replace(/\D/g, "")}?text=${msg}`, "_blank");
  };

  const printStatement = () => {
    if (!selected) return;
    const printWindow = window.open("", "_blank");
    if (!printWindow) return;
    const rows = (selected.transactions ?? [])
      .map(
        (tx) =>
          `<tr><td>${new Date(tx.createdAt).toLocaleDateString()}</td><td>${TX_LABEL[tx.type] ?? tx.type}</td><td>${tx.type === "note" ? "—" : `${tx.type === "debit" ? "+" : "-"}${formatCurrency(tx.amount)}`}</td><td>${tx.note ?? ""}</td></tr>`
      )
      .join("");
    printWindow.document.write(`
      <!DOCTYPE html><html><head><title>Khata</title></head><body>
      <h2>${selected.name}</h2><p>${selected.phone || ""}</p><p>${selected.address || ""}</p>
      <p><strong>Balance: ${formatCurrency(selected.balance)}</strong></p>
      <table border="1" cellpadding="8" style="border-collapse:collapse;width:100%">
      <tr><th>Date</th><th>Type</th><th>Amount</th><th>Note</th></tr>${rows}</table>
      </body></html>
    `);
    printWindow.document.close();
    printWindow.print();
    printWindow.close();
  };

  const downloadPDF = () => {
    printStatement();
  };

  const wrapperClassName = embedded
    ? "w-full max-w-7xl mx-auto rounded-2xl border border-slate-200 bg-white shadow-xl flex flex-col overflow-hidden min-h-0"
    : "relative w-full max-w-7xl max-h-[95vh] rounded-2xl border border-slate-200 bg-white shadow-2xl flex flex-col overflow-hidden";

  const panelContent = (
    <div
      className={wrapperClassName}
      onClick={embedded ? undefined : (e) => e.stopPropagation()}
    >
      <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 bg-slate-50 shrink-0">
        <h2 className="text-xl font-bold text-slate-900">Digital Khata Pro</h2>
        {embedded ? (
          <Link href="/dashboard" className="text-sm font-medium text-slate-600 hover:text-slate-900 flex items-center gap-1">
            ← Back to dashboard
          </Link>
        ) : (
          <button type="button" onClick={onClose} className="p-2 text-slate-500 hover:text-slate-700">
            ✕
          </button>
        )}
      </div>

        {error && (
          <div className="mx-4 mt-2 p-2 rounded-lg bg-rose-50 text-rose-700 text-sm shrink-0">{error}</div>
        )}

        <div className="flex-1 flex min-h-0">
          {/* LEFT PANEL */}
          <div className="w-full sm:w-80 border-r border-slate-200 flex flex-col shrink-0 bg-slate-50/50">
            <div className="p-3 shrink-0">
              <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                DIGITAL KHATA
              </h3>
              <input
                type="search"
                placeholder="Search Customer"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className={`${inputClass} mb-2`}
              />
              <button
                type="button"
                onClick={() => setShowAddCustomer(true)}
                className={`${btnClass} w-full`}
              >
                + New Customer
              </button>
            </div>

            {/* AI Alerts */}
            {alerts && (alerts.overdue.length > 0 || alerts.highBalance.length > 0 || alerts.topDebtors.length > 0) && (
              <div className="mx-3 mb-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setShowAlerts((v) => !v)}
                  className="flex items-center justify-between w-full py-2 text-left text-sm font-medium text-slate-700 hover:text-slate-900"
                >
                  <span className="flex items-center gap-1.5">
                    <span className="text-amber-500">⚠</span> AI Alerts
                  </span>
                  <span className="text-slate-400">{showAlerts ? "▼" : "▶"}</span>
                </button>
                {showAlerts && (
                  <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/80 p-2 text-xs">
                    {alerts.overdue.length > 0 && (
                      <div>
                        <p className="font-semibold text-amber-800 mb-1">Not paid 15+ days</p>
                        <ul className="space-y-0.5">
                          {alerts.overdue.slice(0, 3).map((a) => (
                            <li key={a.id}>
                              <button
                                type="button"
                                onClick={() => fetchCustomer(a.id)}
                                className="text-left w-full hover:underline text-amber-900"
                              >
                                {a.name} — {formatCurrency(a.balance)}
                                {a.daysSinceLastPayment != null && ` (${a.daysSinceLastPayment}d)`}
                              </button>
                            </li>
                          ))}
                          {alerts.overdue.length > 3 && (
                            <li className="text-amber-700">+{alerts.overdue.length - 3} more</li>
                          )}
                        </ul>
                      </div>
                    )}
                    {alerts.highBalance.length > 0 && (
                      <div>
                        <p className="font-semibold text-amber-800 mb-1">High balance</p>
                        <ul className="space-y-0.5">
                          {alerts.highBalance.slice(0, 2).map((a) => (
                            <li key={a.id}>
                              <button
                                type="button"
                                onClick={() => fetchCustomer(a.id)}
                                className="text-left w-full hover:underline text-amber-900"
                              >
                                {a.name} — {formatCurrency(a.balance)}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                    {alerts.topDebtors.length > 0 && (
                      <div>
                        <p className="font-semibold text-amber-800 mb-1">Top debtors</p>
                        <ul className="space-y-0.5">
                          {alerts.topDebtors.map((a, i) => (
                            <li key={a.id}>
                              <button
                                type="button"
                                onClick={() => fetchCustomer(a.id)}
                                className="text-left w-full hover:underline text-amber-900"
                              >
                                {i + 1}. {a.name} — {formatCurrency(a.balance)}
                              </button>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            <div className="flex-1 overflow-y-auto p-2">
              {loading ? (
                <p className="text-slate-500 text-sm p-4">Loading…</p>
              ) : customers.length === 0 ? (
                <p className="text-slate-500 text-sm p-4">No customers</p>
              ) : (
                <div className="space-y-2">
                  {customers.map((c) => (
                    <button
                      key={c.id}
                      type="button"
                      onClick={() => fetchCustomer(c.id)}
                      className={`w-full px-3 py-2.5 rounded-xl text-left transition-all ${
                        selected?.id === c.id
                          ? "bg-slate-900 text-white shadow-md"
                          : "bg-white border border-slate-200 hover:border-slate-300 hover:shadow-sm"
                      }`}
                    >
                      <div className="font-medium truncate">{c.name}</div>
                      <div className={`text-xs mt-0.5 truncate ${selected?.id === c.id ? "text-slate-300" : "text-slate-500"}`}>
                        {c.phone || "—"}
                      </div>
                      <div className={`text-sm font-semibold mt-1 ${selected?.id === c.id ? "text-white" : c.balance >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                        Balance: {formatCurrency(c.balance)}
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* RIGHT PANEL */}
          <div className="flex-1 flex flex-col min-w-0 overflow-hidden">
            {selected ? (
              <>
                <div className="p-4 border-b border-slate-200 shrink-0">
                  <div className="flex items-start justify-between gap-4">
                    <div>
                      <h3 className="text-lg font-semibold text-slate-900">{selected.name}</h3>
                      <p className="text-sm text-slate-500">{selected.phone || "—"}</p>
                      <p className="text-sm text-slate-500">{selected.address || "—"}</p>
                    </div>
                    <div className={`text-2xl font-bold shrink-0 ${selected.balance >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                      {formatCurrency(selected.balance)}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-2 mt-3">
                    <button
                      type="button"
                      onClick={whatsappReminder}
                      className="px-3 py-1.5 text-sm rounded-lg bg-emerald-100 text-emerald-700 hover:bg-emerald-200"
                    >
                      WhatsApp Reminder
                    </button>
                    <button
                      type="button"
                      onClick={downloadPDF}
                      className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50"
                    >
                      Download PDF
                    </button>
                    <button
                      type="button"
                      onClick={printStatement}
                      className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50"
                    >
                      Print Statement
                    </button>
                    <button type="button" onClick={openEdit} className="px-3 py-1.5 text-sm rounded-lg border border-slate-200 hover:bg-slate-50">
                      Edit Customer
                    </button>
                  </div>
                </div>

                <div className="flex-1 overflow-y-auto p-4">
                  <div className="flex border-b border-slate-200 mb-4">
                    {(["ledger", "add", "summary"] as const).map((tab) => (
                      <button
                        key={tab}
                        type="button"
                        onClick={() => setActiveTab(tab)}
                        className={`px-4 py-2.5 text-sm font-medium border-b-2 -mb-px ${
                          activeTab === tab
                            ? "border-slate-900 text-slate-900"
                            : "border-transparent text-slate-500 hover:text-slate-700"
                        }`}
                      >
                        {tab === "ledger" ? "Ledger" : tab === "add" ? "Add Entry" : "Summary"}
                      </button>
                    ))}
                  </div>

                  {activeTab === "ledger" && (
                    <>
                      <div className="rounded-xl border border-slate-200 overflow-hidden bg-white shadow-sm">
                        <table className="w-full text-sm">
                          <thead className="bg-slate-50">
                            <tr>
                              <th className="text-left px-4 py-2.5 font-medium text-slate-600">Date</th>
                              <th className="text-left px-4 py-2.5 font-medium text-slate-600">Type</th>
                              <th className="text-left px-4 py-2.5 font-medium text-slate-600">Note</th>
                              <th className="text-right px-4 py-2.5 font-medium text-slate-600">Amount</th>
                              <th className="text-right px-4 py-2.5 font-medium text-slate-600">Balance</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(selected.transactions ?? []).length === 0 ? (
                              <tr>
                                <td colSpan={5} className="px-4 py-8 text-center text-slate-500">
                                  No entries
                                </td>
                              </tr>
                            ) : (
                              (selected.transactions ?? []).map((tx) => (
                                <tr key={tx.id} className="border-t border-slate-100">
                                  <td className="px-4 py-2 text-slate-700">
                                    {new Date(tx.createdAt).toLocaleDateString("en-GB", { day: "numeric", month: "short" })}
                                  </td>
                                  <td className="px-4 py-2 text-slate-700">
                                    {TX_LABEL[tx.type] ?? tx.type}
                                  </td>
                                  <td className="px-4 py-2 text-slate-600 text-sm max-w-[120px] truncate">
                                    {tx.note ?? "—"}
                                  </td>
                                  <td className={`px-4 py-2 text-right font-medium ${tx.type === "note" ? "text-slate-500" : ["credit", "pos_sale"].includes(tx.type) ? "text-rose-600" : "text-emerald-600"}`}>
                                    {tx.type === "note" ? "—" : `${["credit", "pos_sale"].includes(tx.type) ? "+" : "-"}${formatCurrency(tx.amount)}`}
                                  </td>
                                  <td className="px-4 py-2 text-right font-medium text-slate-700">
                                    {formatCurrency(tx.balance)}
                                  </td>
                                </tr>
                              ))
                            )}
                          </tbody>
                        </table>
                      </div>
                      <div className="mt-4 p-3 rounded-xl bg-slate-50 border border-slate-200">
                        <span className="text-slate-600">Total Balance: </span>
                        <span className={`font-bold ${selected.balance >= 0 ? "text-emerald-700" : "text-rose-700"}`}>
                          {formatCurrency(selected.balance)}
                        </span>
                      </div>
                    </>
                  )}

                  {activeTab === "add" && (
                    <div className="space-y-4">
                      <div className="flex flex-wrap gap-3">
                        <button
                          type="button"
                          onClick={() => { setShowEntryModal("credit"); setEntryAmount(""); setEntryNote(""); }}
                          className="px-4 py-3 rounded-xl text-sm font-medium bg-rose-100 text-rose-700 hover:bg-rose-200 shadow-sm"
                        >
                          <span className="block font-semibold">Add Credit</span>
                          <span className="block text-xs opacity-90 mt-0.5">Customer bought on loan</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { setShowEntryModal("debit"); setEntryAmount(""); setEntryNote(""); }}
                          className="px-4 py-3 rounded-xl text-sm font-medium bg-emerald-100 text-emerald-700 hover:bg-emerald-200 shadow-sm"
                        >
                          <span className="block font-semibold">Add Payment</span>
                          <span className="block text-xs opacity-90 mt-0.5">Customer paid money</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { setShowEntryModal("amanat"); setEntryAmount(""); setEntryNote(""); }}
                          className="px-4 py-3 rounded-xl text-sm font-medium bg-amber-100 text-amber-700 hover:bg-amber-200 shadow-sm"
                        >
                          <span className="block font-semibold">Add Amanat</span>
                          <span className="block text-xs opacity-90 mt-0.5">Customer deposit</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { setShowEntryModal("withdraw"); setEntryAmount(""); setEntryNote(""); }}
                          className="px-4 py-3 rounded-xl text-sm font-medium bg-slate-100 text-slate-700 hover:bg-slate-200 shadow-sm"
                        >
                          <span className="block font-semibold">Withdraw</span>
                          <span className="block text-xs opacity-90 mt-0.5">Return money to customer</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => { setShowEntryModal("note"); setEntryAmount(""); setEntryNote(""); }}
                          className="px-4 py-3 rounded-xl text-sm font-medium border border-slate-200 hover:bg-slate-50 shadow-sm"
                        >
                          <span className="block font-semibold">+ Note</span>
                        </button>
                      </div>
                    </div>
                  )}

                  {activeTab === "summary" && selected && (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                        <p className="text-xs font-medium text-slate-500 uppercase">Total Credit</p>
                        <p className="text-xl font-bold text-rose-600 mt-1">
                          {formatCurrency(
                            (selected.transactions ?? [])
                              .filter((t) => ["credit", "pos_sale"].includes(t.type))
                              .reduce((s, t) => s + t.amount, 0)
                          )}
                        </p>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                        <p className="text-xs font-medium text-slate-500 uppercase">Total Paid</p>
                        <p className="text-xl font-bold text-emerald-600 mt-1">
                          {formatCurrency(
                            (selected.transactions ?? [])
                              .filter((t) => ["debit", "amanat", "withdraw"].includes(t.type))
                              .reduce((s, t) => s + t.amount, 0)
                          )}
                        </p>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                        <p className="text-xs font-medium text-slate-500 uppercase">Current Balance</p>
                        <p className={`text-xl font-bold mt-1 ${selected.balance >= 0 ? "text-emerald-600" : "text-rose-600"}`}>
                          {formatCurrency(selected.balance)}
                        </p>
                      </div>
                      <div className="p-4 rounded-xl bg-slate-50 border border-slate-200">
                        <p className="text-xs font-medium text-slate-500 uppercase">Last Payment</p>
                        <p className="text-sm font-medium text-slate-700 mt-1">
                          {(() => {
                            const last = (selected.transactions ?? [])
                              .filter((t) => ["debit", "amanat"].includes(t.type))
                              .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())[0];
                            return last ? new Date(last.createdAt).toLocaleDateString() : "—";
                          })()}
                        </p>
                      </div>
                    </div>
                  )}
                </div>
              </>
            ) : (
              <div className="flex-1 flex items-center justify-center text-slate-500 p-8">
                Select a customer from the list
              </div>
            )}
          </div>
        </div>

      {/* Add Customer Modal */}
      {showAddCustomer && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <h3 className="font-semibold text-slate-900 mb-4">New Customer</h3>
            <input type="text" placeholder="Name *" value={newName} onChange={(e) => setNewName(e.target.value)} className={`${inputClass} mb-2`} />
            <input type="text" placeholder="Phone" value={newPhone} onChange={(e) => setNewPhone(e.target.value)} className={`${inputClass} mb-2`} />
            <input type="text" placeholder="Address" value={newAddress} onChange={(e) => setNewAddress(e.target.value)} className={`${inputClass} mb-2`} />
            <input type="text" placeholder="Notes" value={newNotes} onChange={(e) => setNewNotes(e.target.value)} className={inputClass} />
            <div className="flex gap-2 mt-4">
              <button onClick={handleAddCustomer} disabled={saving || !newName.trim()} className={btnClass}>
                {saving ? "Saving…" : "Add"}
              </button>
              <button onClick={() => setShowAddCustomer(false)} className="px-4 py-2.5 text-sm rounded-lg border border-slate-200">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Customer Modal */}
      {showEditCustomer && selected && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <h3 className="font-semibold text-slate-900 mb-4">Edit Customer</h3>
            <input type="text" placeholder="Name *" value={editName} onChange={(e) => setEditName(e.target.value)} className={`${inputClass} mb-2`} />
            <input type="text" placeholder="Phone" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} className={`${inputClass} mb-2`} />
            <input type="text" placeholder="Address" value={editAddress} onChange={(e) => setEditAddress(e.target.value)} className={`${inputClass} mb-2`} />
            <input type="text" placeholder="Notes" value={editNotes} onChange={(e) => setEditNotes(e.target.value)} className={inputClass} />
            <div className="flex gap-2 mt-4">
              <button onClick={handleEditCustomer} disabled={saving} className={btnClass}>
                {saving ? "Saving…" : "Save"}
              </button>
              <button onClick={() => setShowEditCustomer(false)} className="px-4 py-2.5 text-sm rounded-lg border border-slate-200">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Entry Modal */}
      {showEntryModal && (
        <div className="absolute inset-0 bg-black/50 flex items-center justify-center z-10 p-4">
          <div className="bg-white rounded-2xl shadow-xl max-w-md w-full p-6">
            <h3 className="font-semibold text-slate-900 mb-4">
              {showEntryModal === "credit" && "Add Credit — Customer bought on loan"}
              {showEntryModal === "debit" && "Add Payment — Customer paid money"}
              {showEntryModal === "amanat" && "Add Amanat — Customer deposits in advance"}
              {showEntryModal === "withdraw" && "Withdraw — Return money to customer"}
              {showEntryModal === "note" && "Add Note"}
            </h3>
            {showEntryModal !== "note" && (
              <input
                type="number"
                step="0.01"
                min="0"
                placeholder="Amount"
                value={entryAmount}
                onChange={(e) => setEntryAmount(e.target.value)}
                className={`${inputClass} mb-2`}
              />
            )}
            <input
              type="text"
              placeholder="Note (e.g. iPhone 12 Pro Max)"
              value={entryNote}
              onChange={(e) => setEntryNote(e.target.value)}
              className={inputClass}
            />
            <div className="flex gap-2 mt-4">
              <button
                onClick={handleAddEntry}
                disabled={saving || (showEntryModal !== "note" && !entryAmount)}
                className={btnClass}
              >
                {saving ? "Saving…" : "Add"}
              </button>
              <button onClick={() => setShowEntryModal(null)} className="px-4 py-2.5 text-sm rounded-lg border border-slate-200">
                Cancel
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );

  return embedded ? panelContent : (
    <div className="fixed inset-0 z-[9998] flex items-center justify-center p-2 sm:p-4">
      <div className="absolute inset-0 bg-black/50" onClick={onClose} aria-hidden />
      {panelContent}
    </div>
  );
}

"use client";

import React, { useState, useEffect, useCallback, Suspense } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";

type UsedPhone = {
  id: number;
  brand: string;
  model: string;
  storage: string | null;
  color: string | null;
  imei1: string;
  imei2: string | null;
  condition: string;
  purchasePrice: number;
  expectedSalePrice: number;
  status: string;
  purchaseType: string;
  testResults?: Record<string, string> | null;
  seller?: { name: string } | null;
  customer?: { name: string } | null;
  technician?: { id: number; username: string } | null;
};

type Dashboard = {
  usedPhonesInStock: number;
  totalInvestment: number;
  expectedProfit: number;
  soldUsedPhones: number;
  realizedProfit: number;
};

const inputBase =
  "px-3 py-2 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 focus:outline-none focus:ring-2 focus:ring-slate-200";

function formatCurrency(val: number): string {
  return (Number.isFinite(val) ? val : 0).toLocaleString("en-PK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function UsedPhonesContent() {
  const searchParams = useSearchParams();
  const imeiFromUrl = searchParams.get("imei") ?? "";
  const [dashboard, setDashboard] = useState<Dashboard | null>(null);
  const [phones, setPhones] = useState<UsedPhone[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(imeiFromUrl);
  const [statusFilter, setStatusFilter] = useState("");
  const [sellModal, setSellModal] = useState<UsedPhone | null>(null);
  const [testModal, setTestModal] = useState<UsedPhone | null>(null);
  const [salePrice, setSalePrice] = useState("");
  const [selling, setSelling] = useState(false);
  const [staff, setStaff] = useState<{ id: number; username: string }[]>([]);
  const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search) {
        if (/^[0-9]{15}$/.test(search)) params.set("imei", search);
        else params.set("q", search);
      }
      if (statusFilter) params.set("status", statusFilter);
      const [dashRes, listRes] = await Promise.all([
        fetch("/api/used-phones/dashboard", { credentials: "include" }),
        fetch("/api/used-phones?" + params.toString(), { credentials: "include" }),
      ]);
      const [dash, list] = await Promise.all([dashRes.json(), listRes.json()]);
      setDashboard(dash);
      setPhones(Array.isArray(list) ? list : []);
    } catch {
      setPhones([]);
      setDashboard(null);
    } finally {
      setLoading(false);
    }
  }, [search, statusFilter]);

  useEffect(() => {
    if (imeiFromUrl) setSearch(imeiFromUrl);
  }, [imeiFromUrl]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  useEffect(() => {
    fetch("/api/users", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setStaff(Array.isArray(d) ? d : []))
      .catch(() => setStaff([]));
  }, []);

  const TEST_ITEMS = [
    { key: "display", label: "Display" },
    { key: "touch", label: "Touch" },
    { key: "camera", label: "Camera" },
    { key: "speaker", label: "Speaker" },
    { key: "microphone", label: "Microphone" },
    { key: "battery", label: "Battery" },
    { key: "charging", label: "Charging" },
    { key: "faceId", label: "Face ID" },
    { key: "wifi", label: "WiFi" },
  ];

  const [testResults, setTestResults] = useState<Record<string, string>>({});
  const [assigningTech, setAssigningTech] = useState(false);
  const [submittingTest, setSubmittingTest] = useState(false);

  const handleAssignTech = async (phoneId: number, techId: number | null) => {
    setAssigningTech(true);
    try {
      const res = await fetch("/api/used-phones/" + phoneId + "/test", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ assignedTechnician: techId }),
      });
      if (!res.ok) throw new Error("Failed");
      fetchData();
    } catch {
      setToast({ message: "Failed to assign technician", type: "error" });
    } finally {
      setAssigningTech(false);
    }
  };

  const handleSubmitTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testModal) return;
    const hasResults = Object.values(testResults).some((v) => v === "PASS" || v === "FAIL");
    if (!hasResults) {
      setToast({ message: "Mark at least one test item", type: "error" });
      return;
    }
    setSubmittingTest(true);
    setToast(null);
    try {
      const res = await fetch("/api/used-phones/" + testModal.id + "/test", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ testResults }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed");
      setToast({ message: "Test results saved", type: "success" });
      setTestModal(null);
      setTestResults({});
      fetchData();
    } catch (err) {
      setToast({ message: err instanceof Error ? err.message : "Failed", type: "error" });
    } finally {
      setSubmittingTest(false);
    }
  };

  const openTestModal = (p: UsedPhone) => {
    setTestModal(p);
    setTestResults((p.testResults as Record<string, string>) || {});
  };

  const handleSell = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sellModal) return;
    const price = parseFloat(salePrice) || 0;
    if (price <= 0) {
      setToast({ message: "Enter valid sale price", type: "error" });
      return;
    }
    setSelling(true);
    setToast(null);
    try {
      const res = await fetch("/api/used-phones/" + sellModal.id + "/sell", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ salePrice: price }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Failed to record sale");
      setToast({ message: "Sale recorded successfully", type: "success" });
      setSellModal(null);
      setSalePrice("");
      fetchData();
    } catch (err) {
      setToast({
        message: err instanceof Error ? err.message : "Failed to record sale",
        type: "error",
      });
    } finally {
      setSelling(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">Used Phones</h2>
        <div className="flex items-center gap-3">
          <Link
            href="/used-phones/intake"
            className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-sm font-medium hover:bg-emerald-700"
          >
            + Intake
          </Link>
          <Link
            href="/reports/used-phone-profit"
            className="px-4 py-2 rounded-lg border border-slate-200 text-slate-700 text-sm font-medium hover:bg-slate-50"
          >
            Profit Report
          </Link>
        </div>
      </div>

      {toast && (
        <div
          className={
            toast.type === "success"
              ? "rounded-lg px-4 py-3 text-sm bg-emerald-50 text-emerald-800"
              : "rounded-lg px-4 py-3 text-sm bg-rose-50 text-rose-800"
          }
        >
          {toast.message}
        </div>
      )}

      {loading ? (
        <div className="text-slate-500">Loading...</div>
      ) : dashboard ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">In Stock</p>
            <p className="text-2xl font-semibold text-slate-900">{dashboard.usedPhonesInStock}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">Total Investment</p>
            <p className="text-2xl font-semibold text-slate-900">{formatCurrency(dashboard.totalInvestment)}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">Expected Profit</p>
            <p className="text-2xl font-semibold text-emerald-600">{formatCurrency(dashboard.expectedProfit)}</p>
          </div>
          <div className="rounded-lg border border-slate-200 bg-white p-4">
            <p className="text-sm text-slate-500">Sold</p>
            <p className="text-2xl font-semibold text-slate-900">{dashboard.soldUsedPhones}</p>
            <p className="text-xs text-slate-500">Profit: {formatCurrency(dashboard.realizedProfit)}</p>
          </div>
        </div>
      ) : null}

      <div className="flex flex-wrap gap-3">
        <input
          type="search"
          placeholder="Search by IMEI, brand, model, customer..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className={inputBase}
          style={{ minWidth: 220 }}
        />
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className={inputBase}
        >
          <option value="">All statuses</option>
          <option value="PENDING_TEST">Pending Test</option>
          <option value="TESTED">Tested</option>
          <option value="READY_FOR_SALE">Ready for Sale</option>
          <option value="NEEDS_REPAIR">Needs Repair</option>
          <option value="SOLD">Sold</option>
        </select>
      </div>

      <div className="rounded-lg border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead className="bg-slate-50 border-b border-slate-200">
              <tr>
                <th className="text-left px-4 py-3 font-medium text-slate-700">IMEI</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Model</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Condition</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Purchase</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Expected</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Status</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Technician</th>
                <th className="text-left px-4 py-3 font-medium text-slate-700">Seller</th>
                <th className="text-right px-4 py-3 font-medium text-slate-700">Actions</th>
              </tr>
            </thead>
            <tbody>
              {phones.map((p) => (
                <tr key={p.id} className="border-b border-slate-100 hover:bg-slate-50/50">
                  <td className="px-4 py-3">
                    <Link href={"/used-phones/imei-history?imei=" + encodeURIComponent(p.imei1)} className="font-mono text-slate-800 hover:text-slate-600 underline">
                      {p.imei1}
                    </Link>
                  </td>
                  <td className="px-4 py-3">
                    <span className="font-medium">{p.brand}</span> {p.model}
                    {p.storage && <span className="text-slate-500"> {p.storage}</span>}
                  </td>
                  <td className="px-4 py-3">{p.condition}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(p.purchasePrice)}</td>
                  <td className="px-4 py-3 text-right">{formatCurrency(p.expectedSalePrice)}</td>
                  <td className="px-4 py-3">
                    <span
                      className={
                        p.status === "SOLD"
                          ? "inline-flex px-2 py-0.5 rounded text-xs font-medium bg-slate-200 text-slate-700"
                          : p.status === "READY_FOR_SALE"
                            ? "inline-flex px-2 py-0.5 rounded text-xs font-medium bg-emerald-100 text-emerald-800"
                            : p.status === "NEEDS_REPAIR"
                              ? "inline-flex px-2 py-0.5 rounded text-xs font-medium bg-rose-100 text-rose-800"
                              : "inline-flex px-2 py-0.5 rounded text-xs font-medium bg-amber-100 text-amber-800"
                      }
                    >
                      {p.status.replace(/_/g, " ")}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-600 text-xs">
                    {p.technician?.username ?? "-"}
                  </td>
                  <td className="px-4 py-3 text-slate-600">
                    {p.seller?.name ?? p.customer?.name ?? "-"}
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {p.status !== "SOLD" && (
                      <button
                        onClick={() => openTestModal(p)}
                        className="text-slate-600 hover:text-slate-800 font-medium text-sm"
                      >
                        Test
                      </button>
                    )}
                    {p.status === "READY_FOR_SALE" && (
                      <button
                        onClick={() => {
                          setSellModal(p);
                          setSalePrice(String(p.expectedSalePrice));
                        }}
                        className="text-emerald-600 hover:text-emerald-700 font-medium text-sm"
                      >
                        Sell
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {phones.length === 0 && !loading && (
          <div className="p-8 text-center text-slate-500">No used phones found</div>
        )}
      </div>

      {sellModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-md w-full p-6">
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Sell Used Phone</h3>
            <p className="text-sm text-slate-600 mb-4">
              {sellModal.brand} {sellModal.model} - IMEI: {sellModal.imei1}
            </p>
            <p className="text-sm text-slate-600 mb-2">
              Purchase: {formatCurrency(sellModal.purchasePrice)} | Expected: {formatCurrency(sellModal.expectedSalePrice)}
            </p>
            <form onSubmit={handleSell} className="space-y-4">
              <div>
                <label className="block text-sm font-medium text-slate-700 mb-1">Sale Price *</label>
                <input
                  type="number"
                  step="0.01"
                  min="0"
                  value={salePrice}
                  onChange={(e) => setSalePrice(e.target.value)}
                  className={inputBase + " w-full"}
                  required
                />
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => {
                    setSellModal(null);
                    setSalePrice("");
                  }}
                  className="flex-1 py-2 rounded-lg border border-slate-200 text-slate-700 font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={selling}
                  className="flex-1 py-2 rounded-lg bg-emerald-600 text-white font-medium hover:bg-emerald-700 disabled:opacity-50"
                >
                  {selling ? "Saving..." : "Record Sale"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {testModal && (
        <div className="fixed inset-0 bg-black/40 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-lg shadow-xl max-w-lg w-full p-6 max-h-[90vh] overflow-y-auto">
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Testing: {testModal.brand} {testModal.model}</h3>
            <p className="text-sm text-slate-600 mb-4 font-mono">IMEI: {testModal.imei1}</p>

            <div className="mb-4">
              <label className="block text-sm font-medium text-slate-700 mb-2">Assign Technician</label>
              <select
                value={testModal.technician?.id ?? ""}
                onChange={(e) => handleAssignTech(testModal.id, e.target.value ? Number(e.target.value) : null)}
                disabled={assigningTech}
                className={inputBase}
              >
                <option value="">— Select —</option>
                {staff.map((s) => (
                  <option key={s.id} value={s.id}>{s.username}</option>
                ))}
              </select>
            </div>

            <form onSubmit={handleSubmitTest}>
              <label className="block text-sm font-medium text-slate-700 mb-2">Test Checklist</label>
              <div className="grid grid-cols-2 gap-3 mb-4">
                {TEST_ITEMS.map((item) => (
                  <div key={item.key} className="flex items-center justify-between">
                    <span className="text-sm">{item.label}</span>
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setTestResults((r) => ({ ...r, [item.key]: "PASS" }))}
                        className={`px-2 py-1 rounded text-xs font-medium ${testResults[item.key] === "PASS" ? "bg-emerald-600 text-white" : "bg-slate-100 text-slate-600"}`}
                      >
                        PASS
                      </button>
                      <button
                        type="button"
                        onClick={() => setTestResults((r) => ({ ...r, [item.key]: "FAIL" }))}
                        className={`px-2 py-1 rounded text-xs font-medium ${testResults[item.key] === "FAIL" ? "bg-rose-600 text-white" : "bg-slate-100 text-slate-600"}`}
                      >
                        FAIL
                      </button>
                    </div>
                  </div>
                ))}
              </div>
              <div className="flex gap-3">
                <button
                  type="button"
                  onClick={() => { setTestModal(null); setTestResults({}); }}
                  className="flex-1 py-2 rounded-lg border border-slate-200 text-slate-700 font-medium hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingTest}
                  className="flex-1 py-2 rounded-lg bg-slate-900 text-white font-medium hover:bg-slate-800 disabled:opacity-50"
                >
                  {submittingTest ? "Saving..." : "Submit Test"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

export default function UsedPhonesPage() {
  return (
    <Suspense fallback={
      <div className="flex items-center justify-center min-h-[300px]">
        <span className="text-slate-500">Loading used phones…</span>
      </div>
    }>
      <UsedPhonesContent />
    </Suspense>
  );
}

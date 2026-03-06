"use client";

import React, { useState, useEffect, useCallback } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const TABS = [
  { id: "general", label: "General", icon: "M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4" },
  { id: "pos", label: "POS", icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-3 7h3m-3 4h3m-6-4h.01M9 16h.01" },
  { id: "invoice", label: "Invoice", icon: "M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" },
  { id: "inventory", label: "Inventory", icon: "M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" },
  { id: "accounting", label: "Accounting", icon: "M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v2M9 22h6a2 2 0 002-2v-2a2 2 0 00-2-2H9a2 2 0 00-2 2v2a2 2 0 002 2z" },
  { id: "users", label: "Users & Roles", icon: "M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" },
  { id: "security", label: "Security", icon: "M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" },
  { id: "backup", label: "Backup & Restore", icon: "M4 7v10c0 2.21 3.582 4 8 4s8-1.79 8-4V7M4 7c0 2.21 3.582 4 8 4s8-1.79 8-4M4 7c0-2.21 3.582-4 8-4s8 1.79 8 4m0 5c0 2.21-3.582 4-8 4s-8-1.79-8-4" },
  { id: "ai", label: "AI", icon: "M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" },
  { id: "integrations", label: "Integrations", icon: "M8 12h.01M12 12h.01M16 12h.01M21 12c0 4.418-4.03 8-9 8a9.863 9.863 0 01-4.255-.949L3 20l1.395-3.72C3.512 15.042 3 13.574 3 12c0-4.418 4.03-8 9-8s9 3.582 9 8z" },
  { id: "staffPermissions", label: "Staff Permissions", icon: "M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" },
  { id: "staffControls", label: "Staff Controls", icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" },
  { id: "marketing", label: "Marketing", icon: "M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" },
  { id: "islamicFinance", label: "Islamic Finance", icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z", ownerOnly: true },
] as const;

type TabId = (typeof TABS)[number]["id"];

const inputBase =
  "w-full px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-300 focus:border-slate-400 transition-all";
const labelBase = "block text-sm font-medium text-slate-700 mb-1";
const cardBase = "rounded-xl border border-slate-200 bg-white shadow-sm p-6";

function Icon({ path, className }: { path: string; className?: string }) {
  return (
    <svg className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={1.5}>
      <path strokeLinecap="round" strokeLinejoin="round" d={path} />
    </svg>
  );
}

function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center gap-3 cursor-pointer select-none">
      <div
        role="button"
        tabIndex={0}
        onClick={() => onChange(!checked)}
        onKeyDown={(e) => e.key === "Enter" && onChange(!checked)}
        className={`relative w-11 h-6 rounded-full transition-colors ${
          checked ? "bg-slate-800" : "bg-slate-200"
        }`}
      >
        <div
          className={`absolute top-1 w-4 h-4 rounded-full bg-white shadow transition-all duration-200 ${
            checked ? "left-6" : "left-1"
          }`}
        />
      </div>
      <span className="text-sm text-slate-700">{label}</span>
    </label>
  );
}

type SettingsData = Record<string, Record<string, unknown>>;

export default function SettingsPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<TabId>("general");
  const [settings, setSettings] = useState<SettingsData | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [userRole, setUserRole] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/auth/me", { credentials: "include" })
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        const role = String(d?.role ?? "").toUpperCase();
        setUserRole(role);
        if (role && !["OWNER", "MANAGER", "SUPER_ADMIN", "SHOP_ADMIN"].includes(role)) {
          router.replace("/dashboard");
        }
      })
      .catch(() => {});
  }, [router]);

  const fetchSettings = useCallback(async () => {
    const fallback: SettingsData = {
      general: {},
      pos: {},
      invoice: {},
      inventory: {},
      accounting: {},
      users: {},
      security: {},
      backup: {},
      ai: {},
      integrations: {},
      staffPermissions: {},
      staffControls: {},
      marketing: {},
      islamicFinance: {},
    };
    setLoading(true);
    setError(null);
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 10000);

    try {
      const res = await fetch("/api/settings", {
        credentials: "include",
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
      if (!res.ok) throw new Error("Failed to fetch settings");
      const data = await res.json();
      if (data && typeof data === "object" && !Array.isArray(data)) {
        setSettings(data);
      } else {
        setSettings(fallback);
      }
    } catch (err) {
      clearTimeout(timeoutId);
      setError(err instanceof Error ? err.message : "Failed to load settings");
      setSettings(fallback);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSettings();
  }, [fetchSettings]);

  const saveSection = async (section: string, data: Record<string, unknown>) => {
    setSaving(section);
    setError(null);
    try {
      const res = await fetch("/api/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ section, data }),
      });
      if (!res.ok) {
        const j = await res.json().catch(() => ({}));
        throw new Error((j as { error?: string }).error ?? "Failed to save");
      }
      setSettings((prev) => (prev ? { ...prev, [section]: data } : prev));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to save");
    } finally {
      setSaving(null);
    }
  };

  const get = (section: string, key: string) => {
    const s = settings?.[section] as Record<string, unknown> | undefined;
    return s?.[key];
  };

  const setLocal = (section: string, key: string, value: unknown) => {
    setSettings((prev) => {
      if (!prev) return prev;
      const s = { ...(prev[section] as Record<string, unknown> || {}), [key]: value };
      return { ...prev, [section]: s };
    });
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="text-slate-500">Loading settings…</div>
      </div>
    );
  }

  if (error && !settings) {
    return (
      <div className="rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
        {error}
      </div>
    );
  }

  return (
    <div className="flex gap-6">
      {/* Tab sidebar */}
      <aside className="w-56 shrink-0">
        <nav className="sticky top-6 space-y-0.5">
          {TABS.filter((t) => !("ownerOnly" in t && (t as { ownerOnly?: boolean }).ownerOnly) || ["OWNER", "SUPER_ADMIN", "SHOP_ADMIN"].includes(userRole ?? "")).map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors ${
                activeTab === tab.id
                  ? "bg-slate-800 text-white"
                  : "text-slate-600 hover:bg-slate-100 hover:text-slate-900"
              }`}
            >
              <Icon path={tab.icon} className="w-5 h-5 shrink-0" />
              {tab.label}
            </button>
          ))}
        </nav>
      </aside>

      {/* Content */}
      <div className="flex-1 min-w-0">
        {error && (
          <div className="mb-4 rounded-lg bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
            {error}
          </div>
        )}

        {activeTab === "general" && settings && (
          <GeneralTab
            data={settings.general as Record<string, unknown>}
            setLocal={(k, v) => setLocal("general", k, v)}
            onSave={() => saveSection("general", settings.general as Record<string, unknown>)}
            saving={saving === "general"}
            inputBase={inputBase}
            labelBase={labelBase}
            cardBase={cardBase}
            Toggle={Toggle}
          />
        )}
        {activeTab === "pos" && settings && (
          <POSTab
            data={settings.pos as Record<string, unknown>}
            setLocal={(k, v) => setLocal("pos", k, v)}
            onSave={() => saveSection("pos", settings.pos as Record<string, unknown>)}
            saving={saving === "pos"}
            cardBase={cardBase}
            Toggle={Toggle}
          />
        )}
        {activeTab === "invoice" && settings && (
          <InvoiceTab
            data={settings.invoice as Record<string, unknown>}
            setLocal={(k, v) => setLocal("invoice", k, v)}
            onSave={() => saveSection("invoice", settings.invoice as Record<string, unknown>)}
            saving={saving === "invoice"}
            inputBase={inputBase}
            labelBase={labelBase}
            cardBase={cardBase}
            Toggle={Toggle}
          />
        )}
        {activeTab === "inventory" && settings && (
          <InventoryTab
            data={settings.inventory as Record<string, unknown>}
            setLocal={(k, v) => setLocal("inventory", k, v)}
            onSave={() => saveSection("inventory", settings.inventory as Record<string, unknown>)}
            saving={saving === "inventory"}
            cardBase={cardBase}
            inputBase={inputBase}
            labelBase={labelBase}
            Toggle={Toggle}
          />
        )}
        {activeTab === "accounting" && settings && (
          <AccountingTab
            data={settings.accounting as Record<string, unknown>}
            setLocal={(k, v) => setLocal("accounting", k, v)}
            onSave={() => saveSection("accounting", settings.accounting as Record<string, unknown>)}
            saving={saving === "accounting"}
            inputBase={inputBase}
            labelBase={labelBase}
            cardBase={cardBase}
            Toggle={Toggle}
          />
        )}
        {activeTab === "users" && settings && (
          <UsersTab
            data={settings.users as Record<string, unknown>}
            setLocal={(k, v) => setLocal("users", k, v)}
            onSave={() => saveSection("users", settings.users as Record<string, unknown>)}
            saving={saving === "users"}
            cardBase={cardBase}
            Toggle={Toggle}
          />
        )}
        {activeTab === "security" && settings && (
          <SecurityTab
            data={settings.security as Record<string, unknown>}
            setLocal={(k, v) => setLocal("security", k, v)}
            onSave={() => saveSection("security", settings.security as Record<string, unknown>)}
            saving={saving === "security"}
            cardBase={cardBase}
            inputBase={inputBase}
            labelBase={labelBase}
            Toggle={Toggle}
          />
        )}
        {activeTab === "backup" && settings && (
          <BackupTab
            data={settings.backup as Record<string, unknown>}
            setLocal={(k, v) => setLocal("backup", k, v)}
            onSave={(overrides) =>
              saveSection("backup", { ...(settings.backup as Record<string, unknown>), ...overrides })
            }
            saving={saving === "backup"}
            cardBase={cardBase}
            inputBase={inputBase}
            labelBase={labelBase}
            Toggle={Toggle}
          />
        )}
        {activeTab === "ai" && settings && (
          <AITab
            data={settings.ai as Record<string, unknown>}
            setLocal={(k, v) => setLocal("ai", k, v)}
            onSave={() => saveSection("ai", settings.ai as Record<string, unknown>)}
            saving={saving === "ai"}
            cardBase={cardBase}
            inputBase={inputBase}
            labelBase={labelBase}
            Toggle={Toggle}
          />
        )}
        {activeTab === "integrations" && settings && (
          <IntegrationsTab
            data={settings.integrations as Record<string, unknown>}
            setLocal={(k, v) => setLocal("integrations", k, v)}
            onSave={() => saveSection("integrations", settings.integrations as Record<string, unknown>)}
            saving={saving === "integrations"}
            cardBase={cardBase}
            Toggle={Toggle}
          />
        )}
        {activeTab === "staffPermissions" && settings && (
          <StaffPermissionsTab
            data={settings.staffPermissions as Record<string, unknown>}
            setLocal={(k, v) => setLocal("staffPermissions", k, v)}
            onSave={() => saveSection("staffPermissions", settings.staffPermissions as Record<string, unknown>)}
            saving={saving === "staffPermissions"}
            cardBase={cardBase}
            Toggle={Toggle}
          />
        )}
        {activeTab === "staffControls" && settings && (
          <StaffControlsTab
            data={{
              enableBreakMode: false,
              enableDeviceLock: false,
              enableNotifications: false,
              enableStaffChat: false,
              enablePenaltySystem: false,
              ...(settings.staffControls as Record<string, unknown>),
            }}
            setLocal={(k, v) => setLocal("staffControls", k, v)}
            onSave={() => saveSection("staffControls", settings.staffControls as Record<string, unknown>)}
            saving={saving === "staffControls"}
            cardBase={cardBase}
            Toggle={Toggle}
          />
        )}
        {activeTab === "islamicFinance" && settings && (
          <IslamicFinanceTab
            data={settings.islamicFinance as Record<string, unknown>}
            setLocal={(k, v) => setLocal("islamicFinance", k, v)}
            onSave={() => saveSection("islamicFinance", settings.islamicFinance as Record<string, unknown>)}
            saving={saving === "islamicFinance"}
            inputBase={inputBase}
            labelBase={labelBase}
            cardBase={cardBase}
          />
        )}
        {activeTab === "marketing" && settings && (
          <div className={cardBase}>
            <h2 className="text-lg font-semibold text-slate-900 mb-4">Marketing</h2>
            <div className="space-y-4">
              <Toggle
                checked={!!(settings.marketing as Record<string, unknown>)?.enableLuckyDraw}
                onChange={(v) => setLocal("marketing", "enableLuckyDraw", v)}
                label="Enable Lucky Draw"
              />
              <p className="text-sm text-slate-600">
                When enabled, the Lucky Draw menu appears and POS can run promotional campaigns.
              </p>
              <button
                type="button"
                onClick={() => saveSection("marketing", settings.marketing as Record<string, unknown>)}
                disabled={saving === "marketing"}
                className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm font-medium hover:bg-slate-700 disabled:opacity-50"
              >
                {saving === "marketing" ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// --- Tab components ---

function GeneralTab({
  data,
  setLocal,
  onSave,
  saving,
  inputBase,
  labelBase,
  cardBase,
  Toggle,
}: {
  data: Record<string, unknown>;
  setLocal: (k: string, v: unknown) => void;
  onSave: () => void;
  saving: boolean;
  inputBase: string;
  labelBase: string;
  cardBase: string;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  const currencies = ["PKR", "USD", "EUR", "GBP", "AED", "SAR"];
  const timezones = ["Asia/Karachi", "Asia/Dubai", "UTC", "America/New_York", "Europe/London"];

  return (
    <div className={cardBase}>
      <h2 className="text-lg font-semibold text-slate-900 mb-4">General / Shop Settings</h2>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
        <div>
          <label className={labelBase}>Shop Name</label>
          <input
            type="text"
            className={inputBase}
            value={String(data.shopName ?? "")}
            onChange={(e) => setLocal("shopName", e.target.value)}
            placeholder="My Shop"
          />
        </div>
        <div>
          <label className={labelBase}>Shop Logo URL</label>
          <input
            type="text"
            className={inputBase}
            value={String(data.shopLogo ?? "")}
            onChange={(e) => setLocal("shopLogo", e.target.value || null)}
            placeholder="https://..."
          />
        </div>
        <div>
          <label className={labelBase}>Owner Name</label>
          <input
            type="text"
            className={inputBase}
            value={String(data.ownerName ?? "")}
            onChange={(e) => setLocal("ownerName", e.target.value)}
          />
        </div>
        <div>
          <label className={labelBase}>Phone</label>
          <input
            type="tel"
            className={inputBase}
            value={String(data.phone ?? "")}
            onChange={(e) => setLocal("phone", e.target.value)}
          />
        </div>
        <div>
          <label className={labelBase}>Email</label>
          <input
            type="email"
            className={inputBase}
            value={String(data.email ?? "")}
            onChange={(e) => setLocal("email", e.target.value)}
          />
        </div>
        <div>
          <label className={labelBase}>Address</label>
          <input
            type="text"
            className={inputBase}
            value={String(data.address ?? "")}
            onChange={(e) => setLocal("address", e.target.value)}
          />
        </div>
        <div>
          <label className={labelBase}>City</label>
          <input
            type="text"
            className={inputBase}
            value={String(data.city ?? "")}
            onChange={(e) => setLocal("city", e.target.value)}
          />
        </div>
        <div>
          <label className={labelBase}>Country</label>
          <input
            type="text"
            className={inputBase}
            value={String(data.country ?? "")}
            onChange={(e) => setLocal("country", e.target.value)}
          />
        </div>
        <div>
          <label className={labelBase}>Currency</label>
          <select
            className={inputBase}
            value={String(data.currency ?? "PKR")}
            onChange={(e) => setLocal("currency", e.target.value)}
          >
            {currencies.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelBase}>Timezone</label>
          <select
            className={inputBase}
            value={String(data.timezone ?? "Asia/Karachi")}
            onChange={(e) => setLocal("timezone", e.target.value)}
          >
            {timezones.map((t) => (
              <option key={t} value={t}>{t}</option>
            ))}
          </select>
        </div>
      </div>
      <button
        onClick={onSave}
        disabled={saving}
        className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save Settings"}
      </button>
    </div>
  );
}

function POSTab({
  data,
  setLocal,
  onSave,
  saving,
  cardBase,
  Toggle,
}: {
  data: Record<string, unknown>;
  setLocal: (k: string, v: unknown) => void;
  onSave: () => void;
  saving: boolean;
  cardBase: string;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  return (
    <div className={cardBase}>
      <h2 className="text-lg font-semibold text-slate-900 mb-4">POS Settings</h2>
      <div className="space-y-4 mb-6">
        <Toggle
          checked={!!data.enableImeiScan}
          onChange={(v) => setLocal("enableImeiScan", v)}
          label="Enable IMEI Scan"
        />
        <Toggle
          checked={!!data.allowManualImeiEntry}
          onChange={(v) => setLocal("allowManualImeiEntry", v)}
          label="Allow Manual IMEI Entry"
        />
        <Toggle
          checked={!!data.autoAddScannedImei}
          onChange={(v) => setLocal("autoAddScannedImei", v)}
          label="Auto Add Scanned IMEI"
        />
        <Toggle
          checked={!!data.autoPrintInvoice}
          onChange={(v) => setLocal("autoPrintInvoice", v)}
          label="Auto Print Invoice"
        />
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Default Payment Method</label>
          <select
            className="w-full max-w-xs px-4 py-2.5 text-sm rounded-lg border border-slate-200 bg-white"
            value={String(data.defaultPaymentMethod ?? "Cash")}
            onChange={(e) => setLocal("defaultPaymentMethod", e.target.value)}
          >
            <option value="Cash">Cash</option>
            <option value="Bank">Bank</option>
            <option value="Credit">Credit</option>
          </select>
        </div>
        <Toggle
          checked={!!data.enableExchangePhone}
          onChange={(v) => setLocal("enableExchangePhone", v)}
          label="Enable Exchange Phone"
        />
        <Toggle
          checked={!!data.enableUsedPhonePurchase}
          onChange={(v) => setLocal("enableUsedPhonePurchase", v)}
          label="Enable Used Phone Purchase"
        />
      </div>
      <button
        onClick={onSave}
        disabled={saving}
        className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save Settings"}
      </button>
    </div>
  );
}

function InvoiceTab({
  data,
  setLocal,
  onSave,
  saving,
  inputBase,
  labelBase,
  cardBase,
  Toggle,
}: {
  data: Record<string, unknown>;
  setLocal: (k: string, v: unknown) => void;
  onSave: () => void;
  saving: boolean;
  inputBase: string;
  labelBase: string;
  cardBase: string;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  return (
    <div className={cardBase}>
      <h2 className="text-lg font-semibold text-slate-900 mb-4">Invoice Settings</h2>
      <div className="space-y-4 mb-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className={labelBase}>Invoice Prefix</label>
            <input
              type="text"
              className={inputBase}
              value={String(data.invoicePrefix ?? "INV")}
              onChange={(e) => setLocal("invoicePrefix", e.target.value)}
              placeholder="INV"
            />
          </div>
          <div>
            <label className={labelBase}>Invoice Start Number</label>
            <input
              type="number"
              className={inputBase}
              value={Number(data.invoiceStartNumber ?? 1)}
              onChange={(e) => setLocal("invoiceStartNumber", parseInt(e.target.value, 10) || 1)}
              min={1}
            />
          </div>
        </div>
        <Toggle checked={!!data.showShopLogo} onChange={(v) => setLocal("showShopLogo", v)} label="Show Shop Logo" />
        <Toggle checked={!!data.showWarranty} onChange={(v) => setLocal("showWarranty", v)} label="Show Warranty" />
        <Toggle checked={!!data.showImeiOnInvoice} onChange={(v) => setLocal("showImeiOnInvoice", v)} label="Show IMEI on Invoice" />
        <div>
          <label className={labelBase}>Footer Message</label>
          <textarea
            className={inputBase}
            rows={2}
            value={String(data.footerMessage ?? "Thank you for shopping with us")}
            onChange={(e) => setLocal("footerMessage", e.target.value)}
            placeholder="Thank you for shopping with us"
          />
        </div>
        <div>
          <label className={labelBase}>Receipt Paper Size</label>
          <select
            className={inputBase + " max-w-xs"}
            value={String(data.receiptPaperSize ?? "80mm")}
            onChange={(e) => setLocal("receiptPaperSize", e.target.value)}
          >
            <option value="80mm">80mm</option>
            <option value="58mm">58mm</option>
            <option value="A4">A4</option>
          </select>
        </div>
      </div>
      <button
        onClick={onSave}
        disabled={saving}
        className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save Settings"}
      </button>
    </div>
  );
}

function InventoryTab({
  data,
  setLocal,
  onSave,
  saving,
  cardBase,
  inputBase,
  labelBase,
  Toggle,
}: {
  data: Record<string, unknown>;
  setLocal: (k: string, v: unknown) => void;
  onSave: () => void;
  saving: boolean;
  cardBase: string;
  inputBase: string;
  labelBase: string;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  return (
    <div className={cardBase}>
      <h2 className="text-lg font-semibold text-slate-900 mb-4">Inventory Settings</h2>
      <div className="space-y-4 mb-6">
        <Toggle checked={!!data.lowStockAlert} onChange={(v) => setLocal("lowStockAlert", v)} label="Low Stock Alert" />
        <div>
          <label className={labelBase}>Minimum Stock Level</label>
          <input
            type="number"
            className={inputBase + " max-w-xs"}
            value={Number(data.minimumStockLevel ?? 3)}
            onChange={(e) => setLocal("minimumStockLevel", parseInt(e.target.value, 10) || 0)}
            min={0}
          />
          <p className="text-xs text-slate-500 mt-1">Alert when stock falls below this level</p>
        </div>
        <Toggle checked={!!data.allowNegativeStock} onChange={(v) => setLocal("allowNegativeStock", v)} label="Allow Negative Stock" />
        <Toggle checked={!!data.enableImeiTracking} onChange={(v) => setLocal("enableImeiTracking", v)} label="Enable IMEI Tracking" />
        <Toggle checked={!!data.autoStockUpdate} onChange={(v) => setLocal("autoStockUpdate", v)} label="Auto Stock Update" />
      </div>
      <button
        onClick={onSave}
        disabled={saving}
        className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save Settings"}
      </button>
    </div>
  );
}

const ZAKAT_MONTHS = [
  "Muharram", "Safar", "Rabi al-Awwal", "Rabi al-Thani", "Jumada", "Jumada al-Thani",
  "Rajab", "Shaban", "Ramadan", "Shawwal", "Dhu al-Qadah", "Dhu al-Hijjah",
];

function IslamicFinanceTab({
  data,
  setLocal,
  onSave,
  saving,
  inputBase,
  labelBase,
  cardBase,
}: {
  data: Record<string, unknown>;
  setLocal: (k: string, v: unknown) => void;
  onSave: () => void;
  saving: boolean;
  inputBase: string;
  labelBase: string;
  cardBase: string;
}) {
  return (
    <div className={cardBase}>
      <h2 className="text-lg font-semibold text-slate-900 mb-4">Zakat Settings</h2>
      <p className="text-sm text-slate-600 mb-6">Configure zakat calculation and reminder preferences.</p>
      <div className="space-y-4 mb-6">
        <div>
          <label className={labelBase}>Zakat Rate (%)</label>
          <input
            type="number"
            step="0.1"
            min="0"
            max="100"
            className={inputBase + " max-w-xs"}
            value={Number(data.zakatRate ?? 2.5)}
            onChange={(e) => setLocal("zakatRate", parseFloat(e.target.value) || 2.5)}
          />
          <p className="text-xs text-slate-500 mt-1">Default 2.5%</p>
        </div>
        <div>
          <label className={labelBase}>Zakat Month</label>
          <select
            className={inputBase + " max-w-xs"}
            value={String(data.zakatMonth ?? "Ramadan")}
            onChange={(e) => setLocal("zakatMonth", e.target.value)}
          >
            {ZAKAT_MONTHS.map((m) => (
              <option key={m} value={m}>{m}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelBase}>Zakat Day</label>
          <input
            type="number"
            min="1"
            max="30"
            className={inputBase + " max-w-xs"}
            value={Number(data.zakatDay ?? 15)}
            onChange={(e) => setLocal("zakatDay", parseInt(e.target.value, 10) || 15)}
          />
        </div>
        <div>
          <label className={labelBase}>Reminder Days Before</label>
          <input
            type="number"
            min="1"
            max="60"
            className={inputBase + " max-w-xs"}
            value={Number(data.reminderDaysBefore ?? 10)}
            onChange={(e) => setLocal("reminderDaysBefore", parseInt(e.target.value, 10) || 10)}
          />
          <p className="text-xs text-slate-500 mt-1">Show reminder this many days before zakat due date</p>
        </div>
      </div>
      <button
        onClick={onSave}
        disabled={saving}
        className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save Settings"}
      </button>
    </div>
  );
}

function AccountingTab({
  data,
  setLocal,
  onSave,
  saving,
  inputBase,
  labelBase,
  cardBase,
  Toggle,
}: {
  data: Record<string, unknown>;
  setLocal: (k: string, v: unknown) => void;
  onSave: () => void;
  saving: boolean;
  inputBase: string;
  labelBase: string;
  cardBase: string;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  const [accounts, setAccounts] = useState<{ id: number; name: string; type: string }[]>([]);
  const [chartAccounts, setChartAccounts] = useState<{ id: number; name: string; code: string; type: string }[]>([]);

  useEffect(() => {
    fetch("/api/accounts", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setAccounts(Array.isArray(d) ? d : []))
      .catch(() => setAccounts([]));
    fetch("/api/chart-of-accounts", { credentials: "include" })
      .then((r) => r.json())
      .then((d) => setChartAccounts(Array.isArray(d) ? d : []))
      .catch(() => setChartAccounts([]));
  }, []);

  const cashAccounts = accounts.filter((a) => a.type === "CASH");
  const bankAccounts = accounts.filter((a) => a.type === "BANK");
  const incomeAccounts = chartAccounts.filter((a) => a.type === "INCOME");
  const expenseAccounts = chartAccounts.filter((a) => a.type === "EXPENSE");

  return (
    <div className={cardBase}>
      <h2 className="text-lg font-semibold text-slate-900 mb-4">Accounting Settings</h2>
      <div className="space-y-4 mb-6">
        <div>
          <label className={labelBase}>Default Cash Account</label>
          <select
            className={inputBase + " max-w-md"}
            value={String(data.defaultCashAccountId ?? "")}
            onChange={(e) => setLocal("defaultCashAccountId", e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">— Select —</option>
            {cashAccounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelBase}>Default Bank Account</label>
          <select
            className={inputBase + " max-w-md"}
            value={String(data.defaultBankAccountId ?? "")}
            onChange={(e) => setLocal("defaultBankAccountId", e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">— Select —</option>
            {bankAccounts.map((a) => (
              <option key={a.id} value={a.id}>{a.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelBase}>Default Sales Account</label>
          <select
            className={inputBase + " max-w-md"}
            value={String(data.defaultSalesAccountId ?? "")}
            onChange={(e) => setLocal("defaultSalesAccountId", e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">— Select —</option>
            {incomeAccounts.map((a) => (
              <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
            ))}
          </select>
        </div>
        <div>
          <label className={labelBase}>Default Purchase Account</label>
          <select
            className={inputBase + " max-w-md"}
            value={String(data.defaultPurchaseAccountId ?? "")}
            onChange={(e) => setLocal("defaultPurchaseAccountId", e.target.value ? Number(e.target.value) : null)}
          >
            <option value="">— Select —</option>
            {expenseAccounts.map((a) => (
              <option key={a.id} value={a.id}>{a.code} - {a.name}</option>
            ))}
          </select>
        </div>
        <Toggle checked={!!data.enableCreditSales} onChange={(v) => setLocal("enableCreditSales", v)} label="Enable Credit Sales" />
        <div>
          <label className={labelBase}>Default Credit Limit</label>
          <input
            type="number"
            className={inputBase + " max-w-xs"}
            value={Number(data.defaultCreditLimit ?? 50000)}
            onChange={(e) => setLocal("defaultCreditLimit", parseFloat(e.target.value) || 0)}
            min={0}
          />
        </div>
        <Toggle checked={!!data.autoJournalEntryCreation} onChange={(v) => setLocal("autoJournalEntryCreation", v)} label="Auto Journal Entry Creation" />
      </div>
      <button
        onClick={onSave}
        disabled={saving}
        className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save Settings"}
      </button>
    </div>
  );
}

function UsersTab({
  data,
  setLocal,
  onSave,
  saving,
  cardBase,
  Toggle,
}: {
  data: Record<string, unknown>;
  setLocal: (k: string, v: unknown) => void;
  onSave: () => void;
  saving: boolean;
  cardBase: string;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  const perms = (data.permissions as Record<string, boolean>) || {};
  const setPerm = (k: string, v: boolean) => setLocal("permissions", { ...perms, [k]: v });

  return (
    <div className={cardBase}>
      <h2 className="text-lg font-semibold text-slate-900 mb-4">Users & Role Settings</h2>
      <p className="text-sm text-slate-600 mb-4">
        Roles: Owner, Manager, Cashier, Technician. Configure default permissions below.
      </p>
      <div className="space-y-4 mb-6">
        <Toggle checked={!!perms.sales} onChange={(v) => setPerm("sales", v)} label="Sales" />
        <Toggle checked={!!perms.purchase} onChange={(v) => setPerm("purchase", v)} label="Purchase" />
        <Toggle checked={!!perms.inventory} onChange={(v) => setPerm("inventory", v)} label="Inventory" />
        <Toggle checked={!!perms.reports} onChange={(v) => setPerm("reports", v)} label="Reports" />
        <Toggle checked={!!perms.settings} onChange={(v) => setPerm("settings", v)} label="Settings" />
      </div>
      <button
        onClick={onSave}
        disabled={saving}
        className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save Settings"}
      </button>
    </div>
  );
}

function SecurityTab({
  data,
  setLocal,
  onSave,
  saving,
  cardBase,
  inputBase,
  labelBase,
  Toggle,
}: {
  data: Record<string, unknown>;
  setLocal: (k: string, v: unknown) => void;
  onSave: () => void;
  saving: boolean;
  cardBase: string;
  inputBase: string;
  labelBase: string;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  return (
    <div className={cardBase}>
      <h2 className="text-lg font-semibold text-slate-900 mb-4">Security Settings</h2>
      <div className="space-y-4 mb-6">
        <div>
          <label className={labelBase}>Auto Logout Time (minutes)</label>
          <input
            type="number"
            className={inputBase + " max-w-xs"}
            value={Number(data.autoLogoutMinutes ?? 30)}
            onChange={(e) => setLocal("autoLogoutMinutes", parseInt(e.target.value, 10) || 30)}
            min={5}
            max={480}
          />
        </div>
        <div>
          <label className={labelBase}>Password Minimum Length</label>
          <input
            type="number"
            className={inputBase + " max-w-xs"}
            value={Number(data.passwordMinLength ?? 8)}
            onChange={(e) => setLocal("passwordMinLength", parseInt(e.target.value, 10) || 8)}
            min={6}
            max={32}
          />
        </div>
        <Toggle checked={!!data.enableTwoFactorAuth} onChange={(v) => setLocal("enableTwoFactorAuth", v)} label="Enable Two-Factor Authentication" />
        <Toggle checked={!!data.enableAuditLog} onChange={(v) => setLocal("enableAuditLog", v)} label="Enable Audit Log" />
      </div>
      <button
        onClick={onSave}
        disabled={saving}
        className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save Settings"}
      </button>
    </div>
  );
}

function BackupTab({
  data,
  setLocal,
  onSave,
  saving,
  cardBase,
  inputBase,
  labelBase,
  Toggle,
}: {
  data: Record<string, unknown>;
  setLocal: (k: string, v: unknown) => void;
  onSave: (overrides?: Record<string, unknown>) => void;
  saving: boolean;
  cardBase: string;
  inputBase: string;
  labelBase: string;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  const lastBackup = data.lastBackupAt as string | null;
  const [backingUp, setBackingUp] = useState(false);

  const handleManualBackup = async () => {
    setBackingUp(true);
    try {
      const res = await fetch("/api/backup/create", { method: "POST", credentials: "include" });
      if (!res.ok) {
        const d = await res.json().catch(() => ({}));
        throw new Error(d.error || "Backup failed");
      }
      onSave({ lastBackupAt: new Date().toISOString() });
    } finally {
      setBackingUp(false);
    }
  };

  return (
    <div className={cardBase}>
      <h2 className="text-lg font-semibold text-slate-900 mb-4">Backup & Data Management</h2>
      <div className="space-y-4 mb-6">
        <div className="flex items-center gap-4 flex-wrap">
          <button
            onClick={handleManualBackup}
            disabled={backingUp}
            className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {backingUp ? "Backing up…" : "Manual Backup"}
          </button>
          <Link
            href="/settings/backup"
            className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
          >
            Backup & Restore
          </Link>
          {lastBackup && (
            <span className="text-sm text-slate-500">
              Last backup: {new Date(lastBackup).toLocaleString()}
            </span>
          )}
        </div>
        <Toggle checked={!!data.autoBackupDaily} onChange={(v) => setLocal("autoBackupDaily", v)} label="Auto Backup Daily" />
        <Toggle checked={!!data.cloudBackupEnable} onChange={(v) => setLocal("cloudBackupEnable", v)} label="Cloud Backup Enable" />
        <p className="text-sm text-slate-500">Automatic backups run daily at 2 AM. Files saved to /backups folder.</p>
      </div>
      <button
        onClick={() => onSave()}
        disabled={saving}
        className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save Settings"}
      </button>
    </div>
  );
}

function AITab({
  data,
  setLocal,
  onSave,
  saving,
  cardBase,
  inputBase,
  labelBase,
  Toggle,
}: {
  data: Record<string, unknown>;
  setLocal: (k: string, v: unknown) => void;
  onSave: () => void;
  saving: boolean;
  cardBase: string;
  inputBase: string;
  labelBase: string;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  return (
    <div className={cardBase}>
      <h2 className="text-lg font-semibold text-slate-900 mb-4">AI Settings</h2>
      <div className="space-y-4 mb-6">
        <Toggle checked={!!data.enableAiCeo} onChange={(v) => setLocal("enableAiCeo", v)} label="Enable AI CEO System" />
        <Toggle checked={!!data.enableProfitIntelligence} onChange={(v) => setLocal("enableProfitIntelligence", v)} label="Enable Profit Intelligence" />
        <Toggle checked={!!data.enableStockPrediction} onChange={(v) => setLocal("enableStockPrediction", v)} label="Enable Stock Prediction" />
        <Toggle checked={!!data.enableDealerRiskAlerts} onChange={(v) => setLocal("enableDealerRiskAlerts", v)} label="Enable Dealer Risk Alerts" />
        <div>
          <label className={labelBase}>AI Analysis Frequency (hours)</label>
          <input
            type="number"
            className={inputBase + " max-w-xs"}
            value={Number(data.analysisFrequencyHours ?? 6)}
            onChange={(e) => setLocal("analysisFrequencyHours", parseInt(e.target.value, 10) || 6)}
            min={1}
            max={24}
          />
          <p className="text-xs text-slate-500 mt-1">Run AI analysis every N hours</p>
        </div>
      </div>
      <button
        onClick={onSave}
        disabled={saving}
        className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save Settings"}
      </button>
    </div>
  );
}

function IntegrationsTab({
  data,
  setLocal,
  onSave,
  saving,
  cardBase,
  Toggle,
}: {
  data: Record<string, unknown>;
  setLocal: (k: string, v: unknown) => void;
  onSave: () => void;
  saving: boolean;
  cardBase: string;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  return (
    <div className={cardBase}>
      <h2 className="text-lg font-semibold text-slate-900 mb-4">Integration Settings</h2>
      <p className="text-sm text-slate-600 mb-4">
        Configure external integrations for invoices, notifications, and payments.
      </p>
      <div className="space-y-4 mb-6">
        <Toggle
          checked={!!data.whatsappInvoiceSend}
          onChange={(v) => setLocal("whatsappInvoiceSend", v)}
          label="WhatsApp Invoice Send (send invoice to customer WhatsApp)"
        />
        <Toggle checked={!!data.smsNotifications} onChange={(v) => setLocal("smsNotifications", v)} label="SMS Notifications" />
        <Toggle checked={!!data.paymentGateway} onChange={(v) => setLocal("paymentGateway", v)} label="Payment Gateway" />
        <Toggle checked={!!data.cloudSync} onChange={(v) => setLocal("cloudSync", v)} label="Cloud Sync" />
      </div>
      <button
        onClick={onSave}
        disabled={saving}
        className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save Settings"}
      </button>
    </div>
  );
}

function StaffControlsTab({
  data,
  setLocal,
  onSave,
  saving,
  cardBase,
  Toggle,
}: {
  data: Record<string, unknown>;
  setLocal: (k: string, v: unknown) => void;
  onSave: () => void;
  saving: boolean;
  cardBase: string;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  return (
    <div className={cardBase}>
      <h2 className="text-lg font-semibold text-slate-900 mb-4">Staff Controls</h2>
      <p className="text-sm text-slate-600 mb-4">
        Enterprise-level staff features. All options controlled by owner. Enable break tracking, device lock, notifications, internal chat, and penalty system.
      </p>
      <div className="space-y-4 mb-6">
        <Toggle
          checked={!!data.enableBreakMode}
          onChange={(v) => setLocal("enableBreakMode", v)}
          label="Enable Break Mode"
        />
        <p className="text-xs text-slate-500 ml-14">Staff can start/end breaks. Tracked in attendance report.</p>
        <Toggle
          checked={!!data.enableDeviceLock}
          onChange={(v) => setLocal("enableDeviceLock", v)}
          label="Enable Device Lock"
        />
        <p className="text-xs text-slate-500 ml-14">Staff can login only from approved devices.</p>
        <Toggle
          checked={!!data.enableNotifications}
          onChange={(v) => setLocal("enableNotifications", v)}
          label="Enable Notifications"
        />
        <p className="text-xs text-slate-500 ml-14">Notification center on staff dashboard (tasks, audits, stock, admin messages).</p>
        <Toggle
          checked={!!data.enableStaffChat}
          onChange={(v) => setLocal("enableStaffChat", v)}
          label="Enable Staff Chat"
        />
        <p className="text-xs text-slate-500 ml-14">Admin/owner can send messages to staff.</p>
        <Toggle
          checked={!!data.enablePenaltySystem}
          onChange={(v) => setLocal("enablePenaltySystem", v)}
          label="Enable Penalty System"
        />
        <p className="text-xs text-slate-500 ml-14">Apply penalties (late arrival, inventory mistake, etc.). Deducted from salary.</p>
      </div>
      <button
        onClick={onSave}
        disabled={saving}
        className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save Settings"}
      </button>
    </div>
  );
}

const STAFF_PERMISSION_OPTIONS: { key: string; label: string }[] = [
  { key: "allowStaffPosSale", label: "Allow Staff POS Sale" },
  { key: "allowStaffUsedPhonePurchase", label: "Allow Staff Used Phone Purchase" },
  { key: "allowStaffViewSalePrice", label: "Allow Staff View Sale Price" },
  { key: "allowStaffCommission", label: "Allow Staff Commission" },
  { key: "allowStaffDailyAllowance", label: "Allow Staff Daily Allowance" },
  { key: "allowStaffCashDrawer", label: "Allow Staff Cash Drawer" },
  { key: "allowStaffTaskAssignment", label: "Allow Staff Task Assignment" },
  { key: "allowStaffLeaveRequests", label: "Allow Staff Leave Requests" },
  { key: "allowStaffStockAudit", label: "Allow Staff Stock Audit" },
  { key: "allowPosSale", label: "Allow POS Sale" },
  { key: "allowUsedPurchase", label: "Allow Used Purchase" },
  { key: "allowPriceView", label: "Allow Price View" },
  { key: "allowDiscount", label: "Allow Discount" },
  { key: "allowChangeSalePrice", label: "Allow Change Sale Price" },
  { key: "allowCreditSale", label: "Allow Credit Sale" },
  { key: "allowCustomerCreate", label: "Allow Customer Create" },
  { key: "allowDealerSale", label: "Allow Dealer Sale" },
  { key: "allowDealerPaymentEntry", label: "Allow Dealer Payment Entry" },
  { key: "allowStockAudit", label: "Allow Stock Audit" },
  { key: "allowUsedStockAudit", label: "Allow Used Stock Audit" },
  { key: "allowNewStockAudit", label: "Allow New Stock Audit" },
  { key: "allowInventoryEdit", label: "Allow Inventory Edit" },
  { key: "allowIMEIEdit", label: "Allow IMEI Edit" },
  { key: "allowProductEdit", label: "Allow Product Edit" },
  { key: "allowProductDelete", label: "Allow Product Delete" },
  { key: "allowInvoiceEdit", label: "Allow Invoice Edit" },
  { key: "allowInvoiceDelete", label: "Allow Invoice Delete" },
  { key: "allowReturnProcessing", label: "Allow Return Processing" },
  { key: "allowCashDrawerOpen", label: "Allow Cash Drawer Open" },
  { key: "allowCashWithdraw", label: "Allow Cash Withdraw" },
  { key: "allowCashDeposit", label: "Allow Cash Deposit" },
  { key: "allowCashAdjustment", label: "Allow Cash Adjustment" },
  { key: "allowExpenseEntry", label: "Allow Expense Entry" },
  { key: "allowSalaryView", label: "Allow Salary View" },
  { key: "allowSalaryPayment", label: "Allow Salary Payment" },
  { key: "allowCommissionView", label: "Allow Commission View" },
  { key: "allowCommissionEdit", label: "Allow Commission Edit" },
  { key: "allowStaffTaskAccess", label: "Allow Staff Task Access" },
  { key: "allowAIStaffMonitoring", label: "Allow AI Staff Monitoring" },
  { key: "allowStaffProfitRanking", label: "Allow Staff Profit Ranking" },
  { key: "allowQRScanPOS", label: "Allow QR Scan POS" },
  { key: "allowQuickSaleGridAccess", label: "Allow Quick Sale Grid Access" },
];

function StaffPermissionsTab({
  data,
  setLocal,
  onSave,
  saving,
  cardBase,
  Toggle,
}: {
  data: Record<string, unknown>;
  setLocal: (k: string, v: unknown) => void;
  onSave: () => void;
  saving: boolean;
  cardBase: string;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  return (
    <div className={cardBase}>
      <h2 className="text-lg font-semibold text-slate-900 mb-4">Staff Permissions</h2>
      <p className="text-sm text-slate-600 mb-4">
        Control staff abilities from Settings. All options default to OFF. Only owners can delete invoices, edit purchase prices, or modify stock.
      </p>
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-6">
        {STAFF_PERMISSION_OPTIONS.map(({ key, label }) => (
          <Toggle
            key={key}
            checked={!!data[key]}
            onChange={(v) => setLocal(key, v)}
            label={label}
          />
        ))}
      </div>
      <button
        onClick={onSave}
        disabled={saving}
        className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {saving ? "Saving…" : "Save Settings"}
      </button>
    </div>
  );
}

"use client";

import React, { useState, useEffect, useCallback, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  INVOICE_DESIGN_THEMES,
  INVOICE_COLOR_THEMES,
  INVOICE_LANGUAGES,
} from "@/config/invoice-themes";
import { InvoiceThemedView, getPreviewData, type InvoiceViewOptions } from "@/components/InvoiceThemedView";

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
  { id: "staffControls", label: "Staff Controls", icon: "M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2" },
  { id: "approvalSettings", label: "Approvals", icon: "M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" },
  { id: "marketing", label: "Marketing", icon: "M11.049 2.927c.3-.921 1.603-.921 1.902 0l1.519 4.674a1 1 0 00.95.69h4.915c.969 0 1.371 1.24.588 1.81l-3.976 2.888a1 1 0 00-.363 1.118l1.518 4.674c.3.922-.755 1.688-1.538 1.118l-3.976-2.888a1 1 0 00-1.176 0l-3.976 2.888c-.783.57-1.838-.197-1.538-1.118l1.518-4.674a1 1 0 00-.363-1.118l-3.976-2.888c-.784-.57-.38-1.81.588-1.81h4.914a1 1 0 00.951-.69l1.519-4.674z" },
  { id: "islamicFinance", label: "Islamic Finance", icon: "M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z", ownerOnly: true },
  { id: "system", label: "System", icon: "M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z" },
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
        if (role && !["OWNER", "MANAGER", "SHOP_ADMIN"].includes(role)) {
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
      staffControls: {},
      approvalSettings: {},
      marketing: {},
      islamicFinance: {},
      system: {},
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
          {TABS.filter((t) => !("ownerOnly" in t && (t as { ownerOnly?: boolean }).ownerOnly) || ["OWNER", "SHOP_ADMIN"].includes(userRole ?? "")).map((tab) => (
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
            patchGeneral={async (patch) => {
              const merged = { ...(settings.general as Record<string, unknown>), ...patch };
              await saveSection("general", merged);
            }}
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
            onSaveWith={(overrides) => saveSection("invoice", { ...(settings.invoice as Record<string, unknown>), ...overrides })}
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
        {activeTab === "approvalSettings" && settings && (
          <div className={cardBase}>
            <h2 className="text-lg font-semibold text-slate-900 mb-1">Staff approval</h2>
            <p className="text-sm text-slate-600 mb-4">
              When enabled, staff must request manager approval before applying discounts or changing line
              prices on POS. Approvals appear on the dashboard for owners and managers.
            </p>
            <div className="space-y-4">
              <Toggle
                checked={
                  !!(
                    settings.approvalSettings as Record<string, unknown> | undefined
                  )?.requireDiscountApproval
                }
                onChange={(v) => setLocal("approvalSettings", "requireDiscountApproval", v)}
                label="Require approval for discount"
              />
              <Toggle
                checked={
                  !!(
                    settings.approvalSettings as Record<string, unknown> | undefined
                  )?.requirePriceEditApproval
                }
                onChange={(v) => setLocal("approvalSettings", "requirePriceEditApproval", v)}
                label="Require approval for price edit"
              />
              <button
                type="button"
                onClick={() =>
                  saveSection("approvalSettings", settings.approvalSettings as Record<string, unknown>)
                }
                disabled={saving === "approvalSettings"}
                className="px-4 py-2 rounded-lg bg-slate-800 text-white text-sm font-medium hover:bg-slate-700 disabled:opacity-50"
              >
                {saving === "approvalSettings" ? "Saving…" : "Save"}
              </button>
            </div>
          </div>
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
        {activeTab === "system" && settings && (
          <>
            <GlobalControlsSection
              cardBase={cardBase}
              settings={settings}
              setLocal={setLocal}
              saveSection={saveSection}
              saving={saving}
              Toggle={Toggle}
            />
            <SoftwareUpdateTab
              cardBase={cardBase}
              userRole={userRole}
              settings={settings}
              saveSection={saveSection}
              saving={saving}
              setLocal={setLocal}
              Toggle={Toggle}
            />
            {(["OWNER", "SHOP_ADMIN", "ADMIN"].includes(userRole ?? "")) && (
              <SystemRecoverySection cardBase={cardBase} />
            )}
          </>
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

function GlobalControlsSection({
  cardBase,
  settings,
  setLocal,
  saveSection,
  saving,
  Toggle,
}: {
  cardBase: string;
  settings: SettingsData;
  setLocal: (section: string, key: string, value: unknown) => void;
  saveSection: (section: string, data: Record<string, unknown>) => Promise<void>;
  saving: string | null;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  const sys = (settings.system as Record<string, unknown>) ?? {};
  const g = (k: string, def: boolean) => (typeof sys[k] === "boolean" ? (sys[k] as boolean) : def);
  return (
    <div className={cardBase}>
      <h2 className="text-lg font-semibold text-slate-900 mb-1">Global feature controls</h2>
      <p className="text-sm text-slate-600 mb-4">
        When a switch is off, that capability is hidden or disabled for the entire shop (all users), regardless of
        staff profiles.
      </p>
      <div className="space-y-3 mb-6">
        <Toggle
          checked={g("enablePosSystem", true)}
          onChange={(v) => setLocal("system", "enablePosSystem", v)}
          label="Enable POS System"
        />
        <Toggle
          checked={g("enableDiscountSystem", true)}
          onChange={(v) => setLocal("system", "enableDiscountSystem", v)}
          label="Enable Discount System"
        />
        <Toggle
          checked={g("enablePriceVisibility", true)}
          onChange={(v) => setLocal("system", "enablePriceVisibility", v)}
          label="Enable Price Visibility (master — staff still need “View sale price” where applicable)"
        />
        <Toggle
          checked={g("enableStockAudit", true)}
          onChange={(v) => setLocal("system", "enableStockAudit", v)}
          label="Enable Stock Audit"
        />
        <Toggle
          checked={g("enableTasks", true)}
          onChange={(v) => setLocal("system", "enableTasks", v)}
          label="Enable Tasks"
        />
        <Toggle
          checked={g("enableExpenseSystem", true)}
          onChange={(v) => setLocal("system", "enableExpenseSystem", v)}
          label="Enable Expense System"
        />
      </div>
      <button
        type="button"
        onClick={() => saveSection("system", { ...(settings.system as Record<string, unknown>) })}
        disabled={saving === "system"}
        className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
      >
        {saving === "system" ? "Saving…" : "Save global controls"}
      </button>
    </div>
  );
}

const UPDATE_ADMIN_ROLES = ["OWNER", "SHOP_ADMIN", "ADMIN"] as const;

type VersionInfo = {
  currentVersion: string;
  version: string;
  downloadUrl: string;
  notes: string;
  updateAvailable: boolean;
  build: string | null;
  env: string;
  checksum: string | null;
};

type UpdateProgress = "checking" | "downloading" | "installing" | "restarting";

const PROGRESS_LABELS: Record<UpdateProgress, string> = {
  checking: "Checking for updates...",
  downloading: "Downloading update...",
  installing: "Installing update...",
  restarting: "Update Installed Successfully. Restarting Airasoft...",
};

function SoftwareUpdateTab({
  cardBase,
  userRole,
  settings,
  saveSection,
  saving,
  setLocal,
  Toggle,
}: {
  cardBase: string;
  userRole: string | null;
  settings: SettingsData;
  saveSection: (section: string, data: Record<string, unknown>) => void;
  saving: string | null;
  setLocal: (section: string, key: string, value: unknown) => void;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  const canAccessUpdate = userRole != null && UPDATE_ADMIN_ROLES.includes(userRole as (typeof UPDATE_ADMIN_ROLES)[number]);
  const systemSettings = (settings.system as Record<string, unknown>) ?? {};
  const autoUpdate = !!systemSettings.autoUpdate;

  const [version, setVersion] = useState<VersionInfo | null>(null);
  const [lastChecked, setLastChecked] = useState<string | null>(null);
  const [checking, setChecking] = useState(false);
  const [checkError, setCheckError] = useState<string | null>(null);
  const [updateModalOpen, setUpdateModalOpen] = useState(false);
  const [updatePayload, setUpdatePayload] = useState<{ version: string; downloadUrl: string; notes: string; checksum: string | null } | null>(null);
  const [installProgress, setInstallProgress] = useState<UpdateProgress | null>(null);
  const [installError, setInstallError] = useState<string | null>(null);
  const [autoCheckDone, setAutoCheckDone] = useState(false);

  const fetchVersion = useCallback(async (): Promise<{ version: string; downloadUrl: string; notes: string; checksum: string | null } | null> => {
    setChecking(true);
    setCheckError(null);
    try {
      const res = await fetch("/api/system/version", { credentials: "include" });
      if (!res.ok) {
        if (res.status === 403) throw new Error("Only admins can check for updates");
        throw new Error("Check failed");
      }
      const data = await res.json();
      setVersion({
        currentVersion: data.currentVersion ?? data.version,
        version: data.version,
        downloadUrl: data.downloadUrl ?? "/updates/airasoft-update.zip",
        notes: typeof data.notes === "string" ? data.notes : "Bug fixes and performance improvements.",
        updateAvailable: Boolean(data.updateAvailable),
        build: data.build ?? null,
        env: data.env ?? "development",
        checksum: data.checksum ?? null,
      });
      setLastChecked(new Date().toISOString());
      if (data.updateAvailable) {
        const payload = {
          version: data.version,
          downloadUrl: data.downloadUrl ?? "/updates/airasoft-update.zip",
          notes: data.notes ?? "Bug fixes and performance improvements.",
          checksum: data.checksum ?? null,
        };
        setUpdatePayload(payload);
        setUpdateModalOpen(true);
        return payload;
      }
      setUpdatePayload(null);
      setUpdateModalOpen(false);
      return null;
    } catch {
      setCheckError("Unable to reach update server");
      setVersion(null);
      setUpdateModalOpen(false);
      setUpdatePayload(null);
      return null;
    } finally {
      setChecking(false);
    }
  }, []);

  const closeUpdateModal = useCallback(() => {
    if (!installProgress) {
      setUpdateModalOpen(false);
      setUpdatePayload(null);
      setInstallError(null);
    }
  }, [installProgress]);

  const doInstall = useCallback(async (payload: { version: string; downloadUrl: string; notes: string; checksum: string | null }) => {
    setInstallError(null);
    setInstallProgress("checking");
    try {
      await new Promise((r) => setTimeout(r, 200));
      setInstallProgress("downloading");

      const win = window as Window & { electron?: { updater?: { downloadAndInstall: (url: string) => Promise<void> } } };
      if (win.electron?.updater?.downloadAndInstall) {
        await win.electron.updater.downloadAndInstall(payload.downloadUrl);
        setInstallProgress("installing");
        await new Promise((r) => setTimeout(r, 500));
        setInstallProgress("restarting");
        return;
      }

      const installRes = await fetch("/api/system/update/install", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          downloadUrl: payload.downloadUrl,
          version: payload.version,
          checksum: payload.checksum || undefined,
        }),
      });
      const installData = await installRes.json().catch(() => ({}));
      if (!installRes.ok) {
        throw new Error(installData.error ?? "Install failed");
      }
      setInstallProgress("installing");
      await new Promise((r) => setTimeout(r, 400));
      setInstallProgress("restarting");
      if ("caches" in window && typeof caches.keys === "function") {
        const keys = await caches.keys();
        await Promise.all(keys.map((k) => caches.delete(k)));
      }
      await new Promise((r) => setTimeout(r, 500));
      window.location.reload();
    } catch (e) {
      setInstallError(e instanceof Error ? e.message : "Update failed");
      setInstallProgress(null);
    }
  }, []);

  const handleDownloadAndInstall = useCallback(() => {
    if (updatePayload) doInstall(updatePayload);
  }, [updatePayload, doInstall]);

  useEffect(() => {
    if (!canAccessUpdate) return;
    let cancelled = false;
    (async () => {
      try {
        const res = await fetch("/api/system/version", { credentials: "include" });
        if (cancelled || !res.ok) return;
        const data = await res.json();
        setVersion({
          currentVersion: data.currentVersion ?? data.version,
          version: data.version,
          downloadUrl: data.downloadUrl ?? "/updates/airasoft-update.zip",
          notes: typeof data.notes === "string" ? data.notes : "Bug fixes and performance improvements.",
          updateAvailable: Boolean(data.updateAvailable),
          build: data.build ?? null,
          env: data.env ?? "development",
          checksum: data.checksum ?? null,
        });
      } catch {
        if (!cancelled) setVersion(null);
      }
    })();
    return () => { cancelled = true; };
  }, [canAccessUpdate]);

  useEffect(() => {
    if (!canAccessUpdate || !autoUpdate || autoCheckDone || checking) return;
    setAutoCheckDone(true);
    fetchVersion().then((payload) => {
      if (payload) doInstall(payload);
    });
  }, [canAccessUpdate, autoUpdate, fetchVersion, doInstall, autoCheckDone, checking]);

  if (!canAccessUpdate) {
    return (
      <div className={cardBase}>
        <h2 className="text-lg font-semibold text-slate-900 mb-4">Software Update</h2>
        <p className="text-sm text-slate-600">
          Only administrators can check for updates and install updates. Shop users cannot access the update system.
        </p>
      </div>
    );
  }

  return (
    <div className={cardBase}>
      <h2 className="text-lg font-semibold text-slate-900 mb-4">Software Update</h2>
      <p className="text-sm text-slate-600 mb-6">
        View current version and get the latest Airasoft updates when new features are deployed.
      </p>

      <div className="rounded-xl border border-slate-200 bg-slate-50/50 p-5 space-y-4">
        <div className="flex flex-wrap items-center gap-6">
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Current Version</p>
            <p className="text-lg font-semibold text-slate-900 mt-0.5">
              {version ? `v${version.currentVersion}` : "—"}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Last Checked</p>
            <p className="text-sm text-slate-700 mt-0.5">
              {lastChecked ? new Date(lastChecked).toLocaleDateString() : "—"}
            </p>
          </div>
          <div>
            <p className="text-xs font-medium text-slate-500 uppercase tracking-wide">Status</p>
            <p className="text-sm font-medium mt-0.5">
              {checkError ? (
                <span className="text-rose-600">Unreachable</span>
              ) : version?.updateAvailable ? (
                <span className="text-amber-600">Update available (v{version.version})</span>
              ) : version ? (
                <span className="text-emerald-600">Up to date</span>
              ) : (
                <span className="text-slate-500">—</span>
              )}
            </p>
          </div>
        </div>

        {checkError && (
          <p className="text-sm text-rose-600">{checkError}</p>
        )}

        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() => fetchVersion()}
            disabled={checking}
            className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
          >
            {checking ? "Checking…" : "Check for Updates"}
          </button>
        </div>
      </div>

      <div className="mt-4">
        <Toggle
          checked={autoUpdate}
          onChange={(v) => setLocal("system", "autoUpdate", v)}
          label="Auto Update"
        />
        <p className="text-sm text-slate-600 mt-1">
          If enabled, POS checks the update server automatically on startup and installs new versions when available.
        </p>
        <button
          type="button"
          onClick={() => saveSection("system", settings.system as Record<string, unknown>)}
          disabled={saving === "system"}
          className="mt-3 px-4 py-2 rounded-lg bg-slate-800 text-white text-sm font-medium hover:bg-slate-700 disabled:opacity-50"
        >
          {saving === "system" ? "Saving…" : "Save"}
        </button>
      </div>

      {version && (
        <p className="mt-4 text-xs text-slate-500">
          Build: {version.build ?? "—"} · {version.env}
        </p>
      )}

      {updateModalOpen && updatePayload && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50" onClick={closeUpdateModal}>
          <div
            className="rounded-xl border border-slate-200 bg-white shadow-xl max-w-md w-full p-6"
            onClick={(e) => e.stopPropagation()}
          >
            <h3 className="text-lg font-semibold text-slate-900 mb-2">Update Available</h3>
            <p className="text-sm text-slate-600 mb-1">Current Version: v{version?.currentVersion ?? "—"}</p>
            <p className="text-sm text-slate-600 mb-2">Latest Version: v{updatePayload.version}</p>
            {updatePayload.notes && <p className="text-sm text-slate-600 mb-4">{updatePayload.notes}</p>}
            {installProgress ? (
              <div className="space-y-2 mb-4">
                <p className="text-sm font-medium text-slate-700">{PROGRESS_LABELS[installProgress]}</p>
                <div className="h-2 rounded-full bg-slate-200 overflow-hidden">
                  <div
                    className="h-full bg-emerald-500 transition-all duration-300"
                    style={{
                      width:
                        installProgress === "checking"
                          ? "25%"
                          : installProgress === "downloading"
                            ? "50%"
                            : installProgress === "installing"
                              ? "75%"
                              : "100%",
                    }}
                  />
                </div>
              </div>
            ) : null}
            {installError && <p className="text-sm text-rose-600 mb-4">{installError}</p>}
            <div className="flex gap-3">
              {!installProgress ? (
                <>
                  <button
                    type="button"
                    onClick={handleDownloadAndInstall}
                    className="flex-1 px-4 py-2.5 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-700"
                  >
                    Download and Install
                  </button>
                  <button
                    type="button"
                    onClick={closeUpdateModal}
                    className="px-4 py-2.5 text-sm font-medium rounded-lg border border-slate-300 text-slate-700 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <button type="button" disabled className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-200 text-slate-500 cursor-not-allowed">
                  {PROGRESS_LABELS[installProgress]}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      <div className="mt-6 pt-6 border-t border-slate-200">
        <h3 className="text-sm font-medium text-slate-700 mb-2">Feature control</h3>
        <p className="text-sm text-slate-600">
          Features (POS, Repair, Warranty, Lucky Draw, AI Tools) are checked before rendering modules. Admins can enable or disable them per shop from{" "}
          <Link href="/admin/features" className="text-slate-800 underline hover:no-underline">
            Admin → Features
          </Link>
          .
        </p>
      </div>
    </div>
  );
}

const REPAIR_CONFIRM_MESSAGE =
  "Repairing the license system may overwrite corrupted license files. Continue?";

function SystemRecoverySection({ cardBase }: { cardBase: string }) {
  const [repairing, setRepairing] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const handleRepairConfirm = async () => {
    setConfirmOpen(false);
    setRepairing(true);
    setMessage(null);
    try {
      const res = await fetch("/api/license/repair", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setMessage({ type: "error", text: data.error ?? "Repair failed." });
        return;
      }
      setMessage({ type: "success", text: data.message ?? "License repaired successfully." });
    } catch (err) {
      setMessage({
        type: "error",
        text: err instanceof Error ? err.message : "Repair failed.",
      });
    } finally {
      setRepairing(false);
    }
  };

  return (
    <div className={`${cardBase} mt-6`}>
      <h2 className="text-lg font-semibold text-slate-900 mb-1">System Recovery</h2>
      <p className="text-sm text-slate-600 mb-4">
        Verify license.dat integrity, recalculate expiry, and reconnect license with shop. Use this if
        license verification fails or the license file is corrupted. (Desktop POS only.)
      </p>
      {message && (
        <div
          className={`mb-4 rounded-lg px-4 py-3 text-sm ${
            message.type === "success" ? "bg-emerald-50 text-emerald-800" : "bg-rose-50 text-rose-700"
          }`}
        >
          {message.text}
        </div>
      )}
      <button
        type="button"
        onClick={() => setConfirmOpen(true)}
        disabled={repairing}
        className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
      >
        {repairing ? "Repairing…" : "Repair License System"}
      </button>

      {confirmOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="bg-white rounded-xl shadow-lg max-w-md w-full p-6">
            <h3 className="text-lg font-medium text-slate-900 mb-2">Confirm repair</h3>
            <p className="text-sm text-slate-600 mb-6">{REPAIR_CONFIRM_MESSAGE}</p>
            <div className="flex gap-2 justify-end">
              <button
                type="button"
                onClick={() => setConfirmOpen(false)}
                className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleRepairConfirm}
                className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-500"
              >
                Continue
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

function GeneralTab({
  data,
  setLocal,
  patchGeneral,
  onSave,
  saving,
  inputBase,
  labelBase,
  cardBase,
  Toggle,
}: {
  data: Record<string, unknown>;
  setLocal: (k: string, v: unknown) => void;
  patchGeneral: (patch: Record<string, unknown>) => Promise<void>;
  onSave: () => void;
  saving: boolean;
  inputBase: string;
  labelBase: string;
  cardBase: string;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  const currencies = ["PKR", "USD", "EUR", "GBP", "AED", "SAR"];
  const timezones = ["Asia/Karachi", "Asia/Dubai", "UTC", "America/New_York", "Europe/London"];

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [editingShopName, setEditingShopName] = useState(false);
  const [shopNameDraft, setShopNameDraft] = useState(String(data.shopName ?? ""));
  const [brandPatching, setBrandPatching] = useState(false);

  const shopLogo = typeof data.shopLogo === "string" && data.shopLogo.length > 0 ? data.shopLogo : null;
  const brandColor = String(data.brandThemeColor ?? "#14b8a6");
  const staffAppName = String(data.staffAppName ?? "");
  const receiptFooter = String(data.receiptFooter ?? "");

  const patchRef = useRef(patchGeneral);
  patchRef.current = patchGeneral;

  const skipStaffAppPatch = useRef(true);
  const skipReceiptPatch = useRef(true);
  const skipBrandPatch = useRef(true);

  useEffect(() => {
    if (!editingShopName) setShopNameDraft(String(data.shopName ?? ""));
  }, [data.shopName, editingShopName]);

  useEffect(() => {
    if (!editingShopName) return;
    const t = window.setTimeout(() => {
      const next = shopNameDraft.trim();
      setLocal("shopName", next);
      setBrandPatching(true);
      void patchRef.current({ shopName: next }).finally(() => setBrandPatching(false));
    }, 700);
    return () => window.clearTimeout(t);
  }, [shopNameDraft, editingShopName, setLocal]);

  useEffect(() => {
    if (skipStaffAppPatch.current) {
      skipStaffAppPatch.current = false;
      return;
    }
    const t = window.setTimeout(() => {
      setBrandPatching(true);
      void patchRef.current({ staffAppName }).finally(() => setBrandPatching(false));
    }, 650);
    return () => window.clearTimeout(t);
  }, [staffAppName]);

  useEffect(() => {
    if (skipReceiptPatch.current) {
      skipReceiptPatch.current = false;
      return;
    }
    const t = window.setTimeout(() => {
      setBrandPatching(true);
      void patchRef.current({ receiptFooter }).finally(() => setBrandPatching(false));
    }, 650);
    return () => window.clearTimeout(t);
  }, [receiptFooter]);

  useEffect(() => {
    if (skipBrandPatch.current) {
      skipBrandPatch.current = false;
      return;
    }
    const t = window.setTimeout(() => {
      const hex = brandColor.trim();
      if (!/^#[0-9A-Fa-f]{3,8}$/.test(hex)) return;
      setBrandPatching(true);
      void patchRef.current({ brandThemeColor: hex }).finally(() => setBrandPatching(false));
    }, 400);
    return () => window.clearTimeout(t);
  }, [brandColor]);

  const handleLogoFile = (e: React.ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    e.target.value = "";
    if (!f || !f.type.startsWith("image/")) return;
    const reader = new FileReader();
    reader.onload = () => {
      const url = typeof reader.result === "string" ? reader.result : null;
      setLocal("shopLogo", url);
      setBrandPatching(true);
      void patchRef.current({ shopLogo: url }).finally(() => setBrandPatching(false));
    };
    reader.readAsDataURL(f);
  };

  const removeLogo = () => {
    setLocal("shopLogo", null);
    setBrandPatching(true);
    void patchRef.current({ shopLogo: null }).finally(() => setBrandPatching(false));
  };

  return (
    <div className="space-y-6">
      {/* Shop identity */}
      <div
        className="relative overflow-hidden rounded-2xl border border-white/20 p-6 shadow-[0_20px_50px_-12px_rgba(15,23,42,0.45),0_0_0_1px_rgba(255,255,255,0.06)_inset]"
        style={{
          background: "linear-gradient(135deg, #1e1b4b 0%, #312e81 42%, #4c1d95 100%)",
          boxShadow: `0 0 0 1px rgba(255,255,255,0.08), 0 0 40px -8px ${brandColor}55, 0 20px 50px -12px rgba(15,23,42,0.45)`,
        }}
      >
        <div className="pointer-events-none absolute -right-16 -top-24 h-48 w-48 rounded-full bg-violet-400/20 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-20 -left-10 h-40 w-40 rounded-full bg-indigo-500/25 blur-3xl" />
        <div className="relative flex flex-col gap-5 sm:flex-row sm:items-center sm:gap-8">
          <div className="relative shrink-0">
            <div
              className="absolute -inset-1 rounded-full opacity-80 blur-md"
              style={{ background: `linear-gradient(135deg, ${brandColor}, #a78bfa)` }}
            />
            <div className="relative flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-white/25 bg-slate-900/40 shadow-inner ring-2 ring-white/10">
              {shopLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shopLogo} alt="" className="h-full w-full object-cover" />
              ) : (
                <span className="text-2xl font-bold tracking-tight text-white/90">
                  {(String(data.shopName ?? "S") || "S").charAt(0).toUpperCase()}
                </span>
              )}
            </div>
          </div>
          <div className="min-w-0 flex-1">
            <div className="mb-1 flex flex-wrap items-center gap-2">
              <span className="rounded-full border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-emerald-100">
                Active
              </span>
              {brandPatching ? (
                <span className="text-[10px] font-medium text-white/50">Saving…</span>
              ) : null}
            </div>
            <p className="text-xs font-medium text-white/55">Your business identity</p>
            {editingShopName ? (
              <input
                type="text"
                autoFocus
                className="mt-2 w-full max-w-md border-b-2 border-white/30 bg-transparent text-2xl font-bold tracking-tight text-white placeholder-white/40 outline-none focus:border-white/60 pb-1"
                value={shopNameDraft}
                onChange={(e) => setShopNameDraft(e.target.value)}
                onBlur={() => setEditingShopName(false)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") (e.target as HTMLInputElement).blur();
                  if (e.key === "Escape") {
                    setShopNameDraft(String(data.shopName ?? ""));
                    setEditingShopName(false);
                  }
                }}
                placeholder="Shop name"
              />
            ) : (
              <button
                type="button"
                onClick={() => setEditingShopName(true)}
                className="mt-1 block w-full max-w-md text-left text-2xl font-bold tracking-tight text-white transition hover:text-white/90"
              >
                {String(data.shopName ?? "").trim() || "Tap to set shop name"}
              </button>
            )}
            <p className="mt-2 text-xs text-white/45">Click the name to edit · saves automatically</p>
          </div>
        </div>
      </div>

      {/* Branding controls */}
      <div className={`${cardBase} border-slate-200/80`}>
        <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h2 className="text-lg font-semibold text-slate-900">Branding</h2>
            <p className="text-sm text-slate-600">Logo, theme color, mobile app name, and printed receipt footer.</p>
          </div>
          <div
            className="flex items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3 shadow-sm"
            style={{ borderColor: `${brandColor}33` }}
          >
            <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full border-2 border-white shadow-md ring-2 ring-slate-200/80">
              {shopLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={shopLogo} alt="" className="h-full w-full object-cover" />
              ) : (
                <div className="flex h-full w-full items-center justify-center bg-slate-200 text-sm font-semibold text-slate-600">
                  {(String(data.shopName ?? "?") || "?").charAt(0).toUpperCase()}
                </div>
              )}
            </div>
            <div className="min-w-0">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">Preview</p>
              <div className="mt-1 flex h-2.5 w-36 max-w-full overflow-hidden rounded-full">
                <div className="h-full flex-1 bg-slate-200" />
                <div className="h-full flex-[2] rounded-r-full" style={{ backgroundColor: brandColor }} />
              </div>
            </div>
          </div>
        </div>

        <div className="grid grid-cols-1 gap-8 lg:grid-cols-2">
          <div className="space-y-3">
            <label className={labelBase}>Shop logo</label>
            <input ref={fileInputRef} type="file" accept="image/*" className="hidden" onChange={handleLogoFile} />
            <div className="flex flex-wrap items-center gap-3">
              <div className="relative h-20 w-20 shrink-0 overflow-hidden rounded-full border-2 border-slate-200 bg-slate-50 shadow-inner">
                {shopLogo ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={shopLogo} alt="" className="h-full w-full object-cover" />
                ) : (
                  <div className="flex h-full w-full items-center justify-center text-xs text-slate-400">No logo</div>
                )}
              </div>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-800 shadow-sm hover:bg-slate-50"
                >
                  Change
                </button>
                <button
                  type="button"
                  onClick={removeLogo}
                  disabled={!shopLogo}
                  className="rounded-lg border border-slate-200 px-3 py-2 text-sm font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700 disabled:cursor-not-allowed disabled:opacity-40"
                >
                  Remove
                </button>
              </div>
            </div>
            <p className="text-xs text-slate-500">Upload a square image for best results. Stored with your shop settings.</p>
          </div>

          <div className="space-y-4">
            <div>
              <label className={labelBase}>Theme color</label>
              <p className="mb-2 text-xs text-slate-500">Used for staff mobile accents (buttons and highlights).</p>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="color"
                  aria-label="Theme color"
                  className="h-11 w-14 cursor-pointer overflow-hidden rounded-lg border border-slate-200 bg-white p-0.5 shadow-sm"
                  value={/^#[0-9A-Fa-f]{6}$/.test(brandColor) ? brandColor : "#14b8a6"}
                  onChange={(e) => setLocal("brandThemeColor", e.target.value)}
                />
                <input
                  type="text"
                  className={`${inputBase} max-w-[10rem] font-mono text-sm`}
                  value={brandColor}
                  onChange={(e) => setLocal("brandThemeColor", e.target.value)}
                  placeholder="#14b8a6"
                />
              </div>
            </div>
            <div>
              <label className={labelBase}>Mobile app name</label>
              <input
                type="text"
                className={inputBase}
                value={staffAppName}
                onChange={(e) => setLocal("staffAppName", e.target.value)}
                placeholder="Shown in staff mobile header"
              />
            </div>
            <div>
              <label className={labelBase}>Receipt footer</label>
              <textarea
                className={inputBase}
                rows={4}
                value={receiptFooter}
                onChange={(e) => setLocal("receiptFooter", e.target.value)}
                placeholder="Printed on invoices and receipts when set. Overrides the Invoice tab footer message."
              />
            </div>
          </div>
        </div>
      </div>

      <div className={cardBase}>
        <h2 className="text-lg font-semibold text-slate-900 mb-4">General / Shop Settings</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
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
            type="text"
            inputMode="tel"
            autoComplete="tel"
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
  onSaveWith,
  saving,
  inputBase,
  labelBase,
  cardBase,
  Toggle,
}: {
  data: Record<string, unknown>;
  setLocal: (k: string, v: unknown) => void;
  onSave: () => void;
  onSaveWith?: (overrides: Record<string, unknown>) => void;
  saving: boolean;
  inputBase: string;
  labelBase: string;
  cardBase: string;
  Toggle: React.ComponentType<{ checked: boolean; onChange: (v: boolean) => void; label: string }>;
}) {
  const [previewThemeId, setPreviewThemeId] = useState<string | null>(null);
  const currentDesignTheme = String(data.invoice_design_theme ?? data.invoice_theme ?? "classic_invoice");
  const currentColorTheme = String(data.invoice_color_theme ?? "classic_black");
  const currentLanguage = String(data.invoice_language ?? "english");
  const previewData = getPreviewData();

  const invoiceOptions: InvoiceViewOptions = {
    showImei: !!data.showImeiOnInvoice,
    showVariant: !!data.showVariant,
    showWarranty: !!data.showWarranty,
    showShopLogo: !!data.showShopLogo,
    showTermsAndConditions: !!data.printTermsOnInvoice,
  };

  const handleUseTheme = (themeId: string) => {
    setLocal("invoice_design_theme", themeId);
    setLocal("invoice_theme", themeId);
    if (onSaveWith) onSaveWith({ invoice_design_theme: themeId, invoice_theme: themeId });
    else onSave();
  };

  const handleColorSelect = (colorId: string) => {
    setLocal("invoice_color_theme", colorId);
    if (onSaveWith) onSaveWith({ invoice_color_theme: colorId });
    else onSave();
  };

  const handleLanguageSelect = (langId: string) => {
    setLocal("invoice_language", langId);
    if (onSaveWith) onSaveWith({ invoice_language: langId });
    else onSave();
  };

  return (
    <div className="space-y-6">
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
          <hr className="my-4 border-slate-200" />
          <h3 className="text-sm font-semibold text-slate-800">Extra options</h3>
          <Toggle checked={!!data.showShopLogo} onChange={(v) => setLocal("showShopLogo", v)} label="Show Shop Logo" />
          <Toggle checked={!!data.showVariant} onChange={(v) => setLocal("showVariant", v)} label="Show Variant" />
          <Toggle checked={!!data.showImeiOnInvoice} onChange={(v) => setLocal("showImeiOnInvoice", v)} label="Show IMEI on Invoice" />
          <Toggle checked={!!data.showWarranty} onChange={(v) => setLocal("showWarranty", v)} label="Show Warranty" />
          <Toggle checked={!!data.printTermsOnInvoice} onChange={(v) => setLocal("printTermsOnInvoice", v)} label="Show Terms & Conditions" />
          <div>
            <label className={labelBase}>Footer Message</label>
            <p className="mb-2 text-xs text-slate-500">
              If you set a receipt footer under General → Branding, that text is used on printed invoices instead of this field.
            </p>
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

          <hr className="my-6 border-slate-200" />
          <h3 className="text-base font-semibold text-slate-800 mb-2">Terms & Conditions (شرائط)</h3>
          <p className="text-sm text-slate-600 mb-3">
            These lines are printed at the bottom of every invoice (POS and wholesale) when enabled.
          </p>
          <Toggle
            checked={!!data.printTermsOnInvoice}
            onChange={(v) => setLocal("printTermsOnInvoice", v)}
            label="Print Terms on Invoice"
          />
          <div className="mt-4 space-y-2">
            {(Array.isArray(data.invoiceTerms) ? data.invoiceTerms : []).map((line: string, idx: number) => (
              <div key={idx} className="flex gap-2 items-center">
                <input
                  type="text"
                  className={inputBase + " flex-1"}
                  value={line}
                  onChange={(e) => {
                    const terms = [...(Array.isArray(data.invoiceTerms) ? data.invoiceTerms : [])];
                    terms[idx] = e.target.value;
                    setLocal("invoiceTerms", terms);
                  }}
                  placeholder="Urdu or English line..."
                  dir="auto"
                  lang="ur"
                />
                <button
                  type="button"
                  onClick={() => {
                    const terms = (Array.isArray(data.invoiceTerms) ? data.invoiceTerms : []).filter((_: unknown, i: number) => i !== idx);
                    setLocal("invoiceTerms", terms);
                  }}
                  className="shrink-0 px-3 py-2 text-sm text-rose-600 hover:bg-rose-50 rounded-lg border border-rose-200"
                >
                  Delete
                </button>
              </div>
            ))}
            <button
              type="button"
              onClick={() => {
                const terms = [...(Array.isArray(data.invoiceTerms) ? data.invoiceTerms : []), ""];
                setLocal("invoiceTerms", terms);
              }}
              className="px-3 py-2 text-sm font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg border border-slate-200"
            >
              + Add line
            </button>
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

      {/* Section 1: Invoice Design Themes */}
      <div className={cardBase}>
        <h2 className="text-lg font-semibold text-slate-900 mb-2">1) Invoice Design Themes</h2>
        <p className="text-sm text-slate-600 mb-4">
          Choose how your printed invoices look. Preview each theme, then click &quot;Use Theme&quot; to apply.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-3">
          {INVOICE_DESIGN_THEMES.map((theme) => (
            <div
              key={theme.id}
              className={`rounded-xl border-2 p-3 transition-colors ${
                currentDesignTheme === theme.id
                  ? "border-slate-800 bg-slate-50"
                  : "border-slate-200 bg-white hover:border-slate-300"
              }`}
            >
              <h3 className="font-semibold text-slate-900 text-sm">{theme.name}</h3>
              <p className="text-xs text-slate-600 mt-0.5 mb-2 line-clamp-2">{theme.description}</p>
              <div className="flex flex-wrap gap-1.5">
                <button
                  type="button"
                  onClick={() => setPreviewThemeId(theme.id)}
                  className="px-2.5 py-1 text-xs font-medium rounded-lg border border-slate-300 text-slate-700 bg-white hover:bg-slate-50"
                >
                  Preview
                </button>
                <button
                  type="button"
                  onClick={() => handleUseTheme(theme.id)}
                  disabled={saving}
                  className="px-2.5 py-1 text-xs font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700 disabled:opacity-50"
                >
                  Use Theme
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Section 2: Invoice Color Themes */}
      <div className={cardBase}>
        <h2 className="text-lg font-semibold text-slate-900 mb-2">2) Invoice Color Themes</h2>
        <p className="text-sm text-slate-600 mb-4">
          Select invoice color style. Preview updates automatically when you change design or color.
        </p>
        <div className="flex flex-wrap gap-3">
          {INVOICE_COLOR_THEMES.map((color) => (
            <button
              key={color.id}
              type="button"
              onClick={() => handleColorSelect(color.id)}
              className={`rounded-xl border-2 px-4 py-3 text-sm font-medium transition-all ${
                currentColorTheme === color.id
                  ? "border-slate-800 ring-2 ring-slate-300"
                  : "border-slate-200 hover:border-slate-400"
              }`}
            >
              <span className={`inline-block w-4 h-4 rounded-full ${color.headerBg} mr-2 align-middle`} />
              {color.name}
            </button>
          ))}
        </div>
      </div>

      {/* Section 3: Invoice Language */}
      <div className={cardBase}>
        <h2 className="text-lg font-semibold text-slate-900 mb-2">3) Invoice Language</h2>
        <p className="text-sm text-slate-600 mb-4">
          Language for all printed invoices (labels and headings).
        </p>
        <div className="flex flex-wrap gap-3">
          {INVOICE_LANGUAGES.map((lang) => (
            <button
              key={lang.id}
              type="button"
              onClick={() => handleLanguageSelect(lang.id)}
              className={`rounded-xl border-2 px-4 py-3 text-sm font-medium transition-all ${
                currentLanguage === lang.id
                  ? "border-slate-800 bg-slate-50"
                  : "border-slate-200 hover:bg-slate-50"
              }`}
              dir={lang.dir}
            >
              {lang.name} — {lang.invoiceLabel}
            </button>
          ))}
        </div>
      </div>

      {/* Print Sample */}
      <div className={cardBase}>
        <h2 className="text-lg font-semibold text-slate-900 mb-2">Print Sample</h2>
        <p className="text-sm text-slate-600 mb-4">
          Test the current invoice design, color, and language before using it for real sales.
        </p>
        <button
          type="button"
          onClick={() => window.open("/print/sample", "_blank")}
          className="px-4 py-2.5 text-sm font-medium rounded-lg bg-slate-800 text-white hover:bg-slate-700"
        >
          Print Sample
        </button>
      </div>

      {/* Preview modal */}
      {previewThemeId && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50"
          onClick={() => setPreviewThemeId(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Invoice theme preview"
        >
          <div
            className="bg-slate-100 rounded-xl max-h-[90vh] w-full max-w-2xl overflow-auto shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="p-4 border-b border-slate-200 flex items-center justify-between sticky top-0 bg-slate-100 z-10">
              <h3 className="font-semibold text-slate-900">
                Preview: {INVOICE_DESIGN_THEMES.find((t) => t.id === previewThemeId)?.name ?? previewThemeId}
              </h3>
              <button
                type="button"
                onClick={() => setPreviewThemeId(null)}
                className="p-2 rounded-lg text-slate-600 hover:bg-slate-200"
                aria-label="Close"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            <div className="p-4">
              <InvoiceThemedView
                themeId={previewThemeId}
                data={previewData}
                colorThemeId={currentColorTheme}
                languageId={currentLanguage}
                options={invoiceOptions}
              />
            </div>
          </div>
        </div>
      )}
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
        <p className="text-sm text-slate-500">Automatic backups run every 24 hours when the app is running. Database copies and JSON backups saved to /backups folder (max 30 DB backups).</p>
        <h3 className="text-sm font-medium text-slate-700 mt-4">Cloud Backup (optional)</h3>
        <Toggle checked={!!data.cloudBackupEnable} onChange={(v) => setLocal("cloudBackupEnable", v)} label="Enable automatic cloud backup once per day" />
        <Toggle checked={!!data.cloudGoogleDrive} onChange={(v) => setLocal("cloudGoogleDrive", v)} label="Google Drive" />
        <Toggle checked={!!data.cloudDropbox} onChange={(v) => setLocal("cloudDropbox", v)} label="Dropbox" />
        <Toggle checked={!!data.cloudOneDrive} onChange={(v) => setLocal("cloudOneDrive", v)} label="OneDrive" />
        <p className="text-sm text-slate-500">Connect your cloud account in Backup &amp; Restore to enable uploads. When enabled, the latest backup is uploaded once per day.</p>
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
        System-level staff behavior (break mode, device lock, notifications, chat, penalties). Operational access toggles live under{" "}
        <span className="font-medium text-slate-800">Staff → Permissions</span>.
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

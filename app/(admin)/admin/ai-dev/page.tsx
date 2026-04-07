"use client";

import React, { useState, useEffect, useCallback } from "react";

type Suggestion = {
  id: string;
  title: string;
  description: string;
  reason: string;
  priority: string;
};

type GeneratedFeature = {
  featureId: string;
  title: string;
  summary: string;
  prompt: string;
  generatedCode: string;
  files?: { path: string; content: string }[];
  createdAt: string;
};

export default function AdminAIDevPage() {
  const [prompt, setPrompt] = useState("");
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loadingSuggestions, setLoadingSuggestions] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [previewing, setPreviewing] = useState(false);
  const [deploying, setDeploying] = useState(false);
  const [generated, setGenerated] = useState<GeneratedFeature | null>(null);
  const [deploySuccess, setDeploySuccess] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [deployConfirm, setDeployConfirm] = useState(false);

  const fetchSuggestions = useCallback(async () => {
    setLoadingSuggestions(true);
    try {
      const res = await fetch("/api/admin/ai-dev/suggestions", { credentials: "include" });
      if (res.ok) {
        const data = await res.json();
        setSuggestions(Array.isArray(data) ? data : []);
      }
    } catch {
      setSuggestions([]);
    } finally {
      setLoadingSuggestions(false);
    }
  }, []);

  useEffect(() => {
    fetchSuggestions();
  }, [fetchSuggestions]);

  const handleGenerate = async () => {
    const p = prompt.trim();
    if (!p) {
      setError("Enter a prompt first.");
      return;
    }
    setGenerating(true);
    setError(null);
    setGenerated(null);
    setDeploySuccess(null);
    setDeployConfirm(false);
    try {
      const res = await fetch("/api/admin/ai-dev/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ prompt: p }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Generate failed");
        return;
      }
      setGenerated(data);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Generate failed");
    } finally {
      setGenerating(false);
    }
  };

  const handlePreview = () => {
    if (generated) {
      setPreviewing(true);
      setTimeout(() => setPreviewing(false), 400);
    } else {
      setError("Generate a feature first, then preview.");
    }
  };

  const handleDeploy = async () => {
    if (!generated) {
      setError("Nothing to deploy. Generate a feature first.");
      return;
    }
    if (!deployConfirm) {
      setDeployConfirm(true);
      return;
    }
    setDeploying(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/ai-dev/deploy", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          featureId: generated.featureId,
          title: generated.title,
          summary: generated.summary,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setError(data.error ?? "Deploy failed");
        return;
      }
      setDeploySuccess(data.message ?? "Deployment approved.");
      setDeployConfirm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Deploy failed");
    } finally {
      setDeploying(false);
    }
  };

  const handleReject = () => {
    setGenerated(null);
    setDeploySuccess(null);
    setDeployConfirm(false);
    setError(null);
  };

  const applySuggestion = (s: Suggestion) => {
    setPrompt(s.title + ": " + s.description);
    setError(null);
  };

  const priorityColor = (p: string) =>
    p === "high" ? "bg-rose-100 text-rose-700" : p === "medium" ? "bg-amber-100 text-amber-700" : "bg-slate-100 text-slate-600";

  return (
    <div className="space-y-6">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">AI Developer Mode</h2>
        <p className="text-sm text-slate-500 mt-0.5">
          AI feature development assistant. Generate and preview features; deployment requires your approval.
        </p>
      </div>

      {error && (
        <div className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}
      {deploySuccess && (
        <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-700">
          {deploySuccess}
        </div>
      )}

      {/* Top: Prompt console */}
      <div className="rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
        <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
          <h3 className="font-medium text-slate-800">Prompt console</h3>
          <p className="text-xs text-slate-500 mt-0.5">Describe the feature you want. Example: &quot;Build WhatsApp invoice sharing&quot;</p>
        </div>
        <div className="p-4">
          <textarea
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            placeholder="e.g. Build WhatsApp invoice sharing, Create loyalty points system, Add stock expiry alerts"
            rows={3}
            className="w-full px-4 py-3 text-sm rounded-lg border border-slate-200 bg-white text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-200 focus:border-slate-300"
          />
          <div className="flex flex-wrap gap-2 mt-3">
            <button
              type="button"
              onClick={handleGenerate}
              disabled={generating}
              className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
            >
              {generating ? "Generating…" : "Generate Code"}
            </button>
            <button
              type="button"
              onClick={handlePreview}
              disabled={!generated || previewing}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50"
            >
              Preview Feature
            </button>
            <button
              type="button"
              onClick={() => generated && setDeployConfirm(true)}
              disabled={!generated}
              className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-50 disabled:cursor-not-allowed"
              title="Admin approval required. Opens confirmation below."
            >
              Deploy Module
            </button>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Middle: Generated feature preview */}
        <div className="lg:col-span-2 rounded-xl border border-slate-200 bg-white shadow-sm overflow-hidden">
          <div className="px-4 py-3 bg-slate-50 border-b border-slate-200">
            <h3 className="font-medium text-slate-800">Generated feature preview</h3>
            <p className="text-xs text-slate-500 mt-0.5">Review before deploying. AI cannot deploy directly.</p>
          </div>
          <div className="p-4 min-h-[200px]">
            {!generated ? (
              <p className="text-sm text-slate-500">Generate a feature to see preview and code here.</p>
            ) : (
              <>
                <div className="mb-4">
                  <p className="font-medium text-slate-900">{generated.title}</p>
                  <p className="text-sm text-slate-600 mt-1">{generated.summary}</p>
                </div>
                <pre className="text-xs bg-slate-900 text-slate-100 p-4 rounded-lg overflow-x-auto max-h-[320px] overflow-y-auto">
                  {generated.generatedCode}
                </pre>
                {previewing && (
                  <p className="text-xs text-emerald-600 mt-2">Preview mode — no changes applied.</p>
                )}
              </>
            )}
          </div>
          {/* Bottom: Deploy / Reject */}
          {generated && (
            <div className="px-4 py-3 bg-slate-50 border-t border-slate-200 flex flex-wrap gap-2">
              {deployConfirm ? (
                <>
                  <span className="text-sm text-slate-600 self-center">Approve deployment?</span>
                  <button
                    type="button"
                    onClick={handleDeploy}
                    disabled={deploying}
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 disabled:opacity-50"
                  >
                    {deploying ? "Deploying…" : "Yes, deploy"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeployConfirm(false)}
                    className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                  >
                    Cancel
                  </button>
                </>
              ) : (
                <>
                  <button
                    type="button"
                    onClick={handleDeploy}
                    disabled={deploying}
                    className="px-4 py-2 text-sm font-medium rounded-lg bg-slate-900 text-white hover:bg-slate-800 disabled:opacity-50"
                  >
                    Deploy (admin approval)
                  </button>
                  <button
                    type="button"
                    onClick={handleReject}
                    className="px-4 py-2 text-sm font-medium rounded-lg border border-slate-200 text-slate-600 hover:bg-slate-100"
                  >
                    Reject
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* AI Suggestions panel */}
        <div className="rounded-xl border border-violet-200 bg-violet-50/30 shadow-sm overflow-hidden">
          <div className="px-4 py-3 bg-violet-100/50 border-b border-violet-200">
            <h3 className="font-medium text-slate-800">AI suggestions</h3>
            <p className="text-xs text-slate-500 mt-0.5">Based on system data. Click to use as prompt.</p>
          </div>
          <div className="p-3 space-y-2 max-h-[420px] overflow-y-auto">
            {loadingSuggestions ? (
              <p className="text-sm text-slate-500">Loading…</p>
            ) : suggestions.length === 0 ? (
              <p className="text-sm text-slate-500">No suggestions right now.</p>
            ) : (
              suggestions.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => applySuggestion(s)}
                  className="w-full text-left rounded-lg border border-violet-200 bg-white p-3 hover:bg-violet-50/50 hover:border-violet-300 transition-colors"
                >
                  <span className={`text-xs font-medium px-1.5 py-0.5 rounded ${priorityColor(s.priority)}`}>
                    {s.priority}
                  </span>
                  <p className="font-medium text-slate-900 text-sm mt-1">{s.title}</p>
                  <p className="text-xs text-slate-600 mt-0.5">{s.description}</p>
                  <p className="text-xs text-slate-500 mt-1 italic">{s.reason}</p>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800">
        <strong>Safety:</strong> AI cannot deploy directly. You must click Deploy and confirm. Approved features are queued for deployment; actual rollout is manual or via your CI pipeline.
      </div>
    </div>
  );
}

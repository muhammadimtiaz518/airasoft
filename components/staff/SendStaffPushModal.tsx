"use client";

import { useState } from "react";

type StaffRow = {
  id: number;
  username: string;
  name: string | null;
  role: string;
};

type Props = {
  staff: StaffRow[];
  onClose: () => void;
  onSent?: () => void;
};

export function SendStaffPushModal({ staff, onClose, onSent }: Props) {
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [title, setTitle] = useState("");
  const [body, setBody] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<string | null>(null);

  const toggle = (id: number) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const selectAll = () => {
    if (selected.size === staff.length) setSelected(new Set());
    else setSelected(new Set(staff.map((s) => s.id)));
  };

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setResult(null);
    if (selected.size === 0) {
      setError("Select at least one staff member");
      return;
    }
    if (!title.trim() || !body.trim()) {
      setError("Title and message are required");
      return;
    }
    setSending(true);
    try {
      const res = await fetch("/api/push/send", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          staffIds: [...selected],
          title: title.trim(),
          body: body.trim(),
          url: "/sales/pos",
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data.error ?? "Send failed");
      setResult(
        typeof data.sent === "number"
          ? `Sent to ${data.sent} device(s).`
          : "Sent."
      );
      onSent?.();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Send failed");
    } finally {
      setSending(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4 bg-black/40" role="dialog">
      <div className="w-full max-w-lg rounded-2xl bg-white border border-slate-200 shadow-xl max-h-[90vh] flex flex-col">
        <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between gap-2">
          <h2 className="text-lg font-semibold text-slate-900">Send notification</h2>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-500 hover:text-slate-800 text-sm"
          >
            Close
          </button>
        </div>
        <form onSubmit={submit} className="p-5 overflow-y-auto flex-1 space-y-4">
          <p className="text-sm text-slate-600">
            Push to staff mobile devices that have opened the app and allowed notifications (Firebase).
          </p>
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-800">
              {error}
            </div>
          )}
          {result && (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-800">
              {result}
            </div>
          )}
          <div>
            <div className="flex items-center justify-between mb-2">
              <label className="text-sm font-medium text-slate-700">Recipients</label>
              <button
                type="button"
                onClick={selectAll}
                className="text-xs font-medium text-slate-600 hover:text-slate-900"
              >
                {selected.size === staff.length ? "Clear selection" : "Select all"}
              </button>
            </div>
            <div className="max-h-40 overflow-y-auto rounded-lg border border-slate-200 divide-y divide-slate-100">
              {staff.map((s) => (
                <label
                  key={s.id}
                  className="flex items-center gap-3 px-3 py-2 cursor-pointer hover:bg-slate-50 text-sm"
                >
                  <input
                    type="checkbox"
                    checked={selected.has(s.id)}
                    onChange={() => toggle(s.id)}
                    className="rounded border-slate-300"
                  />
                  <span className="font-medium text-slate-800">{s.name || s.username}</span>
                  <span className="text-slate-500 text-xs">{s.role}</span>
                </label>
              ))}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Title</label>
            <input
              type="text"
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              placeholder="e.g. New task"
              maxLength={120}
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Message</label>
            <textarea
              value={body}
              onChange={(e) => setBody(e.target.value)}
              rows={4}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm resize-y"
              placeholder="Message body…"
              maxLength={2000}
            />
          </div>
          <div className="flex gap-2 pt-2">
            <button
              type="submit"
              disabled={sending}
              className="flex-1 min-h-[44px] rounded-lg bg-slate-900 text-white text-sm font-semibold hover:bg-slate-800 disabled:opacity-50"
            >
              {sending ? "Sending…" : "Send"}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="px-4 min-h-[44px] rounded-lg border border-slate-200 text-slate-700 text-sm hover:bg-slate-50"
            >
              Cancel
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

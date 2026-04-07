"use client";

import Link from "next/link";

export default function AdminUsersPage() {
  return (
    <div className="space-y-6">
      <h2 className="text-lg font-semibold text-slate-900">Users</h2>
      <p className="text-slate-600">
        Platform user management. Users are managed per shop on the{" "}
        <Link href="/admin/shops" className="text-slate-900 font-medium hover:underline">
          Shops
        </Link>{" "}
        page.
      </p>
    </div>
  );
}

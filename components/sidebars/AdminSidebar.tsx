"use client";

import { SidebarNav } from "./SidebarNav";
import { ADMIN_MENU_ITEMS } from "./menu-constants";

export function AdminSidebar({ navExpanded = false }: { navExpanded?: boolean }) {
  return (
    <SidebarNav
      items={ADMIN_MENU_ITEMS}
      homeHref="/admin/dashboard"
      homeLabel="Admin"
      expanded={navExpanded}
    />
  );
}

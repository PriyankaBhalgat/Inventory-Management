"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Boxes,
  LayoutDashboard,
  ClipboardList,
  ArrowLeftRight,
  History,
  Package,
  Users,
  Building2,
  UserCog,
  FileBarChart,
  ScrollText,
  Settings,
  Tag,
  MapPin,
  Truck,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useAuthStore, isSuperAdmin } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import type { LucideIcon } from "lucide-react";

interface NavItem {
  href: string;
  label: string;
  icon: LucideIcon;
  adminOnly?: boolean;
}

interface NavSection {
  title: string;
  adminOnly?: boolean;
  items: NavItem[];
}

const navSections: NavSection[] = [
  {
    title: "Overview",
    items: [{ href: "/", label: "Dashboard", icon: LayoutDashboard }],
  },
  {
    title: "Inventory",
    items: [
      { href: "/inventory", label: "Inventory", icon: Boxes },
      { href: "/transactions", label: "Transactions", icon: History },
      { href: "/requests", label: "Requests", icon: ClipboardList },
      { href: "/transfers", label: "Transfers", icon: ArrowLeftRight },
      { href: "/assets", label: "Assets", icon: Package },
    ],
  },
  {
    title: "Reference",
    items: [
      { href: "/suppliers", label: "Suppliers", icon: Truck },
      { href: "/categories", label: "Categories", icon: Tag },
      { href: "/locations", label: "Locations", icon: MapPin },
    ],
  },
  {
    title: "Administration",
    adminOnly: true,
    items: [
      { href: "/departments", label: "Departments", icon: Building2 },
      { href: "/users", label: "Users", icon: UserCog },
      { href: "/reports", label: "Reports", icon: FileBarChart },
      { href: "/audit-logs", label: "Audit Logs", icon: ScrollText },
      { href: "/settings", label: "Settings", icon: Settings },
    ],
  },
];

export function SidebarContent({ onNavigate }: { onNavigate?: () => void }) {
  const pathname = usePathname();
  const user = useAuthStore((s) => s.user);
  const isAdmin = isSuperAdmin(user);

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2 border-b px-6">
        <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
          <Boxes className="h-4.5 w-4.5" />
        </div>
        <div>
          <p className="text-sm font-semibold leading-none">StockPilot</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">Inventory Suite</p>
        </div>
        <Button variant="ghost" size="icon" className="ml-auto lg:hidden" onClick={onNavigate}>
          <X className="h-4 w-4" />
        </Button>
      </div>
      <nav className="flex-1 space-y-6 overflow-y-auto px-3 py-4">
        {navSections.map((section) => {
          if (section.adminOnly && !isAdmin) return null;
          return (
            <div key={section.title}>
              <p className="px-3 pb-2 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {section.title}
              </p>
              <div className="space-y-0.5">
                {section.items.map((item) => {
                  const active =
                    item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={onNavigate}
                      className={cn(
                        "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors",
                        active
                          ? "bg-primary/10 text-primary"
                          : "text-muted-foreground hover:bg-muted hover:text-foreground"
                      )}
                    >
                      <item.icon className="h-4 w-4" />
                      {item.label}
                    </Link>
                  );
                })}
              </div>
            </div>
          );
        })}
      </nav>
      <div className="border-t p-4">
        <div className="rounded-lg bg-muted/60 p-3">
          <p className="text-xs font-medium">{user?.departmentName ?? "Organization-wide"}</p>
          <p className="mt-0.5 text-[11px] text-muted-foreground">{user?.fullName}</p>
        </div>
      </div>
    </div>
  );
}
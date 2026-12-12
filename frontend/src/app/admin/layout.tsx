"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { toast } from "sonner";
import { signOut } from "@/lib/admin-auth";
import { LogOutIcon } from "lucide-react";

import { Button } from "@/components/ui/button";

const navItems = [
  { href: "/admin/tasks", label: "Задания" },
  { href: "/admin/kims", label: "Варианты" },
];

export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="min-h-screen bg-background">
      <header className="border-b">
        <div className="container mx-auto flex items-center justify-between px-4 py-3">
          <nav className="flex items-center gap-3.5 sm:gap-6">
            <Link href="/admin/tasks" className="whitespace-nowrap font-semibold sm:text-lg">
              Админ<span className="max-[360px]:sr-only">-панель</span>
            </Link>
            {navItems.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`text-sm transition-colors ${
                  pathname.startsWith(item.href)
                    ? "font-medium text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
          <Button
            variant="ghost"
            size="sm"
            onClick={() => signOut().catch(() => toast.error("Не удалось выйти. Попробуйте ещё раз."))}
          >
            <LogOutIcon className="size-4" />
            <span className="max-sm:sr-only">Выйти</span>
          </Button>
        </div>
      </header>
      {children}
    </div>
  );
}

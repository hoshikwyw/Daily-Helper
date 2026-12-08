"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  MenuBar,
  MenuBarBrand,
  MenuBarSection,
  MenuBarItem,
  MenuBarDivider,
} from "@kwyw/kayv-glass-ui";
import { signOut } from "@/lib/api/auth";
import { Logo } from "@/components/ui/logo";
import { QuickCapture } from "@/components/dashboard/quick-capture";
import { onReminderTap, syncReminders } from "@/lib/notifications";
import { loadSettings } from "@/lib/settings";

type NavItem = {
  value: string;
  label: string;
  href: string;
  icon: string;
  /** False keeps the item out of the phone's bottom nav (it stays in the sidebar). */
  bottomNav?: boolean;
};

// The bottom nav holds seven items at most before targets get too small.
// Review gives up its slot there to My World; it stays in the sidebar, and
// below the desktop breakpoint the Today page links to it every day
// (review-nudge.tsx).
const NAV_ITEMS: NavItem[] = [
  { value: "home", label: "Today", href: "/dashboard", icon: "☀️" },
  { value: "tasks", label: "Tasks", href: "/dashboard/tasks", icon: "✅" },
  { value: "journal", label: "Journal", href: "/dashboard/journal", icon: "📓" },
  { value: "projects", label: "Projects", href: "/dashboard/projects", icon: "🚀" },
  { value: "expenses", label: "Money", href: "/dashboard/expenses", icon: "💰" },
  { value: "world", label: "My World", href: "/dashboard/world", icon: "🌱" },
  { value: "review", label: "Review", href: "/dashboard/review", icon: "🗓️", bottomNav: false },
];

const SETTINGS_ITEMS = [
  { value: "settings", label: "Settings", href: "/dashboard/settings", icon: "⚙️" },
];

const HREF_BY_VALUE: Record<string, string> = Object.fromEntries(
  [...NAV_ITEMS, ...SETTINGS_ITEMS].map((i) => [i.value, i.href])
);

function NavIcon({ icon, label }: { icon: string; label: string }) {
  return (
    <span role="img" aria-label={label} className="text-base leading-none">
      {icon}
    </span>
  );
}

export function DashboardShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();

  // Phone reminders: re-scheduled from the saved settings on each start, so
  // an update or a reboot cannot leave them stale; a tapped one opens its page.
  useEffect(() => {
    // No permission dialog here: that belongs to the moment the person
    // switches a reminder on, in Settings.
    void syncReminders(loadSettings(), { prompt: false });
    let cancelled = false;
    let stop = () => {};
    onReminderTap((path) => router.push(path)).then((fn) => {
      // Cleaned up before the listener existed: remove it right away.
      if (cancelled) fn();
      else stop = fn;
    });
    return () => {
      cancelled = true;
      stop();
    };
  }, [router]);

  async function handleLogout() {
    await signOut();
    router.push("/login");
    router.refresh();
  }

  // Drive navigation centrally so it works in BOTH the sidebar (lg+) and the
  // mobile bottom nav — the bottom nav renders its own buttons that only fire
  // onValueChange, so per-item <Link>/onClick wrappers wouldn't navigate there.
  function handleValueChange(value: string) {
    if (value === "logout") {
      handleLogout();
      return;
    }
    const href = HREF_BY_VALUE[value];
    if (href) router.push(href);
  }

  const active =
    NAV_ITEMS.find((i) => pathname === i.href || (i.href !== "/dashboard" && pathname.startsWith(i.href)))?.value ??
    SETTINGS_ITEMS.find((i) => pathname === i.href)?.value ??
    "home";

  return (
    // Edge-to-edge on the phone: the shell itself steps inside the system
    // bars and the display cutout, so pages never have to know about them.
    <div className="flex min-h-screen pl-[env(safe-area-inset-left)] pr-[env(safe-area-inset-right)]">
      <MenuBar
        value={active}
        onValueChange={handleValueChange}
        display="responsive"
        className="shrink-0 pt-[env(safe-area-inset-top)]"
        bottomNavClassName="fixed inset-x-0 bottom-0 z-40 pb-[env(safe-area-inset-bottom)]"
      >
        <MenuBarBrand>
          <Logo size="sm" />
        </MenuBarBrand>

        <MenuBarSection label="Main">
          {NAV_ITEMS.map((item) => (
            <MenuBarItem
              key={item.value}
              value={item.value}
              bottomNav={item.bottomNav}
              icon={<NavIcon icon={item.icon} label={item.label} />}
            >
              {item.label}
            </MenuBarItem>
          ))}
        </MenuBarSection>

        <MenuBarDivider />

        <MenuBarSection label="Account">
          {SETTINGS_ITEMS.map((item) => (
            <MenuBarItem
              key={item.value}
              value={item.value}
              icon={<NavIcon icon={item.icon} label={item.label} />}
            >
              {item.label}
            </MenuBarItem>
          ))}
          {/* Excluded from the mobile bottom nav to keep it uncluttered */}
          <MenuBarItem
            value="logout"
            bottomNav={false}
            icon={<NavIcon icon="🚪" label="Sign out" />}
          >
            Sign out
          </MenuBarItem>
        </MenuBarSection>
      </MenuBar>

      <main className="flex-1 min-w-0 overflow-x-hidden overflow-y-auto pt-[env(safe-area-inset-top)] pb-[calc(5rem+env(safe-area-inset-bottom))] lg:pb-0">
        {children}
      </main>
      <QuickCapture />
    </div>
  );
}

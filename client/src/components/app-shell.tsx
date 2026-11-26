import { useEffect, useMemo, useRef, useState } from "react";
import { Link, useLocation } from "wouter";
import {
  LayoutGrid,
  CalendarDays,
  ListChecks,
  LayoutTemplate,
  TrendingUp,
  Settings as SettingsIcon,
  LifeBuoy,
  LogOut,
  Menu,
  X,
  Search,
  Bell,
  Moon,
  Sun,
  ChevronDown,
  User as UserIcon,
} from "lucide-react";
import { trpc } from "@/_core/trpc";
import { useAuth } from "@/_core/useAuth";
import { Logo } from "@/components/brand";
import { useTheme } from "@/components/theme";
import { cn } from "@/lib/utils";
import { formatDateLong, todayKey } from "@shared/dates";

const NAV = [
  { href: "/app", label: "Overview", icon: LayoutGrid },
  { href: "/app/calendar", label: "Calendar", icon: CalendarDays },
  { href: "/app/timetables", label: "My Timetables", icon: ListChecks },
  { href: "/app/templates", label: "Templates", icon: LayoutTemplate },
  { href: "/app/insights", label: "Insights", icon: TrendingUp },
] as const;

const BOTTOM = [
  { href: "/app/settings", label: "Settings", icon: SettingsIcon },
  { href: "/app/help", label: "Help & Support", icon: LifeBuoy },
] as const;

export function AppShell({ children }: { children: React.ReactNode }) {
  const [location, navigate] = useLocation();
  const { user, logout } = useAuth();
  const { theme, toggle } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const [search, setSearch] = useState("");
  const [notifOpen, setNotifOpen] = useState(false);
  const profileRef = useRef<HTMLDivElement>(null);
  const notifRef = useRef<HTMLDivElement>(null);

  const today = todayKey();
  const todayActivities = trpc.activities.byDate.useQuery({ date: today });
  const settings = trpc.settings.get.useQuery(undefined, { retry: false });

  // Close the popovers on an outside click.
  useEffect(() => {
    function onDown(e: MouseEvent) {
      if (profileRef.current && !profileRef.current.contains(e.target as Node)) setProfileOpen(false);
      if (notifRef.current && !notifRef.current.contains(e.target as Node)) setNotifOpen(false);
    }
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, []);

  // Close the mobile drawer whenever the route changes.
  useEffect(() => {
    setMobileOpen(false);
  }, [location]);

  const pending = useMemo(
    () => (todayActivities.data ?? []).filter((a) => !a.isCompleted),
    [todayActivities.data],
  );

  async function onLogout() {
    await logout();
    navigate("/");
  }

  function onSearchSubmit(e: React.FormEvent) {
    e.preventDefault();
    const q = search.trim();
    navigate(q ? `/app/timetables?q=${encodeURIComponent(q)}` : "/app/timetables");
  }

  const isActive = (href: string) =>
    href === "/app" ? location === "/app" : location.startsWith(href);

  const sidebar = (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center justify-between px-5">
        <Link to="/app" className="dg-focus rounded-md">
          <Logo size="sm" />
        </Link>
        <button
          className="rounded-md p-1.5 text-taupe hover:bg-warmgrey lg:hidden"
          onClick={() => setMobileOpen(false)}
          aria-label="Close menu"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <nav className="flex-1 space-y-0.5 px-3 py-2">
        <p className="dg-eyebrow px-3 pb-2 pt-3">Plan</p>
        {NAV.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              to={item.href}
              className={cn(
                "dg-focus group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                active
                  ? "bg-charcoal text-ivory dark:bg-foreground dark:text-background"
                  : "text-foreground/75 hover:bg-warmgrey hover:text-foreground",
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0", active ? "text-gold" : "text-taupe group-hover:text-foreground")} />
              <span className="font-medium">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="space-y-0.5 border-t border-hairline px-3 py-3">
        {BOTTOM.map((item) => {
          const Icon = item.icon;
          const active = isActive(item.href);
          return (
            <Link
              key={item.href}
              to={item.href}
              className={cn(
                "dg-focus group flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition-colors",
                active
                  ? "bg-charcoal text-ivory dark:bg-foreground dark:text-background"
                  : "text-foreground/75 hover:bg-warmgrey hover:text-foreground",
              )}
            >
              <Icon className={cn("h-4 w-4 shrink-0", active ? "text-gold" : "text-taupe group-hover:text-foreground")} />
              <span className="font-medium">{item.label}</span>
            </Link>
          );
        })}
        <button
          onClick={onLogout}
          className="dg-focus flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-foreground/75 transition-colors hover:bg-warmgrey hover:text-foreground"
        >
          <LogOut className="h-4 w-4 shrink-0 text-taupe" />
          <span className="font-medium">Sign Out</span>
        </button>
      </div>

      <div className="border-t border-hairline px-5 py-4">
        <p className="text-[0.65rem] leading-relaxed text-taupe">
          {settings.data?.timezone ? `Times in ${settings.data.timezone}` : "Your private workspace"}
        </p>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-background">
      {/* Desktop sidebar */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 border-r border-hairline bg-card lg:block">
        {sidebar}
      </aside>

      {/* Mobile drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden">
          <div className="absolute inset-0 bg-charcoal/40" onClick={() => setMobileOpen(false)} />
          <aside className="dg-scale-in absolute inset-y-0 left-0 w-72 border-r border-hairline bg-card">
            {sidebar}
          </aside>
        </div>
      )}

      <div className="lg:pl-64">
        {/* Top bar */}
        <header className="sticky top-0 z-20 border-b border-hairline bg-background/85 backdrop-blur-md">
          <div className="flex h-16 items-center gap-3 px-4 sm:px-6">
            <button
              className="rounded-md p-2 text-foreground hover:bg-warmgrey lg:hidden"
              onClick={() => setMobileOpen(true)}
              aria-label="Open menu"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form onSubmit={onSearchSubmit} className="relative hidden max-w-xs flex-1 sm:block">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-taupe" />
              <input
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search activities…"
                aria-label="Search activities"
                className="dg-focus h-9 w-full rounded-lg border border-hairline bg-card pl-9 pr-3 text-sm text-foreground placeholder:text-taupe focus:border-gold/60 focus:outline-none"
              />
            </form>

            <div className="ml-auto flex items-center gap-1.5">
              <span className="mr-1 hidden text-xs text-taupe md:block">{formatDateLong(today)}</span>

              <div className="relative" ref={notifRef}>
                <button
                  onClick={() => setNotifOpen((v) => !v)}
                  className="dg-focus relative rounded-lg p-2 text-foreground transition-colors hover:bg-warmgrey"
                  aria-label="Notifications"
                >
                  <Bell className="h-4 w-4" />
                  {pending.length > 0 && (
                    <span className="absolute right-1.5 top-1.5 h-1.5 w-1.5 rounded-full bg-gold" />
                  )}
                </button>
                {notifOpen && (
                  <div className="dg-scale-in absolute right-0 top-11 w-72 rounded-xl border border-hairline bg-card p-2 shadow-[var(--shadow-lift)]">
                    <p className="dg-eyebrow px-2 py-2">Today</p>
                    {pending.length === 0 ? (
                      <p className="px-2 pb-2 text-sm text-taupe">
                        Nothing outstanding today. Your day is clear.
                      </p>
                    ) : (
                      <ul className="space-y-0.5">
                        {pending.slice(0, 5).map((a) => (
                          <li key={a.id}>
                            <Link
                              to={`/app/day/${a.date}`}
                              onClick={() => setNotifOpen(false)}
                              className="block rounded-lg px-2 py-2 text-sm hover:bg-warmgrey"
                            >
                              <span className="font-medium text-foreground">{a.title}</span>
                              <span className="ml-1 text-taupe">· {a.category}</span>
                            </Link>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                )}
              </div>

              <button
                onClick={toggle}
                className="dg-focus rounded-lg p-2 text-foreground transition-colors hover:bg-warmgrey"
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
              >
                {theme === "dark" ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              <div className="relative" ref={profileRef}>
                <button
                  onClick={() => setProfileOpen((v) => !v)}
                  className="dg-focus flex items-center gap-2 rounded-lg py-1.5 pl-1.5 pr-2 transition-colors hover:bg-warmgrey"
                  aria-label="Profile menu"
                >
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-charcoal text-[0.65rem] font-semibold text-ivory dark:bg-foreground dark:text-background">
                    {(user?.fullName ?? user?.username ?? "?").slice(0, 1).toUpperCase()}
                  </span>
                  <ChevronDown className="hidden h-3 w-3 text-taupe sm:block" />
                </button>
                {profileOpen && (
                  <div className="dg-scale-in absolute right-0 top-11 w-56 rounded-xl border border-hairline bg-card p-1.5 shadow-[var(--shadow-lift)]">
                    <div className="border-b border-hairline px-2.5 py-2">
                      <p className="truncate text-sm font-medium text-foreground">{user?.fullName ?? "Your account"}</p>
                      <p className="truncate text-xs text-taupe">@{user?.username}</p>
                    </div>
                    <Link
                      to="/app/settings"
                      onClick={() => setProfileOpen(false)}
                      className="mt-1 flex items-center gap-2 rounded-lg px-2.5 py-2 text-sm hover:bg-warmgrey"
                    >
                      <UserIcon className="h-3.5 w-3.5 text-taupe" /> Profile & Settings
                    </Link>
                    <button
                      onClick={onLogout}
                      className="flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-sm hover:bg-warmgrey"
                    >
                      <LogOut className="h-3.5 w-3.5 text-taupe" /> Sign Out
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1400px] px-4 py-6 sm:px-6 sm:py-8">{children}</main>
      </div>
    </div>
  );
}

'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useState, type ReactNode } from 'react';
import { Brand } from '@/components/brand';
import {
  IconApp,
  IconBell,
  IconDashboard,
  IconLogout,
  IconMenu,
  IconProject,
  IconServer,
  IconTeam,
} from '@/components/icons';
import { Button } from '@/components/ui/button';
import { useCurrentUser } from '@/hooks/use-current-user';
import { logout } from '@/lib/auth';
import { tint } from '@/lib/tint';

const NAV = [
  { href: '/dashboard', label: 'Dashboard', Icon: IconDashboard },
  { href: '/projects', label: 'Projects', Icon: IconProject },
  { href: '/servers', label: 'Servers', Icon: IconServer },
  { href: '/applications', label: 'Applications', Icon: IconApp },
  { href: '/alerts', label: 'Alerts', Icon: IconBell },
  { href: '/teams', label: 'Teams', Icon: IconTeam },
];

const ROLE_COLOR: Record<string, string> = {
  ADMIN: 'var(--g-orange)',
  DEVOPS: 'var(--g-blue)',
  VIEWER: 'var(--g-gray)',
};

export function AppShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const [open, setOpen] = useState(false); // mobile menu
  const { data: user } = useCurrentUser();

  const current = NAV.find(
    (item) => pathname === item.href || pathname.startsWith(`${item.href}/`),
  );
  const roleColor = ROLE_COLOR[user?.role ?? ''] ?? 'var(--g-gray)';

  return (
    <div className="min-h-screen bg-background">
      {/* Dark overlay behind the mobile menu */}
      {open && (
        <div
          className="fixed inset-0 z-30 bg-black/60 md:hidden"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar: always visible from md up, slides in on phones */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 flex w-56 flex-col border-r bg-background transition-transform md:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="flex h-12 items-center gap-2.5 border-b px-4">
          <Brand size={26} />
          <span className="text-sm font-semibold tracking-tight">CloudOps</span>
        </div>

        <nav className="flex flex-1 flex-col gap-0.5 p-2" aria-label="Main">
          <p className="px-3 pb-1 pt-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Navigate
          </p>
          {NAV.map(({ href, label, Icon }) => {
            const active = current?.href === href;
            return (
              <Link
                key={href}
                href={href}
                onClick={() => setOpen(false)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex items-center gap-3 rounded-md px-3 py-2 text-sm font-medium transition-colors ${
                  active
                    ? 'bg-muted text-foreground'
                    : 'text-muted-foreground hover:bg-muted/60 hover:text-foreground'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="absolute inset-y-1.5 left-0 w-[3px] rounded-full"
                    style={{
                      backgroundImage:
                        'linear-gradient(180deg, var(--g-yellow), var(--g-orange) 55%, var(--g-red))',
                    }}
                  />
                )}
                <Icon />
                {label}
              </Link>
            );
          })}
        </nav>

        <div className="border-t px-4 py-3 text-[11px] text-muted-foreground">
          CloudOps Manager v2.0.0
        </div>
      </aside>

      <div className="md:pl-56">
        {/* Top bar */}
        <header className="sticky top-0 z-20 flex h-12 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur">
          <Button
            variant="outline"
            size="sm"
            className="md:hidden"
            onClick={() => setOpen(true)}
            aria-label="Open menu"
          >
            <IconMenu />
          </Button>

          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-sm">
            <span className="text-muted-foreground">Home</span>
            {current && (
              <>
                <span className="text-muted-foreground">/</span>
                <span className="font-medium">{current.label}</span>
              </>
            )}
          </nav>

          <div className="ml-auto flex items-center gap-3">
            {user && (
              <div className="flex items-center gap-2.5">
                <span
                  aria-hidden="true"
                  className="flex size-8 items-center justify-center rounded-full border bg-muted text-xs font-semibold"
                >
                  {user.name.charAt(0).toUpperCase()}
                </span>
                <div className="hidden text-left leading-tight sm:block">
                  <div className="text-sm font-medium">{user.name}</div>
                  <span
                    className="mt-0.5 inline-block rounded-sm px-1.5 text-[10px] font-semibold tracking-wide"
                    style={{ color: roleColor, backgroundColor: tint(roleColor, 15) }}
                  >
                    {user.role}
                  </span>
                </div>
              </div>
            )}
            <Button variant="outline" size="sm" onClick={logout} aria-label="Log out">
              <IconLogout />
              <span className="hidden sm:inline">Log out</span>
            </Button>
          </div>
        </header>

        <main className="p-4 md:p-6">{children}</main>
      </div>
    </div>
  );
}

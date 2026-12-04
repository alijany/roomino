"use client";

import { cn } from "@/libs/style/style.util.helpers";
import { Avatar } from "@/ui/atoms";
import { Popover, PopoverButton, PopoverPanel } from "@headlessui/react";
import { IconCheck, IconChevronDown, IconLogout } from "@tabler/icons-react";
import Link from "next/link";
import { getRoleName } from "../auth/auth.constants.roles";
import { useAuth } from "../auth/auth.context.provider";
import { RouteItems } from "./dashboard.constants.route-groups";

const itemClass =
  "flex min-h-10 w-full items-center gap-3 rounded-lg px-3 py-2 text-right text-sm transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand-500";

/** Who is signed in, with their role, account pages and the way out. */
export function UserMenu() {
  const { logout, user, selectedRole, setSelectedRole } = useAuth();
  if (!selectedRole) return null;

  const name = user?.name?.trim();
  const roles = user?.roles ?? [];

  return (
    <Popover>
      <PopoverButton
        aria-label="منوی کاربر"
        className="group flex items-center gap-2 rounded-xl p-1 text-right transition-colors hover:bg-slate-100/70 focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
      >
        <Avatar src={user?.profilePicture} name={user?.name} className="size-9 rounded-xl" />
        <span className="hidden min-w-0 max-w-40 flex-col sm:flex">
          <span className="truncate text-sm text-slate-700">{name || user?.phone}</span>
          <span className="truncate text-xs text-slate-500">{getRoleName(selectedRole.role)}</span>
        </span>
        <IconChevronDown
          className="hidden size-4 shrink-0 text-slate-400 transition-transform group-data-[open]:rotate-180 sm:block"
          aria-hidden="true"
        />
      </PopoverButton>

      <PopoverPanel
        anchor="bottom end"
        className="z-40 w-60 rounded-2xl border border-slate-200/80 bg-white p-1.5 shadow-pop [--anchor-gap:8px] focus:outline-none"
      >
        {({ close }) => (
          <>
            <div className="border-b border-slate-100 px-3 pb-2.5 pt-1.5">
              <div className="truncate text-sm font-medium text-slate-800">{name || "—"}</div>
              <div dir="ltr" className="text-right text-xs text-slate-500">
                {user?.phone}
              </div>
            </div>

            {roles.length > 1 && (
              <div className="border-b border-slate-100 py-1.5" role="group" aria-label="انتخاب نقش">
                <div className="px-3 pb-1 text-xs text-slate-400">نقش</div>
                {roles.map((role) => {
                  const active = role.id === selectedRole.id;
                  return (
                    <button
                      key={role.id}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setSelectedRole(role);
                        close();
                      }}
                      className={cn(itemClass, active ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-50")}
                    >
                      <span className="grow">{getRoleName(role.role)}</span>
                      {active && <IconCheck className="size-4 shrink-0" aria-hidden="true" />}
                    </button>
                  );
                })}
              </div>
            )}

            <div className="pt-1.5">
              {[RouteItems.profile, RouteItems.notifications].map((route) => (
                <Link
                  key={route.href}
                  href={route.href}
                  onClick={() => close()}
                  className={cn(itemClass, "text-slate-600 hover:bg-slate-50 hover:text-slate-900")}
                >
                  <span className="shrink-0" aria-hidden="true">
                    {route.icon}
                  </span>
                  {route.label}
                </Link>
              ))}
              <button
                type="button"
                onClick={() => {
                  close();
                  logout();
                }}
                className={cn(itemClass, "text-red-500 hover:bg-red-50")}
              >
                <IconLogout className="size-5 shrink-0" aria-hidden="true" />
                خروج
              </button>
            </div>
          </>
        )}
      </PopoverPanel>
    </Popover>
  );
}

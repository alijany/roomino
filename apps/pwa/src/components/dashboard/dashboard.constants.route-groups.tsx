'use client';

import {
  IconAdjustmentsHorizontal,
  IconBuildingBank,
  IconArrowsExchange,
  IconBook2,
  IconBuildingStore,
  IconCategory2,
  IconFileImport,
  IconCashBanknote,
  IconChartPie,
  IconCalendarCog,
  IconCalendarStats,
  IconChecklist,
  IconClipboardList,
  IconDashboard,
  IconDoor,
  IconFingerprint,
  IconId,
  IconLayoutDashboard,
  IconMailbox,
  IconNotification,
  IconReceipt,
  IconReceiptTax,
  IconReportAnalytics,
  IconReportMoney,
  IconReportSearch,
  IconRepeat,
  IconSettings,
  IconTool,
  IconCalendarOff,
  IconTrendingUp,
  IconUser,
  IconPhoneCall,
  IconSitemap,
  IconUsers,
  IconUsersGroup,
  IconWallet,
} from "@tabler/icons-react";
import { Role } from "../auth/auth.constants.roles";

export interface RouteItem {
  href: string;
  label: string;
  icon?: React.ReactNode;
  /** `false` means every authenticated user; an array restricts to those roles. */
  roles: Role[] | false;
}

export interface RouteGroup {
  id: string;
  workspace: "personal" | "management";
  label: string;
  description: string;
  icon: React.ReactNode;
  routes: RouteItem[];
}

export const RouteItems = {
  rooms: {
    href: "/admin/rooms",
    label: "مدیریت اتاق‌ها",
    roles: [Role.ADMIN, Role.HR],
    icon: <IconDoor className="size-5" />
  },
  siteSettings: {
    href: "/admin/settings",
    label: "تنظیمات سایت",
    roles: [Role.ADMIN, Role.CEO],
    icon: <IconSettings className="size-5" />
  },
  users: {
    href: "/admin/users",
    label: "کاربران",
    roles: [Role.ADMIN, Role.HR, Role.SENIOR_FINANCE],
    icon: <IconUsers className="size-5" />
  },
  teams: {
    href: "/admin/teams",
    label: "تیم‌ها",
    roles: [Role.ADMIN, Role.HR],
    icon: <IconSitemap className="size-5" />
  },
  reports: {
    href: "/admin/reports",
    label: "گزارش‌ها",
    roles: [Role.ADMIN],
    icon: <IconReportAnalytics className="size-5" />
  },
  notifications: {
    href: "/dashboard/notifications",
    label: "اعلان ها",
    roles: false as const,
    icon: <IconNotification className="size-5" />
  },
  profile: {
    href: "/dashboard/profile",
    label: "حساب کاربری",
    roles: false as const,
    icon: <IconUser className="size-5" />
  },
  dashboard: {
    href: "/dashboard",
    label: "پیشخوان",
    roles: false as const,
    icon: <IconDashboard className="size-5" />
  },
  management: {
    href: "/admin/dashboard",
    label: "مرکز مدیریت",
    roles: [Role.ADMIN, Role.HR, Role.FINANCE],
    icon: <IconSettings className="size-5" />
  },

  // --- Finance & External Payments -----------------------------------------
  financeDashboard: {
    href: "/admin/finance",
    label: "پیشخوان مالی",
    roles: [Role.FINANCE, Role.ADMIN, Role.PERSONNEL],
    icon: <IconChartPie className="size-5" />
  },
  myPayslips: {
    href: "/dashboard/payslips",
    label: "فیش حقوقی من",
    roles: false as const,
    icon: <IconReceipt className="size-5" />
  },
  financeMyRequests: {
    href: "/dashboard/finance/my-requests",
    label: "درخواست‌های پرداخت من",
    roles: false as const,
    icon: <IconReceipt className="size-5" />
  },
  financeApprovals: {
    href: "/admin/finance/approvals",
    label: "در انتظار تأیید من",
    roles: [Role.APPROVER, Role.ADMIN],
    icon: <IconChecklist className="size-5" />
  },
  financeQueue: {
    href: "/admin/finance/queue",
    label: "صف پرداخت",
    roles: [Role.FINANCE, Role.ADMIN],
    icon: <IconCashBanknote className="size-5" />
  },
  financeVendors: {
    href: "/admin/finance/vendors",
    label: "طرف‌حساب‌ها",
    roles: [Role.FINANCE, Role.ADMIN, Role.PERSONNEL],
    icon: <IconBuildingStore className="size-5" />
  },
  financeRecurring: {
    href: "/admin/finance/recurring",
    label: "هزینه‌های دوره‌ای",
    roles: [Role.FINANCE, Role.ADMIN, Role.PERSONNEL],
    icon: <IconRepeat className="size-5" />
  },
  financeReports: {
    href: "/admin/finance/reports",
    label: "گزارش‌های مالی",
    roles: [Role.FINANCE, Role.ADMIN, Role.PERSONNEL],
    icon: <IconReportMoney className="size-5" />
  },
  financeSources: {
    href: "/admin/finance/sources",
    // Holds the company's own banking details — Finance only, enforced server-side too.
    label: "منابع پرداخت",
    roles: [Role.FINANCE],
    icon: <IconBuildingBank className="size-5" />
  },
  // --- مساعده مالی (advances) ------------------------------------------------
  // Personal: submit and track my own requests. Decisions are made from the
  // management queue below, not here — this page is personnel-facing only.
  advanceRequest: {
    href: "/dashboard/advance-request",
    label: "مساعده",
    roles: false as const,
    icon: <IconWallet className="size-5" />
  },
  // Management: the CEO/finance-manager review queue where approve/reject
  // actually happens.
  advanceRequestReview: {
    href: "/admin/advance-request/review",
    label: "مساعده‌ها",
    roles: [Role.CEO, Role.FINANCE_MANAGER, Role.ADMIN],
    icon: <IconChecklist className="size-5" />
  },
  // --- Attendance & leave ------------------------------------------------------
  attendanceHome: {
    href: "/dashboard/attendance",
    label: "ورود و خروج",
    roles: false as const,
    icon: <IconFingerprint className="size-5" />
  },
  attendanceMyReport: {
    href: "/dashboard/attendance/my-report",
    label: "گزارشات من",
    roles: false as const,
    icon: <IconCalendarStats className="size-5" />
  },
  attendanceMyRequests: {
    href: "/dashboard/attendance/my-requests",
    label: "درخواست‌ها",
    roles: false as const,
    icon: <IconMailbox className="size-5" />
  },
  // Not in a group's `routes`: it belongs to job-group approvers, which is an
  // assignment rather than a role, so the menu adds it once the server says
  // the user approves for a team.
  attendanceTeam: {
    href: "/dashboard/attendance/team",
    label: "تیم من",
    roles: false as const,
    icon: <IconUsersGroup className="size-5" />
  },
  attendanceBoard: {
    href: "/admin/attendance/board",
    label: "وضعیت امروز پرسنل",
    roles: [Role.ADMIN, Role.HR],
    icon: <IconLayoutDashboard className="size-5" />
  },
  attendanceRequests: {
    href: "/admin/attendance/requests",
    label: "بررسی درخواست‌ها",
    roles: [Role.ADMIN, Role.HR],
    icon: <IconClipboardList className="size-5" />
  },
  attendancePerformance: {
    href: "/admin/attendance/performance",
    label: "گزارش کارکرد پرسنل",
    roles: [Role.ADMIN, Role.HR],
    icon: <IconReportSearch className="size-5" />
  },
  attendanceEmployees: {
    href: "/admin/attendance/employees",
    label: "پرسنل",
    roles: [Role.ADMIN, Role.HR],
    icon: <IconId className="size-5" />
  },
  attendanceMyOncall: {
    href: "/dashboard/oncall",
    label: "کشیک من",
    roles: false as const,
    icon: <IconPhoneCall className="size-5" />
  },
  attendanceOncall: {
    href: "/admin/attendance/oncall",
    label: "کشیک",
    roles: [Role.ADMIN, Role.HR],
    icon: <IconPhoneCall className="size-5" />
  },
  // The on-call manager has no management tab: this link in their own
  // attendance menu leads to the same page.
  attendanceOncallManage: {
    href: "/admin/attendance/oncall",
    label: "مدیریت کشیک",
    roles: [Role.ONCALL_MANAGER],
    icon: <IconCalendarCog className="size-5" />
  },
  attendanceSettings: {
    href: "/admin/attendance/settings",
    label: "تنظیمات حضور و غیاب",
    roles: [Role.ADMIN, Role.HR],
    icon: <IconAdjustmentsHorizontal className="size-5" />
  },

  attendanceMaintenance: {
    href: "/admin/attendance/maintenance",
    // Schedule mode, self-declared check-in and data reset change attendance
    // for everyone (and a reset is irreversible) — admin only, not HR;
    // enforced server-side too.
    label: "نگهداری حضور و غیاب",
    roles: [Role.ADMIN],
    icon: <IconTool className="size-5" />
  },

  // --- حسابداری نقدی -----------------------------------------------------------
  cashbookHome: {
    href: "/admin/cashbook",
    label: "پیشخوان",
    roles: [Role.FINANCE, Role.ADMIN],
    icon: <IconBook2 className="size-5" />
  },
  cashbookTransactions: {
    href: "/admin/cashbook/transactions",
    label: "تراکنش‌ها",
    roles: [Role.FINANCE, Role.ADMIN],
    icon: <IconArrowsExchange className="size-5" />
  },
  cashbookReports: {
    href: "/admin/cashbook/reports",
    label: "گزارش جریان نقدی",
    roles: [Role.FINANCE, Role.ADMIN],
    icon: <IconReportAnalytics className="size-5" />
  },
  cashbookAccounts: {
    href: "/admin/cashbook/accounts",
    label: "حساب‌ها",
    roles: [Role.FINANCE, Role.ADMIN],
    icon: <IconBuildingBank className="size-5" />
  },
  cashbookSettings: {
    href: "/admin/cashbook/settings",
    label: "سرفصل‌ها و برچسب‌ها",
    roles: [Role.FINANCE, Role.ADMIN],
    icon: <IconCategory2 className="size-5" />
  },
  cashbookImport: {
    href: "/admin/cashbook/import",
    label: "ورود از شیت",
    roles: [Role.ADMIN, Role.SENIOR_FINANCE],
    icon: <IconFileImport className="size-5" />
  },

  financeSettings: {
    href: "/admin/finance/settings",
    label: "تنظیمات مالی",
    roles: [Role.ADMIN, Role.SENIOR_FINANCE, Role.PERSONNEL],
    icon: <IconSettings className="size-5" />
  },

  payroll: {
    href: "/admin/financial/payroll",
    label: "حقوق و دستمزد",
    roles: [Role.ADMIN, Role.CEO, Role.FINANCE_MANAGER, Role.PERSONNEL],
    icon: <IconReportMoney className="size-5" />
  },

  finalSettlement: {
    href: "/admin/financial/final-settlement",
    label: "تسویه حساب نهایی",
    roles: [Role.ADMIN, Role.FINANCE_MANAGER, Role.CEO, Role.PERSONNEL],
    icon: <IconCalendarOff className="size-5" />
  },

  salaryHistory: {
    href: "/admin/financial/salary-history",
    label: "تاریخچه‌ی حقوق",
    roles: [Role.ADMIN, Role.CEO, Role.FINANCE_MANAGER, Role.PERSONNEL],
    icon: <IconTrendingUp className="size-5" />
  },

  payrollSettings: {
    href: "/admin/financial/payroll-settings",
    label: "تنظیمات حقوق و دستمزد",
    roles: [Role.ADMIN, Role.CEO, Role.FINANCE_MANAGER, Role.PERSONNEL],
    icon: <IconReceiptTax className="size-5" />
  },
};

// Define routes with role requirements
export const routeGroups: RouteGroup[] = [
  {
    id: "attendance",
    workspace: "personal",
    label: "حضور و غیاب",
    description: "تردد، کارکرد و درخواست‌های من",
    icon: <IconFingerprint className="size-5" />,
    routes: [
      RouteItems.attendanceHome,
      RouteItems.attendanceMyRequests,
      RouteItems.attendanceMyReport,
    ]
  },
  // Hidden for now — re-add the group below to bring "درخواست‌ها و تأییدها"
  // back to the personal sidebar.
  // {
  //   id: "finance",
  //   workspace: "personal",
  //   label: "درخواست‌ها و تأییدها",
  //   description: "درخواست‌های پرداخت من و کارهای در انتظار تأیید",
  //   icon: <IconReceipt className="size-5" />,
  //   routes: [
  //     RouteItems.financeMyRequests,
  //     RouteItems.financeApprovals,
  //   ]
  // },
  {
    id: "advance-request",
    workspace: "personal",
    label: "مالی",
    description: "درخواست مساعده و تأییدهای در انتظار من",
    icon: <IconWallet className="size-5" />,
    routes: [
      RouteItems.advanceRequest,
      RouteItems.myPayslips,
    ]
  },
  {
    id: "attendance-management",
    workspace: "management",
    label: "مدیریت حضور و غیاب",
    description: "وضعیت پرسنل، بررسی درخواست‌ها، گزارش کارکرد و تنظیمات",
    icon: <IconFingerprint className="size-5" />,
    routes: [
      RouteItems.attendanceBoard,
      RouteItems.attendanceRequests,
      RouteItems.attendancePerformance,
      RouteItems.attendanceEmployees,
      RouteItems.attendanceOncall,
      RouteItems.attendanceSettings,
      RouteItems.attendanceMaintenance,
    ]
  },
  {
    id: "finance-management",
    workspace: "management",
    label: "مدیریت مالی",
    description: "حقوق و دستمزد و درخواست‌های مساعده",
    icon: <IconCashBanknote className="size-5" />,
    routes: [
      // Hidden for now — add these back to bring the payments screens into the
      // sidebar. The pages themselves still work at their addresses.
      // RouteItems.financeDashboard,
      // RouteItems.financeQueue,
      // RouteItems.financeVendors,
      // RouteItems.financeRecurring,
      // RouteItems.financeReports,
      // RouteItems.financeSources,
      // RouteItems.financeSettings,
      RouteItems.payroll,
      RouteItems.payrollSettings,
      RouteItems.salaryHistory,
      RouteItems.finalSettlement,
      RouteItems.advanceRequestReview,
    ]
  },
  {
    id: "cashbook-management",
    workspace: "management",
    label: "حسابداری نقدی",
    description: "تراکنش‌ها، حساب‌ها و گزارش جریان نقدی",
    icon: <IconBook2 className="size-5" />,
    routes: [
      RouteItems.cashbookHome,
      RouteItems.cashbookTransactions,
      RouteItems.cashbookReports,
      RouteItems.cashbookAccounts,
      RouteItems.cashbookSettings,
      RouteItems.cashbookImport,
    ]
  },
  {
    id: "administration",
    workspace: "management",
    label: "مدیریت سازمان",
    description: "کاربران، اتاق‌ها و گزارش استفاده از اتاق‌ها",
    icon: <IconSettings className="size-5" />,
    routes: [
      RouteItems.rooms,
      RouteItems.users,
      RouteItems.teams,
      RouteItems.reports,
      RouteItems.siteSettings,
    ]
  },
];

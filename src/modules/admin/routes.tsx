import { NotificationCenter } from "@/modules/notifications";
import { Navigate, Outlet, type RouteObject } from "react-router-dom";

import { RequireAuth } from "@/modules/auth";

import { AdminShell } from "./components/AdminShell";
import { AdminDashboardPage } from "./pages/AdminDashboardPage";
import { AdminExamBankPage } from "./pages/AdminExamBankPage";
import { AdminExamsListPage } from "./pages/AdminExamsListPage";
import { AdminPassagesPage } from "./pages/AdminPassagesPage";
import { AdminPartQuestionsPage } from "./pages/AdminPartQuestionsPage";
import { AuditLogsPage } from "./pages/AuditLogsPage";
import { TeacherScheduleAdminPage } from "./pages/TeacherScheduleAdminPage";
import { ClassReportsPage } from "./pages/ClassReportsPage";
import { ClassesPage } from "./pages/ClassesPage";
import { ClassesOverviewPage } from "./pages/ClassesOverviewPage";
import { ClassesLifecyclePage } from "./pages/ClassesLifecyclePage";
import { FacilitiesPage } from "./pages/FacilitiesPage";
import { CoursesPage } from "./pages/CoursesPage";
import { CouponsPage } from "./pages/CouponsPage";
import { PromotionsPage } from "./pages/PromotionsPage";
import { CoursesOverviewPage } from "./pages/CoursesOverviewPage";
import { CoursesLifecyclePage } from "./pages/CoursesLifecyclePage";
import { UserDetailRedirect } from "./pages/UserDetailRedirect";
import { UserListPage } from "./pages/UserListPage";
import { UserOverviewPage } from "./pages/UserOverviewPage";
import { AssistantRoute } from "./assistant/pages/AssistantRoute";

export const adminRoutes: RouteObject[] = [
  {
    path: "/admin",
    // CMS is exclusively for administrators. Teachers use the separate /teacher LMS.
    element: (
      <RequireAuth roles={["Admin"]}>
        <AdminShell />
      </RequireAuth>
    ),
    children: [
      {
        index: true,
        element: <AdminDashboardPage />,
      },
      { path: "assistant", element: <AssistantRoute /> },

      /* Giáo viên, học viên */
      { path: "teachers/schedule", element: <TeacherScheduleAdminPage /> },
      { path: "teachers/approval", lazy: () => import("./pages/TeacherApprovalPage") },
      { path: "teachers/courses", lazy: () => import("./pages/TeacherCoursesPage") },
      { path: "students/performance", lazy: () => import("./pages/StudentPerformancePage") },

      /* Tài khoản: chỉ quản trị viên, API kiểm tra cùng quy tắc. */
      {
        element: (
          <RequireAuth roles={["Admin"]}>
            <Outlet />
          </RequireAuth>
        ),
        children: [
          { path: "students", element: <UserOverviewPage key="User" role="User" /> },
          { path: "students/list", element: <UserListPage key="User" role="User" /> },
          {
            path: "students/activities",
            element: <UserListPage key="User-activity" role="User" mode="activity" />,
          },
          { path: "teachers", element: <UserOverviewPage key="Teacher" role="Teacher" /> },
          { path: "teachers/list", element: <UserListPage key="Teacher" role="Teacher" /> },
          {
            path: "teachers/activities",
            element: <UserListPage key="Teacher-activity" role="Teacher" mode="activity" />,
          },
          { path: "teachers/stats", element: <Navigate to="/admin/teachers" replace /> },
          { path: "system/admins", element: <UserListPage key="Admin" role="Admin" /> },
          { path: "system/users", element: <UserListPage key="All" /> },
          // Details open in a drawer now; keep old links working.
          { path: "users/:userId", element: <UserDetailRedirect /> },
        ],
      },

      /* Khóa học */
      { path: "courses", element: <CoursesOverviewPage /> },
      { path: "courses/list", element: <CoursesPage /> },
      { path: "courses/list/:id", element: <CoursesPage /> },
      { path: "courses/lifecycle", element: <CoursesLifecyclePage /> },
      { path: "courses/lifecycle/:id", element: <CoursesLifecyclePage /> },
      { path: "courses/archived", element: <Navigate to="/admin/courses/lifecycle" replace /> },
      { path: "courses/coupons", element: <CouponsPage /> },
      { path: "courses/promotions", element: <PromotionsPage /> },

      /* Lớp học */
      { path: "classes", element: <ClassesOverviewPage /> },
      { path: "classes/reports", element: <ClassReportsPage /> },
      { path: "classes/reports/:classId", element: <ClassReportsPage /> },
      { path: "classes/list", element: <ClassesPage /> },
      { path: "classes/list/:id", element: <ClassesPage /> },
      { path: "classes/facilities", element: <FacilitiesPage /> },
      { path: "facilities", element: <Navigate to="/admin/classes/facilities" replace /> },
      { path: "classes/lifecycle", element: <ClassesLifecyclePage /> },
      { path: "classes/lifecycle/:id", element: <ClassesLifecyclePage /> },
      { path: "classes/archived", element: <Navigate to="/admin/classes/lifecycle" replace /> },
      {
        path: "classes/deleted",
        element: <Navigate to="/admin/classes/lifecycle?tab=deleted" replace />,
      },

      /* Ngân hàng đề */
      { path: "exams", element: <AdminExamBankPage /> },
      { path: "exams/list", element: <AdminExamsListPage /> },
      { path: "exams/passages", element: <AdminPassagesPage /> },
      ...Array.from({ length: 7 }, (_, index) => ({
        path: `exams/list/:testId/part-${index + 1}`,
        element: <AdminPartQuestionsPage key={`exam-${index + 1}`} part={index + 1} />,
      })),
      ...Array.from({ length: 7 }, (_, index) => ({
        path: `exams/part-${index + 1}`,
        element: <AdminPartQuestionsPage key={index + 1} part={index + 1} />,
      })),
      ...["question-sets", "tags", "import", "reports"].map((path) => ({
        path: `exams/${path}`,
        element: <Navigate to="/admin/exams/list" replace />,
      })),

      /* Đơn hàng & Doanh thu */
      { path: "revenue", lazy: () => import("./pages/RevenueOverviewPage") },
      { path: "revenue/orders", lazy: () => import("./pages/OrdersPage") },
      { path: "revenue/premium", element: <Navigate to="/admin/revenue" replace /> },
      { path: "revenue/courses", lazy: () => import("./pages/RevenueCoursesPage") },
      { path: "revenue/transactions", lazy: () => import("./pages/TransactionsPage") },
      { path: "revenue/stats", lazy: () => import("./pages/RevenueStatsPage") },

      /* Phân tích */
      { path: "analytics", lazy: () => import("./pages/AnalyticsOverviewPage") },
      { path: "analytics/attempts", lazy: () => import("./pages/AnalyticsAttemptsPage") },
      { path: "analytics/performance", lazy: () => import("./pages/AnalyticsPerformancePage") },
      { path: "analytics/parts", lazy: () => import("./pages/AnalyticsPartsPage") },
      { path: "analytics/questions", lazy: () => import("./pages/AnalyticsQuestionsPage") },
      { path: "analytics/behavior", lazy: () => import("./pages/AnalyticsBehaviorPage") },

      /* Hệ thống */
      { path: "system/roles", lazy: () => import("./pages/RolesPage") },
      { path: "system/notifications/:notificationId?", element: <NotificationCenter /> },
      { path: "system/toeic-config", lazy: () => import("./pages/ToeicStandardPage") },
      { path: "system/content-config", lazy: () => import("./pages/ContentInventoryPage") },
      { path: "system/error-reports", lazy: () => import("./pages/SystemIssuesPage") },
      { path: "system/audit-log", element: <AuditLogsPage /> },
      { path: "system/config", lazy: () => import("./pages/SystemSettingsPage") },
    ],
  },
];

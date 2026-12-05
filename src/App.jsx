import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from '@/components/ProtectedRoute';
import FeatureGate from '@/components/FeatureGate';
import AppLayout from '@/components/AppLayout';
import { lazy, Suspense, useEffect } from 'react';
import { useTranslation } from 'react-i18next';

import { Toaster } from 'sonner';

// Pages: the login page is in the main bundle (the first page of a new
// visitor); every other page is its own chunk, loaded when first opened.
// The Suspense is per page, so the layout and sidebar stay while it loads.
function PageLoading() {
  return (
    <div
      className="flex h-full min-h-[40vh] items-center justify-center"
      role="status"
      aria-live="polite"
    >
      <div className="h-6 w-6 animate-spin rounded-full border-2 border-muted-foreground/30 border-t-primary" />
    </div>
  );
}

function lazyPage(load) {
  const Page = lazy(load);
  return function LazyPage(props) {
    return (
      <Suspense fallback={<PageLoading />}>
        <Page {...props} />
      </Suspense>
    );
  };
}

const LoginPage = lazyPage(() => import('@/pages/LoginPage'));
const RegisterPage = lazyPage(() => import('@/pages/RegisterPage'));
const ForgotPasswordPage = lazyPage(() => import('@/pages/ForgotPasswordPage'));
const ResetPasswordPage = lazyPage(() => import('@/pages/ResetPasswordPage'));
const DashboardPage = lazyPage(() => import('@/pages/DashboardPage'));
const ProjectListPage = lazyPage(() => import('@/pages/ProjectListPage'));
const ProjectOverviewPage = lazyPage(() => import('@/pages/ProjectOverviewPage'));
const KanbanPage = lazyPage(() => import('@/pages/KanbanPage'));
const SprintBoardPage = lazyPage(() => import('@/pages/SprintBoardPage'));
const AutomationPage = lazyPage(() => import('@/pages/AutomationPage'));
const ReportsPage = lazyPage(() => import('@/pages/ReportsPage'));
const NotificationsPage = lazyPage(() => import('@/pages/NotificationsPage'));
const TimelinePage = lazyPage(() => import('@/pages/TimelinePage'));
const WaterfallPage = lazyPage(() => import('@/pages/WaterfallPage'));
const SettingsPage = lazyPage(() => import('@/pages/SettingsPage'));
const WorkspaceSettingsPage = lazyPage(() => import('@/pages/WorkspaceSettingsPage'));
const AdminPage = lazyPage(() => import('@/pages/AdminPage'));
const WorkspacesPage = lazyPage(() => import('@/pages/WorkspacesPage'));
const RoadmapPage = lazyPage(() => import('@/pages/RoadmapPage'));
const ProjectSettingsPage = lazyPage(() => import('@/pages/ProjectSettingsPage'));
const ProfilePage = lazyPage(() => import('@/pages/ProfilePage'));
const LandingPage = lazyPage(() => import('@/pages/LandingPage'));

export default function App() {
  const { i18n } = useTranslation();

  useEffect(() => {
    document.documentElement.lang = i18n.language || 'en';
  }, [i18n.language]);

  return (
    <BrowserRouter>
      <Toaster
        richColors
        position="top-right"
        toastOptions={{
          className:
            'bg-background/80 backdrop-blur-md border border-border shadow-xl rounded-xl text-foreground font-sans',
          style: {
            fontFamily: 'var(--font-sans)',
          },
        }}
      />
      <Routes>
        {/* Public routes */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Protected routes with Sidebar Layout */}
        <Route element={<ProtectedRoute />}>
          <Route element={<AppLayout />}>
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/projects" element={<ProjectListPage />} />
            <Route path="/projects/:id" element={<ProjectOverviewPage />} />
            <Route path="/projects/:id/kanban" element={<KanbanPage />} />
            <Route
              path="/projects/:id/sprints"
              element={
                <FeatureGate feature="enable_sprint">
                  <SprintBoardPage />
                </FeatureGate>
              }
            />
            <Route path="/projects/:id/waterfall" element={<WaterfallPage />} />
            <Route
              path="/projects/:id/timeline"
              element={
                <FeatureGate feature="enable_sprint">
                  <TimelinePage />
                </FeatureGate>
              }
            />
            <Route
              path="/projects/:id/roadmap"
              element={
                <FeatureGate feature="enable_epics">
                  <RoadmapPage />
                </FeatureGate>
              }
            />
            <Route
              path="/projects/:id/automation"
              element={
                <FeatureGate feature="enable_automation">
                  <AutomationPage />
                </FeatureGate>
              }
            />
            <Route
              path="/projects/:id/settings"
              element={
                <FeatureGate feature="enable_members">
                  <ProjectSettingsPage />
                </FeatureGate>
              }
            />
            <Route path="/reports" element={<ReportsPage />} />
            <Route path="/notifications" element={<NotificationsPage />} />
            <Route path="/workspaces" element={<WorkspacesPage />} />
            <Route path="/workspace-settings" element={<WorkspaceSettingsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/admin" element={<AdminPage />} />
          </Route>
        </Route>

        {/* Root: the landing page, for everyone (signed in: a button into the app) */}
        <Route path="/" element={<LandingPage />} />

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

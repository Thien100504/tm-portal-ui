import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import ProtectedRoute from '@/components/ProtectedRoute';
import FeatureGate from '@/components/FeatureGate';
import AppLayout from '@/components/AppLayout';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

// Pages
import LoginPage from '@/pages/LoginPage';
import RegisterPage from '@/pages/RegisterPage';
import ForgotPasswordPage from '@/pages/ForgotPasswordPage';
import ResetPasswordPage from '@/pages/ResetPasswordPage';
import DashboardPage from '@/pages/DashboardPage';
import ProjectListPage from '@/pages/ProjectListPage';
import ProjectOverviewPage from '@/pages/ProjectOverviewPage';
import KanbanPage from '@/pages/KanbanPage';
import SprintBoardPage from '@/pages/SprintBoardPage';
import AutomationPage from '@/pages/AutomationPage';
import ReportsPage from '@/pages/ReportsPage';
import NotificationsPage from '@/pages/NotificationsPage';
import TimelinePage from '@/pages/TimelinePage';
import WaterfallPage from '@/pages/WaterfallPage';
import SettingsPage from '@/pages/SettingsPage';
import WorkspaceSettingsPage from '@/pages/WorkspaceSettingsPage';
import AdminPage from '@/pages/AdminPage';
import RoadmapPage from '@/pages/RoadmapPage';
import ProjectSettingsPage from '@/pages/ProjectSettingsPage';
import ProfilePage from '@/pages/ProfilePage';

import { Toaster } from 'sonner';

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
            <Route path="/workspace-settings" element={<WorkspaceSettingsPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route path="/profile" element={<ProfilePage />} />
            <Route path="/admin" element={<AdminPage />} />
          </Route>
        </Route>

        {/* Root redirect */}
        <Route path="/" element={<Navigate to="/dashboard" replace />} />

        {/* Catch-all redirect */}
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

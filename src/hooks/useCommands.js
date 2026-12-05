import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';
import {
  BarChart3,
  Bell,
  BookOpen,
  Bot,
  FolderKanban,
  FolderPlus,
  Key,
  Languages,
  Layers,
  LayoutDashboard,
  LogOut,
  Plus,
  Settings,
  Shield,
  SunMoon,
  UserCircle,
} from 'lucide-react';

import { useAuth } from '@/hooks/useAuth';
import { useActiveWorkspace } from '@/hooks/useActiveWorkspace';
import { useTheme } from '@/contexts/useTheme';
import { useAssistantStore } from '@/store/assistantStore';
import { switchLanguage } from '@/lib/switchLanguage';

/**
 * What the search box can do besides finding data: open a page or run an
 * action. Only what the user may see is listed (Reports when the workspace
 * has them, workspace settings in a team workspace, Admin for system admins).
 *
 * Each command: { id, title, icon, keywords, suggest?, path?, run? }.
 * `keywords` are other words people type for it (Vietnamese and English);
 * `suggest` marks the few shown before anything is typed.
 */
export function useCommands() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { activeWorkspace } = useActiveWorkspace();
  const { toggleTheme, motion } = useTheme();
  const toggleAssistant = useAssistantStore((s) => s.toggle);

  return useMemo(() => {
    const go = (path) => () => navigate(path);
    const all = [
      {
        id: 'dashboard',
        icon: LayoutDashboard,
        path: '/dashboard',
        suggest: true,
        keywords: ['dashboard', 'tong quan', 'trang chu', 'home', 'overview'],
      },
      {
        id: 'projects',
        icon: FolderKanban,
        path: '/projects',
        suggest: true,
        keywords: ['projects', 'danh sach du an'],
      },
      {
        id: 'new_project',
        icon: FolderPlus,
        path: '/projects?new=1',
        suggest: true,
        keywords: ['create project', 'new project', 'them du an', 'tao du an'],
      },
      activeWorkspace?.settings?.enable_reports === true && {
        id: 'reports',
        icon: BarChart3,
        path: '/reports',
        keywords: ['reports', 'thong ke', 'burndown', 'velocity', 'dung han'],
      },
      {
        id: 'notifications',
        icon: Bell,
        path: '/notifications',
        suggest: true,
        keywords: ['notifications', 'inbox', 'chua doc'],
      },
      {
        id: 'workspaces',
        icon: Layers,
        path: '/workspaces',
        keywords: ['my workspaces', 'quan ly workspace', 'luu tru workspace', 'roi workspace'],
      },
      {
        id: 'new_workspace',
        icon: Plus,
        path: '/workspaces?new=1',
        keywords: ['create workspace', 'new workspace', 'tao workspace'],
      },
      activeWorkspace &&
        activeWorkspace.type !== 'personal' && {
          id: 'workspace_settings',
          icon: Key,
          path: '/workspace-settings',
          keywords: [
            'workspace settings',
            'thanh vien',
            'members',
            'moi',
            'invite',
            'vai tro',
            'roles',
            'phan quyen',
          ],
        },
      {
        id: 'profile',
        icon: UserCircle,
        path: '/profile',
        keywords: [
          'profile',
          'tai khoan',
          'account',
          'doi mat khau',
          'password',
          'telegram',
          'google',
        ],
      },
      {
        id: 'settings',
        icon: Settings,
        path: '/settings',
        keywords: ['settings', 'thiet lap', 'giao dien', 'appearance', 'liquid glass'],
      },
      user?.system_role === 'admin' && {
        id: 'admin',
        icon: Shield,
        path: '/admin',
        keywords: ['admin', 'quan tri', 'nguoi dung', 'users', 'nhat ky', 'audit'],
      },
      {
        id: 'assistant',
        icon: Bot,
        run: toggleAssistant,
        suggest: true,
        keywords: ['ai', 'chat', 'tro ly', 'assistant'],
      },
      {
        id: 'theme',
        icon: SunMoon,
        run: toggleTheme,
        keywords: ['dark', 'light', 'theme', 'toi', 'sang', 'che do toi'],
      },
      {
        id: 'language',
        icon: Languages,
        run: () => switchLanguage(motion),
        keywords: ['language', 'ngon ngu', 'english', 'tieng viet', 'tieng anh'],
      },
      {
        id: 'docs',
        icon: BookOpen,
        run: () => window.open('/docs/', '_blank', 'noopener'),
        keywords: ['help', 'docs', 'huong dan', 'tro giup', 'guide'],
      },
      {
        id: 'logout',
        icon: LogOut,
        run: () => logout(),
        keywords: ['logout', 'sign out', 'dang xuat', 'thoat'],
      },
    ];
    return all.filter(Boolean).map((c) => ({
      ...c,
      title: t(`search.cmd.${c.id}`),
      // its name in both languages finds it too ("cai dat" with the UI in English)
      keywords: [
        ...c.keywords,
        t(`search.cmd.${c.id}`, { lng: 'vi' }),
        t(`search.cmd.${c.id}`, { lng: 'en' }),
      ],
      run: c.run || go(c.path),
    }));
  }, [
    t,
    navigate,
    user?.system_role,
    activeWorkspace,
    toggleTheme,
    motion,
    toggleAssistant,
    logout,
  ]);
}

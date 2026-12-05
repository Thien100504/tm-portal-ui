import React, { useState, useRef, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import {
  PanelLeftClose,
  PanelLeftOpen,
  LayoutDashboard,
  FolderKanban,
  Columns3,
  Goal,
  Sparkles,
  Workflow,
  BarChart3,
  Bell,
  Settings,
  Shield,
  Key,
  LogOut,
  ChevronRight,
  GanttChart,
  Route,
  X,
  Plus,
  Kanban,
  ExternalLink,
  Layers,
} from 'lucide-react';
import projectService from '@/services/projectService';
import { useTranslation } from 'react-i18next';
import { isFeatureOn } from '@/hooks/useProjectWorkspace';
import { useAuth } from '@/hooks/useAuth';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import workspaceService from '@/services/workspaceService';
import rbacService from '@/services/rbacService';
import notificationService from '@/services/notificationService';
import { useWorkspaceStore } from '@/store/workspaceStore';
import { useTheme } from '@/contexts/useTheme';
import { Badge } from '@/components/ui/Badge';
import CreateWorkspaceModal from '@/components/workspaces/CreateWorkspaceModal';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import SidebarSearch from './SidebarSearch';
import AvatarFace from '@/components/ui/AvatarFace';
import { isModShortcut, keyLabels } from '@/lib/platform';
import ResizeHandle from '@/components/ui/ResizeHandle';

/**
 * A label beside a sidebar control, drawn into document.body. Inside the
 * sidebar it was cut off (the nav scrolls, header rows clip), and even hidden
 * it made the nav wider than the collapsed sidebar: a horizontal scrollbar.
 */
function SideTip({ content, side = 'right', disabled = false, className = '', children }) {
  const ref = useRef(null);
  const [at, setAt] = useState(null);

  // always the same wrapper, shown or not: returning the bare children when
  // disabled changed the tree as the sidebar collapsed, so React rebuilt the
  // nav items and their icons jumped instead of sliding
  const off = disabled || !content;

  const show = () => {
    const r = ref.current?.getBoundingClientRect();
    if (off || !r) return;
    setAt(
      side === 'bottom'
        ? { left: r.left + r.width / 2, top: r.bottom + 8, x: '-50%', y: 0 }
        : { left: r.right + 8, top: r.top + r.height / 2, x: 0, y: '-50%' }
    );
  };
  const hide = () => setAt(null);

  return (
    <div
      ref={ref}
      className={`flex items-center ${className}`}
      onMouseEnter={show}
      onMouseLeave={hide}
      onFocus={show}
      onBlur={hide}
      onMouseDown={hide}
    >
      {children}
      {at &&
        !off &&
        createPortal(
          <motion.div
            role="tooltip"
            initial={{ opacity: 0, x: at.x, y: at.y }}
            animate={{ opacity: 1, x: at.x, y: at.y }}
            transition={{ duration: 0.12, ease: 'easeOut' }}
            style={{ position: 'fixed', left: at.left, top: at.top }}
            className="z-[10001] pointer-events-none px-2 py-1.5 text-[11px] font-semibold text-foreground whitespace-nowrap rounded-md bg-card border border-border shadow-md"
          >
            {content}
          </motion.div>,
          document.body
        )}
    </div>
  );
}

function NavGroup({ label, items, active, search, isCollapsed, projectsPopup }) {
  const { motionLevel = 70, themeStyle = 'standard' } = useTheme();
  const _isGlass = themeStyle === 'glass';
  const durPanel = 0.22 + (motionLevel / 100) * 0.13;

  return (
    <div className="mb-3">
      {/* Group Label */}
      <div
        className="grid transition-all duration-[var(--dur-sidebar)] ease-[var(--ease-sidebar)]"
        style={{
          opacity: isCollapsed ? 0 : 1,
        }}
      >
        <div className="overflow-hidden">
          <p className="px-2 pb-1.5 pt-1 font-mono text-[9px] font-semibold uppercase tracking-widest text-muted-foreground/80 whitespace-nowrap">
            {label}
          </p>
        </div>
      </div>
      <ul className="">
        <AnimatePresence initial={false}>
          {items.map((it) => {
            const isProjectsItem = it.to === '/projects' && !it.isChild;
            let isActive = false;
            const [toPath, toSearch] = it.to.split('?');

            if (it.exact) {
              isActive = active === toPath;
            } else {
              isActive = active === toPath || active.startsWith(toPath + '/');
            }

            if (isActive && toSearch && search) {
              const currentParams = new URLSearchParams(search);
              const targetParams = new URLSearchParams(toSearch);
              let allMatch = true;
              for (const [key, value] of targetParams.entries()) {
                if (currentParams.get(key) !== value) {
                  allMatch = false;
                  break;
                }
              }
              isActive = allMatch;
            }

            const Icon = it.icon;
            const isChild = !!it.isChild;

            const content = (
              <motion.li
                key={it.to}
                initial={{ height: 0, opacity: 0, overflow: 'hidden' }}
                animate={{ height: 'auto', opacity: 1, transitionEnd: { overflow: 'visible' } }}
                exit={{
                  height: 0,
                  opacity: 0,
                  overflow: 'hidden',
                  transition: { duration: 0.2, ease: 'easeOut' },
                }}
                transition={{ duration: durPanel, ease: [0.2, 0, 0, 1] }}
              >
                <div className="pb-1.5 w-full">
                  <SideTip content={it.label} disabled={!isCollapsed} className="w-full">
                    <Link
                      to={it.to}
                      data-active={isActive ? 'true' : undefined}
                      data-is-child={isChild ? 'true' : undefined}
                      className={`group relative flex flex-1 min-w-0 items-center transition-all duration-[var(--dur-sidebar)] ease-[var(--ease-sidebar)] ${
                        isActive
                          ? isChild && !isCollapsed
                            ? 'text-[color:var(--color-ai)] font-semibold bg-gradient-to-l from-[color:var(--color-ai)]/15 to-transparent border-r-[3px] border-[color:var(--color-ai)] rounded-l-xl'
                            : 'bg-sidebar-accent text-sidebar-accent-foreground shadow-sm rounded-xl'
                          : `text-muted-foreground hover:text-foreground ${isChild && !isCollapsed ? 'hover:text-[color:var(--color-ai)]/80' : 'hover:bg-muted/60 rounded-xl'}`
                      } mx-1.5 ${isCollapsed ? 'rounded-xl' : ''}`}
                    >
                      {/* Child connector line (elegant tree curve) */}
                      {isChild && (
                        <div
                          className={`transition-opacity duration-[var(--dur-panel)] pointer-events-none ${isCollapsed ? 'opacity-0' : 'opacity-100'}`}
                        >
                          {/* Vertical line extending down if NOT last child */}
                          {!it.isLastChild && (
                            <div className="absolute left-[20px] top-1/2 bottom-[-6px] w-px bg-border" />
                          )}

                          {/* The curve (top half vertical + horizontal branch) */}
                          <div className="absolute left-[20px] top-[-6px] bottom-1/2 w-[16px] border-l border-b border-border rounded-bl-[10px]" />
                        </div>
                      )}

                      {/* Fixed-width Icon Wrapper to prevent jumping */}
                      <div
                        className={`flex items-center justify-center shrink-0 transition-all duration-[var(--dur-sidebar)] ease-[var(--ease-sidebar)] w-10 ${isChild ? 'h-9' : 'h-10'} ${isChild && !isCollapsed ? 'ml-6' : 'ml-0'}`}
                      >
                        <Icon
                          className={`shrink-0 transition-colors duration-[var(--dur-panel)] ${isChild ? 'w-3.5 h-3.5' : 'w-4 h-4'} ${
                            isActive
                              ? 'text-[color:var(--color-ai)]'
                              : 'text-muted-foreground/60 group-hover:text-foreground'
                          }`}
                          style={
                            isActive
                              ? { filter: 'drop-shadow(0 0 8px var(--color-ai))' }
                              : undefined
                          }
                        />
                      </div>

                      {/* Text Container */}
                      <div
                        // as wide as the sidebar leaves it, so the active item's
                        // background follows the sidebar's width
                        className={`flex flex-1 min-w-0 items-center overflow-hidden whitespace-nowrap ${isCollapsed ? 'opacity-0' : 'opacity-100 pr-2'}`}
                        style={{
                          // collapsing: the text fades out before the width closes;
                          // expanding: it fades in once the width has opened
                          transition: isCollapsed
                            ? 'opacity 90ms linear'
                            : 'opacity 150ms linear 90ms',
                        }}
                      >
                        <span
                          className={`truncate flex-1 transition-colors duration-[var(--dur-panel)] ${isChild ? 'text-[12px] font-medium' : 'text-[13px] font-medium'}`}
                        >
                          {it.label}
                        </span>
                        {it.badge && (
                          <Badge variant="glass" className="ml-1.5 px-1 py-px text-[9px]">
                            {it.badge}
                          </Badge>
                        )}
                        {it.count !== undefined && (
                          <span className="ml-1.5 shrink-0 inline-flex h-4 min-w-[16px] items-center justify-center rounded-full bg-rose-500/15 px-1 text-[9px] font-semibold text-rose-500">
                            {it.count}
                          </span>
                        )}
                      </div>
                    </Link>
                  </SideTip>
                </div>
              </motion.li>
            );

            if (isProjectsItem && !!projectsPopup) {
              return (
                <ProjectsHoverWrapper key={it.to} enabled={true} popup={projectsPopup}>
                  {content}
                </ProjectsHoverWrapper>
              );
            }

            return content;
          })}
        </AnimatePresence>
      </ul>
    </div>
  );
}

/**
 * A panel that opens beside its trigger on hover (and on click with
 * toggleOnClick), as the collapsed sidebar's projects and workspaces do.
 * render(close) gives the panel's content.
 */
function HoverFlyout({ children, render, toggleOnClick = false, className = 'w-52' }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const timer = useRef(null);
  const triggerRef = useRef(null);

  const show = () => {
    clearTimeout(timer.current);
    if (triggerRef.current) {
      const rect = triggerRef.current.getBoundingClientRect();
      setPos({ top: rect.top, left: rect.right + 12 });
    }
    setOpen(true);
  };
  const hide = () => {
    timer.current = setTimeout(() => setOpen(false), 180);
  };
  const close = () => {
    clearTimeout(timer.current);
    setOpen(false);
  };

  // Attach ref and events directly to the child to avoid extra DOM nodes
  const trigger = React.cloneElement(children, {
    ref: triggerRef,
    onMouseEnter: show,
    onMouseLeave: hide,
    ...(toggleOnClick && { onClick: () => (open ? close() : show()), 'aria-expanded': open }),
  });

  return (
    <>
      {trigger}
      {createPortal(
        <AnimatePresence>
          {open && (
            <motion.div
              key="flyout"
              initial={{ opacity: 0, x: -6, scale: 0.97 }}
              animate={{ opacity: 1, x: 0, scale: 1 }}
              exit={{ opacity: 0, x: -6, scale: 0.97 }}
              transition={{ duration: 0.14, ease: 'easeOut' }}
              onMouseEnter={show}
              onMouseLeave={hide}
              style={{ position: 'fixed', top: pos.top, left: pos.left, zIndex: 9999 }}
              className={`${className} bg-popover border border-border rounded-xl shadow-2xl p-1.5 glass-surface`}
            >
              {render(close)}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body
      )}
    </>
  );
}

function ProjectsHoverWrapper({ enabled, popup, children }) {
  if (!enabled) return children;
  return (
    <HoverFlyout
      render={(close) => (
        <>
          <p className="px-2.5 py-1 text-[9px] font-mono font-semibold uppercase tracking-widest text-muted-foreground/70">
            Projects
          </p>
          <div className="space-y-0.5 py-0.5">
            {popup.projects.map((p) => (
              <button
                key={p.id}
                onClick={() => {
                  popup.onNavigate(p.id);
                  close();
                }}
                className="flex items-center gap-2.5 w-full text-left px-2.5 py-2 rounded-lg text-xs text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors group"
              >
                <div className="w-5 h-5 rounded-md bg-[color:var(--color-ai)]/10 text-[color:var(--color-ai)] flex items-center justify-center font-bold text-[10px] shrink-0">
                  {p.name.charAt(0).toUpperCase()}
                </div>
                <span className="truncate flex-1 font-medium">{p.name}</span>
                <Kanban className="w-3 h-3 opacity-0 group-hover:opacity-50 shrink-0 transition-opacity" />
              </button>
            ))}
          </div>
          <div className="border-t border-border/60 mt-1 pt-1 px-1">
            <button
              onClick={() => {
                popup.onViewAll();
                close();
              }}
              className="flex items-center gap-2 w-full text-left px-2 py-1.5 rounded-lg text-[11px] font-medium text-[color:var(--color-ai)] hover:bg-[color:var(--color-ai)]/10 transition-colors"
            >
              <ExternalLink className="w-3.5 h-3.5" />
              {popup.viewAllLabel}
            </button>
          </div>
        </>
      )}
    >
      {children}
    </HoverFlyout>
  );
}

/** The workspaces to switch to, and "create workspace". */
function WorkspaceMenu({ workspaces, activeWsId, userId, t, onPick, onCreate, onManage }) {
  return (
    <>
      <p className="px-2.5 py-1 text-[9px] font-mono font-semibold uppercase tracking-widest text-muted-foreground/80">
        {t('sidebar.workspaces_title')}
      </p>
      <div className="max-h-48 overflow-y-auto space-y-0.5 py-1">
        {workspaces.map((ws) => (
          <button
            key={ws.id}
            type="button"
            onClick={() => onPick(ws.id)}
            className={`flex items-center gap-2.5 w-full text-left px-2.5 py-2 rounded-lg text-xs transition-colors ${
              ws.id === activeWsId
                ? 'bg-sidebar-accent text-sidebar-accent-foreground font-semibold'
                : 'text-muted-foreground hover:bg-muted/50 hover:text-foreground'
            }`}
          >
            <div className="w-5 h-5 rounded-md bg-[color:var(--color-ai)]/10 text-[color:var(--color-ai)] flex items-center justify-center font-bold text-[10px]">
              {ws.name.charAt(0).toUpperCase()}
            </div>
            <div className="truncate flex-1">
              <p className="truncate leading-none">{ws.name}</p>
              <p className="text-[9px] text-muted-foreground/60 mt-0.5">
                <span className="capitalize">{ws.type}</span>
                {ws.owner_id !== userId && (
                  <span className="text-[color:var(--color-ai)] font-medium ml-1">• Shared</span>
                )}
              </p>
            </div>
          </button>
        ))}
      </div>
      <div className="border-t border-border/60 mt-1.5 pt-1.5 px-1">
        <button
          type="button"
          onClick={onCreate}
          className="flex items-center gap-2 w-full text-left px-2 py-1.5 rounded-lg text-[11px] font-medium text-[color:var(--color-ai)] hover:bg-[color:var(--color-ai)]/10 transition-colors"
        >
          <Plus className="w-3.5 h-3.5" />
          {t('sidebar.create_workspace')}
        </button>
        <button
          type="button"
          onClick={onManage}
          className="flex items-center gap-2 w-full text-left px-2 py-1.5 rounded-lg text-[11px] font-medium text-muted-foreground hover:bg-muted/50 hover:text-foreground transition-colors"
        >
          <Layers className="w-3.5 h-3.5" />
          {t('sidebar.manage_workspaces')}
        </button>
      </div>
    </>
  );
}

export default function Sidebar({ onMobileClose, isMobile, projectId }) {
  const location = useLocation();
  const pathname = location.pathname;
  const search = location.search;
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { t } = useTranslation();
  const qc = useQueryClient();
  const { themeStyle } = useTheme();

  const { data: allWorkspaces = [] } = useQuery({
    queryKey: ['workspaces'],
    queryFn: workspaceService.getWorkspaces,
  });
  // archived ones are view-only: listed on the My workspaces page, not here
  const workspaces = allWorkspaces.filter((w) => !w.archived_at);

  const activeWsId = useWorkspaceStore((state) => state.activeWorkspaceId);
  const setActiveWsId = useWorkspaceStore((state) => state.setActiveWorkspaceId);

  // Auto-select the first workspace if none is selected, or if the stored one
  // is not in this user's list (e.g. left over from another account)
  useEffect(() => {
    if (workspaces.length > 0 && !workspaces.some((w) => w.id === activeWsId)) {
      const firstId = workspaces[0].id;
      setActiveWsId(firstId);
      qc.invalidateQueries({ queryKey: ['projects', firstId] });
    }
  }, [workspaces, activeWsId, qc, setActiveWsId]);

  const activeWorkspace = workspaces.find((w) => w.id === activeWsId) || workspaces[0];

  // Resolve the workspace that owns the current project (may differ from activeWorkspace)
  const { data: currentProject } = useQuery({
    queryKey: ['project', projectId],
    queryFn: () => projectService.getProject(projectId),
    enabled: !!projectId,
    staleTime: 30_000,
  });
  const handleWorkspaceChange = (id) => {
    setActiveWsId(id);
    qc.invalidateQueries({ queryKey: ['projects', id] });
    navigate('/dashboard');
  };

  const [showWsDropdown, setShowWsDropdown] = useState(false);
  const [showCreateWs, setShowCreateWs] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const wsDropdownRef = useRef(null);
  const wsPopupRef = useRef(null);

  useEffect(() => {
    if (!showWsDropdown) return;
    const handler = (e) => {
      const inTrigger = wsDropdownRef.current?.contains(e.target);
      const inPopup = wsPopupRef.current?.contains(e.target);
      if (!inTrigger && !inPopup) {
        setShowWsDropdown(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showWsDropdown]);

  // Recent projects for hover popup
  const { data: projects = [] } = useQuery({
    queryKey: ['projects', activeWsId],
    queryFn: () => projectService.listAllProjects(activeWsId),
    enabled: !!activeWsId,
    staleTime: 30_000,
  });
  const recentProjects = projects.slice(0, 5);

  const { data: unreadCount = 0 } = useQuery({
    queryKey: ['notifications-count'],
    queryFn: () => notificationService.getUnreadCount(),
    refetchInterval: 60_000,
    refetchIntervalInBackground: false,
  });

  const isWsOwner = activeWorkspace?.owner_id === user?.id;
  const { data: wsPermissions = [] } = useQuery({
    queryKey: ['rbac', 'ws-permissions', activeWsId],
    queryFn: () => rbacService.getMyPermissions(null, activeWsId),
    enabled: !!activeWsId && !isWsOwner && activeWorkspace?.type !== 'personal',
    staleTime: 5 * 60 * 1000,
  });
  const canManageWorkspace =
    activeWorkspace?.type !== 'personal' &&
    (isWsOwner || user?.system_role === 'admin' || wsPermissions.includes('workspace.admin'));

  const projectChildren = [];
  if (projectId) {
    projectChildren.push({
      to: `/projects/${projectId}`,
      label: t('sidebar.overview'),
      icon: Sparkles,
      isChild: true,
      exact: true,
    });

    projectChildren.push({
      to: `/projects/${projectId}/kanban`,
      label: t('sidebar.kanban', { defaultValue: 'Kanban' }),
      icon: Columns3,
      isChild: true,
    });

    // Same flags as the API (a personal workspace has the team features off).
    // Only from the project's own workspace, so nothing flashes while it loads.
    const ownWorkspace = allWorkspaces.find((w) => w.id === currentProject?.workspace_id);
    const featureOn = (key) => !!ownWorkspace && isFeatureOn(ownWorkspace, key);
    const isWaterfall = currentProject?.methodology === 'waterfall';

    if (isWaterfall) {
      projectChildren.push({
        to: `/projects/${projectId}/waterfall`,
        label: t('sidebar.waterfall'),
        icon: GanttChart,
        isChild: true,
      });
    } else if (currentProject?.methodology === 'scrum' && featureOn('enable_sprint')) {
      // only Scrum projects run on sprints; Kanban is the board alone
      projectChildren.push({
        to: `/projects/${projectId}/sprints`,
        label: t('sidebar.sprints'),
        icon: Goal,
        isChild: true,
      });
      projectChildren.push({
        to: `/projects/${projectId}/timeline`,
        label: t('sidebar.timeline'),
        icon: GanttChart,
        isChild: true,
      });
    }

    if (featureOn('enable_epics')) {
      projectChildren.push({
        to: `/projects/${projectId}/roadmap`,
        label: t('sidebar.roadmap'),
        icon: Route,
        isChild: true,
      });
    }

    if (featureOn('enable_automation')) {
      projectChildren.push({
        to: `/projects/${projectId}/automation`,
        label: t('sidebar.automation'),
        icon: Workflow,
        isChild: true,
      });
    }

    // Project settings only manage members, so there is nothing there without them
    if (featureOn('enable_members')) {
      projectChildren.push({
        to: `/projects/${projectId}/settings`,
        label: t('sidebar.projectSettings', { defaultValue: 'Settings' }),
        icon: Settings,
        isChild: true,
      });
    }

    if (projectChildren.length > 0) {
      projectChildren[projectChildren.length - 1].isLastChild = true;
    }
  }

  const navMain = [
    { to: '/dashboard', label: t('sidebar.dashboard'), icon: LayoutDashboard },
    { to: '/projects', label: t('sidebar.projects'), icon: FolderKanban },
    ...projectChildren,
  ];

  const navIntel = [
    ...(activeWorkspace?.settings?.enable_reports === true
      ? [{ to: '/reports', label: t('sidebar.reports'), icon: BarChart3 }]
      : []),
  ];

  const navSystem = [
    {
      to: '/notifications',
      label: t('sidebar.notifications'),
      icon: Bell,
      count: unreadCount > 0 ? unreadCount : undefined,
    },
    ...(user?.system_role === 'admin'
      ? [{ to: '/admin', label: t('sidebar.admin'), icon: Shield }]
      : []),
    ...(canManageWorkspace
      ? [{ to: '/workspace-settings', label: t('sidebar.workspaceSettings'), icon: Key }]
      : []),
  ];

  const [width, setWidth] = useState(() => {
    const saved = parseInt(localStorage.getItem('sidebar-width'), 10);
    return Number.isFinite(saved) && saved >= 68 ? saved : 240;
  });
  const [isCollapsed, setIsCollapsed] = useState(() => {
    const saved = parseInt(localStorage.getItem('sidebar-width'), 10);
    return Number.isFinite(saved) && saved <= 68;
  });
  const [isDragging, setIsDragging] = useState(false);
  const sidebarRef = useRef(null);
  const widthRef = useRef(width);
  const isCollapsedRef = useRef(isCollapsed);
  const lastExpandedWidth = useRef(width > 68 ? width : 240);

  useEffect(() => {
    widthRef.current = width;
    isCollapsedRef.current = isCollapsed;
  }, [width, isCollapsed]);

  const resizeTo = (clientX) => {
    if (!sidebarRef.current) return;
    const newWidth = clientX - sidebarRef.current.getBoundingClientRect().left;
    const collapse = newWidth < 120;
    const next = collapse ? 68 : Math.min(Math.max(newWidth, 180), 400);
    // set now: the drag can end before this width is rendered
    isCollapsedRef.current = collapse;
    widthRef.current = next;
    setIsCollapsed(collapse);
    setWidth(next);
  };

  const endResize = () => {
    setIsDragging(false);
    localStorage.setItem('sidebar-width', String(isCollapsedRef.current ? 68 : widthRef.current));
  };

  // arrow keys on the focused handle
  const nudgeWidth = (delta) => {
    const next = Math.min(Math.max((isCollapsed ? 68 : width) + delta, 180), 400);
    lastExpandedWidth.current = next;
    setIsCollapsed(false);
    setWidth(next);
    localStorage.setItem('sidebar-width', String(next));
  };

  // a double click on the resize handle puts the default width back
  const resetWidth = () => {
    lastExpandedWidth.current = 240;
    setIsCollapsed(false);
    setWidth(240);
    localStorage.setItem('sidebar-width', '240');
  };

  const toggleCollapse = () => {
    if (!isCollapsed) {
      lastExpandedWidth.current = width;
      setIsCollapsed(true);
      setWidth(68);
      localStorage.setItem('sidebar-width', '68');
    } else {
      setIsCollapsed(false);
      setWidth(lastExpandedWidth.current);
      localStorage.setItem('sidebar-width', String(lastExpandedWidth.current));
    }
  };

  const effectiveIsCollapsed = isMobile ? false : isCollapsed;
  const effectiveWidth = isMobile ? 260 : width;

  // Ctrl+B (Cmd+B on a Mac) collapses / expands, except while typing
  const toggleRef = useRef(toggleCollapse);
  toggleRef.current = toggleCollapse;
  useEffect(() => {
    if (isMobile) return undefined;
    const onKeyDown = (e) => {
      const el = e.target;
      const typing =
        el instanceof HTMLElement &&
        (el.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(el.tagName));
      if (!typing && isModShortcut(e, 'b')) {
        e.preventDefault();
        toggleRef.current();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [isMobile]);

  const { mod } = keyLabels();
  const toggleLabel = effectiveIsCollapsed
    ? t('sidebar.expand_sidebar')
    : t('sidebar.collapse_sidebar');
  const collapseToggle = !isMobile && (
    <SideTip content={`${toggleLabel} (${mod}+B)`} side="bottom">
      <button
        type="button"
        onClick={toggleCollapse}
        aria-label={toggleLabel}
        aria-expanded={!effectiveIsCollapsed}
        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted/60 transition-colors"
      >
        {effectiveIsCollapsed ? (
          <PanelLeftOpen className="w-4 h-4" />
        ) : (
          <PanelLeftClose className="w-4 h-4" />
        )}
      </button>
    </SideTip>
  );

  const workspaceButton = (
    <button
      type="button"
      aria-label={
        effectiveIsCollapsed
          ? `${t('sidebar.workspaces_title')}: ${activeWorkspace?.name || 'TaskFlow'}`
          : undefined
      }
      className="w-full flex items-center gap-2.5 px-[7px] py-2 overflow-hidden rounded-xl cursor-pointer hover:bg-muted/60 border border-transparent hover:border-border/60 transition-colors duration-200 text-left"
    >
      <div className="w-6 h-6 rounded-lg bg-[color:var(--color-ai)]/10 text-[color:var(--color-ai)] flex items-center justify-center font-bold text-[11px] shrink-0">
        {activeWorkspace?.name?.charAt(0)?.toUpperCase() || 'T'}
      </div>
      <div className="sidebar-fade flex flex-col justify-center overflow-hidden flex-1 min-w-0">
        <p className="text-[12px] font-semibold text-foreground leading-tight truncate">
          {activeWorkspace ? activeWorkspace.name : 'TaskFlow'}
        </p>
        <p className="text-[9px] text-muted-foreground leading-tight mt-0.5 truncate font-mono uppercase tracking-wide">
          {activeWorkspace ? t('workspace.type.' + activeWorkspace.type) : t('sidebar.ai_platform')}
        </p>
      </div>
      <ChevronRight
        className={`sidebar-fade w-3.5 h-3.5 text-muted-foreground shrink-0 transition-transform duration-200 ${showWsDropdown ? 'rotate-90' : ''}`}
      />
    </button>
  );

  // the logo goes straight to the dashboard: through "/" the route redirected,
  // and the dashboard was taken down and built again even when already on it
  const goHome = () => {
    if (pathname !== '/dashboard') navigate('/dashboard');
    if (isMobile) onMobileClose?.();
  };

  return (
    <aside
      ref={sidebarRef}
      data-app-sidebar
      data-sidebar-collapsed={effectiveIsCollapsed || undefined}
      className={`sticky top-0 h-screen shrink-0 flex-col border-r border-border bg-sidebar relative z-20 group/sidebar ${isMobile ? 'flex shadow-2xl w-[260px]' : 'hidden md:flex'}`}
      style={{
        width: `${effectiveWidth}px`,
        minWidth: `${effectiveWidth}px`,
        transition: !isDragging
          ? 'width var(--dur-sidebar) var(--ease-sidebar), min-width var(--dur-sidebar) var(--ease-sidebar)'
          : 'none',
      }}
    >
      {/* Resizer Handle (Hidden on mobile) */}
      {!isMobile && (
        <ResizeHandle
          side="right"
          onResizeStart={() => setIsDragging(true)}
          onResize={resizeTo}
          onResizeEnd={endResize}
          onReset={resetWidth}
          onNudge={nudgeWidth}
          label={t('sidebar.resize_hint')}
        />
      )}

      {/* Mobile Close Button */}
      {isMobile && (
        <button
          onClick={onMobileClose}
          className="absolute right-3 top-4 z-50 flex h-6 w-6 items-center justify-center rounded-md bg-muted/50 text-muted-foreground hover:text-foreground md:hidden"
        >
          <X className="w-4 h-4" />
        </button>
      )}

      {/* Workspace Selector / Header */}
      <div className="relative z-50">
        {/* Row 1: logo, name and the collapse toggle. The logo stays on the
            icon column (pl-5: centred 34px from the edge); collapsed, it turns
            into the expand button on hover. */}
        <div
          className={`flex items-center h-12 overflow-hidden pl-5 ${isMobile ? 'pr-10' : 'pr-3'}`}
        >
          <SideTip
            content={effectiveIsCollapsed ? `${toggleLabel} (${mod}+B)` : ''}
            className="shrink-0"
          >
            <button
              type="button"
              onClick={effectiveIsCollapsed ? toggleCollapse : goHome}
              aria-label={effectiveIsCollapsed ? toggleLabel : t('sidebar.home')}
              aria-expanded={effectiveIsCollapsed ? false : undefined}
              className="relative shrink-0 rounded-lg p-0.5 group/logo focus:outline-none"
            >
              <span className="absolute inset-0 rounded-lg opacity-0 group-hover/logo:opacity-100 transition-opacity duration-300 bg-gradient-to-tr from-[color:var(--color-primary)]/30 to-[color:var(--color-ai)]/30 blur-sm" />
              <img
                src="/logo-icon.svg"
                alt="TaskFlow AI"
                className={`relative w-6 h-6 object-contain transition-all duration-300 ${
                  effectiveIsCollapsed
                    ? 'group-hover/logo:opacity-0 group-focus-visible/logo:opacity-0'
                    : 'group-hover/logo:scale-110 group-hover/logo:rotate-6 group-hover/logo:drop-shadow-[0_0_10px_rgba(109,40,217,0.6)]'
                }`}
              />
              {effectiveIsCollapsed && (
                <PanelLeftOpen className="absolute inset-0 m-auto w-4 h-4 text-foreground opacity-0 group-hover/logo:opacity-100 group-focus-visible/logo:opacity-100 transition-opacity duration-150" />
              )}
            </button>
          </SideTip>
          <div className="sidebar-fade ml-2.5 flex-1 min-w-0">
            <p className="text-[14px] font-bold text-foreground tracking-tight leading-none">
              TaskFlow
            </p>
            <p className="font-mono text-[8px] uppercase tracking-widest text-[color:var(--color-ai)] font-semibold mt-0.5">
              AI Platform
            </p>
          </div>
          {!effectiveIsCollapsed && collapseToggle}
        </div>

        {/* Row 2: workspace switcher, its initial on the icon column in both
            states; collapsed, the list opens beside it (like Projects) */}
        <div className="px-[14px] pb-2" ref={wsDropdownRef}>
          {effectiveIsCollapsed ? (
            <HoverFlyout
              toggleOnClick
              render={(close) => (
                <WorkspaceMenu
                  workspaces={workspaces}
                  activeWsId={activeWsId}
                  userId={user?.id}
                  t={t}
                  onPick={(id) => {
                    handleWorkspaceChange(id);
                    close();
                  }}
                  onCreate={() => {
                    setShowCreateWs(true);
                    close();
                  }}
                  onManage={() => {
                    navigate('/workspaces');
                    close();
                  }}
                />
              )}
            >
              {workspaceButton}
            </HoverFlyout>
          ) : (
            React.cloneElement(workspaceButton, {
              onClick: () => setShowWsDropdown(!showWsDropdown),
            })
          )}
        </div>

        {/* Dropdown list */}
        <AnimatePresence>
          {showWsDropdown && !effectiveIsCollapsed && (
            <>
              <motion.div
                ref={wsPopupRef}
                initial={{ opacity: 0, y: -6, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -6, scale: 0.97 }}
                transition={{ duration: 0.15, ease: 'easeOut' }}
                className="absolute left-3 right-3 top-[calc(100%+2px)] bg-popover border border-border rounded-xl shadow-2xl p-1.5 z-50 glass-surface"
              >
                <WorkspaceMenu
                  workspaces={workspaces}
                  activeWsId={activeWsId}
                  userId={user?.id}
                  t={t}
                  onPick={(id) => {
                    handleWorkspaceChange(id);
                    setShowWsDropdown(false);
                  }}
                  onCreate={() => {
                    setShowCreateWs(true);
                    setShowWsDropdown(false);
                  }}
                  onManage={() => {
                    navigate('/workspaces');
                    setShowWsDropdown(false);
                  }}
                />
              </motion.div>
            </>
          )}
        </AnimatePresence>

        {/* Create Workspace Modal */}
        <AnimatePresence>
          {showCreateWs && <CreateWorkspaceModal onClose={() => setShowCreateWs(false)} />}
        </AnimatePresence>
      </div>

      <SidebarSearch
        isCollapsed={effectiveIsCollapsed}
        onNavigate={isMobile ? onMobileClose : undefined}
      />

      {/* Collapsed, a project's tabs can make the list taller than the window: its
          scrollbar then took ~10px of the 68px rail, the items shrank around their
          fixed 40px icons and the selected one's highlight sat off-centre. The
          rail still scrolls (wheel, touch, keyboard), without a visible bar. */}
      <nav
        className={`${effectiveIsCollapsed ? 'scrollbar-none' : 'scrollbar-thin'} flex-1 overflow-y-auto overflow-x-hidden py-1 px-2`}
      >
        <NavGroup
          label={t('sidebar.group_workspace')}
          items={navMain}
          active={pathname}
          search={search}
          isCollapsed={effectiveIsCollapsed}
          projectsPopup={
            recentProjects.length > 0
              ? {
                  projects: recentProjects,
                  onNavigate: (id) => {
                    navigate(`/projects/${id}/kanban`);
                  },
                  onViewAll: () => navigate('/projects'),
                  viewAllLabel: t('sidebar.view_all_projects', { defaultValue: 'View all' }),
                }
              : null
          }
        />
        <AnimatePresence initial={false}>
          {navIntel.length > 0 && (
            <motion.div
              key="intel-group"
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: 'auto' }}
              exit={{ opacity: 0, height: 0 }}
              transition={{ duration: 0.25, ease: [0.32, 0.72, 0, 1] }}
              style={{ overflow: 'hidden' }}
            >
              <NavGroup
                label={t('sidebar.group_intelligence')}
                items={navIntel}
                active={pathname}
                search={search}
                isCollapsed={effectiveIsCollapsed}
              />
            </motion.div>
          )}
        </AnimatePresence>
        <NavGroup
          label={t('sidebar.group_system')}
          items={navSystem}
          active={pathname}
          search={search}
          isCollapsed={effectiveIsCollapsed}
        />
      </nav>

      <div className="mt-auto shrink-0 border-t border-sidebar-border py-2 px-3 flex flex-col gap-2">
        {user && (
          <div className="flex items-center gap-2 hover:bg-muted p-1 px-1.5 overflow-hidden rounded-lg transition-colors">
            <button
              onClick={() => navigate('/profile')}
              className="flex items-center gap-2 flex-1 min-w-0 text-left focus:outline-none"
              title={t('profile.title', { defaultValue: 'Profile' })}
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[color:var(--color-primary)] to-[color:var(--color-ai)] text-white font-bold text-[11px] flex items-center justify-center shrink-0 shadow-sm">
                <AvatarFace name={user.full_name} src={user.avatar_url} />
              </div>
              <div className="sidebar-fade flex-1 min-w-0">
                <p className="text-[12px] font-bold text-foreground truncate leading-tight group-hover:text-[color:var(--color-ai)] transition-colors">
                  {user.full_name}
                </p>
                <p className="text-[10px] text-muted-foreground truncate leading-tight mt-0.5">
                  {user.email}
                </p>
              </div>
            </button>
            {!effectiveIsCollapsed && (
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  navigate('/settings');
                }}
                className="w-7 h-7 rounded flex items-center justify-center transition-colors shrink-0 border text-muted-foreground hover:bg-background shadow-sm hover:text-foreground border-transparent hover:border-border"
                title={t('sidebar.settings')}
              >
                <Settings className="w-4 h-4" />
              </button>
            )}
          </div>
        )}
        <button
          onClick={() => setShowLogoutConfirm(true)}
          title={effectiveIsCollapsed ? t('sidebar.logout') : undefined}
          className="flex w-full items-center gap-2 pl-[13px] pr-2 py-2 overflow-hidden rounded-md text-[11px] font-medium text-muted-foreground transition-colors hover:bg-[color:var(--color-destructive)]/10 hover:text-[color:var(--color-destructive)] border border-transparent hover:border-[color:var(--color-destructive)]/20"
        >
          <LogOut className="w-4 h-4 shrink-0" />
          <span className="sidebar-fade whitespace-nowrap">{t('sidebar.logout')}</span>
        </button>
      </div>

      <AnimatePresence>
        {showLogoutConfirm && (
          <Modal
            title={t('auth.logout_confirm_title', { defaultValue: 'Confirm Logout' })}
            onClose={() => setShowLogoutConfirm(false)}
            maxWidth="max-w-sm"
            fullPage
            footer={
              <div className="flex gap-2 w-full">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() => setShowLogoutConfirm(false)}
                >
                  {t('common.cancel', { defaultValue: 'Cancel' })}
                </Button>
                <Button
                  variant="destructive"
                  className="flex-1"
                  onClick={() => {
                    setShowLogoutConfirm(false);
                    logout();
                  }}
                >
                  {t('sidebar.logout', { defaultValue: 'Logout' })}
                </Button>
              </div>
            }
          >
            <div className="p-5 text-sm text-muted-foreground text-center">
              <LogOut className="w-12 h-12 text-[color:var(--color-destructive)] opacity-20 mx-auto mb-3" />
              <p>
                {t('auth.logout_confirm_desc', {
                  defaultValue: 'Are you sure you want to log out?',
                })}
              </p>
            </div>
          </Modal>
        )}
      </AnimatePresence>
    </aside>
  );
}

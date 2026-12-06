import { motion, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';

import { useTheme } from '@/contexts/useTheme';
import { Badge } from '@/components/ui/Badge';

import { ProjectsHoverWrapper } from '@/components/sidebar/HoverFlyout';
import { SideTip } from '@/components/sidebar/SideTip';

export function NavGroup({ label, items, active, search, isCollapsed, projectsPopup }) {
  const { themeStyle = 'standard' } = useTheme();
  const _isGlass = themeStyle === 'glass';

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

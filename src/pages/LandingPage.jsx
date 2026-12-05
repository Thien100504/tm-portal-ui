import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import {
  ArrowRight,
  LayoutDashboard,
  Bell,
  Bot,
  BookOpen,
  Columns3,
  GanttChart,
  Moon,
  Repeat,
  Sparkles,
  Sun,
  Users,
  Workflow,
  Map as MapIcon,
} from 'lucide-react';
import { useAuthStore } from '@/store/authStore';
import { useTheme } from '@/contexts/useTheme';
import { Button } from '@/components/ui/Button';
import MouseGlowBackground from '@/components/MouseGlowBackground';
import { docsUrl } from '@/lib/docs';
import { switchLanguage } from '@/lib/switchLanguage';

import { springWith } from '@/lib/motion';
const FEATURES = [
  { key: 'ways', icon: Columns3 },
  { key: 'ai', icon: Bot },
  { key: 'automation', icon: Workflow },
  { key: 'notifications', icon: Bell },
  { key: 'roadmap', icon: MapIcon },
  { key: 'roles', icon: Users },
];

const WAYS = [
  { key: 'kanban', icon: Columns3 },
  { key: 'scrum', icon: Repeat },
  { key: 'waterfall', icon: GanttChart },
];

const fadeUp = {
  initial: { opacity: 0, y: 16 },
  whileInView: { opacity: 1, y: 0 },
  viewport: { once: true, margin: '-60px' },
  transition: { duration: 0.45 },
};

/** A still picture of the assistant answering, in the AI rainbow ring */
function AssistantPreview() {
  const { t } = useTranslation();
  const tasks = t('landing.preview.tasks', { returnObjects: true });
  return (
    <div className="ai-rainbow relative rounded-2xl" style={{ '--ai-radius': '1rem' }}>
      <div className="relative z-[2] rounded-2xl border border-border bg-card/95 p-5 text-left shadow-2xl backdrop-blur">
        <div className="mb-4 flex items-center gap-2 text-[12px] font-semibold text-muted-foreground">
          <Bot className="h-4 w-4 text-[color:var(--color-ai)]" />
          {t('landing.preview.title')}
        </div>
        <div className="mb-3 ml-auto w-fit max-w-[85%] rounded-xl rounded-br-sm bg-[color:var(--color-ai)] px-3 py-2 text-[13px] text-white">
          {t('landing.preview.question')}
        </div>
        <div className="max-w-[92%] space-y-2 rounded-xl rounded-bl-sm bg-muted/60 px-3 py-2.5 text-[13px]">
          <p>{t('landing.preview.answer')}</p>
          <ul className="space-y-1.5">
            {tasks.map((task, i) => (
              <li key={i} className="flex items-center gap-2">
                <span
                  className={`h-2 w-2 shrink-0 rounded-full ${
                    i === 0 ? 'bg-[color:var(--color-destructive)]' : 'bg-[color:var(--color-ai)]'
                  }`}
                />
                {task}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
}

export default function LandingPage() {
  const { t, i18n } = useTranslation();
  const { resolvedTheme: theme, toggleTheme, motion: motionEnabled } = useTheme();
  const isAuthenticated = useAuthStore((s) => s.isAuthenticated);

  // The landing page is the front door for everyone; signed-in people get a
  // way straight into the app instead of the sign-in / sign-up buttons
  const guide = docsUrl('', i18n.language);
  const primary = isAuthenticated
    ? { to: '/dashboard', label: t('landing.cta_open_app') }
    : { to: '/register', label: t('landing.cta_start') };

  return (
    <MouseGlowBackground>
      <div className="relative z-10">
        {/* top bar */}
        <header className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-5 py-4">
          <Link to="/" className="flex items-center gap-2 font-bold tracking-tight">
            <img src="/logo-icon.svg" alt="" className="h-7 w-7" />
            TaskFlow
          </Link>
          <nav className="flex items-center gap-1.5 sm:gap-2">
            <a
              href="#features"
              className="hidden px-2 text-[13px] text-muted-foreground hover:text-foreground sm:block"
            >
              {t('landing.nav.features')}
            </a>
            <a
              href={guide}
              className="hidden px-2 text-[13px] text-muted-foreground hover:text-foreground sm:block"
            >
              {t('landing.nav.guide')}
            </a>
            <Button
              variant="ghost"
              size="icon"
              onClick={() => switchLanguage(motionEnabled)}
              className="h-8 w-8 text-[11px] font-bold"
              title="Change language"
            >
              {i18n.language === 'vi' ? 'VI' : 'EN'}
            </Button>
            <Button
              variant="ghost"
              size="icon"
              onClick={toggleTheme}
              className="h-8 w-8"
              aria-label="Toggle theme"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </Button>
            {isAuthenticated ? (
              <Link to="/dashboard">
                <Button size="sm" className="h-8 gap-1.5 text-[13px]">
                  <LayoutDashboard className="h-3.5 w-3.5" /> {t('landing.nav.open_app')}
                </Button>
              </Link>
            ) : (
              <Link to="/login">
                <Button variant="outline" size="sm" className="h-8 text-[13px]">
                  {t('landing.nav.login')}
                </Button>
              </Link>
            )}
          </nav>
        </header>

        {/* hero */}
        <section className="mx-auto grid max-w-6xl items-center gap-12 px-5 pb-20 pt-10 md:grid-cols-2 md:pt-16">
          <motion.div {...fadeUp}>
            <span className="mb-5 inline-flex items-center gap-1.5 rounded-full border border-[color:var(--color-ai)]/30 bg-[color:var(--color-ai)]/10 px-3 py-1 text-[12px] font-medium text-[color:var(--color-ai)]">
              <Sparkles className="h-3.5 w-3.5" /> {t('landing.badge')}
            </span>
            <h1 className="mb-5 text-4xl font-bold leading-tight tracking-tight md:text-5xl">
              {t('landing.title_1')}{' '}
              <span className="bg-gradient-to-r from-[#ff3b30] via-[#007aff] to-[#af52de] bg-clip-text text-transparent">
                {t('landing.title_2')}
              </span>
            </h1>
            <p className="mb-8 max-w-xl text-[15px] leading-relaxed text-muted-foreground">
              {t('landing.subtitle')}
            </p>
            <div className="flex flex-wrap items-center gap-3">
              <Link to={primary.to}>
                <Button size="lg" className="gap-2">
                  {primary.label} <ArrowRight className="h-4 w-4" />
                </Button>
              </Link>
              <a href={guide}>
                <Button size="lg" variant="outline" className="gap-2">
                  <BookOpen className="h-4 w-4" /> {t('landing.cta_guide')}
                </Button>
              </a>
            </div>
            {!isAuthenticated && (
              <p className="mt-4 text-[12px] text-muted-foreground">
                {t('landing.have_account')}{' '}
                <Link to="/login" className="font-semibold text-foreground hover:underline">
                  {t('landing.nav.login')}
                </Link>
              </p>
            )}
          </motion.div>
          <motion.div {...fadeUp} transition={springWith({ delay: 0.1 })}>
            <AssistantPreview />
          </motion.div>
        </section>

        {/* features */}
        <section id="features" className="mx-auto max-w-6xl scroll-mt-6 px-5 pb-20">
          <motion.h2 {...fadeUp} className="mb-2 text-center text-2xl font-bold tracking-tight">
            {t('landing.features_title')}
          </motion.h2>
          <p className="mx-auto mb-10 max-w-2xl text-center text-[14px] text-muted-foreground">
            {t('landing.features_subtitle')}
          </p>
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(({ key, icon: Icon }, i) => (
              <motion.div
                key={key}
                {...fadeUp}
                transition={springWith({ delay: i * 0.05 })}
                className="rounded-xl border border-border bg-card/80 p-5 backdrop-blur"
              >
                <Icon className="mb-3 h-5 w-5 text-[color:var(--color-ai)]" />
                <h3 className="mb-1.5 text-[15px] font-semibold">
                  {t(`landing.features.${key}.title`)}
                </h3>
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  {t(`landing.features.${key}.text`)}
                </p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* ways of working */}
        <section className="mx-auto max-w-6xl px-5 pb-20">
          <motion.h2 {...fadeUp} className="mb-10 text-center text-2xl font-bold tracking-tight">
            {t('landing.ways_title')}
          </motion.h2>
          <div className="grid gap-4 md:grid-cols-3">
            {WAYS.map(({ key, icon: Icon }) => (
              <motion.div
                key={key}
                {...fadeUp}
                className="rounded-xl border border-border bg-card/80 p-5 backdrop-blur"
              >
                <div className="mb-2 flex items-center gap-2">
                  <Icon className="h-4 w-4 text-muted-foreground" />
                  <h3 className="text-[15px] font-semibold">{t(`landing.ways.${key}.title`)}</h3>
                </div>
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  {t(`landing.ways.${key}.text`)}
                </p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* closing call to action */}
        <section className="mx-auto max-w-4xl px-5 pb-20">
          <motion.div
            {...fadeUp}
            className="rounded-2xl border border-[color:var(--color-ai)]/25 bg-[color:var(--color-ai)]/5 p-8 text-center"
          >
            <h2 className="mb-2 text-2xl font-bold tracking-tight">{t('landing.end_title')}</h2>
            <p className="mb-6 text-[14px] text-muted-foreground">{t('landing.end_text')}</p>
            <Link to={primary.to}>
              <Button size="lg" className="gap-2">
                {primary.label} <ArrowRight className="h-4 w-4" />
              </Button>
            </Link>
          </motion.div>
        </section>

        <footer className="border-t border-border/60">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-5 py-6 text-[12px] text-muted-foreground">
            <span>© {new Date().getFullYear()} TaskFlow</span>
            <div className="flex gap-4">
              <a href={guide} className="hover:text-foreground">
                {t('landing.nav.guide')}
              </a>
              {isAuthenticated ? (
                <Link to="/dashboard" className="hover:text-foreground">
                  {t('landing.nav.open_app')}
                </Link>
              ) : (
                <>
                  <Link to="/login" className="hover:text-foreground">
                    {t('landing.nav.login')}
                  </Link>
                  <Link to="/register" className="hover:text-foreground">
                    {t('landing.nav.register')}
                  </Link>
                </>
              )}
            </div>
          </div>
        </footer>
      </div>
    </MouseGlowBackground>
  );
}

import { motion } from 'framer-motion';
import { Moon, Sun } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/Button';
import { useTheme } from '@/contexts/useTheme';
import { switchLanguage } from '@/lib/switchLanguage';

import { springWith } from '@/lib/motion';
/** Language and theme buttons in the top-right corner of the signed-out pages. */
export default function AuthPageToggles() {
  const { i18n } = useTranslation();
  const { resolvedTheme: theme, toggleTheme, themeStyle, motion: motionEnabled } = useTheme();
  const surface = themeStyle === 'glass' ? 'bg-card/50 backdrop-blur-md' : 'bg-card';
  return (
    <motion.div
      initial={{ opacity: 0, y: -20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={springWith({ delay: 0.2 })}
      className="absolute top-6 right-6 z-50 flex items-center gap-3"
    >
      <Button
        variant="outline"
        size="icon"
        onClick={() => switchLanguage(motionEnabled)}
        className={`w-9 h-9 text-[11px] font-bold uppercase transition-all shadow-sm ${surface}`}
        title="Change language"
      >
        {i18n.language === 'vi' ? 'VI' : 'EN'}
      </Button>
      <Button
        variant="outline"
        size="icon"
        onClick={toggleTheme}
        className={`w-9 h-9 transition-all shadow-sm ${surface}`}
        aria-label="Toggle theme"
      >
        {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
      </Button>
    </motion.div>
  );
}

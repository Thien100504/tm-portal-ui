import { AnimatePresence } from 'framer-motion';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, Loader2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';

/**
 * Yes / no confirmation for an action that can be undone (archive, leave...).
 * For one that cannot, use ConfirmDeleteDialog (type a word to confirm).
 */
export function ConfirmDialog({
  isOpen,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel,
  isPending = false,
  destructive = false,
}) {
  const { t } = useTranslation();
  return (
    <AnimatePresence>
      {isOpen && (
        <Modal
          title={title}
          icon={
            <AlertTriangle
              className={`w-4 h-4 ${destructive ? 'text-[color:var(--color-destructive)]' : 'text-amber-500'}`}
            />
          }
          onClose={onClose}
          maxWidth="max-w-sm"
          footer={
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={onClose}
                disabled={isPending}
              >
                {t('common.cancel', { defaultValue: 'Cancel' })}
              </Button>
              <Button
                type="button"
                variant={destructive ? 'destructive' : 'default'}
                size="sm"
                disabled={isPending}
                onClick={onConfirm}
              >
                {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {confirmLabel || title}
              </Button>
            </div>
          }
        >
          <div className="p-5">
            <p className="text-[13px] text-foreground leading-relaxed whitespace-pre-line">
              {description}
            </p>
          </div>
        </Modal>
      )}
    </AnimatePresence>
  );
}

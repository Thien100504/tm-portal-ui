import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Crown, Loader2 } from 'lucide-react';
import { Modal } from '@/components/ui/Modal';
import { Button } from '@/components/ui/Button';
import AvatarFace from '@/components/ui/AvatarFace';

/**
 * Pick the member who becomes the workspace owner. The current owner stays in
 * the workspace as Workspace Admin.
 *
 * @param {{id: string, full_name: string, email: string}[]} members - candidates
 *   (live members, without the current owner)
 */
export default function TransferOwnerModal({
  workspaceName,
  members,
  isLoading = false,
  isPending = false,
  onConfirm,
  onClose,
}) {
  const { t } = useTranslation();
  const [picked, setPicked] = useState('');

  return (
    <Modal
      title={t('workspaces.transfer_title')}
      subtitle={workspaceName}
      icon={<Crown className="w-4 h-4 text-amber-500" />}
      onClose={onClose}
      footer={
        <div className="flex justify-end gap-2">
          <Button type="button" variant="secondary" size="sm" onClick={onClose}>
            {t('common.cancel', { defaultValue: 'Cancel' })}
          </Button>
          <Button
            type="button"
            size="sm"
            disabled={!picked || isPending}
            onClick={() => onConfirm(picked)}
          >
            {isPending && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
            {t('workspaces.transfer_confirm')}
          </Button>
        </div>
      }
    >
      <div className="p-5 space-y-3">
        <p className="text-[12px] text-muted-foreground">{t('workspaces.transfer_desc')}</p>
        {isLoading ? (
          <div className="py-8 flex justify-center">
            <Loader2 className="w-5 h-5 animate-spin text-[color:var(--color-ai)]" />
          </div>
        ) : members.length === 0 ? (
          <p className="text-[12px] text-center py-6 text-muted-foreground">
            {t('workspaces.transfer_no_members')}
          </p>
        ) : (
          <div role="radiogroup" className="max-h-64 overflow-y-auto space-y-1">
            {members.map((m) => (
              <button
                key={m.id}
                type="button"
                role="radio"
                aria-checked={picked === m.id}
                onClick={() => setPicked(m.id)}
                className={`flex items-center gap-3 w-full text-left px-3 py-2 rounded-lg border transition-colors ${
                  picked === m.id
                    ? 'border-[color:var(--color-ai)] bg-[color:var(--color-ai)]/10'
                    : 'border-border/60 hover:bg-muted/40'
                }`}
              >
                <div className="w-8 h-8 rounded-full bg-muted flex items-center justify-center text-xs font-bold">
                  <AvatarFace name={m.full_name} src={m.avatar_url} />
                </div>
                <div className="min-w-0">
                  <p className="text-[13px] font-medium text-foreground truncate">{m.full_name}</p>
                  <p className="text-[11px] text-muted-foreground truncate">{m.email}</p>
                </div>
              </button>
            ))}
          </div>
        )}
      </div>
    </Modal>
  );
}

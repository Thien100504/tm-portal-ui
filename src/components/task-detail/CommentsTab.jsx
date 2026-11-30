import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { format } from 'date-fns';
import { vi, enUS } from 'date-fns/locale';
import { Loader2, MessageSquare, Send, User as UserIcon } from 'lucide-react';
import { toast } from 'sonner';
import { useTranslation } from 'react-i18next';
import taskService from '@/services/taskService';
import { Button } from '@/components/ui/Button';
import { getApiError } from '@/lib/apiError';

/**
 * The comments of a task and the box to add one. The draft (`comment`) is kept
 * by the panel, so it survives switching tabs.
 */
export default function CommentsTab({ taskId, comment, setComment }) {
  const { t, i18n } = useTranslation();
  const dateFnsLocale = i18n.language === 'vi' ? vi : enUS;
  const qc = useQueryClient();

  const { data: comments = [] } = useQuery({
    queryKey: ['comments', taskId],
    queryFn: () => taskService.getComments(taskId),
  });

  const addCommentMutation = useMutation({
    onError: (err) =>
      toast.error(t('common.error'), { description: getApiError(err, t('common.error')) }),
    mutationFn: (content) => taskService.addComment(taskId, content),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['comments', taskId] });
      setComment('');
    },
  });

  const handleSubmitComment = (e) => {
    e.preventDefault();
    if (!comment.trim()) return;
    addCommentMutation.mutate(comment.trim());
  };

  return (
    <>
      <div className="flex-1 p-4 space-y-4 overflow-y-auto scrollbar-thin">
        {comments.length === 0 && (
          <div className="text-center py-10 text-muted-foreground/50">
            <MessageSquare className="w-8 h-8 mx-auto mb-2 opacity-50" />
            <p className="text-[11px]">{t('taskDetail.no_comments')}</p>
          </div>
        )}
        {comments.map((c) => (
          <div key={c.id} className="flex gap-2.5">
            <div className="w-7 h-7 bg-[color:var(--color-ai)]/10 rounded-full flex items-center justify-center flex-shrink-0">
              <UserIcon className="w-3.5 h-3.5 text-[color:var(--color-ai)]" />
            </div>
            <div className="flex-1">
              <div className="flex items-baseline gap-2 mb-1">
                <span className="text-[12px] font-semibold text-foreground">
                  {t('common.you', 'You')}
                </span>
                <span className="text-[10px] text-muted-foreground font-mono">
                  {format(new Date(c.created_at), 'HH:mm dd/MM', {
                    locale: dateFnsLocale,
                  })}
                </span>
              </div>
              <div className="bg-muted/50 border border-border rounded-lg rounded-tl-none px-3 py-2 text-[13px] text-foreground">
                {c.content}
              </div>
            </div>
          </div>
        ))}
      </div>

      {/* Comment input */}
      <form onSubmit={handleSubmitComment} className="p-3 border-t border-border bg-card">
        <div className="flex gap-2">
          <div className="w-7 h-7 bg-[color:var(--color-ai)]/10 rounded-full flex items-center justify-center flex-shrink-0">
            <UserIcon className="w-3.5 h-3.5 text-[color:var(--color-ai)]" />
          </div>
          <div className="flex-1 flex gap-2">
            <input
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              placeholder={t('taskDetail.add_comment')}
              className="flex-1 bg-background border border-border rounded-md px-3 py-1.5 text-[12px] text-foreground focus:outline-none focus:ring-1 focus:ring-[color:var(--color-ai)]"
            />
            <Button
              type="submit"
              disabled={!comment.trim() || addCommentMutation.isPending}
              className="bg-[color:var(--color-ai)] hover:bg-[color:var(--color-ai)]/90 h-9 px-3"
            >
              {addCommentMutation.isPending ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Send className="w-3.5 h-3.5" />
              )}
            </Button>
          </div>
        </div>
      </form>
    </>
  );
}

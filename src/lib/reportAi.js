/** The change from the previous period, signed (null when either is missing). */
export function change(now, before) {
  if (now === null || now === undefined || before === null || before === undefined) return null;
  return Math.round((now - before) * 10) / 10;
}

/** Why only the rule signals are shown: nothing to analyse, the user's AI budget used up, AI off in the workspace, no key, or no usable reply. */
export function aiNotice(report) {
  if (!report || report.ai_powered) return null;
  if (report.has_data === false) return 'reports.ai.no_data';
  if (report.ai_limited) return 'reports.ai.limited';
  if (!report.ai_enabled) return 'reports.ai.off_workspace';
  if (!report.ai_configured) return 'reports.ai.off_server';
  return 'reports.ai.no_reply';
}

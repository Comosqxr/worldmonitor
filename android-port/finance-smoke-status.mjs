// Conservative classification of visible content; no fabricated data passes.
export function classifyFinancePanel(result) {
  if (!result || result.deferred || !result.text?.trim()) return 'NOT_READY';
  const text = result.text.trim();
  const lines = text.split(/\n/).map(x=>x.trim()).filter(Boolean);
  const error = /\b(?:HTTP\s+[45]\d\d|(?:request )?failed with status\s+[45]\d\d|failed to load|error loading|registry error|log error|data unavailable|data temporarily unavailable|series unavailable|insufficient comparable data)\b/i;
  const retry = /\bRetrying\.\.\./i;
  if (result.error || (retry.test(text) && (error.test(text) || /unavailable|\bno data\b/i.test(text))) ||
      /^(?:HTTP\s+[45]\d\d|Request failed with status\s+[45]\d\d|(?:upstream API |data )?unavailable|no data(?: available)?|failed to load|error loading|not available)/i.test(text) ||
      (lines.length===1 && error.test(text))) return 'REPORTED_ERROR';
  if (/^(?:loading|building baselines|computing)(?:\b|…)/i.test(text) || /\bdata loading\b/i.test(text)) return 'PENDING';
  if (error.test(text) || /unavailable|no data|not available|\bN\/A\b|building baselines|\bloading\b|partial coverage|\bUS only\b|no forecasts|0\/\d+ families|insufficient comparable data/i.test(text) || lines.filter(x=>x==='—').length>=2) return 'PARTIAL_REVIEW';
  return 'REVIEW';
}

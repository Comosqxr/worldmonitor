// Classify visible evidence conservatively; a number alone is not a data pass.
export function classifyFinancePanel(result) {
  if (!result || result.deferred || !result.text?.trim()) return 'NOT_READY';
  const text = result.text.trim();
  if (result.error || /^\s*(?:HTTP\s+[45]\d\d|(?:upstream API |data )?unavailable|no data(?: available)?|failed to load|error loading|not available)/i.test(text)) return 'REPORTED_ERROR';
  if (/^(?:loading|building baselines|computing)(?:\b|…)/i.test(text)) return 'PENDING';
  if (/HTTP\s+[45]\d\d|unavailable|no data|failed to load|error loading|not available|\bN\/A\b|building baselines|\bloading\b/i.test(text)) return 'PARTIAL_REVIEW';
  return 'REVIEW';
}

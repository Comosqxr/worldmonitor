// Self-contained functions are serialized into the installed app's WebView.
export function selectFinanceTab(panelId, tabId) {
  const panel = document.querySelector('[data-panel="' + panelId + '"]');
  const original = panel?.querySelector('button[data-tab].active')?.dataset.tab;
  const button = panel?.querySelector('button[data-tab="' + tabId + '"]');
  if (!button || button.disabled) return { found: false };
  button.click();
  return { found: true, original };
}

export function readFinanceTab(panelId, tabId) {
  const panel = document.querySelector('[data-panel="' + panelId + '"]');
  const button = panel?.querySelector('button[data-tab="' + tabId + '"]');
  if (!button?.matches('.active,[aria-selected="true"]')) return null;
  const content = panel.querySelector('.panel-content')?.cloneNode(true);
  if (!content) return null;
  // Keep the body separate from the tab labels in the diagnostic evidence.
  content.querySelectorAll('button[data-tab]').forEach(item => item.remove());
  return {
    text: (content.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 3000),
    rows: content.querySelectorAll('tbody tr').length,
    error: !!content.querySelector('.panel-error'),
  };
}

const exportBtn = document.getElementById('exportBtn');
const statusEl = document.getElementById('status');

exportBtn.addEventListener('click', async () => {
  exportBtn.disabled = true;
  statusEl.textContent = 'Exporting... Keep the ChatGPT tab open.';

  try {
    const response = await chrome.runtime.sendMessage({
      type: 'EXPORT_ACTIVE_CHAT'
    });

    if (!response?.ok) {
      statusEl.textContent = `Error: ${response?.error || 'Unknown error'}`;
      return;
    }

    statusEl.textContent = `Done.\nMessages: ${response.messageCount}\nTXT and JSON files were downloaded.`;
  } catch (error) {
    statusEl.textContent = `Error: ${error?.message || String(error)}`;
  } finally {
    exportBtn.disabled = false;
  }
});

function stamp() {
  const d = new Date();

  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  const ss = String(d.getSeconds()).padStart(2, '0');

  return `${yyyy}${mm}${dd}_${hh}${mi}${ss}`;
}

function downloadText(filename, content, mimeType) {
  const url = `data:${mimeType};charset=utf-8,${encodeURIComponent(content)}`;

  return chrome.downloads.download({
    url,
    filename,
    saveAs: false
  });
}

async function exportFromPage() {
  const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

  const SELECTORS = [
    '[data-testid="conversation-turn"] [data-message-author-role]',
    'article [data-message-author-role]',
    '[data-message-author-role]'
  ];

  const IGNORE_EXACT = new Set([
    'Document',
    'Thinking',
    'Searching',
    'Analyzing'
  ]);

  function getMessageSelector() {
    for (const selector of SELECTORS) {
      const nodes = Array.from(document.querySelectorAll(selector));
      const nonEmpty = nodes.filter((node) => {
        const text = (node.innerText || node.textContent || '')
          .replace(/\u00a0/g, ' ')
          .trim();
        return text.length > 0;
      });

      if (nonEmpty.length > 0) return selector;
    }

    throw new Error('Message selector could not be found. ChatGPT UI may have changed.');
  }

  function collectState(selector) {
    const nodes = Array.from(document.querySelectorAll(selector));

    const texts = nodes
      .map((node) => (node.innerText || node.textContent || '')
        .replace(/\u00a0/g, ' ')
        .trim())
      .filter(Boolean);

    const topText = texts[0] || '';

    return {
      count: nodes.length,
      nonEmptyCount: texts.length,
      height: document.body.scrollHeight,
      topText: topText.slice(0, 200).replace(/\s+/g, ' '),
      loadingCount: document.querySelectorAll(
        '[aria-busy="true"], [role="progressbar"], .loading, .spinner'
      ).length
    };
  }

  async function scrollToTopUntilStable(selector, opts = {}) {
    const stableWaitMs = opts.stableWaitMs ?? 12000;
    const checkIntervalMs = opts.checkIntervalMs ?? 1500;
    const maxRounds = opts.maxRounds ?? 500;

    let last = null;
    let lastChange = Date.now();

    for (let round = 1; round <= maxRounds; round += 1) {
      window.scrollTo({ top: 0, behavior: 'instant' });
      await sleep(checkIntervalMs);

      const state = collectState(selector);

      const changed =
        !last ||
        state.count !== last.count ||
        state.nonEmptyCount !== last.nonEmptyCount ||
        state.height !== last.height ||
        state.topText !== last.topText;

      if (changed) {
        lastChange = Date.now();
      }

      const idleMs = Date.now() - lastChange;
      last = state;

      if (idleMs >= stableWaitMs && state.loadingCount === 0) {
        return;
      }
    }
  }

  function extractMessages(selector) {
    const raw = Array.from(document.querySelectorAll(selector)).map((node) => {
      const role = node.getAttribute('data-message-author-role') || 'unknown';

      const text = (node.innerText || node.textContent || '')
        .replace(/\u00a0/g, ' ')
        .replace(/\s+\n/g, '\n')
        .replace(/\n{3,}/g, '\n\n')
        .trim();

      return { role, text };
    });

    const filtered = [];

    for (const item of raw) {
      if (!item.text) continue;
      if (IGNORE_EXACT.has(item.text)) continue;

      const prev = filtered[filtered.length - 1];

      if (prev && prev.role === item.role) {
        prev.text += '\n\n' + item.text;
      } else {
        filtered.push({ ...item });
      }
    }

    return filtered.map((item, index) => ({
      index,
      role: item.role,
      text: item.text
    }));
  }

  const selector = getMessageSelector();

  await scrollToTopUntilStable(selector, {
    stableWaitMs: 12000,
    checkIntervalMs: 1500,
    maxRounds: 500
  });

  const messages = extractMessages(selector);

  return {
    pageTitle: document.title,
    pageUrl: location.href,
    selector,
    messageCount: messages.length,
    messages
  };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== 'EXPORT_ACTIVE_CHAT') return false;

  (async () => {
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });

      if (!tab?.id) {
        throw new Error('Active tab could not be found.');
      }

      const tabUrl = tab.url || '';
      const allowed =
        tabUrl.startsWith('https://chatgpt.com/') ||
        tabUrl.startsWith('https://chat.openai.com/');

      if (!allowed) {
        throw new Error('Open a ChatGPT conversation tab before exporting.');
      }

      const results = await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: exportFromPage
      });

      const data = results?.[0]?.result;
      if (!data) {
        throw new Error('No data was returned from the page.');
      }

      const txt = data.messages
        .map((message) => `${message.role.toUpperCase()}:\n${message.text}\n`)
        .join('\n---\n\n');

      const json = JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          pageTitle: data.pageTitle,
          pageUrl: data.pageUrl,
          selector: data.selector,
          messageCount: data.messageCount,
          messages: data.messages
        },
        null,
        2
      );

      const base = `chat_export_${stamp()}`;

      await downloadText(`${base}.txt`, txt, 'text/plain');
      await downloadText(`${base}.json`, json, 'application/json');

      sendResponse({
        ok: true,
        messageCount: data.messageCount
      });
    } catch (error) {
      sendResponse({
        ok: false,
        error: error?.message || String(error)
      });
    }
  })();

  return true;
});

# ChatGPT Conversation Exporter

Export long ChatGPT conversations from the browser as **TXT** and **JSON**.

This repository provides two methods:

1. **F12 Console script**: paste `console-exporter.js` into the browser console.
2. **Chrome extension**: load the `extension/` folder as an unpacked extension.

This is not an official OpenAI tool. It only reads the text currently available in your open ChatGPT page.

---

## Features

- Exports ChatGPT conversations as `.txt` and `.json`
- Preserves `USER` / `ASSISTANT` role separation
- Automatically scrolls to the beginning of long conversations
- Waits until older messages stop loading
- Filters empty or fake wrapper nodes that can otherwise create blank assistant messages
- Works with your already logged-in browser session
- No API key required

---

## Method 1 — F12 Console Exporter

This is the simplest method.

### Usage

1. Open the ChatGPT conversation you want to export.
2. Press `F12` or `Ctrl + Shift + J` to open Chrome DevTools.
3. Open the **Console** tab.
4. If Chrome asks for confirmation, type:

```text
allow pasting
```

5. Copy the full contents of [`console-exporter.js`](./console-exporter.js).
6. Paste it into the Console and press `Enter`.
7. Wait until the script finishes.

The browser will download two files:

```text
chat_export_YYYYMMDD_HHMMSS.txt
chat_export_YYYYMMDD_HHMMSS.json
```

### TXT output example

```text
USER:
Hello

---

ASSISTANT:
Hi! How can I help?
```

### JSON output example

```json
{
  "meta": {
    "exportedAt": "2026-04-28T10:00:00.000Z",
    "pageTitle": "ChatGPT",
    "pageUrl": "https://chatgpt.com/c/...",
    "selector": "...",
    "messageCount": 2
  },
  "messages": [
    {
      "index": 0,
      "role": "user",
      "text": "Hello"
    },
    {
      "index": 1,
      "role": "assistant",
      "text": "Hi! How can I help?"
    }
  ]
}
```

---

## Method 2 — Chrome Extension

The Chrome extension runs the same export logic from a popup button.

### Install as an unpacked extension

1. Download or clone this repository.
2. Open Chrome.
3. Go to:

```text
chrome://extensions
```

4. Enable **Developer mode**.
5. Click **Load unpacked**.
6. Select the [`extension`](./extension) folder.
7. Open a ChatGPT conversation tab.
8. Click the extension icon.
9. Click **Export active conversation**.

The extension will download:

```text
chat_export_YYYYMMDD_HHMMSS.txt
chat_export_YYYYMMDD_HHMMSS.json
```

---

## Why blank assistant messages can happen

A naive exporter might use this selector:

```js
document.querySelectorAll('[data-message-author-role]')
```

This can capture extra wrapper or container nodes in addition to real messages. As a result, exports may contain blank records such as:

```text
ASSISTANT:


---

USER:
...
```

This project reduces that problem by:

- trying narrower selectors first
- ignoring empty text nodes
- merging consecutive nodes with the same role
- filtering known UI-only labels such as `Document`, `Thinking`, `Searching`, and `Analyzing`

---

## Limitations

This exporter can only read messages that ChatGPT actually loads into the page.

If ChatGPT refuses to load a very long conversation, or if the page shows an error before messages are rendered, the exporter cannot recover invisible data.

The ChatGPT web UI may change in the future. If that happens, selectors may need to be updated.

---

## Safety note

Do not paste JavaScript into your browser console unless you understand what it does.

This script reads visible ChatGPT message text from the current page and downloads it as local files. It does not send your conversation to any external server.

---

## Repository structure

```text
chatgpt-conversation-exporter/
├─ README.md
├─ console-exporter.js
├─ extension/
│  ├─ manifest.json
│  ├─ popup.html
│  ├─ popup.js
│  └─ service_worker.js
└─ LICENSE
```

---

## License

MIT License.

# Myntra Order Processing Extension (Packer Pro v2.2.0)

![Myntra Order Processing Extension Preview](./assets/preview.png)

A Manifest V3 Chrome extension for streamlining picklist order packing and manual tracking label reprints, complete with live HUD progress overlays and a standalone offline warehouse terminal simulator (`mock_myntra.html`).

> **Zero Operational Data Included:** No SKU CSV files, picklist IDs, cover IDs, or tracking numbers are stored in this repository. All examples in the UI use generic demo placeholders (`PL-DEMO-1001`, `COVER-DEMO-01`, `DEMO-TRK-0001`).

---

## Features

- **Automated Pack Loop (`content.js`)**: Enters Picklist ID, iterates through uploaded user CSV SKUs for configured cycle counts, clicks pass/pack controls, enters Cover ID, detects `Order already packed` or `CLOSED` picklist banners, and auto-resumes from checkpoints via `chrome.storage.local`.
- **Manual Reprint Automation (`manual_reprint.js`)**: Accepts a CSV/text list of tracking IDs, switches search filters, invokes reprint actions, logs failed tracking IDs, and exports failures cleanly.
- **Interactive Status Overlays (`overlay.js` & `test_overlays.html`)**: 8 visual HUD themes (`buddy`, `radar`, `pulse`, `matrix`, `orbit`, `ghost`, `heartbeat`, `silent`).
- **Offline Simulator (`mock_myntra.html`)**: Local browser test bench to validate full automation flows safely without touching live seller portals.

---

## Install Locally in Chrome

1. Open `chrome://extensions` in Google Chrome.
2. Enable **Developer mode** (top right).
3. Click **Load unpacked** and select this repository folder.
4. *(Optional Safe Test)* Serve this folder locally (e.g., `python -m http.server 8080`) and open `http://localhost:8080/mock_myntra.html` to test the extension with sample SKUs (`SKU-A, SKU-B`) and `PL-MOCK-99`.

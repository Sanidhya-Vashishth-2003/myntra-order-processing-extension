/* ============================================
   MYNTRA PACKER PRO — MANUAL REPRINT CONTENT SCRIPT
   Automates Search by Tracking ID & Reprinting on
   mdirect.myntrainfo.com/Orders/Search
   ============================================ */

(function () {
  'use strict';

  /**
   * Utility: sleep for specified milliseconds.
   */
  function sleep(ms) {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }

  /**
   * Utility: Wait for an element matching a selector to appear.
   */
  function waitForElement(selector, timeout = 10000, parent = document) {
    return new Promise((resolve) => {
      const existing = parent.querySelector(selector);
      if (existing) {
        resolve(existing);
        return;
      }

      const observer = new MutationObserver(() => {
        const el = parent.querySelector(selector);
        if (el) {
          observer.disconnect();
          resolve(el);
        }
      });

      observer.observe(parent.body || parent, {
        childList: true,
        subtree: true
      });

      setTimeout(() => {
        observer.disconnect();
        resolve(parent.querySelector(selector) || null);
      }, timeout);
    });
  }

  /**
   * Dispatch full chain of pointer and mouse events to trigger click handlers.
   */
  function clickButtonFull(element) {
    if (!element) return;
    element.focus();

    element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, view: window }));
    element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));

    element.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, view: window }));
    element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));

    element.click();
    element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
  }

  /**
   * Bypass React synthetic input wrapper by calling native value setter.
   */
  function setReactInputValue(element, value) {
    const nativeSetter = Object.getOwnPropertyDescriptor(
      window.HTMLInputElement.prototype,
      'value'
    ).set;

    nativeSetter.call(element, '');
    element.dispatchEvent(new Event('input', { bubbles: true }));

    nativeSetter.call(element, value);
    element.dispatchEvent(new Event('input', { bubbles: true }));
    element.dispatchEvent(new Event('change', { bubbles: true }));
  }

  /**
   * Simulate Enter key press on an input element.
   */
  function pressEnter(element) {
    element.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
    element.dispatchEvent(new KeyboardEvent('keypress', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
    element.dispatchEvent(new KeyboardEvent('keyup', { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true }));
  }

  /**
   * STEP 0: Wait for and tap on the "In Transit" status summary tab.
   * Target: <div class="orders-status-summary">In Transit</div>
   */
  async function clickInTransitTab(timeout = 8000) {
    const startTime = Date.now();

    while (Date.now() - startTime < timeout) {
      // 1. Find by class .orders-status-summary
      const statusSummaries = document.querySelectorAll(
        '.orders-status-summary, [class*="orders-status-summary"], [class*="status-summary"]'
      );
      for (const el of statusSummaries) {
        if (el.textContent.trim().toLowerCase().includes('in transit')) {
          // Fast path: If already selected/active, return immediately
          const isAlreadyActive = el.classList.contains('active') ||
                                  el.classList.contains('selected') ||
                                  el.closest('.active, .selected, [aria-selected="true"]');
          if (isAlreadyActive) {
            return true;
          }

          const clickable = el.closest('button, [role="tab"], .u-button-container') || el;
          clickButtonFull(clickable);
          clickButtonFull(el);
          await sleep(200); // Optimized settling pause
          return true;
        }
      }

      // 2. Fallback: search all divs, buttons, tabs, spans containing "In Transit"
      const candidates = document.querySelectorAll('div, button, a, span, [role="tab"]');
      for (const el of candidates) {
        if (el.textContent.trim().toLowerCase() === 'in transit') {
          const isAlreadyActive = el.classList.contains('active') ||
                                  el.classList.contains('selected') ||
                                  el.closest('.active, .selected, [aria-selected="true"]');
          if (isAlreadyActive) {
            return true;
          }

          const clickable = el.closest('button, [role="tab"], .u-button-container, .orders-status-summary') || el;
          clickButtonFull(clickable);
          clickButtonFull(el);
          await sleep(200);
          return true;
        }
      }

      await sleep(150);
    }

    return false;
  }

  /**
   * STEP 1: Select "Tracking Id" from the Search By combobox dropdown.
   * Target combobox: <input class="u-input-select-input" data-test-id="control" role="combobox" ...>
   * Target option: <li role="option" data-id="trackingNumber" ...>Tracking Id</li>
   */
  async function selectTrackingIdCombobox() {
    // 1. Check if the Search By Tracking Id input is already active and visible
    const existingSearchInput = document.querySelector('input[placeholder="Search by Tracking Id"], input[placeholder*="Tracking Id" i]');
    if (existingSearchInput && existingSearchInput.offsetParent !== null) {
      return existingSearchInput;
    }

    // 2. Find the combobox input
    const combobox = document.querySelector('input.u-input-select-input[role="combobox"]') ||
                     document.querySelector('input[role="combobox"][data-test-id="control"]') ||
                     document.querySelector('input.u-input-select-input') ||
                     document.querySelector('.u-input-select-input') ||
                     document.querySelector('[role="combobox"]');

    if (!combobox) {
      // If no combobox found, check if search input is already available
      const searchInput = document.querySelector('input[placeholder*="Tracking" i], input.u-input-text-with-icon');
      if (searchInput) return searchInput;
      throw new Error('Search Packet By combobox not found on page');
    }

    // Click combobox to expand options
    clickButtonFull(combobox);

    // 3. Dynamically poll for the option with data-id="trackingNumber" (up to 2000ms)
    let option = null;
    const optionPollStart = Date.now();
    while (Date.now() - optionPollStart < 2000) {
      option = document.querySelector('li[data-id="trackingNumber"]') ||
               document.querySelector('li[role="option"][data-id="trackingNumber"]');

      if (!option) {
        const allOptions = document.querySelectorAll('li[role="option"], .u-list-item');
        for (const opt of allOptions) {
          if (opt.textContent.trim().toLowerCase().includes('tracking id')) {
            option = opt;
            break;
          }
        }
      }

      if (!option) {
        const checkboxInput = document.querySelector('input[value="trackingNumber"]');
        if (checkboxInput) {
          option = checkboxInput.closest('li') || checkboxInput.closest('label') || checkboxInput;
        }
      }

      if (option) break;
      await sleep(40);
    }

    if (!option) {
      throw new Error('"Tracking Id" option not found in combobox dropdown');
    }

    // Click the option
    clickButtonFull(option);

    // 4. Wait for the search input to update placeholder to "Search by Tracking Id"
    const searchInput = await waitForElement(
      'input[placeholder="Search by Tracking Id"], input[placeholder*="Tracking Id" i], input.u-input-text-with-icon',
      5000
    );

    if (!searchInput) {
      throw new Error('Search input field for Tracking Id not found after selecting option');
    }

    return searchInput;
  }

  /**
   * STEP 2: Write Tracking ID into search input and click Search.
   * Target input: <input placeholder="Search by Tracking Id" type="text" class="u-input-text-input u-input-text-with-icon" value="">
   * Target button: <button class="u-button-container search-results u-button-small u-button-primary" data-test-id="target">Search</button>
   */
  async function enterTrackingIdAndSearch(searchInput, trackingId) {
    searchInput.focus();
    await sleep(50);

    setReactInputValue(searchInput, trackingId);
    searchInput.dispatchEvent(new FocusEvent('blur', { bubbles: true }));
    await sleep(100);

    // Find the Search button
    const searchButton = document.querySelector('button.search-results') ||
                         document.querySelector('button[data-test-id="target"].search-results') ||
                         findButtonByText('SEARCH');

    if (searchButton) {
      clickButtonFull(searchButton);
    }
    
    // Also dispatch Enter on input
    pressEnter(searchInput);

    // Short pause for network search request to initiate
    await sleep(200);
  }

  /**
   * Find the table row that specifically contains our tracking ID.
   */
  function findRowForTrackingId(trackingId) {
    const cleanId = trackingId.trim().toUpperCase();
    const rows = document.querySelectorAll('tbody tr, .u-table-row');
    for (const row of rows) {
      if (row.textContent.toUpperCase().includes(cleanId)) {
        return row;
      }
    }
    return null;
  }

  /**
   * Helper: Find status tab element by name (e.g. "open orders", "in transit", "orders")
   */
  function findStatusSummaryTab(tabName) {
    const clean = tabName.toLowerCase();
    const elements = document.querySelectorAll(
      '.orders-status-summary, [class*="orders-status-summary"], [class*="status-summary"], [role="tab"], button'
    );
    for (const el of elements) {
      if (el.textContent.trim().toLowerCase().includes(clean)) {
        return el.closest('button, [role="tab"], .u-button-container') || el;
      }
    }
    return null;
  }

  /**
   * STEP 3: Wait for search results matching our specific trackingId,
   * click THAT matching order's packet link, and find the REPRINT button.
   */
  async function waitForReprintOrError(trackingId, timeout = 12000) {
    const startTime = Date.now();
    let clickedMatchingPacket = false;

    while (Date.now() - startTime < timeout) {
      // 1. Check if REPRINT button is already visible (e.g. on PostPacketDetails page)
      const reprintBtn = findReprintButton();
      if (reprintBtn && reprintBtn.offsetParent !== null) {
        return { status: 'found_reprint', button: reprintBtn };
      }

      // 2. Check for explicit error banners or toasts (after at least 600ms)
      if (Date.now() - startTime > 600) {
        const errorText = detectSearchErrorBanner();
        if (errorText) {
          return { status: 'error', reason: errorText };
        }
      }

      // 3. Look for the row that specifically matches our searched tracking ID!
      if (!clickedMatchingPacket) {
        const matchingRow = findRowForTrackingId(trackingId);
        if (matchingRow) {
          // Found the row for this tracking ID! Click its Packet ID link
          const packetLink = matchingRow.querySelector('td:first-child a, a[href*="PostPacketDetails"], a');
          if (packetLink) {
            packetLink.target = '_self'; // Ensure packet details opens in current tab
            clickButtonFull(packetLink);
            clickedMatchingPacket = true;
            await sleep(300); // Polling loop will immediately catch REPRINT button once rendered
            continue;
          }
        }
      }

      // 4. Check for empty table ONLY after waiting at least 2.5 seconds for network
      if (Date.now() - startTime > 2500 && !clickedMatchingPacket) {
        const emptyReason = detectEmptySearchResults();
        if (emptyReason) {
          return { status: 'error', reason: emptyReason };
        }
      }

      await sleep(150);
    }

    // Final check for reprint button before giving up
    const reprintBtnFinal = findReprintButton();
    if (reprintBtnFinal && reprintBtnFinal.offsetParent !== null) {
      return { status: 'found_reprint', button: reprintBtnFinal };
    }

    return { status: 'error', reason: `Order not found or REPRINT button missing for Tracking ID ${trackingId}` };
  }

  /**
   * Detect any error banner, alert, or toast on the page.
   */
  function detectSearchErrorBanner() {
    const selectors = [
      '.u-banner-error',
      '.u-toast-error',
      '.u-alert-error',
      '.u-banner-title',
      '.u-toast',
      '.u-alert',
      '[role="alert"]'
    ];

    for (const sel of selectors) {
      const elements = document.querySelectorAll(sel);
      for (const el of elements) {
        if (el.offsetParent === null) continue;
        const text = el.textContent.trim();
        const lower = text.toLowerCase();

        // Explicitly ignore success print banners
        if (
          el.closest('.u-banner-success') ||
          el.classList.contains('u-banner-success') ||
          lower.includes('qz printing in progress') ||
          lower.includes('invoice - qz printing') ||
          lower.includes('printing in progress')
        ) {
          continue;
        }

        if (
          lower.includes('no open orders') ||
          lower.includes('no orders found') ||
          lower.includes('no data found') ||
          lower.includes('invalid tracking') ||
          lower.includes('invalid input') ||
          lower.includes('not found') ||
          lower.includes('error') ||
          lower.includes('failed')
        ) {
          return text;
        }
      }
    }
    return null;
  }

  /**
   * Check if table explicitly shows an empty/no-results state.
   */
  function detectEmptySearchResults() {
    const tableBody = document.querySelector('tbody');
    if (tableBody) {
      const text = tableBody.textContent.trim().toLowerCase();
      if (
        text.includes('no records found') ||
        text.includes('no data') ||
        text.includes('no orders found') ||
        text.includes('0 results')
      ) {
        return 'No records found in search results';
      }
    }
    return null;
  }

  /**
   * Find REPRINT SHIPPING LABEL & INVOICE button.
   */
  function findReprintButton() {
    // Strategy 1: permissionname attribute
    const byPermission = document.querySelector('button[permissionname="orders.packed.reprint_sl"]');
    if (byPermission) return byPermission;

    // Strategy 2: Button text
    const allButtons = document.querySelectorAll('button');
    for (const btn of allButtons) {
      const text = btn.textContent.trim().toUpperCase();
      if (
        text.includes('REPRINT SHIPPING LABEL') ||
        text.includes('REPRINT SHIPPING LABEL & INVOICE') ||
        text.includes('REPRINT SHIPPING LABEL &AMP; INVOICE')
      ) {
        return btn;
      }
    }

    // Strategy 3: data-test-id
    const byTestId = document.querySelector('button[data-test-id="target"]');
    if (byTestId && byTestId.textContent.toUpperCase().includes('REPRINT')) {
      return byTestId;
    }

    return null;
  }

  /**
   * Find any button by its exact text content (case-insensitive).
   */
  function findButtonByText(text) {
    const buttons = document.querySelectorAll('button');
    const upperText = text.toUpperCase();
    for (const btn of buttons) {
      if (btn.textContent.trim().toUpperCase() === upperText) {
        return btn;
      }
    }
    return null;
  }

  /**
   * STEP 4: Click the REPRINT button and wait for the QZ Printing confirmation banner.
   * Target banner: <div class="u-banner-title"> Invoice - QZ Printing in progress - </div>
   */
  async function clickReprintAndWaitForQZ(reprintBtn, timeout = 15000) {
    clickButtonFull(reprintBtn);

    const startTime = Date.now();
    while (Date.now() - startTime < timeout) {
      // 1. Direct check on .u-banner-container.u-banner-success
      const successContainers = document.querySelectorAll(
        '.u-banner-container.u-banner-success, .u-banner-success, .u-banner-container[role="alert"]'
      );

      for (const container of successContainers) {
        const text = container.textContent.trim();
        const lower = text.toLowerCase();
        if (
          lower.includes('qz printing in progress') ||
          lower.includes('invoice - qz printing') ||
          lower.includes('printing in progress') ||
          lower.includes('print request sent')
        ) {
          await sleep(150); // Optimized QZ socket wait
          return { success: true, message: text };
        }
      }

      // 2. Check all banner titles and content
      const banners = document.querySelectorAll(
        '.u-banner-title, .u-banner-content, .u-banner, .u-toast, [role="alert"]'
      );

      for (const banner of banners) {
        const text = banner.textContent.trim();
        const lower = text.toLowerCase();

        if (
          lower.includes('qz printing in progress') ||
          lower.includes('invoice - qz printing') ||
          lower.includes('printing in progress') ||
          lower.includes('print request sent')
        ) {
          await sleep(150);
          return { success: true, message: text };
        }
      }

      // 3. Check if an error banner appeared instead
      const errorText = detectSearchErrorBanner();
      if (errorText) {
        return { success: false, error: errorText };
      }

      await sleep(100);
    }

    // Fallback: Check if print confirmation was triggered silently without error
    return { success: false, error: 'Timeout waiting for "Invoice - QZ Printing in progress" confirmation banner' };
  }

  /**
   * MAIN ORCHESTRATION: Search tracking ID and reprint shipping label & invoice.
   */
  async function processTrackingIdFlow(trackingId, sendResponse, stepDelay = 2000) {
    try {
      // In-place search fast path: if input is already visible and interactive, skip initial delay
      const existingInput = document.querySelector('input[placeholder="Search by Tracking Id"], input[placeholder*="Tracking Id" i]');
      if (!existingInput || existingInput.offsetParent === null) {
        const initialSettle = (stepDelay && stepDelay >= 1000) ? Math.min(Math.round(stepDelay / 4), 800) : 250;
        await sleep(initialSettle);
      }

      // STEP 0: Tap on "In Transit" status summary tab
      await clickInTransitTab();

      // STEP 1: Select "Tracking Id" from combobox and get the search input
      let searchInput = null;
      try {
        searchInput = await selectTrackingIdCombobox();
      } catch (err) {
        sendResponse({ success: false, error: `Combobox selection failed: ${err.message}` });
        return;
      }

      if (!searchInput) {
        sendResponse({ success: false, error: 'Could not activate Tracking Id search input' });
        return;
      }

      // STEP 2: Write tracking ID and click Search
      await enterTrackingIdAndSearch(searchInput, trackingId);

      // STEP 3: Wait for search result specifically matching this trackingId / REPRINT button
      let searchResult = await waitForReprintOrError(trackingId, 12000);

      // FALLBACK: If not found under In Transit, try searching in Open Orders / All Orders
      // (Some orders may not be marked as In Transit yet)
      if (searchResult.status === 'error') {
        const fallbackTab = findStatusSummaryTab('open orders') || findStatusSummaryTab('orders');
        if (fallbackTab) {
          clickButtonFull(fallbackTab);
          await sleep(600);

          searchInput = await selectTrackingIdCombobox();
          if (searchInput) {
            await enterTrackingIdAndSearch(searchInput, trackingId);
            searchResult = await waitForReprintOrError(trackingId, 10000);
          }
        }
      }

      if (searchResult.status === 'error') {
        sendResponse({ success: false, error: searchResult.reason || 'Search returned no results or error' });
        return;
      }

      // STEP 4: Click REPRINT SHIPPING LABEL & INVOICE and wait for QZ banner
      const reprintBtn = searchResult.button;
      const reprintResult = await clickReprintAndWaitForQZ(reprintBtn, 15000);

      if (reprintResult.success) {
        sendResponse({ success: true, message: reprintResult.message });
      } else {
        sendResponse({ success: false, error: reprintResult.error });
      }
    } catch (err) {
      sendResponse({ success: false, error: `Unexpected error: ${err.message}` });
    }
  }

  /**
   * Listen for messages from background service worker.
   */
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'PROCESS_TRACKING_ID_SEARCH' || message.action === 'PROCESS_TRACKING_ID_SEARCH') {
      processTrackingIdFlow(message.trackingId, sendResponse, message.stepDelay);
      return true; // Keep channel open for async response
    }

    // Backward compatibility handler
    if (message.type === 'CLICK_REPRINT_BUTTON') {
      const btn = findReprintButton();
      if (btn) {
        clickReprintAndWaitForQZ(btn, 15000).then(sendResponse);
      } else {
        sendResponse({ success: false, error: 'REPRINT button not found' });
      }
      return true;
    }
  });

  console.log('🖨️ Myntra Packer Pro — Manual Reprint engine loaded (Orders/Search mode)');
})();

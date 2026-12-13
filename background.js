/* ============================================
   MYNTRA PACKER PRO — BACKGROUND SERVICE WORKER
   Orchestrates Manual Order Processing
   via mdirect.myntrainfo.com/Orders/Search
   ============================================ */

let manualProcessingState = {
  isRunning: false,
  trackingIds: [],
  currentIndex: 0,
  processedCount: 0,
  failedIds: [],
  successIds: [],
  tabId: null,
  stepDelay: 2000,
  rawDelay: '2000',
  targetUrl: 'https://mdirect.myntrainfo.com/Orders/Search'
};

/**
 * Reset the manual processing state.
 */
function resetManualState() {
  manualProcessingState = {
    isRunning: false,
    trackingIds: [],
    currentIndex: 0,
    processedCount: 0,
    failedIds: [],
    successIds: [],
    tabId: null,
    stepDelay: 2000,
    rawDelay: '2000',
    targetUrl: 'https://mdirect.myntrainfo.com/Orders/Search'
  };
}

/**
 * Send status update to the popup.
 */
function sendManualStatus(updates) {
  chrome.runtime.sendMessage({
    type: 'MANUAL_STATUS_UPDATE',
    status: {
      isRunning: manualProcessingState.isRunning,
      currentIndex: manualProcessingState.currentIndex,
      totalIds: manualProcessingState.trackingIds.length,
      currentTrackingId: manualProcessingState.trackingIds[manualProcessingState.currentIndex] || '',
      processedCount: manualProcessingState.processedCount,
      failedCount: manualProcessingState.failedIds.length,
      successCount: manualProcessingState.successIds.length,
      failedIds: manualProcessingState.failedIds,
      ...updates
    }
  }).catch(() => {});
}

/**
 * Process the next tracking ID in the queue.
 */
async function processNextTrackingId() {
  if (!manualProcessingState.isRunning) {
    sendManualStatus({ message: '⏹️ Manual processing stopped by user', state: 'stopped' });
    return;
  }

  if (manualProcessingState.currentIndex >= manualProcessingState.trackingIds.length) {
    // All tracking IDs completed!
    manualProcessingState.isRunning = false;
    const failedCount = manualProcessingState.failedIds.length;
    const successCount = manualProcessingState.successIds.length;

    sendManualStatus({
      message: `🎉 Finished! ${successCount} reprinted, ${failedCount} failed.`,
      state: 'done'
    });

    // Save failed IDs to storage so popup can display & download CSV
    chrome.storage.local.set({ manualFailedIds: manualProcessingState.failedIds });
    return;
  }

  const trackingId = manualProcessingState.trackingIds[manualProcessingState.currentIndex];
  const url = manualProcessingState.targetUrl;

  sendManualStatus({
    message: `🔍 [${manualProcessingState.currentIndex + 1}/${manualProcessingState.trackingIds.length}] Searching: ${trackingId}...`,
    state: 'working'
  });

  try {
    // 1. Navigate existing tab to /Orders/Search or reuse if already there
    let needsFullNavigation = true;
    if (manualProcessingState.tabId) {
      try {
        const currentTab = await chrome.tabs.get(manualProcessingState.tabId);
        // If tab is still alive and already on /Orders/Search (and not navigated to packet details)
        if (
          currentTab &&
          currentTab.url &&
          currentTab.url.includes('/Orders/Search') &&
          !currentTab.url.includes('PostPacketDetails')
        ) {
          needsFullNavigation = false;
        } else {
          await chrome.tabs.update(manualProcessingState.tabId, { url: url });
        }
      } catch (e) {
        // Tab was closed by user, recreate it
        const tab = await chrome.tabs.create({ url: url, active: true });
        manualProcessingState.tabId = tab.id;
      }
    } else {
      const tab = await chrome.tabs.create({ url: url, active: true });
      manualProcessingState.tabId = tab.id;
    }

    if (needsFullNavigation) {
      // 2. Wait for the tab to finish loading only when full page was reloaded
      await waitForTabLoad(manualProcessingState.tabId);
      // 3. Wait user-configured stepDelay for React client hydration
      await sleep(manualProcessingState.stepDelay);
    } else {
      // Fast path: In-place search on already hydrated page
      await sleep(150);
    }

    // 4. Send command to content script with retry logic
    let response = null;
    let lastError = null;

    for (let attempt = 0; attempt < 3; attempt++) {
      if (!manualProcessingState.isRunning) break;
      try {
        response = await chrome.tabs.sendMessage(manualProcessingState.tabId, {
          type: 'PROCESS_TRACKING_ID_SEARCH',
          action: 'PROCESS_TRACKING_ID_SEARCH',
          trackingId: trackingId,
          stepDelay: manualProcessingState.stepDelay
        });
        lastError = null;
        break;
      } catch (err) {
        lastError = err;
        await sleep(400);
      }
    }

    if (!manualProcessingState.isRunning) {
      sendManualStatus({ message: '⏹️ Manual processing stopped by user', state: 'stopped' });
      return;
    }

    if (lastError && !response) {
      manualProcessingState.failedIds.push({
        id: trackingId,
        reason: 'Content script not reachable on Orders/Search page'
      });
      sendManualStatus({
        message: `❌ Failed: ${trackingId} — Page did not respond`
      });
    } else if (response && response.success) {
      manualProcessingState.successIds.push(trackingId);
      sendManualStatus({
        message: `✅ Reprinted: ${trackingId} (${manualProcessingState.currentIndex + 1}/${manualProcessingState.trackingIds.length})`
      });
    } else {
      const reason = (response && response.error) || 'Unknown error occurred during search/reprint';
      manualProcessingState.failedIds.push({ id: trackingId, reason: reason });
      sendManualStatus({
        message: `❌ Failed: ${trackingId} — ${reason}`
      });
    }
  } catch (err) {
    manualProcessingState.failedIds.push({ id: trackingId, reason: `Navigation error: ${err.message}` });
    sendManualStatus({
      message: `❌ Failed: ${trackingId} — ${err.message}`
    });
  }

  // Update failure storage incrementally
  if (manualProcessingState.failedIds.length > 0) {
    chrome.storage.local.set({ manualFailedIds: manualProcessingState.failedIds });
  }

  manualProcessingState.processedCount++;
  manualProcessingState.currentIndex++;

  // Short delay between operations (optimized for speed)
  await sleep(250);

  // Process next tracking ID in the queue
  processNextTrackingId();
}

/**
 * Wait for a tab to finish loading (complete state).
 */
function waitForTabLoad(tabId, timeout = 30000) {
  return new Promise((resolve, reject) => {
    const startTime = Date.now();

    function checkTab() {
      chrome.tabs.get(tabId, (tab) => {
        if (chrome.runtime.lastError) {
          reject(new Error('Tab was closed'));
          return;
        }
        if (tab.status === 'complete') {
          resolve();
        } else if (Date.now() - startTime > timeout) {
          resolve(); // Continue anyway after timeout
        } else {
          setTimeout(checkTab, 300);
        }
      });
    }

    const listener = (updatedTabId, changeInfo) => {
      if (updatedTabId === tabId && changeInfo.status === 'complete') {
        chrome.tabs.onUpdated.removeListener(listener);
        resolve();
      }
    };
    chrome.tabs.onUpdated.addListener(listener);

    setTimeout(checkTab, 400);

    setTimeout(() => {
      chrome.tabs.onUpdated.removeListener(listener);
      resolve();
    }, timeout);
  });
}

/**
 * Sleep helper.
 */
function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Listen for messages from popup.
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'START_MANUAL_PROCESSING') {
    if (manualProcessingState.isRunning) {
      sendResponse({ success: false, error: 'Manual processing is already running' });
      return;
    }

    resetManualState();
    chrome.storage.local.remove('manualFailedIds');
    manualProcessingState.isRunning = true;
    manualProcessingState.trackingIds = message.trackingIds || [];
    manualProcessingState.stepDelay = message.stepDelay || 2000;
    manualProcessingState.rawDelay = message.rawDelay || String(message.stepDelay || 2000);

    // Detect if active tab is on a local simulator testbed
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs && tabs[0] && tabs[0].url) {
        const url = tabs[0].url;
        if (url.includes('localhost') || url.includes('127.0.0.1')) {
          manualProcessingState.targetUrl = url.split('?')[0].split('#')[0];
        }
      }

      sendManualStatus({
        message: `🚀 Starting search & reprint of ${manualProcessingState.trackingIds.length} tracking IDs...`,
        state: 'running'
      });

      // Begin queue
      processNextTrackingId();
    });

    sendResponse({ success: true });
    return;
  }

  if (message.type === 'STOP_MANUAL_PROCESSING') {
    manualProcessingState.isRunning = false;
    sendManualStatus({
      message: '⏹️ Manual processing stopped by user',
      state: 'stopped'
    });

    if (manualProcessingState.failedIds.length > 0) {
      chrome.storage.local.set({ manualFailedIds: manualProcessingState.failedIds });
    }

    sendResponse({ success: true });
    return;
  }

  if (message.type === 'GET_MANUAL_STATUS') {
    sendResponse({
      status: {
        isRunning: manualProcessingState.isRunning,
        currentIndex: manualProcessingState.currentIndex,
        totalIds: manualProcessingState.trackingIds.length,
        currentTrackingId: manualProcessingState.trackingIds[manualProcessingState.currentIndex] || '',
        processedCount: manualProcessingState.processedCount,
        failedCount: manualProcessingState.failedIds.length,
        successCount: manualProcessingState.successIds.length,
        failedIds: manualProcessingState.failedIds,
        stepDelay: manualProcessingState.stepDelay,
        rawDelay: manualProcessingState.rawDelay
      }
    });
    return;
  }

  if (message.type === 'CLEAR_MANUAL_FAILED') {
    manualProcessingState.failedIds = [];
    chrome.storage.local.remove('manualFailedIds');
    sendResponse({ success: true });
    return;
  }

  return true;
});

console.log('🚀 Myntra Packer Pro — Background service worker active (Orders/Search mode)');

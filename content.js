/* ============================================
   MYNTRA PACKER PRO — CONTENT SCRIPT
   Core automation engine
   With resume-from-failure & overlay support
   ============================================ */

let isRunning = false;
let shouldStop = false;
let currentStatus = {
  state: 'idle',        // idle | running | paused | error | done
  currentSKU: '',
  skuIndex: 0,
  totalSKUs: 0,
  cycleNumber: 0,
  cyclesPerSKU: 10,
  message: 'Ready'
};

/**
 * Send status update to the popup.
 */
function sendStatus(updates) {
  Object.assign(currentStatus, updates);
  chrome.runtime.sendMessage({
    type: 'STATUS_UPDATE',
    status: { ...currentStatus }
  }).catch(() => {});

  // Also update the on-page overlay
  try {
    const overlayState = mapStateToOverlay(currentStatus.state, currentStatus.message);
    PackerOverlay.update(overlayState.state, overlayState.message);
  } catch (e) {
    console.warn('Packer Pro: overlay update error', e);
  }
}

/**
 * Map internal states to overlay states.
 */
function mapStateToOverlay(state, message) {
  if (state === 'error') return { state: 'error', message };
  if (state === 'done')  return { state: 'done', message };
  if (state === 'running') {
    // Detect success sub-messages within running state
    if (message && message.includes('✅')) return { state: 'success', message };
    return { state: 'working', message };
  }
  return { state: 'idle', message };
}

/**
 * Save automation progress to chrome.storage.local for resume capability.
 */
function saveProgress(config, skuIdx, cycleNum, errorMsg = null) {
  const progressData = {
    picklistId: config.picklistId,
    skus: config.skus,
    coverId: config.coverId,
    cyclesPerSKU: config.cyclesPerSKU,
    stepDelay: config.stepDelay,
    overlayTheme: config.overlayTheme || 'buddy',
    lastSkuIndex: skuIdx,
    lastCycleNumber: cycleNum,
    errorMessage: errorMsg,
    timestamp: Date.now()
  };
  chrome.storage.local.set({ automationProgress: progressData });
}

/**
 * Clear saved progress (on successful completion or manual clear).
 */
function clearProgress() {
  chrome.storage.local.remove('automationProgress');
}

/**
 * Check for errors and stop if found.
 * Returns true if an error was detected.
 */
async function checkForError(stepName) {
  await sleep(300);
  const error = detectError();
  if (error) {
    shouldStop = true;
    sendStatus({
      state: 'error',
      message: `❌ Error at "${stepName}": ${error}`
    });
    return true;
  }
  return false;
}

/**
 * Check if the "Order is packed / No Open Orders" banner appeared.
 * Returns the banner text if found, null otherwise.
 */
function detectSkipBanner() {
  const selectors = ['.u-banner-title', '.u-banner-error', '.u-banner', '.u-toast', '.u-alert', '.u-toast-error'];
  for (const selector of selectors) {
    const elements = document.querySelectorAll(selector);
    for (const el of elements) {
      const text = el.textContent.trim();
      const lowerText = text.toLowerCase();
      if (
        lowerText.includes('order is packed') ||
        lowerText.includes('no open orders found') ||
        lowerText.includes('invalid input provided sku barcode') ||
        lowerText.includes('invalid input provided sku')
      ) {
        return text;
      }
    }
  }
  return null;
}

/**
 * Check if the "Invalid picklist status: CLOSED" banner appeared.
 * Returns the banner text if found, null otherwise.
 */
function detectClosedPicklistBanner() {
  const selectors = ['.u-banner-title', '.u-banner-error', '.u-banner', '.u-toast', '.u-alert', '.u-toast-error'];
  for (const selector of selectors) {
    const elements = document.querySelectorAll(selector);
    for (const el of elements) {
      const text = el.textContent.trim();
      const lowerText = text.toLowerCase();
      if (
        lowerText.includes('invalid picklist status: closed') ||
        lowerText.includes('picklist status: closed')
      ) {
        return text;
      }
    }
  }
  return null;
}

/**
 * Wait for the page to respond after entering a SKU.
 * Polls the DOM until either:
 * 1. The "Order is packed" skip banner appears -> returns 'skip'
 * 2. The PASS button appears -> returns 'pass'
 * 3. Any other error appears -> returns 'error'
 */
async function waitForSkuResponse(timeout = 3000) {
  const startTime = Date.now();
  while (Date.now() - startTime < timeout) {
    // 1. Check for skip banner
    const skipBanner = detectSkipBanner();
    if (skipBanner) {
      return { status: 'skip', message: skipBanner };
    }

    // 2. Check for general error
    const error = detectError();
    if (error) {
      return { status: 'error', message: error };
    }

    // 3. Check for PASS button
    const passBtn = findButtonByText('PASS');
    if (passBtn && passBtn.offsetParent !== null) {
      return { status: 'pass' };
    }

    await sleep(100);
  }
  return { status: 'timeout' };
}

/**
 * STEP 1: Enter the Picklist ID
 */
async function enterPicklistId(picklistId, stepDelay) {
  sendStatus({ message: '📋 Entering Picklist ID...' });

  const picklistInput = document.querySelector(
    'input[placeholder="Scan/Type Picklist ID"]'
  );

  if (!picklistInput) {
    sendStatus({ state: 'error', message: '❌ Picklist ID input not found on page!' });
    return false;
  }

  focusInput(picklistInput);
  await sleep(200);
  setReactInputValue(picklistInput, picklistId);
  await sleep(300);
  pressEnter(picklistInput);
  await sleep(stepDelay);

  // Check if picklist is already CLOSED (labels processed)
  await sleep(300);
  const closedBanner = detectClosedPicklistBanner();
  if (closedBanner) {
    shouldStop = true;
    sendStatus({
      state: 'done',
      message: `✅ Picklist is completely processed`
    });
    return false;
  }

  // Check for general errors
  const error = detectError();
  if (error) {
    shouldStop = true;
    sendStatus({
      state: 'error',
      message: `❌ Error at "Picklist ID Entry": ${error}`
    });
    return false;
  }

  sendStatus({ message: '✅ Picklist ID entered successfully' });
  return true;
}

/**
 * STEP 2: Enter SKU into the SKU field
 */
async function enterSKU(sku, stepDelay) {
  sendStatus({ message: `📦 Entering SKU: ${sku}` });

  const skuInput = document.querySelector(
    'input[placeholder="Scan Myntra/Seller SKU"]'
  );

  if (!skuInput) {
    sendStatus({ state: 'error', message: '❌ SKU input field not found!' });
    return false;
  }

  focusInput(skuInput);
  await sleep(200);
  setReactInputValue(skuInput, sku);
  await sleep(300);
  pressEnter(skuInput);

  // Poll for response (up to stepDelay + 2500ms for safety)
  const response = await waitForSkuResponse(stepDelay + 2500);

  if (response.status === 'skip') {
    sendStatus({
      message: `⏭️ SKU ${sku} — Order already packed, skipping to next SKU...`
    });
    return 'skip';
  }

  if (response.status === 'error') {
    sendStatus({ state: 'error', message: `❌ SKU Entry: ${response.message}` });
    return false;
  }

  if (response.status === 'timeout') {
    // Check if PASS is actually there before giving up
    const passBtn = findButtonByText('PASS');
    if (!passBtn) {
      sendStatus({ state: 'error', message: '❌ Timeout waiting for page response after SKU entry.' });
      return false;
    }
  }

  sendStatus({ message: `✅ SKU entered: ${sku}` });
  return true;
}

/**
 * Wait for a button with specific text to appear in the DOM and become visible.
 */
function waitForButtonByText(text, timeout = 5000) {
  return new Promise((resolve) => {
    const existing = findButtonByText(text);
    if (existing && existing.offsetParent !== null) {
      resolve(existing);
      return;
    }

    const startTime = Date.now();
    const timer = setInterval(() => {
      const btn = findButtonByText(text);
      if (btn && btn.offsetParent !== null) {
        clearInterval(timer);
        resolve(btn);
      } else if (Date.now() - startTime >= timeout) {
        clearInterval(timer);
        resolve(null);
      }
    }, 100);
  });
}

/**
 * STEP 3: Click the PASS button
 */
async function clickPassButton(stepDelay) {
  sendStatus({ message: '🔍 Waiting for PASS button...' });

  const passBtn = await waitForButtonByText('PASS', 5000);

  if (!passBtn) {
    // If PASS button is not found, check if it's because the order is already packed
    const skipBanner = detectSkipBanner();
    if (skipBanner) {
      sendStatus({
        message: '⏭️ Order already packed, skipping to next SKU...'
      });
      return 'skip';
    }

    sendStatus({ state: 'error', message: '❌ PASS button not found!' });
    return false;
  }

  clickButton(passBtn);
  await sleep(stepDelay);

  if (await checkForError('PASS Button')) return false;

  sendStatus({ message: '✅ PASS clicked' });
  return true;
}

/**
 * STEP 3.5: Click the PACK button
 */
async function clickPackButton(stepDelay) {
  sendStatus({ message: '🔍 Waiting for PACK button...' });

  const packBtn = await waitForButtonByText('PACK', 5000);

  if (!packBtn) {
    sendStatus({ state: 'error', message: '❌ PACK button not found!' });
    return false;
  }

  clickButton(packBtn);
  await sleep(stepDelay);

  if (await checkForError('PACK Button')) return false;

  sendStatus({ message: '✅ PACK clicked' });
  return true;
}

/**
 * STEP 4: Click on the Pack / Scan Here field
 */
async function clickPackField(stepDelay) {
  sendStatus({ message: '🔍 Waiting for Pack/Scan field...' });

  // Use waitForElement in case it takes a moment to render after clicking PACK
  const scanInput = await waitForElement('input[placeholder="Scan Here"]', 5000);

  if (!scanInput) {
    sendStatus({ state: 'error', message: '❌ Scan Here input not found!' });
    return false;
  }

  focusInput(scanInput);
  await sleep(stepDelay);

  sendStatus({ message: '✅ Pack/Scan field focused' });
  return true;
}

/**
 * STEP 5: Enter Cover ID and press Enter
 */
async function enterCoverId(coverId, stepDelay) {
  sendStatus({ message: `📋 Entering Cover ID: ${coverId}` });

  const scanInput = document.querySelector(
    'input[placeholder="Scan Here"]'
  );

  if (!scanInput) {
    sendStatus({ state: 'error', message: '❌ Scan Here input not found for Cover ID!' });
    return false;
  }

  focusInput(scanInput);
  await sleep(200);
  setReactInputValue(scanInput, coverId);
  await sleep(300);
  pressEnter(scanInput);
  await sleep(stepDelay);

  if (await checkForError('Cover ID Entry')) return false;

  sendStatus({ message: '✅ Cover ID entered' });
  return true;
}

/**
 * STEP 6: Click the Scan Next button
 */
async function clickScanNext(stepDelay) {
  sendStatus({ message: '🔍 Waiting for Scan Next...' });

  const scanNextBtn = await waitForButtonByText('Scan Next', 5000);

  if (!scanNextBtn) {
    sendStatus({ state: 'error', message: '❌ Scan Next button not found!' });
    return false;
  }

  clickButton(scanNextBtn);
  await sleep(stepDelay);

  if (await checkForError('Scan Next')) return false;

  sendStatus({ message: '✅ Scan Next clicked' });
  return true;
}

/**
 * MAIN AUTOMATION LOOP
 * Follows the exact user-specified sequence:
 * 1. Enter Picklist ID → Enter
 * 2. For each SKU (repeated `cyclesPerSKU` times):
 *    a. Paste SKU → Enter
 *    b. Click PASS
 *    c. Click Pack/Scan field
 *    d. Enter Cover ID → Enter
 *    e. Click Scan Next
 * 3. Move to next SKU after all cycles done
 * 4. Stop on any error (saves progress for resume)
 *
 * Supports resuming from a specific SKU index and cycle number.
 */
async function runAutomation(config) {
  const {
    picklistId,
    skus,
    coverId = 'COVER-DEMO-01',
    cyclesPerSKU = 10,
    stepDelay = 800,
    overlayTheme = 'buddy',
    resumeFrom = null
  } = config;

  isRunning = true;
  shouldStop = false;

  // Create the on-page overlay
  try {
    console.log('Packer Pro: Creating overlay with theme:', overlayTheme);
    PackerOverlay.create(overlayTheme);
    console.log('Packer Pro: Overlay created successfully');
  } catch (e) {
    console.error('Packer Pro: Failed to create overlay:', e);
  }

  const startSkuIdx = resumeFrom ? resumeFrom.skuIndex : 0;
  const startCycle = resumeFrom ? resumeFrom.cycleNumber : 0;
  const isResuming = !!resumeFrom;

  sendStatus({
    state: 'running',
    totalSKUs: skus.length,
    cyclesPerSKU: cyclesPerSKU,
    message: isResuming
      ? `🔄 Resuming from SKU ${startSkuIdx + 1}/${skus.length}, Cycle ${startCycle + 1}/${cyclesPerSKU}...`
      : '🚀 Starting automation...'
  });

  // STEP 1: Enter Picklist ID (always needed, even on resume)
  const picklistOk = await enterPicklistId(picklistId, stepDelay);
  if (!picklistOk || shouldStop) {
    if (currentStatus.state === 'error') {
      saveProgress(config, startSkuIdx, startCycle, currentStatus.message);
    }
    isRunning = false;
    // Remove overlay after a delay if done, keep if error
    if (currentStatus.state !== 'error') {
      setTimeout(() => PackerOverlay.remove(), 3000);
    }
    return;
  }

  // Wait for page to load after picklist
  await sleep(stepDelay * 2);

  // Process each SKU (starting from resume point if applicable)
  for (let skuIdx = startSkuIdx; skuIdx < skus.length; skuIdx++) {
    if (shouldStop) break;

    const sku = skus[skuIdx];

    sendStatus({
      skuIndex: skuIdx + 1,
      currentSKU: sku,
      message: `📦 Processing SKU ${skuIdx + 1}/${skus.length}: ${sku}`
    });

    // Determine cycle start (only use resume cycle for the first SKU on resume)
    const cycleStart = (isResuming && skuIdx === startSkuIdx) ? startCycle : 0;

    // Repeat the cycle for this SKU
    for (let cycle = cycleStart; cycle < cyclesPerSKU; cycle++) {
      if (shouldStop) break;

      sendStatus({
        cycleNumber: cycle + 1,
        message: `🔄 SKU ${skuIdx + 1}/${skus.length} — Cycle ${cycle + 1}/${cyclesPerSKU}`
      });

      // STEP 2: Enter SKU
      const skuResult = await enterSKU(sku, stepDelay);
      if (skuResult === 'skip') break; // Skip to next SKU
      if (!skuResult) {
        saveProgress(config, skuIdx, cycle, currentStatus.message);
        isRunning = false;
        return;
      }
      if (shouldStop) break;

      // STEP 3: Click PASS
      const passResult = await clickPassButton(stepDelay);
      if (passResult === 'skip') break; // Skip to next SKU
      if (!passResult) {
        saveProgress(config, skuIdx, cycle, currentStatus.message);
        isRunning = false;
        return;
      }
      if (shouldStop) break;

      // STEP 3.5: Click PACK
      if (!(await clickPackButton(stepDelay))) {
        saveProgress(config, skuIdx, cycle, currentStatus.message);
        isRunning = false;
        return;
      }
      if (shouldStop) break;

      // STEP 4: Click Pack/Scan field
      if (!(await clickPackField(stepDelay))) {
        saveProgress(config, skuIdx, cycle, currentStatus.message);
        isRunning = false;
        return;
      }
      if (shouldStop) break;

      // STEP 5: Enter Cover ID
      if (!(await enterCoverId(coverId, stepDelay))) {
        saveProgress(config, skuIdx, cycle, currentStatus.message);
        isRunning = false;
        return;
      }
      if (shouldStop) break;

      // STEP 6: Click Scan Next
      if (!(await clickScanNext(stepDelay))) {
        saveProgress(config, skuIdx, cycle, currentStatus.message);
        isRunning = false;
        return;
      }
      if (shouldStop) break;

      // Save progress after each successful cycle
      saveProgress(config, skuIdx, cycle + 1, null);

      // Small delay before next cycle
      await sleep(stepDelay);
    }

    if (!shouldStop) {
      sendStatus({
        message: `✅ SKU ${skuIdx + 1}/${skus.length} complete (${cyclesPerSKU} cycles done)`
      });
    }
  }

  if (!shouldStop) {
    // All done! Clear saved progress.
    clearProgress();
    sendStatus({
      state: 'done',
      message: `🎉 All done! Processed ${skus.length} SKUs × ${cyclesPerSKU} cycles each.`
    });

    // Auto-dismiss overlay after 3 seconds
    setTimeout(() => PackerOverlay.remove(), 3000);
  }

  isRunning = false;
}

/**
 * Listen for messages from the popup.
 */
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'START_AUTOMATION') {
    if (isRunning) {
      sendResponse({ success: false, error: 'Automation is already running' });
      return;
    }
    runAutomation(message.config);
    sendResponse({ success: true });
  }

  if (message.type === 'STOP_AUTOMATION') {
    shouldStop = true;
    isRunning = false;
    // Save progress on manual stop too
    if (currentStatus.skuIndex > 0) {
      const partialConfig = {
        picklistId: '',
        skus: [],
        coverId: '',
        cyclesPerSKU: currentStatus.cyclesPerSKU,
        stepDelay: 800
      };
      // We'll let the popup handle resume data; just update status
    }
    sendStatus({
      state: 'idle',
      message: '⏹️ Automation stopped by user'
    });
    PackerOverlay.remove();
    sendResponse({ success: true });
  }

  if (message.type === 'GET_STATUS') {
    sendResponse({ status: { ...currentStatus } });
  }

  if (message.type === 'CLEAR_PROGRESS') {
    clearProgress();
    sendResponse({ success: true });
  }

  return true; // Keep channel open for async responses
});

// Signal that content script is loaded
console.log('🚀 Myntra Packer Pro — Content script loaded (with resume & overlay support)');

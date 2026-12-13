/* ============================================
   MYNTRA PACKER PRO — POPUP LOGIC
   With resume-from-failure & theme selection
   + Manual Order Processing (Reprint)
   ============================================ */

document.addEventListener('DOMContentLoaded', () => {
  // ============================================
  // DOM Elements — Auto Packer (Original)
  // ============================================
  const picklistIdInput = document.getElementById('picklistId');
  const csvUploadBtn = document.getElementById('csvUploadBtn');
  const csvUploadInput = document.getElementById('csvUpload');
  const fileNameSpan = document.getElementById('fileName');
  const skuCountSpan = document.getElementById('skuCount');
  const coverIdInput = document.getElementById('coverId');
  const cyclesInput = document.getElementById('cyclesPerSKU');
  const delayInput = document.getElementById('stepDelay');
  const startBtn = document.getElementById('startBtn');
  const stopBtn = document.getElementById('stopBtn');
  const statusBadge = document.getElementById('statusBadge');
  const statSKU = document.getElementById('statSKU');
  const statProgress = document.getElementById('statProgress');
  const statCycle = document.getElementById('statCycle');
  const progressBar = document.getElementById('progressBar');
  const statusMessage = document.getElementById('statusMessage');
  
  // Help Drawer Elements
  const openHelpBtn = document.getElementById('openHelpBtn');
  const closeHelpBtn = document.getElementById('closeHelpBtn');
  const helpDrawer = document.getElementById('helpDrawer');

  // Resume Elements
  const resumeBanner = document.getElementById('resumeBanner');
  const resumeDetail = document.getElementById('resumeDetail');
  const resumeError = document.getElementById('resumeError');
  const resumeContinueBtn = document.getElementById('resumeContinueBtn');
  const resumeFreshBtn = document.getElementById('resumeFreshBtn');

  // Theme Elements
  const themeOptions = document.querySelectorAll('.theme-option');

  let skuList = [];
  let savedProgress = null;
  let selectedTheme = 'buddy';

  // ============================================
  // DOM Elements — Manual Reprint (New)
  // ============================================
  const tabPacker = document.getElementById('tabPacker');
  const tabManual = document.getElementById('tabManual');
  const modePacker = document.getElementById('modePacker');
  const modeManual = document.getElementById('modeManual');
  const trackingCsvUploadBtn = document.getElementById('trackingCsvUploadBtn');
  const trackingCsvUploadInput = document.getElementById('trackingCsvUpload');
  const trackingFileNameSpan = document.getElementById('trackingFileName');
  const trackingIdCountSpan = document.getElementById('trackingIdCount');
  const manualDelayInput = document.getElementById('manualDelay');
  const manualStartBtn = document.getElementById('manualStartBtn');
  const manualStopBtn = document.getElementById('manualStopBtn');
  const manualStatId = document.getElementById('manualStatId');
  const manualStatProgress = document.getElementById('manualStatProgress');
  const manualStatFailed = document.getElementById('manualStatFailed');
  const manualProgressBar = document.getElementById('manualProgressBar');
  const manualStatusMessage = document.getElementById('manualStatusMessage');
  const failedIdsSection = document.getElementById('failedIdsSection');
  const failedIdsList = document.getElementById('failedIdsList');
  const downloadFailedBtn = document.getElementById('downloadFailedBtn');

  let trackingIdList = [];

  // ============================================
  // Mode Tab Switching
  // ============================================
  tabPacker.addEventListener('click', () => {
    tabPacker.classList.add('active');
    tabManual.classList.remove('active');
    modePacker.classList.add('active');
    modeManual.classList.remove('active');
  });

  tabManual.addEventListener('click', () => {
    tabManual.classList.add('active');
    tabPacker.classList.remove('active');
    modeManual.classList.add('active');
    modePacker.classList.remove('active');
    // Check for any previously failed IDs
    checkForFailedIds();
  });

  // ============================================
  // Help Drawer Actions (Original)
  // ============================================
  openHelpBtn.addEventListener('click', () => {
    helpDrawer.classList.add('open');
  });

  closeHelpBtn.addEventListener('click', () => {
    helpDrawer.classList.remove('open');
  });

  // ============================================
  // Theme Selector (Original)
  // ============================================
  themeOptions.forEach(option => {
    option.addEventListener('click', () => {
      // Deselect all
      themeOptions.forEach(opt => opt.classList.remove('selected'));
      // Select clicked
      option.classList.add('selected');
      // Check the hidden radio
      const radio = option.querySelector('input[type="radio"]');
      if (radio) radio.checked = true;
      selectedTheme = option.dataset.theme;
      // Save preference
      chrome.storage.local.set({ overlayTheme: selectedTheme });
    });
  });

  // ============================================
  // CSV Upload — Auto Packer (Original)
  // ============================================
  csvUploadBtn.addEventListener('click', () => {
    csvUploadInput.click();
  });

  csvUploadInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    fileNameSpan.textContent = file.name;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target.result;
      skuList = parseCSVPopup(text);
      skuCountSpan.textContent = `✅ ${skuList.length} SKUs loaded`;
      updateStartButton();

      // NEW FILE GIVEN: Clear previous errors, progress, and resume banner
      chrome.storage.local.remove('automationProgress');
      savedProgress = null;
      resumeBanner.style.display = 'none';
      statusMessage.textContent = 'Ready to start';
      statusMessage.className = 'status-message';
      progressBar.style.width = '0%';
      statSKU.textContent = '—';
      statProgress.textContent = `0 / ${skuList.length}`;
      statCycle.textContent = `0 / ${cyclesInput.value || 10}`;
      statusBadge.textContent = 'IDLE';
      statusBadge.className = 'status-badge';

      // Persist the SKU list and file name so user doesn't have to re-upload
      chrome.storage.local.set({
        savedSkuList: skuList,
        savedSkuFileName: file.name
      });
    };
    reader.readAsText(file);
  });

  /**
   * Simple CSV parser for popup (single column, skip header)
   */
  function parseCSVPopup(csvText) {
    const lines = csvText.split(/\r?\n/);
    const skus = [];
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i].trim();
      if (i === 0 && line.toUpperCase() === 'SKU') continue;
      if (line.length > 0) {
        skus.push(line);
      }
    }
    return skus;
  }

  // ============================================
  // Validation — Auto Packer (Original)
  // ============================================
  function updateStartButton() {
    const hasPicklist = picklistIdInput.value.trim().length > 0;
    const hasSKUs = skuList.length > 0;
    startBtn.disabled = !(hasPicklist && hasSKUs);
  }

  picklistIdInput.addEventListener('input', () => {
    updateStartButton();
    // Persist picklist ID so it's remembered across sessions
    chrome.storage.local.set({ picklistId: picklistIdInput.value.trim() });
  });

  // ============================================
  // Resume Logic — Auto Packer (Original)
  // ============================================
  function checkForSavedProgress() {
    chrome.storage.local.get('automationProgress', (data) => {
      if (data.automationProgress) {
        savedProgress = data.automationProgress;
        showResumeBanner(savedProgress);
      } else {
        savedProgress = null;
        resumeBanner.style.display = 'none';
      }
    });
  }

  function showResumeBanner(progress) {
    const skuIdx = progress.lastSkuIndex + 1;
    const totalSkus = progress.skus.length;
    const cycleNum = progress.lastCycleNumber;
    const totalCycles = progress.cyclesPerSKU;

    resumeDetail.textContent = `Stopped at SKU ${skuIdx}/${totalSkus}, Cycle ${cycleNum}/${totalCycles}`;

    if (progress.errorMessage) {
      resumeError.textContent = progress.errorMessage;
      resumeError.style.display = 'block';
    } else {
      resumeError.style.display = 'none';
    }

    // Pre-fill the fields from saved progress
    picklistIdInput.value = progress.picklistId || '';
    coverIdInput.value = progress.coverId || 'COVER-DEMO-01';
    cyclesInput.value = progress.cyclesPerSKU || 10;
    delayInput.value = progress.stepDelay || 800;

    // Restore SKU list from saved progress
    skuList = progress.skus || [];
    if (skuList.length > 0) {
      fileNameSpan.textContent = 'Restored from previous run';
      skuCountSpan.textContent = `✅ ${skuList.length} SKUs loaded`;
    }

    // Restore theme
    if (progress.overlayTheme) {
      selectTheme(progress.overlayTheme);
    }

    resumeBanner.style.display = 'flex';
    updateStartButton();
  }

  function selectTheme(theme) {
    // Legacy migration
    if (theme === 'jarvis') theme = 'radar';
    // Validate theme exists in UI
    const validThemes = [...themeOptions].map(o => o.dataset.theme);
    if (!validThemes.includes(theme)) theme = 'buddy';

    selectedTheme = theme;
    themeOptions.forEach(opt => {
      if (opt.dataset.theme === theme) {
        opt.classList.add('selected');
        const radio = opt.querySelector('input[type="radio"]');
        if (radio) radio.checked = true;
      } else {
        opt.classList.remove('selected');
      }
    });
  }

  // Continue from where left off (Original)
  resumeContinueBtn.addEventListener('click', async () => {
    if (!savedProgress) return;

    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const isAllowedUrl = tab && (tab.url.includes('mdirect.myntrainfo.com') || tab.url.includes('localhost') || tab.url.includes('127.0.0.1'));
    if (!isAllowedUrl) {
      statusMessage.textContent = '❌ Please navigate to Myntra mDirect or local simulator first!';
      statusMessage.className = 'status-message error';
      return;
    }

    try {
      chrome.tabs.sendMessage(tab.id, {
        type: 'START_AUTOMATION',
        config: {
          picklistId: savedProgress.picklistId,
          skus: savedProgress.skus,
          coverId: savedProgress.coverId,
          cyclesPerSKU: savedProgress.cyclesPerSKU,
          stepDelay: savedProgress.stepDelay,
          overlayTheme: savedProgress.overlayTheme || selectedTheme,
          resumeFrom: {
            skuIndex: savedProgress.lastSkuIndex,
            cycleNumber: savedProgress.lastCycleNumber
          }
        }
      }, (response) => {
        if (chrome.runtime.lastError) {
          statusMessage.textContent = '❌ Content script not loaded. Refresh the Myntra page and try again.';
          statusMessage.className = 'status-message error';
          return;
        }
        if (response && response.success) {
          setRunningState(true);
          resumeBanner.style.display = 'none';
          savedProgress = null;
        }
      });
    } catch (err) {
      statusMessage.textContent = '❌ Failed to connect to page. Refresh and try again.';
      statusMessage.className = 'status-message error';
    }
  });

  // Start fresh — clear saved progress (Original)
  resumeFreshBtn.addEventListener('click', () => {
    chrome.storage.local.remove('automationProgress');
    savedProgress = null;
    resumeBanner.style.display = 'none';
    statusMessage.textContent = 'Ready to start';
    statusMessage.className = 'status-message';
  });

  // ============================================
  // START Automation — Auto Packer (Original)
  // ============================================
  startBtn.addEventListener('click', async () => {
    const picklistId = picklistIdInput.value.trim();
    const coverId = coverIdInput.value.trim() || 'COVER-DEMO-01';
    const cyclesPerSKU = parseInt(cyclesInput.value) || 10;
    const stepDelay = parseInt(delayInput.value) || 800;

    if (!picklistId || skuList.length === 0) return;

    // Get the active tab (must be on Myntra or local test server)
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const isAllowedUrl = tab && (tab.url.includes('mdirect.myntrainfo.com') || tab.url.includes('localhost') || tab.url.includes('127.0.0.1'));
    if (!isAllowedUrl) {
      statusMessage.textContent = '❌ Please navigate to Myntra mDirect or local simulator first!';
      statusMessage.className = 'status-message error';
      return;
    }

    // Reset any previous errors immediately upon starting a new run
    statusMessage.textContent = '🚀 Starting automation...';
    statusMessage.className = 'status-message';
    progressBar.style.width = '0%';
    resumeBanner.style.display = 'none';

    // Send start command to content script
    try {
      chrome.tabs.sendMessage(tab.id, {
        type: 'START_AUTOMATION',
        config: {
          picklistId,
          skus: skuList,
          coverId,
          cyclesPerSKU,
          stepDelay,
          overlayTheme: selectedTheme
        }
      }, (response) => {
        if (chrome.runtime.lastError) {
          statusMessage.textContent = '❌ Content script not loaded. Refresh the Myntra page and try again.';
          statusMessage.className = 'status-message error';
          return;
        }
        if (response && response.success) {
          setRunningState(true);
          // Hide resume banner if it was showing
          resumeBanner.style.display = 'none';
          savedProgress = null;
        }
      });
    } catch (err) {
      statusMessage.textContent = '❌ Failed to connect to page. Refresh and try again.';
      statusMessage.className = 'status-message error';
    }
  });

  // ============================================
  // STOP Automation — Auto Packer (Original)
  // ============================================
  stopBtn.addEventListener('click', async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (tab) {
      chrome.tabs.sendMessage(tab.id, { type: 'STOP_AUTOMATION' });
    }
    setRunningState(false);
    statusBadge.textContent = 'STOPPED';
    statusBadge.className = 'status-badge';
    // Check for saved progress after stopping
    setTimeout(checkForSavedProgress, 500);
  });

  // ============================================
  // UI State — Auto Packer (Original)
  // ============================================
  function setRunningState(running) {
    startBtn.disabled = running;
    stopBtn.disabled = !running;
    picklistIdInput.disabled = running;
    csvUploadBtn.disabled = running;
    coverIdInput.disabled = running;
    cyclesInput.disabled = running;
    delayInput.disabled = running;
    // Disable theme selector during run
    themeOptions.forEach(opt => {
      opt.style.pointerEvents = running ? 'none' : 'auto';
      opt.style.opacity = running ? '0.5' : '1';
    });
  }

  // ============================================
  // Listen for status updates — Auto Packer (Original)
  // ============================================
  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === 'STATUS_UPDATE') {
      const s = message.status;

      // Update badge
      statusBadge.textContent = s.state.toUpperCase();
      statusBadge.className = 'status-badge ' + s.state;

      // Update stats
      statSKU.textContent = s.currentSKU || '—';
      statSKU.title = s.currentSKU || '';
      statProgress.textContent = `${s.skuIndex || 0} / ${s.totalSKUs || 0}`;
      statCycle.textContent = `${s.cycleNumber || 0} / ${s.cyclesPerSKU || 10}`;

      // Update progress bar
      if (s.totalSKUs > 0) {
        const totalCycles = s.totalSKUs * s.cyclesPerSKU;
        const completedCycles = ((s.skuIndex - 1) * s.cyclesPerSKU) + s.cycleNumber;
        const pct = Math.min((completedCycles / totalCycles) * 100, 100);
        progressBar.style.width = pct + '%';
      }

      // Update message
      statusMessage.textContent = s.message || '';
      statusMessage.className = 'status-message';
      if (s.state === 'error') {
        statusMessage.className = 'status-message error';
      } else if (s.state === 'done') {
        statusMessage.className = 'status-message success';
      }

      // Update UI state
      if (s.state === 'error' || s.state === 'done' || s.state === 'idle') {
        setRunningState(false);
        // Check for saved progress on error (so resume banner can show)
        if (s.state === 'error') {
          setTimeout(checkForSavedProgress, 500);
        }
      }
    }

    // ============================================
    // Listen for Manual Reprint status updates
    // ============================================
    if (message.type === 'MANUAL_STATUS_UPDATE') {
      const s = message.status;

      // Update manual stats
      manualStatId.textContent = s.currentTrackingId || '—';
      manualStatId.title = s.currentTrackingId || '';
      manualStatProgress.textContent = `${s.processedCount || 0} / ${s.totalIds || 0}`;
      manualStatFailed.textContent = s.failedCount || 0;

      // Color the failed count red if > 0
      if (s.failedCount > 0) {
        manualStatFailed.style.color = 'var(--danger)';
      } else {
        manualStatFailed.style.color = '';
      }

      // Update progress bar
      if (s.totalIds > 0) {
        const pct = Math.min(((s.processedCount || 0) / s.totalIds) * 100, 100);
        manualProgressBar.style.width = pct + '%';
      }

      // Update message
      manualStatusMessage.textContent = s.message || '';
      manualStatusMessage.className = 'status-message';

      if (s.state === 'done') {
        manualStatusMessage.className = 'status-message success';
        setManualRunningState(false);
        // Show failed IDs section if any
        if (s.failedIds && s.failedIds.length > 0) {
          showFailedIds(s.failedIds);
        }
        // Update badge
        statusBadge.textContent = 'DONE';
        statusBadge.className = 'status-badge done';
      } else if (s.state === 'stopped') {
        setManualRunningState(false);
        statusBadge.textContent = 'STOPPED';
        statusBadge.className = 'status-badge';
        if (s.failedIds && s.failedIds.length > 0) {
          showFailedIds(s.failedIds);
        }
      } else if (s.state === 'working' || s.state === 'running') {
        statusBadge.textContent = 'RUNNING';
        statusBadge.className = 'status-badge running';
      }
    }
  });

  // ============================================
  // Poll status on open — Auto Packer (Original)
  // ============================================
  (async () => {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const isAllowedUrl = tab && tab.url && (tab.url.includes('mdirect.myntrainfo.com') || tab.url.includes('localhost') || tab.url.includes('127.0.0.1'));
    if (isAllowedUrl) {
      chrome.tabs.sendMessage(tab.id, { type: 'GET_STATUS' }, (response) => {
        if (chrome.runtime.lastError) return;
        if (response && response.status) {
          const s = response.status;
          if (s.state === 'running') {
            setRunningState(true);
          }
          statusBadge.textContent = s.state.toUpperCase();
          statusBadge.className = 'status-badge ' + s.state;
          statusMessage.textContent = s.message || 'Ready';
        }
      });
    }
  })();

  // ============================================
  // Load ALL saved settings (Original)
  // ============================================
  chrome.storage.local.get(
    ['picklistId', 'savedSkuList', 'savedSkuFileName', 'coverId', 'cyclesPerSKU', 'stepDelay', 'overlayTheme', 'manualDelay'],
    (data) => {
      // Restore Picklist ID
      if (data.picklistId) {
        picklistIdInput.value = data.picklistId;
      }

      // Restore saved SKU list (no need to re-upload CSV)
      if (data.savedSkuList && data.savedSkuList.length > 0) {
        skuList = data.savedSkuList;
        fileNameSpan.textContent = data.savedSkuFileName || 'Saved from previous session';
        skuCountSpan.textContent = `✅ ${skuList.length} SKUs loaded (saved)`;
      }

      // Restore other settings
      if (data.coverId) coverIdInput.value = data.coverId;
      if (data.cyclesPerSKU) cyclesInput.value = data.cyclesPerSKU;
      if (data.stepDelay) delayInput.value = data.stepDelay;
      if (data.overlayTheme) selectTheme(data.overlayTheme);
      if (data.manualDelay !== undefined && data.manualDelay !== null && data.manualDelay !== '') {
        manualDelayInput.value = data.manualDelay;
      }

      // Enable start button if both picklist and SKUs are available
      updateStartButton();
    }
  );

  // ============================================
  // Save settings on change (Original)
  // ============================================
  function saveSettings() {
    chrome.storage.local.set({
      picklistId: picklistIdInput.value.trim(),
      coverId: coverIdInput.value,
      cyclesPerSKU: cyclesInput.value,
      stepDelay: delayInput.value
    });
  }

  coverIdInput.addEventListener('change', saveSettings);
  cyclesInput.addEventListener('change', saveSettings);
  delayInput.addEventListener('change', saveSettings);

  manualDelayInput.addEventListener('input', () => {
    if (manualDelayInput.value) {
      chrome.storage.local.set({ manualDelay: manualDelayInput.value.trim() });
    }
  });
  manualDelayInput.addEventListener('change', () => {
    if (manualDelayInput.value) {
      chrome.storage.local.set({ manualDelay: manualDelayInput.value.trim() });
    }
  });

  // ============================================
  // Check for saved progress on load (Original)
  // ============================================
  checkForSavedProgress();


  // ================================================================
  // ================================================================
  //  MANUAL REPRINT — NEW FEATURE LOGIC
  // ================================================================
  // ================================================================

  // ---- Tracking IDs CSV Upload ----
  trackingCsvUploadBtn.addEventListener('click', () => {
    trackingCsvUploadInput.click();
  });

  trackingCsvUploadInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    trackingFileNameSpan.textContent = file.name;

    const reader = new FileReader();
    reader.onload = (event) => {
      const text = event.target.result;
      trackingIdList = parseTrackingIdsCSV(text);
      trackingIdCountSpan.textContent = `✅ ${trackingIdList.length} tracking IDs loaded`;
      updateManualStartButton();

      // NEW FILE GIVEN: Clear previous manual processing error log and reset stats
      chrome.storage.local.remove('manualFailedIds');
      chrome.runtime.sendMessage({ type: 'CLEAR_MANUAL_FAILED' });
      failedIdsSection.style.display = 'none';
      failedIdsList.innerHTML = '';
      manualStatFailed.textContent = '0';
      manualStatFailed.style.color = '';
      manualStatProgress.textContent = `0 / ${trackingIdList.length}`;
      manualStatId.textContent = '—';
      manualProgressBar.style.width = '0%';
      manualStatusMessage.textContent = `✅ Loaded ${trackingIdList.length} tracking IDs. Ready to start.`;
      manualStatusMessage.className = 'status-message';
      statusBadge.textContent = 'IDLE';
      statusBadge.className = 'status-badge';
    };
    reader.readAsText(file);
  });

  /**
   * Parse tracking IDs from CSV/text file.
   * Supports: one ID per line, with or without header row.
   * Handles CSV with commas (takes first column), or simple one-per-line format.
   */
  function parseTrackingIdsCSV(csvText) {
    const lines = csvText.split(/\r?\n/);
    const ids = [];
    for (let i = 0; i < lines.length; i++) {
      let line = lines[i].trim();
      if (line.length === 0) continue;

      // If it has commas, take the first column
      if (line.includes(',')) {
        line = line.split(',')[0].trim();
      }

      // Skip common header rows
      const upper = line.toUpperCase();
      if (
        upper === 'TRACKING ID' ||
        upper === 'TRACKING_ID' ||
        upper === 'TRACKINGID' ||
        upper === 'ID' ||
        upper === 'TRACKING' ||
        upper === 'ORDER ID' ||
        upper === 'ORDER_ID'
      ) continue;

      // Basic validation: tracking IDs typically start with MY
      if (line.length > 0) {
        ids.push(line);
      }
    }
    return ids;
  }

  // ---- Validation — Manual Reprint ----
  function updateManualStartButton() {
    manualStartBtn.disabled = trackingIdList.length === 0;
  }

  // ---- START Manual Processing ----
  manualStartBtn.addEventListener('click', () => {
    if (trackingIdList.length === 0) return;

    const rawVal = manualDelayInput.value.trim();
    const rawNum = parseFloat(rawVal);
    let stepDelay = 2000;
    if (!isNaN(rawNum) && rawNum > 0) {
      // If user entered delay in seconds (<= 60, e.g. 10), convert to ms (10000ms)
      stepDelay = rawNum <= 60 ? Math.round(rawNum * 1000) : Math.round(rawNum);
    }

    if (rawVal) {
      chrome.storage.local.set({ manualDelay: rawVal });
    }

    // Reset previous run display state for the active run
    failedIdsSection.style.display = 'none';
    failedIdsList.innerHTML = '';
    manualStatFailed.textContent = '0';
    manualStatFailed.style.color = '';
    manualStatProgress.textContent = `0 / ${trackingIdList.length}`;
    manualStatId.textContent = '—';
    manualProgressBar.style.width = '0%';
    manualStatusMessage.textContent = '🚀 Starting search & reprint...';
    manualStatusMessage.className = 'status-message';
    chrome.storage.local.remove('manualFailedIds');

    // Send start command to background service worker
    chrome.runtime.sendMessage({
      type: 'START_MANUAL_PROCESSING',
      trackingIds: trackingIdList,
      stepDelay: stepDelay,
      rawDelay: rawVal || String(stepDelay)
    }, (response) => {
      if (chrome.runtime.lastError) {
        manualStatusMessage.textContent = '❌ Background service worker not available. Please reload the extension.';
        manualStatusMessage.className = 'status-message error';
        return;
      }
      if (response && response.success) {
        setManualRunningState(true);
      } else if (response && response.error) {
        manualStatusMessage.textContent = `❌ ${response.error}`;
        manualStatusMessage.className = 'status-message error';
      }
    });
  });

  // ---- STOP Manual Processing ----
  manualStopBtn.addEventListener('click', () => {
    chrome.runtime.sendMessage({ type: 'STOP_MANUAL_PROCESSING' }, (response) => {
      if (chrome.runtime.lastError) return;
    });
    setManualRunningState(false);
    statusBadge.textContent = 'STOPPED';
    statusBadge.className = 'status-badge';
  });

  // ---- UI State — Manual Reprint ----
  function setManualRunningState(running) {
    manualStartBtn.disabled = running;
    manualStopBtn.disabled = !running;
    trackingCsvUploadBtn.disabled = running;
    manualDelayInput.disabled = running;
  }

  // ---- Show Failed IDs ----
  function showFailedIds(failedIds) {
    if (!failedIds || failedIds.length === 0) {
      failedIdsSection.style.display = 'none';
      return;
    }

    failedIdsList.innerHTML = '';
    failedIds.forEach(item => {
      const entry = document.createElement('div');
      entry.className = 'failed-id-entry';
      entry.innerHTML = `
        <span class="failed-id-value">${item.id}</span>
        <span class="failed-id-reason">${item.reason || 'Unknown error'}</span>
      `;
      failedIdsList.appendChild(entry);
    });

    failedIdsSection.style.display = 'block';
  }

  // ---- Download Failed IDs as CSV ----
  downloadFailedBtn.addEventListener('click', () => {
    chrome.storage.local.get('manualFailedIds', (data) => {
      const failedIds = data.manualFailedIds || [];
      if (failedIds.length === 0) {
        manualStatusMessage.textContent = 'No failed tracking IDs to download.';
        return;
      }

      // Build CSV content
      let csvContent = 'Tracking ID,Failure Reason\n';
      failedIds.forEach(item => {
        // Escape commas and quotes in reason
        const reason = (item.reason || 'Unknown').replace(/"/g, '""');
        csvContent += `${item.id},"${reason}"\n`;
      });

      // Create and trigger download
      const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `failed_tracking_ids_${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      manualStatusMessage.textContent = '📥 Failed IDs CSV downloaded!';
      manualStatusMessage.className = 'status-message success';
    });
  });

  // ---- Check for previously failed IDs from storage ----
  function checkForFailedIds() {
    chrome.storage.local.get('manualFailedIds', (data) => {
      if (data.manualFailedIds && data.manualFailedIds.length > 0) {
        showFailedIds(data.manualFailedIds);
      }
    });
  }

  // ---- Poll manual status on open ----
  chrome.runtime.sendMessage({ type: 'GET_MANUAL_STATUS' }, (response) => {
    if (chrome.runtime.lastError) return;
    if (response && response.status && response.status.isRunning) {
      setManualRunningState(true);
      // Switch to manual tab
      tabManual.click();
      if (response.status.rawDelay !== undefined && response.status.rawDelay !== '') {
        manualDelayInput.value = response.status.rawDelay;
      }
    }
  });
});

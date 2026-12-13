/* ============================================
   MYNTRA PACKER PRO — UTILITIES
   ============================================ */

/**
 * Parse a single-column CSV string into an array of SKUs.
 * Skips the header row and empty lines.
 */
function parseCSV(csvText) {
  const lines = csvText.split(/\r?\n/);
  const skus = [];
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    // Skip header row and empty lines
    if (i === 0 && line.toUpperCase() === 'SKU') continue;
    if (line.length > 0) {
      skus.push(line);
    }
  }
  return skus;
}

/**
 * Simulate typing a value into a React-controlled input field.
 * React overrides native input setters, so we use the native prototype setter
 * and dispatch an 'input' event to trigger React's onChange handler.
 */
function setReactInputValue(element, value) {
  // Get the native setter from HTMLInputElement prototype
  const nativeSetter = Object.getOwnPropertyDescriptor(
    window.HTMLInputElement.prototype,
    'value'
  ).set;

  // Clear the field first
  nativeSetter.call(element, '');
  element.dispatchEvent(new Event('input', { bubbles: true }));

  // Set the new value
  nativeSetter.call(element, value);
  element.dispatchEvent(new Event('input', { bubbles: true }));
  element.dispatchEvent(new Event('change', { bubbles: true }));
}

/**
 * Simulate pressing the Enter key on an element.
 */
function pressEnter(element) {
  const enterDown = new KeyboardEvent('keydown', {
    key: 'Enter',
    code: 'Enter',
    keyCode: 13,
    which: 13,
    bubbles: true
  });
  const enterPress = new KeyboardEvent('keypress', {
    key: 'Enter',
    code: 'Enter',
    keyCode: 13,
    which: 13,
    bubbles: true
  });
  const enterUp = new KeyboardEvent('keyup', {
    key: 'Enter',
    code: 'Enter',
    keyCode: 13,
    which: 13,
    bubbles: true
  });

  element.dispatchEvent(enterDown);
  element.dispatchEvent(enterPress);
  element.dispatchEvent(enterUp);
}

function clickButton(element) {
  if (!element) return;
  element.focus();
  
  // Dispatch PointerEvents (often used by modern UI frameworks like React/Material)
  element.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true, view: window }));
  element.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true, view: window }));
  
  element.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, cancelable: true, view: window }));
  element.dispatchEvent(new MouseEvent('mouseup', { bubbles: true, cancelable: true, view: window }));
  
  // Perform native click
  element.click();
  
  // Dispatch click event just in case
  element.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
}

/**
 * Wait for a specified duration in milliseconds.
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

/**
 * Wait for an element matching a selector to appear in the DOM.
 * Returns the element or null if timeout is reached.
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
      resolve(null);
    }, timeout);
  });
}

/**
 * Check the page for any visible error messages.
 * Returns the error text if found, null otherwise.
 */
function detectError() {
  // Check for common error indicators on the page
  const errorSelectors = [
    '.u-toast-error',
    '.u-toast--error',
    '.error-message',
    '.u-alert-error',
    '.u-alert--error',
    '[class*="error" i]',
    '[class*="Error" i]',
    '.u-toast-container .u-toast'
  ];

  for (const selector of errorSelectors) {
    const elements = document.querySelectorAll(selector);
    for (const el of elements) {
      const text = el.textContent.trim();
      if (text && el.offsetParent !== null) {
        // Check if it contains error-like text
        const lowerText = text.toLowerCase();
        
        // Ignore "Order is packed" or "No Open Orders found" or "Invalid input provided" or "Invalid picklist status: CLOSED" banner messages
        if (
          lowerText.includes('order is packed') ||
          lowerText.includes('no open orders found') ||
          lowerText.includes('invalid input provided sku barcode') ||
          lowerText.includes('invalid input provided sku') ||
          lowerText.includes('invalid picklist status: closed') ||
          lowerText.includes('picklist status: closed')
        ) {
          continue;
        }

        if (
          lowerText.includes('error') ||
          lowerText.includes('fail') ||
          lowerText.includes('invalid') ||
          lowerText.includes('not found') ||
          lowerText.includes('unable') ||
          lowerText.includes('mismatch')
        ) {
          return text;
        }
      }
    }
  }
  return null;
}

/**
 * Find a button by its text content.
 */
function findButtonByText(text) {
  const buttons = document.querySelectorAll('button');
  for (const btn of buttons) {
    if (btn.textContent.trim().toUpperCase() === text.toUpperCase()) {
      return btn;
    }
  }
  return null;
}

/**
 * Focus and click an input field to make it active.
 */
function focusInput(element) {
  element.focus();
  element.click();
  element.dispatchEvent(new FocusEvent('focus', { bubbles: true }));
  element.dispatchEvent(new FocusEvent('focusin', { bubbles: true }));
}

/* ============================================
   MYNTRA PACKER PRO — OVERLAY ENGINE
   On-page processing overlay with 7 themes
   Uses Shadow DOM for style isolation
   ============================================ */

var PackerOverlay = (() => {
  let hostEl = null;
  let shadowRoot = null;
  let currentTheme = 'buddy';
  let overlayState = 'idle'; // idle | working | success | error | done
  let matrixInterval = null;

  /**
   * All CSS for every theme — injected into Shadow DOM.
   */
  function getStyles() {
    return `
      /* ===== SHARED ===== */
      :host {
        all: initial;
        position: fixed;
        bottom: 24px;
        right: 24px;
        z-index: 2147483647;
        font-family: 'Segoe UI', system-ui, -apple-system, sans-serif;
        pointer-events: none;
      }
      .overlay-root {
        display: flex;
        flex-direction: column;
        align-items: center;
        gap: 6px;
        pointer-events: auto;
        animation: overlayFadeIn 0.4s ease;
      }
      @keyframes overlayFadeIn {
        from { opacity: 0; transform: translateY(16px) scale(0.9); }
        to   { opacity: 1; transform: translateY(0) scale(1); }
      }
      @keyframes overlayFadeOut {
        from { opacity: 1; transform: scale(1); }
        to   { opacity: 0; transform: scale(0.8); }
      }
      .overlay-root.removing {
        animation: overlayFadeOut 0.3s ease forwards;
      }
      .status-label {
        font-size: 10px;
        font-weight: 600;
        color: #ccc;
        background: rgba(0,0,0,0.65);
        backdrop-filter: blur(8px);
        -webkit-backdrop-filter: blur(8px);
        padding: 4px 10px;
        border-radius: 12px;
        max-width: 180px;
        text-align: center;
        overflow: hidden;
        text-overflow: ellipsis;
        white-space: nowrap;
        letter-spacing: 0.3px;
        border: 1px solid rgba(255,255,255,0.08);
      }
      .status-label.error { color: #ff6b6b; border-color: rgba(255,107,107,0.3); }
      .status-label.success { color: #51cf66; border-color: rgba(81,207,102,0.3); }
      .status-label.done { color: #ffd43b; border-color: rgba(255,212,59,0.3); }

      /* ===== BUDDY THEME ===== */
      .buddy-container {
        width: 72px;
        height: 72px;
        position: relative;
        animation: buddyFloat 3s ease-in-out infinite;
      }
      @keyframes buddyFloat {
        0%, 100% { transform: translateY(0); }
        50%      { transform: translateY(-6px); }
      }
      .buddy-container.working { animation: buddyFloat 1.5s ease-in-out infinite; }
      .buddy-container.success { animation: buddyBounce 0.5s ease; }
      .buddy-container.error   { animation: buddyShake 0.4s ease; }
      .buddy-container.done    { animation: buddySpin 0.8s ease; }
      @keyframes buddyBounce {
        0%, 100% { transform: translateY(0); }
        30%      { transform: translateY(-18px); }
        60%      { transform: translateY(-6px); }
      }
      @keyframes buddyShake {
        0%, 100% { transform: translateX(0); }
        20%      { transform: translateX(-8px); }
        40%      { transform: translateX(8px); }
        60%      { transform: translateX(-5px); }
        80%      { transform: translateX(5px); }
      }
      @keyframes buddySpin {
        0%   { transform: rotate(0deg) scale(1); }
        50%  { transform: rotate(180deg) scale(1.1); }
        100% { transform: rotate(360deg) scale(1); }
      }
      .buddy-face {
        width: 72px; height: 72px; border-radius: 50%;
        background: linear-gradient(135deg, #6c5ce7, #a78bfa);
        box-shadow: 0 4px 20px rgba(108,92,231,0.45), inset 0 -3px 8px rgba(0,0,0,0.2);
        position: relative; overflow: hidden;
      }
      .buddy-face::before {
        content: ''; position: absolute; top: 8px; left: 12px;
        width: 20px; height: 14px; background: rgba(255,255,255,0.15);
        border-radius: 50%; transform: rotate(-20deg);
      }
      .buddy-eyes { position: absolute; top: 22px; left: 50%; transform: translateX(-50%); display: flex; gap: 14px; }
      .buddy-eye {
        width: 10px; height: 12px; background: white; border-radius: 50%;
        position: relative; animation: buddyBlink 3.5s ease-in-out infinite;
      }
      .buddy-eye::after {
        content: ''; position: absolute; width: 5px; height: 5px;
        background: #1a1a2e; border-radius: 50%; top: 4px; left: 50%;
        transform: translateX(-50%); animation: buddyLook 4s ease-in-out infinite;
      }
      @keyframes buddyBlink {
        0%, 42%, 48%, 100% { transform: scaleY(1); }
        45%                { transform: scaleY(0.1); }
      }
      @keyframes buddyLook {
        0%, 100% { transform: translateX(-50%); }
        25%      { transform: translateX(-1px); }
        75%      { transform: translateX(1px); }
      }
      .buddy-container.working .buddy-eye { animation: buddyBlinkFast 1.5s ease-in-out infinite; }
      @keyframes buddyBlinkFast {
        0%, 70%, 80%, 100% { transform: scaleY(1); }
        75%                { transform: scaleY(0.1); }
      }
      .buddy-container.error .buddy-eye { background: transparent; animation: none; }
      .buddy-container.error .buddy-eye::after { display: none; }
      .buddy-container.error .buddy-eye::before {
        content: '✕'; position: absolute; top: -2px; left: 0;
        font-size: 14px; color: white; font-weight: 700;
      }
      .buddy-container.success .buddy-eye,
      .buddy-container.done .buddy-eye { height: 4px; border-radius: 4px; top: 26px; animation: none; }
      .buddy-container.success .buddy-eye::after,
      .buddy-container.done .buddy-eye::after { display: none; }
      .buddy-mouth {
        position: absolute; bottom: 16px; left: 50%; transform: translateX(-50%);
        width: 16px; height: 8px; border-bottom: 3px solid white; border-radius: 0 0 10px 10px;
        transition: all 0.3s ease;
      }
      .buddy-container.working .buddy-mouth {
        width: 10px; height: 10px; border: 3px solid white; border-radius: 50%;
        border-bottom: 3px solid white; animation: buddyTalk 0.4s ease-in-out infinite alternate;
      }
      @keyframes buddyTalk {
        0%   { transform: translateX(-50%) scaleY(0.6); }
        100% { transform: translateX(-50%) scaleY(1.2); }
      }
      .buddy-container.error .buddy-mouth { border-bottom: none; border-top: 3px solid white; border-radius: 10px 10px 0 0; bottom: 14px; }
      .buddy-container.success .buddy-mouth,
      .buddy-container.done .buddy-mouth { width: 20px; height: 10px; }
      .buddy-glow {
        position: absolute; top: -4px; left: -4px; width: 80px; height: 80px;
        border-radius: 50%; border: 2px solid transparent; transition: all 0.3s ease;
      }
      .buddy-container.working .buddy-glow { border-color: rgba(108,92,231,0.5); animation: buddyGlowPulse 1.5s ease-in-out infinite; }
      .buddy-container.success .buddy-glow { border-color: rgba(81,207,102,0.6); }
      .buddy-container.error .buddy-glow   { border-color: rgba(255,107,107,0.6); }
      .buddy-container.done .buddy-glow    { border-color: rgba(255,212,59,0.6); }
      @keyframes buddyGlowPulse {
        0%, 100% { box-shadow: 0 0 8px rgba(108,92,231,0.3); }
        50%      { box-shadow: 0 0 20px rgba(108,92,231,0.6); }
      }


      /* ===== RADAR THEME (formerly Jarvis) ===== */
      .radar-container { width: 90px; height: 90px; position: relative; }
      .radar-ring {
        width: 90px; height: 90px; border-radius: 50%;
        border: 2px solid rgba(0,180,255,0.3); position: relative;
        display: flex; align-items: center; justify-content: center;
        background: rgba(0,20,40,0.7); backdrop-filter: blur(10px); -webkit-backdrop-filter: blur(10px);
        box-shadow: 0 0 20px rgba(0,180,255,0.15), inset 0 0 20px rgba(0,180,255,0.05);
      }
      .radar-ring::before {
        content: ''; position: absolute; width: 80px; height: 80px; border-radius: 50%;
        border: 1px dashed rgba(0,180,255,0.2); animation: radarSpin 8s linear infinite;
      }
      .radar-ring::after {
        content: ''; position: absolute; width: 70px; height: 70px; border-radius: 50%;
        border: 1px solid transparent; border-top: 1px solid rgba(0,180,255,0.5);
        border-right: 1px solid rgba(0,180,255,0.3); animation: radarSpin 3s linear infinite reverse;
      }
      @keyframes radarSpin { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      .radar-core {
        width: 14px; height: 14px; border-radius: 50%;
        background: radial-gradient(circle, #00d4ff, #0080ff);
        box-shadow: 0 0 12px rgba(0,180,255,0.7), 0 0 30px rgba(0,180,255,0.3);
        animation: radarPulse 2s ease-in-out infinite; z-index: 1;
      }
      @keyframes radarPulse {
        0%, 100% { transform: scale(1); box-shadow: 0 0 12px rgba(0,180,255,0.7); }
        50%      { transform: scale(1.15); box-shadow: 0 0 24px rgba(0,180,255,0.9); }
      }
      .radar-container.working .radar-ring::before { animation: radarSpin 2s linear infinite; border-color: rgba(0,180,255,0.5); }
      .radar-container.working .radar-core { animation: radarPulse 0.8s ease-in-out infinite; }
      .radar-scan {
        position: absolute; top: 0; left: 50%; width: 1px; height: 50%;
        background: linear-gradient(to bottom, rgba(0,180,255,0.6), transparent);
        transform-origin: bottom center; animation: radarScanRotate 4s linear infinite; opacity: 0.5;
      }
      @keyframes radarScanRotate { from { transform: rotate(0deg); } to { transform: rotate(360deg); } }
      .radar-container.working .radar-scan { animation: radarScanRotate 1.5s linear infinite; opacity: 0.8; }
      .radar-arc { position: absolute; border-radius: 50%; border: 1.5px solid transparent; }
      .radar-arc-1 { width: 100px; height: 100px; top: -5px; left: -5px; border-left: 1.5px solid rgba(0,180,255,0.25); animation: radarSpin 6s linear infinite; }
      .radar-arc-2 { width: 106px; height: 106px; top: -8px; left: -8px; border-bottom: 1.5px solid rgba(0,180,255,0.15); border-right: 1.5px solid rgba(0,180,255,0.15); animation: radarSpin 10s linear infinite reverse; }
      .radar-container.success .radar-core { background: radial-gradient(circle, #51cf66, #20c997); box-shadow: 0 0 12px rgba(81,207,102,0.7); }
      .radar-container.success .radar-ring { border-color: rgba(81,207,102,0.4); }
      .radar-container.error .radar-core { background: radial-gradient(circle, #ff6b6b, #e03131); box-shadow: 0 0 12px rgba(255,107,107,0.7); animation: radarPulse 0.4s ease-in-out infinite; }
      .radar-container.error .radar-ring { border-color: rgba(255,107,107,0.4); }
      .radar-container.done .radar-core { background: radial-gradient(circle, #ffd43b, #fab005); box-shadow: 0 0 12px rgba(255,212,59,0.7); }


      /* ===== PULSE THEME ===== */
      .pulse-container {
        display: flex; align-items: center; gap: 8px;
        background: rgba(15,17,23,0.75); backdrop-filter: blur(12px); -webkit-backdrop-filter: blur(12px);
        border: 1px solid rgba(108,92,231,0.2); border-radius: 24px;
        padding: 8px 16px 8px 10px; position: relative; overflow: hidden; min-width: 120px;
      }
      .pulse-container::before {
        content: ''; position: absolute; top: 0; left: -100%; width: 200%; height: 100%;
        background: linear-gradient(90deg, transparent, rgba(108,92,231,0.08), transparent);
        animation: pulseWave 3s ease-in-out infinite;
      }
      @keyframes pulseWave { 0% { transform: translateX(0); } 100% { transform: translateX(100%); } }
      .pulse-container.working::before { background: linear-gradient(90deg, transparent, rgba(108,92,231,0.15), transparent); animation: pulseWave 1.5s ease-in-out infinite; }
      .pulse-container.success { border-color: rgba(81,207,102,0.3); }
      .pulse-container.success::before { background: linear-gradient(90deg, transparent, rgba(81,207,102,0.12), transparent); }
      .pulse-container.error { border-color: rgba(255,107,107,0.3); animation: pulseShake 0.4s ease; }
      .pulse-container.error::before { background: linear-gradient(90deg, transparent, rgba(255,107,107,0.12), transparent); }
      .pulse-container.done { border-color: rgba(255,212,59,0.3); }
      .pulse-container.done::before { background: linear-gradient(90deg, transparent, rgba(255,212,59,0.12), transparent); }
      @keyframes pulseShake {
        0%, 100% { transform: translateX(0); } 20% { transform: translateX(-4px); }
        40% { transform: translateX(4px); } 60% { transform: translateX(-3px); } 80% { transform: translateX(3px); }
      }
      .pulse-dot {
        width: 10px; height: 10px; border-radius: 50%; background: #6c5ce7; flex-shrink: 0;
        animation: pulseDotBeat 2s ease-in-out infinite; position: relative; z-index: 1;
      }
      @keyframes pulseDotBeat { 0%, 100% { transform: scale(1); opacity: 1; } 50% { transform: scale(1.3); opacity: 0.7; } }
      .pulse-container.working .pulse-dot { animation: pulseDotBeat 0.8s ease-in-out infinite; }
      .pulse-container.success .pulse-dot { background: #51cf66; }
      .pulse-container.error .pulse-dot   { background: #ff6b6b; }
      .pulse-container.done .pulse-dot    { background: #ffd43b; }
      .pulse-text {
        font-size: 11px; font-weight: 600; color: #ccc; white-space: nowrap;
        overflow: hidden; text-overflow: ellipsis; max-width: 140px; position: relative; z-index: 1;
      }
      .pulse-container.success .pulse-text { color: #51cf66; }
      .pulse-container.error .pulse-text   { color: #ff6b6b; }
      .pulse-container.done .pulse-text    { color: #ffd43b; }


      /* ===== MATRIX THEME ===== */
      .matrix-container {
        width: 80px; height: 90px; position: relative; overflow: hidden;
        background: rgba(0,0,0,0.75); border-radius: 12px;
        border: 1px solid rgba(0,255,65,0.2);
        box-shadow: 0 0 16px rgba(0,255,65,0.1);
        backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
      }
      .matrix-canvas {
        position: absolute; top: 0; left: 0; width: 100%; height: 100%;
        display: flex; gap: 2px; padding: 4px; overflow: hidden;
      }
      .matrix-col {
        flex: 1; display: flex; flex-direction: column; gap: 1px; overflow: hidden;
      }
      .matrix-char {
        font-family: 'Courier New', monospace; font-size: 9px; font-weight: 700;
        color: rgba(0,255,65,0.7); text-align: center; line-height: 1;
        animation: matrixFade 2s ease-in-out infinite;
        opacity: 0;
      }
      @keyframes matrixFade {
        0%   { opacity: 0; color: rgba(0,255,65,0.3); }
        15%  { opacity: 1; color: rgba(0,255,65,1); text-shadow: 0 0 6px rgba(0,255,65,0.8); }
        80%  { opacity: 0.4; color: rgba(0,255,65,0.5); }
        100% { opacity: 0; }
      }
      .matrix-symbol {
        position: absolute; bottom: 8px; left: 50%; transform: translateX(-50%);
        font-size: 22px; z-index: 2;
        filter: drop-shadow(0 0 8px rgba(0,255,65,0.6));
        animation: matrixSymbolPulse 2s ease-in-out infinite;
      }
      @keyframes matrixSymbolPulse {
        0%, 100% { transform: translateX(-50%) scale(1); filter: drop-shadow(0 0 8px rgba(0,255,65,0.6)); }
        50%      { transform: translateX(-50%) scale(1.1); filter: drop-shadow(0 0 14px rgba(0,255,65,0.9)); }
      }
      .matrix-container.working .matrix-char { animation-duration: 0.8s; }
      .matrix-container.success { border-color: rgba(81,207,102,0.4); }
      .matrix-container.success .matrix-char { color: rgba(81,207,102,0.8); }
      .matrix-container.success .matrix-symbol { filter: drop-shadow(0 0 8px rgba(81,207,102,0.6)); }
      .matrix-container.error { border-color: rgba(255,60,60,0.4); box-shadow: 0 0 16px rgba(255,60,60,0.15); }
      .matrix-container.error .matrix-char { color: rgba(255,60,60,0.7); animation-duration: 0.4s; }
      .matrix-container.error .matrix-symbol { filter: drop-shadow(0 0 8px rgba(255,60,60,0.6)); }
      .matrix-container.done { border-color: rgba(255,212,59,0.4); }
      .matrix-container.done .matrix-char { color: rgba(255,212,59,0.7); }


      /* ===== ORBIT THEME ===== */
      .orbit-container {
        width: 80px; height: 80px; position: relative;
        display: flex; align-items: center; justify-content: center;
      }
      .orbit-core-dot {
        width: 16px; height: 16px; border-radius: 50%;
        background: linear-gradient(135deg, #f093fb, #f5576c);
        box-shadow: 0 0 14px rgba(240,147,251,0.5);
        animation: orbitCorePulse 2.5s ease-in-out infinite;
        z-index: 2;
      }
      @keyframes orbitCorePulse {
        0%, 100% { transform: scale(1); box-shadow: 0 0 14px rgba(240,147,251,0.5); }
        50%      { transform: scale(1.15); box-shadow: 0 0 24px rgba(240,147,251,0.7); }
      }
      .orbit-ring-1, .orbit-ring-2, .orbit-ring-3 {
        position: absolute; border-radius: 50%; border: 1px solid transparent;
      }
      .orbit-ring-1 {
        width: 44px; height: 44px; border-color: rgba(240,147,251,0.15);
        animation: radarSpin 4s linear infinite;
      }
      .orbit-ring-2 {
        width: 62px; height: 62px; border-color: rgba(245,87,108,0.1);
        animation: radarSpin 6s linear infinite reverse;
      }
      .orbit-ring-3 {
        width: 78px; height: 78px; border-color: rgba(240,147,251,0.08);
        border-style: dashed; animation: radarSpin 10s linear infinite;
      }
      .orbit-particle {
        position: absolute; width: 5px; height: 5px; border-radius: 50%;
        box-shadow: 0 0 6px currentColor;
      }
      .orbit-p1 {
        color: #f093fb; background: #f093fb;
        animation: orbitParticle1 4s linear infinite;
      }
      .orbit-p2 {
        color: #f5576c; background: #f5576c;
        animation: orbitParticle2 6s linear infinite;
      }
      .orbit-p3 {
        color: #a78bfa; background: #a78bfa;
        animation: orbitParticle3 5s linear infinite reverse;
      }
      @keyframes orbitParticle1 {
        0%   { transform: rotate(0deg)   translateX(22px) rotate(0deg); }
        100% { transform: rotate(360deg) translateX(22px) rotate(-360deg); }
      }
      @keyframes orbitParticle2 {
        0%   { transform: rotate(0deg)   translateX(31px) rotate(0deg); }
        100% { transform: rotate(360deg) translateX(31px) rotate(-360deg); }
      }
      @keyframes orbitParticle3 {
        0%   { transform: rotate(0deg)   translateX(26px) rotate(0deg); }
        100% { transform: rotate(360deg) translateX(26px) rotate(-360deg); }
      }
      .orbit-container.working .orbit-core-dot { animation: orbitCorePulse 0.8s ease-in-out infinite; }
      .orbit-container.working .orbit-p1 { animation-duration: 1.5s; }
      .orbit-container.working .orbit-p2 { animation-duration: 2s; }
      .orbit-container.working .orbit-p3 { animation-duration: 1.8s; }
      .orbit-container.success .orbit-core-dot { background: linear-gradient(135deg, #51cf66, #20c997); box-shadow: 0 0 14px rgba(81,207,102,0.5); }
      .orbit-container.error .orbit-core-dot   { background: linear-gradient(135deg, #ff6b6b, #e03131); box-shadow: 0 0 14px rgba(255,107,107,0.5); animation: orbitCorePulse 0.4s ease-in-out infinite; }
      .orbit-container.error .orbit-ring-1, .orbit-container.error .orbit-ring-2 { border-color: rgba(255,107,107,0.2); }
      .orbit-container.done .orbit-core-dot { background: linear-gradient(135deg, #ffd43b, #fab005); box-shadow: 0 0 14px rgba(255,212,59,0.5); }


      /* ===== GHOST THEME ===== */
      .ghost-container {
        width: 70px; height: 85px; position: relative;
        animation: ghostFloat 3s ease-in-out infinite;
      }
      @keyframes ghostFloat {
        0%, 100% { transform: translateY(0) rotate(-2deg); }
        25%      { transform: translateY(-8px) rotate(1deg); }
        50%      { transform: translateY(-4px) rotate(2deg); }
        75%      { transform: translateY(-10px) rotate(-1deg); }
      }
      .ghost-body {
        width: 56px; height: 68px; margin: 0 auto; position: relative;
        background: linear-gradient(180deg, rgba(255,255,255,0.95), rgba(230,230,255,0.85));
        border-radius: 28px 28px 0 0; overflow: visible;
        box-shadow: 0 4px 20px rgba(167,139,250,0.3), inset 0 -4px 12px rgba(108,92,231,0.1);
      }
      .ghost-body::after {
        content: ''; position: absolute; bottom: -8px; left: 0; width: 56px; height: 16px;
        background: linear-gradient(180deg, rgba(255,255,255,0.95), rgba(230,230,255,0.85));
        mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 56 16'%3E%3Cpath d='M0,0 Q7,16 14,0 Q21,16 28,0 Q35,16 42,0 Q49,16 56,0 L56,16 L0,16 Z'/%3E%3C/svg%3E");
        -webkit-mask: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 56 16'%3E%3Cpath d='M0,0 Q7,16 14,0 Q21,16 28,0 Q35,16 42,0 Q49,16 56,0 L56,16 L0,16 Z'/%3E%3C/svg%3E");
        mask-size: cover; -webkit-mask-size: cover;
      }
      .ghost-blush-l, .ghost-blush-r {
        position: absolute; width: 10px; height: 6px; border-radius: 50%;
        background: rgba(255,150,180,0.4); top: 38px;
      }
      .ghost-blush-l { left: 6px; }
      .ghost-blush-r { right: 6px; }
      .ghost-eyes { position: absolute; top: 22px; left: 50%; transform: translateX(-50%); display: flex; gap: 12px; }
      .ghost-eye {
        width: 8px; height: 10px; background: #2d2b55; border-radius: 50%;
        animation: ghostBlink 3s ease-in-out infinite;
      }
      @keyframes ghostBlink {
        0%, 42%, 48%, 100% { transform: scaleY(1); }
        45% { transform: scaleY(0.1); }
      }
      .ghost-mouth {
        position: absolute; top: 40px; left: 50%; transform: translateX(-50%);
        width: 8px; height: 6px; border-bottom: 2px solid #2d2b55; border-radius: 0 0 6px 6px;
        transition: all 0.3s;
      }
      .ghost-sparkle {
        position: absolute; font-size: 10px; opacity: 0.6;
        animation: ghostSparkle 2s ease-in-out infinite;
      }
      .ghost-sparkle-1 { top: -4px; right: -2px; animation-delay: 0s; }
      .ghost-sparkle-2 { top: 10px; left: -6px; animation-delay: 0.7s; }
      .ghost-sparkle-3 { bottom: 8px; right: -5px; animation-delay: 1.3s; }
      @keyframes ghostSparkle {
        0%, 100% { opacity: 0.2; transform: scale(0.8); }
        50%      { opacity: 0.8; transform: scale(1.2); }
      }

      /* Ghost States */
      .ghost-container.working { animation: ghostFloat 1.5s ease-in-out infinite; }
      .ghost-container.working .ghost-mouth {
        width: 6px; height: 6px; border: 2px solid #2d2b55; border-radius: 50%;
        border-bottom: 2px solid #2d2b55;
        animation: ghostTalk 0.3s ease-in-out infinite alternate;
      }
      @keyframes ghostTalk {
        0% { transform: translateX(-50%) scaleY(0.5); }
        100% { transform: translateX(-50%) scaleY(1.2); }
      }
      .ghost-container.success .ghost-eye { height: 3px; border-radius: 3px; animation: none; }
      .ghost-container.success .ghost-mouth { width: 12px; height: 6px; }
      .ghost-container.success .ghost-body {
        box-shadow: 0 4px 20px rgba(81,207,102,0.3);
      }
      .ghost-container.success { animation: buddyBounce 0.5s ease; }
      .ghost-container.error .ghost-eye { background: #e03131; }
      .ghost-container.error .ghost-mouth {
        border-bottom: none; border-top: 2px solid #e03131; border-radius: 6px 6px 0 0; top: 42px;
      }
      .ghost-container.error { animation: buddyShake 0.4s ease; }
      .ghost-container.error .ghost-body { box-shadow: 0 4px 20px rgba(255,107,107,0.3); }
      .ghost-container.done .ghost-eye { height: 3px; border-radius: 3px; animation: none; }
      .ghost-container.done .ghost-body { box-shadow: 0 4px 20px rgba(255,212,59,0.3); }
      .ghost-container.done { animation: buddySpin 0.8s ease; }


      /* ===== HEARTBEAT THEME ===== */
      .heartbeat-container {
        width: 120px; height: 60px; position: relative;
        background: rgba(0,0,0,0.7); border-radius: 14px;
        border: 1px solid rgba(255,71,87,0.2); overflow: hidden;
        backdrop-filter: blur(8px); -webkit-backdrop-filter: blur(8px);
        box-shadow: 0 0 16px rgba(255,71,87,0.1);
      }
      .heartbeat-line-container {
        position: absolute; top: 50%; left: 0; width: 100%; height: 2px;
        transform: translateY(-50%);
      }
      .heartbeat-line {
        position: absolute; top: 0; left: 0; width: 200%; height: 40px;
        transform: translateY(-50%);
        animation: heartbeatScroll 3s linear infinite;
      }
      @keyframes heartbeatScroll {
        0%   { transform: translate(0, -50%); }
        100% { transform: translate(-50%, -50%); }
      }
      .heartbeat-svg {
        width: 100%; height: 100%;
      }
      .heartbeat-path {
        fill: none; stroke: #ff4757; stroke-width: 2;
        filter: drop-shadow(0 0 4px rgba(255,71,87,0.6));
      }
      .heartbeat-icon {
        position: absolute; top: 6px; right: 8px; font-size: 14px;
        animation: heartbeatPump 1s ease-in-out infinite;
      }
      @keyframes heartbeatPump {
        0%, 100% { transform: scale(1); }
        15%      { transform: scale(1.3); }
        30%      { transform: scale(1); }
        45%      { transform: scale(1.2); }
      }
      .heartbeat-bpm {
        position: absolute; top: 6px; left: 8px; font-size: 9px; font-weight: 700;
        color: rgba(255,71,87,0.8); letter-spacing: 0.5px;
      }
      .heartbeat-container.working .heartbeat-line { animation-duration: 1.2s; }
      .heartbeat-container.working .heartbeat-icon { animation-duration: 0.5s; }
      .heartbeat-container.success { border-color: rgba(81,207,102,0.3); }
      .heartbeat-container.success .heartbeat-path { stroke: #51cf66; filter: drop-shadow(0 0 4px rgba(81,207,102,0.6)); }
      .heartbeat-container.success .heartbeat-bpm  { color: rgba(81,207,102,0.8); }
      .heartbeat-container.error { border-color: rgba(255,107,107,0.4); animation: pulseShake 0.4s ease; }
      .heartbeat-container.error .heartbeat-path { stroke: #ff6b6b; stroke-width: 3; }
      .heartbeat-container.error .heartbeat-line { animation-duration: 0.6s; }
      .heartbeat-container.done { border-color: rgba(255,212,59,0.3); }
      .heartbeat-container.done .heartbeat-path { stroke: #ffd43b; filter: drop-shadow(0 0 4px rgba(255,212,59,0.6)); }
      .heartbeat-container.done .heartbeat-bpm  { color: rgba(255,212,59,0.8); }
    `;
  }

  // ─── Theme Builders ──────────────────────────────────

  function buildBuddy() {
    return `
      <div class="overlay-root" id="overlayRoot">
        <div class="buddy-container" id="themeContainer">
          <div class="buddy-glow"></div>
          <div class="buddy-face">
            <div class="buddy-eyes"><div class="buddy-eye"></div><div class="buddy-eye"></div></div>
            <div class="buddy-mouth"></div>
          </div>
        </div>
        <div class="status-label" id="statusLabel">Ready</div>
      </div>`;
  }

  function buildRadar() {
    return `
      <div class="overlay-root" id="overlayRoot">
        <div class="radar-container" id="themeContainer">
          <div class="radar-arc radar-arc-1"></div>
          <div class="radar-arc radar-arc-2"></div>
          <div class="radar-ring">
            <div class="radar-scan"></div>
            <div class="radar-core"></div>
          </div>
        </div>
        <div class="status-label" id="statusLabel">Ready</div>
      </div>`;
  }

  function buildPulse() {
    return `
      <div class="overlay-root" id="overlayRoot">
        <div class="pulse-container" id="themeContainer">
          <div class="pulse-dot"></div>
          <span class="pulse-text" id="statusLabel">Ready</span>
        </div>
      </div>`;
  }

  function buildMatrix() {
    // Generate random matrix characters
    const chars = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン01'.split('');
    const cols = 8;
    const rows = 8;
    let colsHtml = '';
    for (let c = 0; c < cols; c++) {
      let cellsHtml = '';
      for (let r = 0; r < rows; r++) {
        const ch = chars[Math.floor(Math.random() * chars.length)];
        const delay = (Math.random() * 2).toFixed(1);
        const dur = (1 + Math.random() * 2).toFixed(1);
        cellsHtml += `<div class="matrix-char" style="animation-delay:${delay}s;animation-duration:${dur}s">${ch}</div>`;
      }
      colsHtml += `<div class="matrix-col">${cellsHtml}</div>`;
    }
    return `
      <div class="overlay-root" id="overlayRoot">
        <div class="matrix-container" id="themeContainer">
          <div class="matrix-canvas">${colsHtml}</div>
          <div class="matrix-symbol">⚡</div>
        </div>
        <div class="status-label" id="statusLabel">Ready</div>
      </div>`;
  }

  function buildOrbit() {
    return `
      <div class="overlay-root" id="overlayRoot">
        <div class="orbit-container" id="themeContainer">
          <div class="orbit-ring-3"></div>
          <div class="orbit-ring-2"></div>
          <div class="orbit-ring-1"></div>
          <div class="orbit-particle orbit-p1"></div>
          <div class="orbit-particle orbit-p2"></div>
          <div class="orbit-particle orbit-p3"></div>
          <div class="orbit-core-dot"></div>
        </div>
        <div class="status-label" id="statusLabel">Ready</div>
      </div>`;
  }

  function buildGhost() {
    return `
      <div class="overlay-root" id="overlayRoot">
        <div class="ghost-container" id="themeContainer">
          <div class="ghost-body">
            <div class="ghost-eyes"><div class="ghost-eye"></div><div class="ghost-eye"></div></div>
            <div class="ghost-mouth"></div>
            <div class="ghost-blush-l"></div>
            <div class="ghost-blush-r"></div>
          </div>
          <div class="ghost-sparkle ghost-sparkle-1">✦</div>
          <div class="ghost-sparkle ghost-sparkle-2">✦</div>
          <div class="ghost-sparkle ghost-sparkle-3">✦</div>
        </div>
        <div class="status-label" id="statusLabel">Ready</div>
      </div>`;
  }

  function buildHeartbeat() {
    // SVG heartbeat waveform (repeated twice for seamless scroll)
    const wave = 'M0,20 L15,20 L18,20 L20,8 L22,32 L24,4 L26,28 L28,20 L45,20 L60,20 L63,20 L65,8 L67,32 L69,4 L71,28 L73,20 L90,20 L105,20 L108,20 L110,8 L112,32 L114,4 L116,28 L118,20 L135,20 L150,20 L153,20 L155,8 L157,32 L159,4 L161,28 L163,20 L180,20';
    return `
      <div class="overlay-root" id="overlayRoot">
        <div class="heartbeat-container" id="themeContainer">
          <div class="heartbeat-bpm">PACKING</div>
          <div class="heartbeat-icon">❤️</div>
          <div class="heartbeat-line-container">
            <div class="heartbeat-line">
              <svg class="heartbeat-svg" viewBox="0 0 360 40" preserveAspectRatio="none">
                <path class="heartbeat-path" d="${wave} L195,20 L210,20 L213,20 L215,8 L217,32 L219,4 L221,28 L223,20 L240,20 L255,20 L258,20 L260,8 L262,32 L264,4 L266,28 L268,20 L285,20 L300,20 L303,20 L305,8 L307,32 L309,4 L311,28 L313,20 L330,20 L360,20" />
              </svg>
            </div>
          </div>
        </div>
        <div class="status-label" id="statusLabel">Ready</div>
      </div>`;
  }

  // ─── Theme → Builder map ──────────────────────────────

  const builders = {
    buddy: buildBuddy,
    radar: buildRadar,
    pulse: buildPulse,
    matrix: buildMatrix,
    orbit: buildOrbit,
    ghost: buildGhost,
    heartbeat: buildHeartbeat
  };

  /**
   * Create and inject the overlay into the page.
   * @param {string} theme - 'buddy' | 'radar' | 'pulse' | 'matrix' | 'orbit' | 'ghost' | 'heartbeat' | 'silent'
   */
  function createOverlay(theme = 'buddy') {
    removeOverlayImmediate();

    // Legacy theme name migration
    if (theme === 'jarvis') theme = 'radar';

    if (theme === 'silent') {
      currentTheme = 'silent';
      console.log('PackerOverlay: Silent theme — no overlay');
      return;
    }

    // Fallback for unknown themes
    if (!builders[theme]) {
      console.warn('PackerOverlay: Unknown theme "' + theme + '", falling back to buddy');
      theme = 'buddy';
    }

    currentTheme = theme;

    hostEl = document.createElement('div');
    hostEl.id = 'myntra-packer-overlay-host';
    shadowRoot = hostEl.attachShadow({ mode: 'closed' });

    const styleEl = document.createElement('style');
    styleEl.textContent = getStyles();
    shadowRoot.appendChild(styleEl);

    const builder = builders[theme];
    if (!builder) {
      console.error('PackerOverlay: No builder found for theme:', theme, '| Available:', Object.keys(builders));
      return;
    }

    console.log('PackerOverlay: Building theme:', theme);
    const html = builder();
    const wrapper = document.createElement('div');
    wrapper.innerHTML = html;

    if (wrapper.firstElementChild) {
      shadowRoot.appendChild(wrapper.firstElementChild);
      console.log('PackerOverlay: Theme HTML injected successfully for:', theme);
    } else {
      console.error('PackerOverlay: Builder returned empty HTML for theme:', theme);
    }

    document.body.appendChild(hostEl);

    // Matrix: start randomizing characters
    if (theme === 'matrix') {
      startMatrixRain();
    }
  }

  /**
   * Matrix rain: periodically swap characters.
   */
  function startMatrixRain() {
    const chars = 'アイウエオカキクケコサシスセソタチツテトナニヌネノハヒフヘホマミムメモヤユヨラリルレロワヲン0123456789'.split('');
    matrixInterval = setInterval(() => {
      if (!shadowRoot) { clearInterval(matrixInterval); return; }
      const cells = shadowRoot.querySelectorAll('.matrix-char');
      if (!cells.length) return;
      // Swap a few random cells
      for (let i = 0; i < 4; i++) {
        const idx = Math.floor(Math.random() * cells.length);
        cells[idx].textContent = chars[Math.floor(Math.random() * chars.length)];
      }
    }, 200);
  }

  /**
   * Update the overlay state and status text.
   */
  function updateOverlay(state, message) {
    if (currentTheme === 'silent' || !shadowRoot) return;

    overlayState = state;

    const container = shadowRoot.getElementById('themeContainer');
    const label = shadowRoot.getElementById('statusLabel');

    if (container) {
      container.className = container.className.replace(/ (idle|working|success|error|done)/g, '');
      const baseClass = container.className.split(' ')[0];
      container.className = baseClass + ' ' + state;
    }

    if (label) {
      label.className = 'status-label';
      if (state === 'error') label.className += ' error';
      else if (state === 'success') label.className += ' success';
      else if (state === 'done') label.className += ' done';

      let shortMsg = message || '';
      shortMsg = shortMsg.replace(/^[^\w\s]*\s*/, '');
      if (shortMsg.length > 30) shortMsg = shortMsg.substring(0, 28) + '…';
      label.textContent = shortMsg;
      label.title = message || '';
    }

    // Update heartbeat BPM label
    if (currentTheme === 'heartbeat') {
      const bpm = shadowRoot.querySelector('.heartbeat-bpm');
      if (bpm) {
        if (state === 'working') bpm.textContent = 'PACKING';
        else if (state === 'success') bpm.textContent = 'OK';
        else if (state === 'error') bpm.textContent = 'ALERT';
        else if (state === 'done') bpm.textContent = 'DONE';
        else bpm.textContent = 'READY';
      }
    }

    // Update matrix symbol
    if (currentTheme === 'matrix') {
      const sym = shadowRoot.querySelector('.matrix-symbol');
      if (sym) {
        if (state === 'working') sym.textContent = '⚡';
        else if (state === 'success') sym.textContent = '✓';
        else if (state === 'error') sym.textContent = '✕';
        else if (state === 'done') sym.textContent = '★';
        else sym.textContent = '⚡';
      }
    }
  }

  function removeOverlay() {
    if (matrixInterval) { clearInterval(matrixInterval); matrixInterval = null; }
    if (!shadowRoot || !hostEl) return;

    const root = shadowRoot.getElementById('overlayRoot');
    if (root) {
      root.classList.add('removing');
      setTimeout(() => removeOverlayImmediate(), 300);
    } else {
      removeOverlayImmediate();
    }
  }

  function removeOverlayImmediate() {
    if (matrixInterval) { clearInterval(matrixInterval); matrixInterval = null; }
    if (hostEl && hostEl.parentNode) hostEl.parentNode.removeChild(hostEl);
    hostEl = null;
    shadowRoot = null;
  }

  return { create: createOverlay, update: updateOverlay, remove: removeOverlay };
})();

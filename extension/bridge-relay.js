// Passive relay running only on the SlotSwap web app tab.
// Forwards chrome.runtime messages into the page's window/BroadcastChannel listener.
if (typeof chrome !== 'undefined' && chrome.runtime?.onMessage) {
  chrome.runtime.onMessage.addListener((message) => {
    if (message?.type !== 'SLOTSWAP_SEAT_UPDATES') return;
    try {
      const ch = new BroadcastChannel('slotswap-live-updates');
      ch.postMessage(message);
      ch.close();
    } catch {
      // Fallback below
    }
    window.postMessage(message, '*');
  });
}

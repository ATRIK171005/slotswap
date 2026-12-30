/**
 * SlotSwap Zero-Install Bookmarklet Fallback
 *
 * Usage:
 * 1. Create a new browser bookmark named "SlotSwap Sync".
 * 2. Paste the single-line `javascript:(...)` URL below as the bookmark URL.
 * 3. While viewing a visible course registration table, click the bookmark.
 *    It extracts visible rows into SlotSwap JSON, broadcasts via BroadcastChannel,
 *    and copies the JSON to your clipboard so you can paste it into
 *    SlotSwap -> "Snapshot" (Manual Seat Snapshot Paste).
 *
 * Strictly passive & user-initiated: reads only the visible DOM once per click.
 */

// Bookmarklet URL (copy this entire line into a bookmark):
// javascript:(()=>{const rows=[...document.querySelectorAll('table tr')].filter(r=>r.offsetParent!==null);const out=[];const now=new Date().toISOString();for(const r of rows){const tds=[...r.querySelectorAll('td')].map(t=>t.textContent.trim());if(tds.length<4)continue;const codeMatch=tds.join(' ').toUpperCase().match(/[A-Z]{3,5}\d{3,4}[A-Z]?/);if(!codeMatch)continue;const courseCode=codeMatch[0];const slotCell=tds.find(t=>/([A-G][12]|T[A-G]{1,2}[12]|L\d{1,2})/i.test(t))||'';const parts=slotCell.toUpperCase().split(/[\s+,/]+/).filter(Boolean);const theorySlot=parts.filter(p=>!/^L\d{1,2}$/.test(p)).join('+');const labSlot=parts.filter(p=>/^L\d{1,2}$/.test(p)).join('+');const seatCell=tds.find(t=>/(\d+\s*\/\s*\d+|\bFULL\b)/i.test(t))||'0/60';const m=seatCell.toUpperCase().match(/(\d+)\s*\/\s*(\d+)/);const seatsOpen=m?+m[1]:0;const seatsTotal=m?+m[2]:60;const professor=tds.find(t=>/(Dr\.|Prof\.|Mr\.|Ms\.)/i.test(t))||'TBA';if(theorySlot||labSlot)out.push({courseCode,sectionId:`${courseCode}-${theorySlot||labSlot}`,theorySlot,labSlot,professor,seatsOpen,seatsTotal,observedAt:now});}const json=JSON.stringify(out,null,2);try{const ch=new BroadcastChannel('slotswap-live-updates');ch.postMessage({type:'SLOTSWAP_SEAT_UPDATES',origin:location.origin,updates:out});ch.close();}catch{}navigator.clipboard?.writeText(json).then(()=>alert(`SlotSwap: extracted ${out.length} rows (copied JSON to clipboard).`),()=>prompt('Copy SlotSwap JSON snapshot:',json));})();

export function runSlotSwapBookmarklet() {
  const rows = Array.from(document.querySelectorAll('table tr')).filter(
    (r) => r.offsetParent !== null,
  );
  const out = [];
  const now = new Date().toISOString();

  for (const r of rows) {
    const tds = Array.from(r.querySelectorAll('td')).map((t) => t.textContent?.trim() ?? '');
    if (tds.length < 4) continue;
    const codeMatch = /[A-Z]{3,5}\d{3,4}[A-Z]?/.exec(tds.join(' ').toUpperCase());
    if (!codeMatch) continue;
    const courseCode = codeMatch[0];
    const slotCell =
      tds.find((t) => /([A-G][12]|T[A-G]{1,2}[12]|L\d{1,2})/i.test(t)) ?? '';
    const parts = slotCell
      .toUpperCase()
      .split(/[\s+,/]+/)
      .filter(Boolean);
    const theorySlot = parts.filter((p) => !/^L\d{1,2}$/.test(p)).join('+');
    const labSlot = parts.filter((p) => /^L\d{1,2}$/.test(p)).join('+');
    const seatCell = tds.find((t) => /(\d+\s*\/\s*\d+|\bFULL\b)/i.test(t)) ?? '0/60';
    const m = /(\d+)\s*\/\s*(\d+)/.exec(seatCell.toUpperCase());
    const seatsOpen = m ? Number(m[1]) : 0;
    const seatsTotal = m ? Number(m[2]) : 60;
    const professor = tds.find((t) => /(Dr\.|Prof\.|Mr\.|Ms\.)/i.test(t)) ?? 'TBA';
    if (theorySlot || labSlot) {
      out.push({
        courseCode,
        sectionId: `${courseCode}-${theorySlot || labSlot}`,
        theorySlot,
        labSlot,
        professor,
        seatsOpen,
        seatsTotal,
        observedAt: now,
      });
    }
  }

  const json = JSON.stringify(out, null, 2);
  try {
    const ch = new BroadcastChannel('slotswap-live-updates');
    ch.postMessage({ type: 'SLOTSWAP_SEAT_UPDATES', origin: window.location.origin, updates: out });
    ch.close();
  } catch {
    // BroadcastChannel unavailable
  }

  if (navigator.clipboard?.writeText) {
    void navigator.clipboard.writeText(json).then(
      () => alert(`SlotSwap: extracted ${out.length} rows (copied JSON to clipboard).`),
      () => window.prompt('Copy SlotSwap JSON snapshot:', json),
    );
  } else {
    window.prompt('Copy SlotSwap JSON snapshot:', json);
  }
}

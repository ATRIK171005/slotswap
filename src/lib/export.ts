import type { CourseColorKey, CourseSection, DayOfWeek, SavedTimetable, TimetableBlock } from '../types';
import { DAYS } from '../types';
import { combinedSlotLabel, formatMinutes } from './time';

const CANVAS_COLORS: Record<CourseColorKey, { fill: string; border: string; accent: string; text: string }> = {
  violet: { fill: 'rgba(139, 92, 246, 0.16)', border: 'rgba(167, 139, 250, 0.35)', accent: '#a78bfa', text: '#ede9fe' },
  sky: { fill: 'rgba(14, 165, 233, 0.16)', border: 'rgba(56, 189, 248, 0.35)', accent: '#38bdf8', text: '#e0f2fe' },
  emerald: { fill: 'rgba(16, 185, 129, 0.16)', border: 'rgba(52, 211, 153, 0.35)', accent: '#34d399', text: '#d1fae5' },
  amber: { fill: 'rgba(245, 158, 11, 0.16)', border: 'rgba(251, 191, 36, 0.35)', accent: '#fbbf24', text: '#fef3c7' },
  rose: { fill: 'rgba(244, 63, 94, 0.16)', border: 'rgba(251, 113, 133, 0.35)', accent: '#fb7185', text: '#ffe4e6' },
  cyan: { fill: 'rgba(6, 182, 212, 0.16)', border: 'rgba(34, 211, 238, 0.35)', accent: '#22d3ee', text: '#cffafe' },
  fuchsia: { fill: 'rgba(217, 70, 239, 0.16)', border: 'rgba(232, 121, 249, 0.35)', accent: '#e879f9', text: '#fae8ff' },
  orange: { fill: 'rgba(249, 115, 22, 0.16)', border: 'rgba(251, 146, 60, 0.35)', accent: '#fb923c', text: '#ffedd5' },
};

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Format timetable into a clean WhatsApp/Discord shareable text block */
export function formatTimetableText(sections: CourseSection[], score: number, campusName: string): string {
  const credits = sections.reduce((sum, s) => sum + s.credits, 0);
  const lines = [
    `SlotSwap Timetable — ${campusName} (Match ${score}/100 · ${credits} credits)`,
    '—',
    ...sections.map(
      (s) =>
        `${s.courseCode} | ${combinedSlotLabel(s.theorySlot, s.labSlot)} | ${s.venue} | ${s.professor} (${s.seatsOpen}/${s.seatsTotal})`,
    ),
  ];
  return lines.join('\n');
}

/** Export a saved/active plan JSON for sharing with friends in Compare View */
export function buildPlanJson(name: string, sections: CourseSection[], score: number): string {
  const payload: SavedTimetable = {
    id: `friend-${Date.now()}`,
    name,
    savedAt: new Date().toISOString(),
    score,
    sections,
  };
  return JSON.stringify(payload, null, 2);
}

/** Export RFC 5545 .ics calendar file for Google / Apple Calendar (weekly recurring Mon–Fri) */
export function exportTimetableToICS(blocks: TimetableBlock[], calendarName = 'SlotSwap FFCS'): void {
  const dayOffset: Record<DayOfWeek, number> = { MON: 0, TUE: 1, WED: 2, THU: 3, FRI: 4 };
  const rruleDay: Record<DayOfWeek, string> = { MON: 'MO', TUE: 'TU', WED: 'WE', THU: 'TH', FRI: 'FR' };

  // Anchor to the upcoming Monday
  const base = new Date();
  const dow = base.getDay(); // 0=Sun..6=Sat
  const daysToMon = dow === 0 ? 1 : dow === 1 ? 0 : 8 - dow;
  base.setDate(base.getDate() + daysToMon);
  base.setHours(0, 0, 0, 0);

  const pad = (n: number) => String(n).padStart(2, '0');
  const fmtLocal = (date: Date, minutes: number) => {
    const d = new Date(date.getTime());
    d.setHours(Math.floor(minutes / 60), minutes % 60, 0, 0);
    return `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}T${pad(d.getHours())}${pad(d.getMinutes())}00`;
  };

  const escapeIcs = (s: string) => s.replace(/([,;\\])/g, '\\$1').replace(/\n/g, '\\n');

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SlotSwap//VIT FFCS Solver//EN',
    `X-WR-CALNAME:${escapeIcs(calendarName)}`,
    'CALSCALE:GREGORIAN',
  ];

  const stamp = fmtLocal(new Date(), 0).slice(0, 15) + 'Z';

  blocks.forEach((b, i) => {
    const eventDate = new Date(base.getTime());
    eventDate.setDate(base.getDate() + dayOffset[b.day]);
    const location = b.category === 'lab' && b.section.labVenue ? b.section.labVenue : b.section.venue;
    const summary = `${b.section.courseCode} (${b.slotCode})${b.category === 'lab' ? ' Lab' : ''}`;
    const desc = `${b.section.courseTitle} | Faculty: ${b.section.professor} | Slot: ${b.slotCode}`;

    lines.push(
      'BEGIN:VEVENT',
      `UID:slotswap-${b.section.id}-${b.slotCode}-${b.day}-${i}@slotswap.local`,
      `DTSTAMP:${stamp}`,
      `DTSTART:${fmtLocal(eventDate, b.start)}`,
      `DTEND:${fmtLocal(eventDate, b.end)}`,
      `RRULE:FREQ=WEEKLY;BYDAY=${rruleDay[b.day]};COUNT=16`,
      `SUMMARY:${escapeIcs(summary)}`,
      `LOCATION:${escapeIcs(location)}`,
      `DESCRIPTION:${escapeIcs(desc)}`,
      'END:VEVENT',
    );
  });

  lines.push('END:VCALENDAR');
  const blob = new Blob([lines.join('\r\n')], { type: 'text/calendar;charset=utf-8' });
  triggerDownload(blob, 'slotswap-timetable.ics');
}

/** Render a crisp 2x dark-mode PNG timetable card directly via Canvas API */
export function exportTimetableToPNG(
  blocks: TimetableBlock[],
  title: string,
  score: number,
  credits: number,
): void {
  const scale = 2;
  const width = 1120;
  const height = 740;
  const padX = 36;
  const headerH = 74;
  const dayHeaderH = 34;
  const axisW = 58;
  const gridTop = headerH + dayHeaderH;
  const gridH = height - gridTop - 28;
  const gridW = width - padX * 2 - axisW;
  const colW = gridW / 5;
  const DAY_START = 480;
  const TOTAL_SPAN = 720;

  const canvas = document.createElement('canvas');
  canvas.width = width * scale;
  canvas.height = height * scale;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.scale(scale, scale);

  // Background
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, width, height);

  // Header
  ctx.fillStyle = '#f4f4f5';
  ctx.font = '700 22px Inter, system-ui, sans-serif';
  ctx.fillText('SlotSwap', padX, 40);

  ctx.fillStyle = '#a1a1aa';
  ctx.font = '500 13px Inter, system-ui, sans-serif';
  ctx.fillText(`${title}  ·  ${credits} credits  ·  Match ${score}/100`, padX + 114, 39);

  // Grid frame
  ctx.fillStyle = '#0c0c0f';
  ctx.strokeStyle = 'rgba(255,255,255,0.08)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(padX, headerH, width - padX * 2, dayHeaderH + gridH, 14);
  ctx.fill();
  ctx.stroke();

  // Day headers + column separators
  ctx.font = '600 11px Inter, system-ui, sans-serif';
  DAYS.forEach((day, i) => {
    const x = padX + axisW + i * colW;
    ctx.fillStyle = '#d4d4d8';
    ctx.textAlign = 'center';
    ctx.fillText(day, x + colW / 2, headerH + 21);

    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.beginPath();
    ctx.moveTo(x, headerH);
    ctx.lineTo(x, gridTop + gridH);
    ctx.stroke();
  });

  // Header divider
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.beginPath();
  ctx.moveTo(padX, gridTop);
  ctx.lineTo(width - padX, gridTop);
  ctx.stroke();

  // Hour lines + labels
  ctx.textAlign = 'right';
  ctx.font = '500 10px "JetBrains Mono", monospace';
  for (let min = 480; min <= 1200; min += 60) {
    const y = gridTop + ((min - DAY_START) / TOTAL_SPAN) * gridH;
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.beginPath();
    ctx.moveTo(padX + axisW, y);
    ctx.lineTo(width - padX, y);
    ctx.stroke();

    if (min < 1200) {
      ctx.fillStyle = '#71717a';
      ctx.fillText(formatMinutes(min), padX + axisW - 10, y + 3);
    }
  }

  // Lunch shading
  const lunchY = gridTop + ((780 - DAY_START) / TOTAL_SPAN) * gridH;
  const lunchH = (60 / TOTAL_SPAN) * gridH;
  ctx.fillStyle = 'rgba(255,255,255,0.02)';
  ctx.fillRect(padX + axisW, lunchY, gridW, lunchH);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#52525b';
  ctx.font = '600 10px Inter, system-ui, sans-serif';
  ctx.fillText('LUNCH', padX + axisW + gridW / 2, lunchY + lunchH / 2 + 4);

  // Blocks
  for (const b of blocks) {
    const colIdx = DAYS.indexOf(b.day);
    if (colIdx < 0) continue;
    const x = padX + axisW + colIdx * colW + 5;
    const y = gridTop + ((b.start - DAY_START) / TOTAL_SPAN) * gridH + 2;
    const w = colW - 10;
    const h = ((b.end - b.start) / TOTAL_SPAN) * gridH - 4;
    const palette = CANVAS_COLORS[b.courseColor];

    ctx.fillStyle = palette.fill;
    ctx.strokeStyle = palette.border;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, 8);
    ctx.fill();
    ctx.stroke();

    // Accent bar
    ctx.fillStyle = palette.accent;
    ctx.beginPath();
    ctx.roundRect(x, y + 4, 3, Math.max(8, h - 8), 2);
    ctx.fill();

    // Course code
    ctx.textAlign = 'left';
    ctx.fillStyle = palette.text;
    ctx.font = '600 11px "JetBrains Mono", monospace';
    ctx.fillText(b.section.courseCode, x + 10, y + 16);

    // Slot code
    ctx.textAlign = 'right';
    ctx.fillStyle = 'rgba(228,228,231,0.75)';
    ctx.font = '500 10px "JetBrains Mono", monospace';
    ctx.fillText(b.slotCode, x + w - 7, y + 16);

    // Venue
    ctx.textAlign = 'left';
    ctx.fillStyle = '#a1a1aa';
    ctx.font = '400 10px Inter, system-ui, sans-serif';
    const venue = b.category === 'lab' && b.section.labVenue ? b.section.labVenue : b.section.venue;
    ctx.fillText(venue, x + 10, y + h - 8);
  }

  canvas.toBlob((blob) => {
    if (blob) triggerDownload(blob, 'slotswap-timetable.png');
  }, 'image/png');
}

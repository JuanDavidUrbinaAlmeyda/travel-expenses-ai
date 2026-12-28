/**
 * Draws the sample receipts. Every merchant, number and amount is invented.
 * Run with `npx tsx scripts/make-receipts.ts` from `api/`.
 */
import { mkdir } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

interface Drawing {
  id: string;
  name: string;
  lines: string[];
  rows: [string, string][];
  total: string;
  number: string;
  date: string;
  footer: string;
  angle: number;
  surface: string;
  smudgeNumber?: boolean;
  faded?: boolean;
  handwritten?: string;
}

const OUT = path.resolve(import.meta.dirname, '../../web/public/samples');

const harbor = {
  name: 'HARBOR LANTERN GRILL',
  lines: ['418 Wharf Street, Denver CO', 'Tel 303 555 0142'],
  rows: [['Grilled trout', '32.00'], ['Side salad', '9.50'], ['House red wine x2', '14.00'], ['Sales tax', '8.50']] as [string, string][],
  total: '64.00',
  number: 'A-1043',
  date: '03/04/2026  7:52 PM',
  footer: 'Thank you, come again',
};

const DRAWINGS: Drawing[] = [
  { id: 'taxi', name: 'BLUE SPRUCE CABS', lines: ['Driver 27, Denver CO', 'Tel 303 555 0118'], rows: [['Airport to downtown', '16.00'], ['Airport fee', '2.50']], total: '18.50', number: 'T-58821', date: '03/03/2026  2:15 PM', footer: 'Rides day and night', angle: -2.2, surface: '#6d6a64' },
  { id: 'hotel', name: 'THE QUAKING ASPEN INN', lines: ['1200 Larkmoor Ave, Denver CO', 'Tel 303 555 0177'], rows: [['Room 311, 1 night', '184.00'], ['Lodging tax', '28.00']], total: '212.00', number: 'F-220917', date: '03/05/2026  10:04 AM', footer: 'Guest copy', angle: 1.6, surface: '#57483c', smudgeNumber: true },
  { ...harbor, id: 'dinner', angle: -1.4, surface: '#4b5a55' },
  { ...harbor, id: 'dinner-again', angle: 7.5, surface: '#7a6a58' },
  { id: 'lunch', name: 'BEAN & BARROW CAFE', lines: ['77 Tolliver Lane, Denver CO', 'Tel 303 555 0163'], rows: [['Turkey sandwich', '11.25'], ['Iced tea', '3.75'], ['Sales tax', '1.40']], total: '16.40', number: '009314', date: '03/04/2026  12:31 PM', footer: 'Order 14 for pickup', angle: 2.4, surface: '#8a8378' },
  { id: 'parking', name: 'MILE POST PARKING', lines: ['Lot C, Denver CO'], rows: [['Parking, 6 hours', '24.00']], total: '24.00', number: 'P-7705', date: '03/09/2026  6:40 PM', footer: 'Keep this ticket', angle: -3.1, surface: '#3f464d' },
  { id: 'faded', name: 'CORNER SUPPLY CO', lines: ['Denver CO'], rows: [['Notebook', '6.00'], ['Tape', '4.25']], total: '10.25', number: '55102', date: '03/05/2026', footer: '', angle: 4.2, surface: '#5d5a55', faded: true },
  { id: 'fuel', name: 'PRAIRIE DOG FUEL STOP', lines: ['Route 6, Austin TX', 'Tel 512 555 0109'], rows: [['Regular, 11.2 gal', '36.40'], ['Mints', '2.10']], total: '38.50', number: 'G-41190', date: '02/11/2026  8:22 AM', footer: 'Drive safely', angle: -1.8, surface: '#66605a' },
  { id: 'breakfast', name: 'SUNNY SIDE COUNTER', lines: ['9 Alder Row, Austin TX'], rows: [['Breakfast tacos', '12.00'], ['Coffee', '4.00'], ['Sales tax', '1.32']], total: '17.32', number: '2281', date: '02/11/2026  7:41 AM', footer: 'Have a bright day', angle: 1.9, surface: '#4d5560' },
];

const esc = (s: string) => s.replaceAll('&', '&amp;');
const W = 760;
const P = 440;

function paper(d: Drawing) {
  const ink = d.faded ? '#d3cdbf' : '#2b2a28';
  const x = (W - P) / 2;
  let y = 100;
  const out: string[] = [];
  const text = (t: string, size: number, anchor: 'start' | 'middle' | 'end', weight = 400, dy = size * 1.5) => {
    const at = anchor === 'middle' ? W / 2 : anchor === 'start' ? x + 34 : x + P - 34;
    out.push(`<text x="${at}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${esc(t)}</text>`);
    y += dy;
  };
  const rule = () => {
    out.push(`<line x1="${x + 34}" x2="${x + P - 34}" y1="${y - 10}" y2="${y - 10}" stroke="${ink}" stroke-dasharray="5 5" stroke-width="1.5"/>`);
    y += 24;
  };
  text(d.name, 25, 'middle', 700, 34);
  d.lines.forEach((l) => text(l, 17, 'middle'));
  y += 12;
  rule();
  const numberY = y;
  text('Receipt no.', 18, 'start', 400, 0);
  text(d.number, 18, 'end', 700, 30);
  text('Date', 18, 'start', 400, 0);
  text(d.date, 18, 'end', 400, 36);
  rule();
  d.rows.forEach(([a, b]) => {
    text(a, 19, 'start', 400, 0);
    text(b, 19, 'end', 400, 32);
  });
  y += 6;
  rule();
  y += 8;
  text('TOTAL USD', 25, 'start', 700, 0);
  text(d.total, 25, 'end', 700, 56);
  if (d.footer) text(d.footer, 17, 'middle');
  // The stain covers part of the number, so the first reading should be unsure about it.
  const stain = d.smudgeNumber
    ? `<g filter="url(#soft)"><ellipse cx="${x + P - 62}" cy="${numberY - 5}" rx="40" ry="17" fill="#8d6f4d" opacity=".82"/><ellipse cx="${x + P - 92}" cy="${numberY + 2}" rx="26" ry="12" fill="#7c5f40" opacity=".6"/></g>`
    : '';
  const height = y + 30;
  let edge = `M${x} 50 L${x + P} 50 L${x + P} ${height}`;
  for (let i = 1; i <= 22; i++) edge += ` L${x + P - (P / 22) * i} ${height + (i % 2 ? 9 : 0)}`;
  return { height, body: `<path d="${edge} Z" fill="url(#sheet)"/><g fill="${ink}" font-family="Consolas, 'Courier New', monospace">${out.join('')}</g>${stain}` };
}

await mkdir(OUT, { recursive: true });
await Promise.all(
  DRAWINGS.map(async (d) => {
    const { height, body } = paper(d);
    const H = Math.max(height + 100, 760);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">
      <defs>
        <linearGradient id="sheet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${d.faded ? '#e4dfd2' : '#fbfaf5'}"/><stop offset=".55" stop-color="${d.faded ? '#dcd6c7' : '#f3f1e9'}"/><stop offset="1" stop-color="${d.faded ? '#d6cfbe' : '#e6e2d6'}"/></linearGradient>
        <radialGradient id="light" cx=".35" cy=".25" r="1"><stop offset="0" stop-color="#fff" stop-opacity=".16"/><stop offset="1" stop-color="#000" stop-opacity=".34"/></radialGradient>
        <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="5" dy="9" stdDeviation="9" flood-opacity=".42"/></filter>
        <filter id="soft"><feGaussianBlur stdDeviation="3.2"/></filter>
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .16 0"/></filter>
      </defs>
      <rect width="100%" height="100%" fill="${d.surface}"/>
      <g transform="rotate(${d.angle} ${W / 2} ${H / 2})" filter="url(#shadow)">${body}</g>
      <rect width="100%" height="100%" fill="url(#light)"/><rect width="100%" height="100%" filter="url(#grain)"/>
    </svg>`;
    await sharp(Buffer.from(svg)).blur(d.faded ? 1.6 : 0.4).jpeg({ quality: 82 }).toFile(path.join(OUT, `${d.id}.jpg`));
  }),
);
console.log(`${DRAWINGS.length} receipts in ${OUT}`);

/**
 * Draws the sample receipts. Every merchant, number and amount is invented.
 * Run with `npx tsx scripts/make-receipts.ts` from `api/`. For each receipt it makes a photo (`id.jpg`), the paper
 * on its own (`id.webp`), and where each field is in the photo (`web/src/sample-fields.json`).
 */
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import sharp from 'sharp';

type Logo = 'spruce' | 'aspen' | 'lantern' | 'cup' | 'parking' | 'fuel' | 'sun' | 'print' | 'rail' | 'crown' | 'fern' | 'tree' | 'flower' | 'saw' | 'kettle' | 'none';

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
  logo: Logo;
  /** Paper color. Thermal white when it is missing. */
  tint?: string;
  /** A colored header, for places with printed stationery. */
  band?: string;
  font?: string;
  width?: number;
  barcode?: boolean;
  smudgeNumber?: boolean;
  faded?: boolean;
}

const OUT = path.resolve(import.meta.dirname, '../../web/public/samples');
const FIELDS = path.resolve(import.meta.dirname, '../../web/src/sample-fields.json');
const MONO = "Consolas, 'Courier New', monospace";
const COURIER = "'Courier New', monospace";
const SANS = "Bahnschrift, 'Segoe UI', sans-serif";
const SERIF = 'Georgia, serif';

const harbor = {
  name: 'HARBOR LANTERN GRILL',
  lines: ['418 Wharf Street, Denver CO', 'Tel 303 555 0142'],
  rows: [['Grilled trout', '32.00'], ['Side salad', '9.50'], ['House red wine x2', '14.00'], ['Sales tax', '8.50']] as [string, string][],
  total: '64.00',
  number: 'A-1043',
  date: '03/04/2026  7:52 PM',
  footer: 'Thank you, come again',
  logo: 'lantern' as const,
};

const DRAWINGS: Drawing[] = [
  { id: 'taxi', name: 'BLUE SPRUCE CABS', lines: ['Driver 27, Denver CO', 'Tel 303 555 0118'], rows: [['Airport to downtown', '16.00'], ['Airport fee', '2.50']], total: '18.50', number: 'T-58821', date: '03/03/2026  2:15 PM', footer: 'Rides day and night', angle: -2.2, surface: '#6b5442', logo: 'spruce', tint: '#fbe58a', font: SANS, width: 380 },
  { id: 'prints', name: 'INKWELL PRINT SHOP', lines: ['230 Copperline Rd, Denver CO'], rows: [['A1 site plans x3', '18.00'], ['Lamination', '2.70'], ['Sales tax', '1.80']], total: '22.50', number: 'IP-3380', date: '03/04/2026  9:18 AM', footer: 'Plans ready while you wait', angle: 1.4, surface: '#7b7f80', logo: 'print', tint: '#dfeef7', font: SANS, barcode: true },
  { id: 'hotel', name: 'THE QUAKING ASPEN INN', lines: ['1200 Larkmoor Ave, Denver CO', 'Tel 303 555 0177'], rows: [['Room 311, 1 night', '184.00'], ['Lodging tax', '28.00']], total: '212.00', number: 'F-220917', date: '03/05/2026  10:04 AM', footer: 'Guest copy', angle: 1.6, surface: '#5a4433', logo: 'aspen', band: '#8c3b2a', font: SERIF, width: 500, smudgeNumber: true },
  { ...harbor, id: 'dinner', angle: -1.4, surface: '#3f5a52' },
  { ...harbor, id: 'dinner-again', angle: 7.5, surface: '#7a6048' },
  { id: 'lunch', name: 'BEAN & BARROW CAFE', lines: ['77 Tolliver Lane, Denver CO', 'Tel 303 555 0163'], rows: [['Turkey sandwich', '11.25'], ['Iced tea', '3.75'], ['Sales tax', '1.40']], total: '16.40', number: '009314', date: '03/04/2026  12:31 PM', footer: 'Order 14 for pickup', angle: 2.4, surface: '#8b7258', logo: 'cup', font: COURIER, width: 400 },
  { id: 'parking', name: 'MILE POST PARKING', lines: ['Lot C, Denver CO'], rows: [['Parking, 6 hours', '24.00']], total: '24.00', number: 'P-7705', date: '03/09/2026  6:40 PM', footer: 'Keep this ticket', angle: -3.1, surface: '#3f464d', logo: 'parking', tint: '#f8c9a4', font: SANS, width: 360, barcode: true },
  { id: 'faded', name: 'CORNER SUPPLY CO', lines: ['Denver CO'], rows: [['Notebook', '6.00'], ['Tape', '4.25']], total: '10.25', number: '55102', date: '03/05/2026', footer: '', angle: 4.2, surface: '#5d5a55', logo: 'none', faded: true },
  { id: 'fuel', name: 'PRAIRIE DOG FUEL STOP', lines: ['Route 6, Austin TX', 'Tel 512 555 0109'], rows: [['Regular, 11.2 gal', '36.40'], ['Mints', '2.10']], total: '38.50', number: 'G-41190', date: '02/11/2026  8:22 AM', footer: 'Drive safely', angle: -1.8, surface: '#565d61', logo: 'fuel', barcode: true },
  { id: 'breakfast', name: 'SUNNY SIDE COUNTER', lines: ['9 Alder Row, Austin TX'], rows: [['Breakfast tacos', '12.00'], ['Coffee', '4.00'], ['Sales tax', '1.32']], total: '17.32', number: '2281', date: '02/11/2026  7:41 AM', footer: 'Have a bright day', angle: 1.9, surface: '#7d5b43', logo: 'sun', tint: '#fdf0c9', font: COURIER },
  { id: 'austin-hotel', name: 'BLUEBONNET LODGE', lines: ['50 Mesa Verde Way, Austin TX'], rows: [['Room 12, 2 nights', '262.00'], ['Lodging tax', '36.00']], total: '298.00', number: 'BL-6652', date: '02/12/2026  9:12 AM', footer: 'Safe travels', angle: -1.1, surface: '#4d5560', logo: 'flower', band: '#33508c', font: SERIF, width: 500 },
  { id: 'chicago-train', name: 'LAKEFRONT RAIL', lines: ['Union Concourse, Chicago IL'], rows: [['Airport return ticket', '32.00']], total: '32.00', number: 'LR-90417', date: '01/20/2026  11:03 AM', footer: 'Valid for one return trip', angle: 2.1, surface: '#4a4f57', logo: 'rail', tint: '#cfe8dc', font: SANS, width: 400, barcode: true },
  { id: 'chicago-hotel', name: 'HOTEL MARQUETTE ROW', lines: ['640 Calder Street, Chicago IL'], rows: [['Room 508, 2 nights', '312.00'], ['Lodging tax', '44.00']], total: '356.00', number: 'MR-1187', date: '01/22/2026  8:47 AM', footer: 'We hope to see you again', angle: -1.5, surface: '#6a4f3c', logo: 'crown', band: '#1f1f24', font: SERIF, width: 500 },
  { id: 'portland-ride', name: 'FERN CITY RIDES', lines: ['Portland OR'], rows: [['Ride, 9.4 miles', '22.40'], ['Booking fee', '4.00']], total: '26.40', number: 'FC-2093', date: '02/09/2026  5:26 PM', footer: 'Rate your driver', angle: 2.8, surface: '#59615a', logo: 'fern', tint: '#e4f1d4', font: SANS, width: 380 },
  { id: 'portland-lunch', name: 'LITTLE CEDAR DELI', lines: ['16 Mossy Bank St, Portland OR'], rows: [['Soup and sandwich', '11.50'], ['Lemonade', '3.30']], total: '14.80', number: '0417', date: '02/17/2026  1:08 PM', footer: 'No sales tax in Oregon', angle: -2.4, surface: '#7f644c', logo: 'tree', font: COURIER, width: 400 },
  { id: 'boise-hotel', name: 'SAWTOOTH STATION INN', lines: ['3 Railhead Plaza, Boise ID'], rows: [['Room 204, 1 night', '129.00'], ['Lodging tax', '17.00']], total: '146.00', number: 'SS-3047', date: '03/11/2026  7:58 AM', footer: 'Guest copy', angle: 1.2, surface: '#4f463f', logo: 'saw', band: '#2f5d50', font: SERIF, width: 500 },
  { id: 'boise-dinner', name: 'THE COPPER KETTLE', lines: ['88 Basalt Avenue, Boise ID'], rows: [['Ribeye steak', '46.00'], ['Roast vegetables', '14.50'], ['Draft beer x2', '16.00'], ['Sales tax', '13.00']], total: '89.50', number: 'CK-0772', date: '03/10/2026  8:33 PM', footer: 'Cooked over oak', angle: -2, surface: '#5b3f31', logo: 'kettle' },
];

/** Simple marks on a 48 by 48 square, drawn in one ink. */
const LOGOS: Record<Logo, string> = {
  spruce: '<path d="M24 3 11 20h7L8 34h13v10h6V34h13L30 20h7Z"/>',
  aspen: '<path d="M24 4c12 8 16 18 12 26-3 5-7 7-10 7v8h-4v-8c-3 0-7-2-10-7C8 22 12 12 24 4Z"/>',
  lantern: '<path d="M18 4h12v4h5l3 28H10l3-28h5Zm-8 34h28v6H10Z"/><path d="M24 14c6 7 5 16 0 18-5-2-6-11 0-18Z" fill="PAPER"/>',
  cup: '<path d="M6 14h30v4c10-1 10 15-1 15-2 5-6 8-10 8h-8C11 41 6 34 6 26Zm30 8v7c4 0 4-7 0-7ZM15 3h3v8h-3Zm9 0h3v8h-3Z"/>',
  parking: '<rect x="4" y="4" width="40" height="40" rx="8"/><path d="M17 12h10c11 0 11 15 0 15h-4v9h-6Zm6 5v5h3c4 0 4-5 0-5Z" fill="PAPER"/>',
  fuel: '<path d="M8 6h20v36H8Zm22 12c8 0 8 4 8 16h-3c0-10 0-13-5-13Z"/><rect x="12" y="11" width="12" height="9" fill="PAPER"/>',
  sun: '<circle cx="24" cy="28" r="11"/><path d="M22 4h4v9h-4ZM3 26h7v4H3Zm35 0h7v4h-7ZM8 9l3-3 6 7-3 3Zm32 0-3-3-6 7 3 3Z"/>',
  print: '<path d="M12 5h24v10H12ZM5 17h38v18h-7v-7H12v7H5Zm10 14h18v12H15Z"/>',
  rail: '<path d="M12 5h24c4 0 5 3 5 6v19c0 4-3 6-6 6l6 8h-6l-5-7H18l-5 7H7l6-8c-3 0-6-2-6-6V11c0-3 1-6 5-6Z"/><rect x="12" y="11" width="24" height="11" fill="PAPER"/>',
  crown: '<path d="M5 14l10 9 9-16 9 16 10-9-4 22H9Zm4 25h30v4H9Z"/>',
  fern: '<path d="M22 45C22 25 27 12 41 4c1 10-2 14-8 17 4 1 4 6-6 9l-1 15ZM20 40C10 36 7 28 8 18c8 4 13 11 12 22Z"/>',
  tree: '<path d="M24 3 14 16h5L9 28h8L6 38h15v7h6v-7h15L31 28h8L29 16h5Z"/>',
  flower: '<circle cx="24" cy="12" r="8"/><circle cx="13" cy="22" r="8"/><circle cx="35" cy="22" r="8"/><circle cx="24" cy="24" r="6" fill="PAPER"/><path d="M22 29h4v17h-4Z"/>',
  saw: '<path d="M3 40 14 16l6 9L31 7l14 33Z"/>',
  kettle: '<path d="M14 18h20c7 6 8 17 4 25H10c-4-8-3-19 4-25ZM5 22l6 4-2 6ZM15 14C16 1 32 1 33 14h-4c-1-8-9-8-10 0Z"/>',
  none: '',
};

const esc = (s: string) => s.replaceAll('&', '&amp;');
const W = 760;
const round = (n: number) => Math.round(n * 10000) / 10000;

interface Box {
  x: number;
  y: number;
  w: number;
  h: number;
}

function paper(d: Drawing) {
  const P = d.width ?? 440;
  const x = (W - P) / 2;
  const pad = d.band ? 42 : 32;
  const ink = d.faded ? '#d3cdbf' : '#2b2a28';
  const boxes: Record<string, Box> = {};
  const out: string[] = [];
  let y = 50;
  if (d.band) out.push(`<rect x="${x}" y="50" width="${P}" height="14" fill="${d.band}"/>`);
  y += d.band ? 40 : 28;
  if (d.logo !== 'none') {
    out.push(`<g transform="translate(${W / 2 - 24} ${y})" fill="${d.band ?? ink}">${LOGOS[d.logo].replaceAll('PAPER', d.tint ?? '#f8f6ef')}</g>`);
    y += 48;
  }
  y += 38;
  const text = (t: string, size: number, anchor: 'start' | 'middle' | 'end', weight = 400, dy = size * 1.5, field?: string) => {
    const at = anchor === 'middle' ? W / 2 : anchor === 'start' ? x + pad : x + P - pad;
    out.push(`<text x="${at}" y="${y}" font-size="${size}" font-weight="${weight}" text-anchor="${anchor}">${esc(t)}</text>`);
    if (field) {
      const w = t.length * size * 0.6 + 16;
      boxes[field] = { x: anchor === 'middle' ? at - w / 2 : at - w + 8, y: y - size, w, h: size * 1.45 };
    }
    y += dy;
  };
  const rule = () => {
    out.push(`<line x1="${x + pad}" x2="${x + P - pad}" y1="${y - 10}" y2="${y - 10}" stroke="${ink}" ${d.band ? 'stroke-width="1"' : 'stroke-dasharray="5 5" stroke-width="1.5"'}/>`);
    y += 24;
  };
  text(d.name, P < 420 ? 22 : 25, 'middle', 700, 34, 'merchant');
  d.lines.forEach((l) => text(l, 17, 'middle'));
  y += 12;
  rule();
  const numberY = y;
  text('Receipt no.', 18, 'start', 400, 0);
  text(d.number, 18, 'end', 700, 30, 'number');
  text('Date', 18, 'start', 400, 0);
  text(d.date, 18, 'end', 400, 36, 'date');
  rule();
  d.rows.forEach(([a, b]) => {
    text(a, 19, 'start', 400, 0);
    text(b, 19, 'end', 400, 32);
  });
  y += 6;
  rule();
  y += 8;
  text('TOTAL USD', 25, 'start', 700, 0);
  text(d.total, 25, 'end', 700, 56, 'total');
  if (d.footer) text(d.footer, 17, 'middle');
  if (d.barcode) {
    let at = x + pad + 20;
    for (let i = 0; at < x + P - pad - 20; i++) {
      const w = 1.5 + ((d.number.charCodeAt(i % d.number.length) * (i + 3)) % 4);
      if (i % 2 === 0) out.push(`<rect x="${at}" y="${y}" width="${w}" height="46" fill="${ink}"/>`);
      at += w + 1;
    }
    y += 62;
  }
  // The stain covers part of the number, so the first reading should be unsure about it.
  const stain = d.smudgeNumber
    ? `<g filter="url(#soft)"><ellipse cx="${x + P - 72}" cy="${numberY - 5}" rx="40" ry="17" fill="#8d6f4d" opacity=".82"/><ellipse cx="${x + P - 102}" cy="${numberY + 2}" rx="26" ry="12" fill="#7c5f40" opacity=".6"/></g>`
    : '';
  const height = y + 24;
  let edge = `M${x} 50 L${x + P} 50 L${x + P} ${height}`;
  const teeth = d.band ? 0 : 22;
  for (let i = 1; i <= teeth; i++) edge += ` L${x + P - (P / teeth) * i} ${height + (i % 2 ? 9 : 0)}`;
  if (d.band) edge += ` L${x} ${height}`;
  const font = d.font ?? MONO;
  return { P, x, height, boxes, body: `<path d="${edge} Z" fill="url(#sheet)"/><g fill="${ink}" font-family="${font}">${out.join('')}</g>${stain}<path d="${edge} Z" fill="url(#crease)"/>` };
}

/** Where a box ends up after the paper is turned, as fractions of the photo. */
function turned({ x, y, w, h }: Box, angle: number, H: number): Box {
  const a = (angle * Math.PI) / 180;
  const corners = [[x, y], [x + w, y], [x, y + h], [x + w, y + h]].map(([px, py]) => {
    const dx = px! - W / 2;
    const dy = py! - H / 2;
    return [W / 2 + dx * Math.cos(a) - dy * Math.sin(a), H / 2 + dx * Math.sin(a) + dy * Math.cos(a)] as const;
  });
  const xs = corners.map((c) => c[0]);
  const ys = corners.map((c) => c[1]);
  const left = Math.min(...xs);
  const top = Math.min(...ys);
  return { x: round(left / W), y: round(top / H), w: round((Math.max(...xs) - left) / W), h: round((Math.max(...ys) - top) / H) };
}

const fields: Record<string, { ratio: number; boxes: Record<string, Box> }> = {};
await mkdir(OUT, { recursive: true });
await Promise.all(
  DRAWINGS.map(async (d) => {
    const { P, x, height, boxes, body } = paper(d);
    const H = Math.round(height + 60);
    const tint = d.faded ? '#ddd7c8' : (d.tint ?? '#f8f6ef');
    const defs = `<defs>
        <linearGradient id="sheet" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#fff"/><stop offset=".12" stop-color="${tint}"/><stop offset="1" stop-color="${tint}"/></linearGradient>
        <linearGradient id="crease" x1="0" y1="0" x2=".12" y2="1"><stop offset=".46" stop-color="#000" stop-opacity="0"/><stop offset=".5" stop-color="#000" stop-opacity=".07"/><stop offset=".505" stop-color="#fff" stop-opacity=".35"/><stop offset=".56" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".08"/></linearGradient>
        <radialGradient id="light" cx=".35" cy=".25" r="1"><stop offset="0" stop-color="#fff" stop-opacity=".14"/><stop offset="1" stop-color="#000" stop-opacity=".36"/></radialGradient>
        <filter id="shadow" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="5" dy="9" stdDeviation="9" flood-opacity=".45"/></filter>
        <filter id="soft"><feGaussianBlur stdDeviation="3.2"/></filter>
        <filter id="wood"><feTurbulence type="fractalNoise" baseFrequency=".004 .11" numOctaves="4" seed="${d.id.length * 7}"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  1.5 0 0 0 -.42"/></filter>
        <filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".85" numOctaves="2" seed="4"/><feColorMatrix values="0 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 .14 0"/></filter>
      </defs>`;
    const photo = `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}">${defs}
      <rect width="100%" height="100%" fill="${d.surface}"/><rect width="100%" height="100%" filter="url(#wood)"/>
      <g transform="rotate(${d.angle} ${W / 2} ${H / 2})" filter="url(#shadow)">${body}</g>
      <rect width="100%" height="100%" fill="url(#light)"/><rect width="100%" height="100%" filter="url(#grain)"/>
    </svg>`;
    const cutout = `<svg xmlns="http://www.w3.org/2000/svg" width="${P}" height="${height - 40}" viewBox="${x} 50 ${P} ${height - 40}">${defs}${body}</svg>`;
    fields[d.id] = { ratio: round(W / H), boxes: Object.fromEntries(Object.entries(boxes).map(([k, b]) => [k, turned(b, d.angle, H)])) };
    await Promise.all([
      sharp(Buffer.from(photo)).blur(d.faded ? 1.6 : 0.4).jpeg({ quality: 82 }).toFile(path.join(OUT, `${d.id}.jpg`)),
      sharp(Buffer.from(cutout)).webp({ quality: 84 }).toFile(path.join(OUT, `${d.id}.webp`)),
    ]);
  }),
);
await writeFile(FIELDS, `${JSON.stringify(Object.fromEntries(Object.entries(fields).sort(([a], [b]) => a.localeCompare(b))), null, 2)}\n`);
console.log(`${DRAWINGS.length} receipts in ${OUT}`);

import test from 'node:test';
import assert from 'node:assert/strict';
import {
  GRID_COLS,
  GRID_ROWS,
  canPlaceTable,
  computeFloorMetrics,
  estimateWaitMinutes,
  filterWaitlist,
  formatElapsedTime,
  getCompatibleOpenTables,
  getNextCycledStatus,
  getNextTableLabel,
  getSeatingUrgency,
  seatWaitlistParty,
  transitionTableStatus,
  updateSeatedPartyDetails,
  validateWaitlistInput,
} from './floorLogic';
import { createSeedState } from '../data/seedState';

test('canPlaceTable enforces grid bounds and room-scoped collision detection', () => {
  const { tables } = createSeedState(1_700_000_000_000);

  // T1 occupies (0,0) 1x1 in main
  assert.equal(
    canPlaceTable(tables, { room: 'main', col: 0, row: 0, colSpan: 1, rowSpan: 1 }),
    false
  );
  // T3 occupies (4,0) 2x1 -> (4,0) and (5,0) blocked
  assert.equal(
    canPlaceTable(tables, { room: 'main', col: 5, row: 0, colSpan: 1, rowSpan: 1 }),
    false
  );
  // 2x1 table placed at (3,0) overlaps T3 at (4,0)
  assert.equal(
    canPlaceTable(tables, { room: 'main', col: 3, row: 0, colSpan: 2, rowSpan: 1 }),
    false
  );
  // Empty cell (1,0) in main is valid for 1x1
  assert.equal(
    canPlaceTable(tables, { room: 'main', col: 1, row: 0, colSpan: 1, rowSpan: 1 }),
    true
  );
  // Same coordinate (0,0) is free in patio
  assert.equal(
    canPlaceTable(tables, { room: 'patio', col: 0, row: 0, colSpan: 1, rowSpan: 1 }),
    true
  );
  // Out of bounds
  assert.equal(
    canPlaceTable(tables, { room: 'main', col: GRID_COLS - 1, row: 0, colSpan: 2, rowSpan: 1 }),
    false
  );
  assert.equal(
    canPlaceTable(tables, { room: 'main', col: 0, row: GRID_ROWS, colSpan: 1, rowSpan: 1 }),
    false
  );
  // Moving existing table onto its own footprint succeeds when excludeId is passed
  assert.equal(
    canPlaceTable(tables, { room: 'main', col: 0, row: 0, colSpan: 1, rowSpan: 1, excludeId: 't-1' }),
    true
  );
});

test('getNextTableLabel increments per room without reusing active labels', () => {
  const { tables } = createSeedState(1_700_000_000_000);
  assert.equal(getNextTableLabel(tables, 'main'), 'T11');
  assert.equal(getNextTableLabel(tables, 'patio'), 'P5');
  assert.equal(getNextTableLabel(tables, 'bar'), 'B4');
});

test('transitionTableStatus properly resets and records timers and guest info', () => {
  const now = 1_700_000_000_000;
  const { tables } = createSeedState(now);
  const openTable = tables.find((t) => t.id === 't-4')!;

  const seated = transitionTableStatus(openTable, 'seated', now + 5000, {
    partyName: 'Vance',
    partySize: 3,
    notes: 'Allergy: nuts',
  });
  assert.equal(seated.status, 'seated');
  assert.equal(seated.seatedAt, now + 5000);
  assert.equal(seated.partyName, 'Vance');
  assert.equal(seated.partySize, 3);
  assert.equal(seated.clearingAt, null);

  const clearing = transitionTableStatus(seated, 'clearing', now + 120_000);
  assert.equal(clearing.status, 'clearing');
  assert.equal(clearing.seatedAt, null);
  assert.equal(clearing.clearingAt, now + 120_000);
  assert.equal(clearing.partyName, null);

  const reopened = transitionTableStatus(clearing, 'open', now + 240_000);
  assert.equal(reopened.status, 'open');
  assert.equal(reopened.seatedAt, null);
  assert.equal(reopened.clearingAt, null);
});

test('getNextCycledStatus cycles open -> seated -> clearing -> open', () => {
  assert.equal(getNextCycledStatus('open'), 'seated');
  assert.equal(getNextCycledStatus('seated'), 'clearing');
  assert.equal(getNextCycledStatus('clearing'), 'open');
});

test('formatElapsedTime and getSeatingUrgency compute accurate tabular strings and turn tiers', () => {
  const start = 1_700_000_000_000;
  assert.equal(formatElapsedTime(start, start + 65_000), '01:05');
  assert.equal(formatElapsedTime(start, start + 45 * 60_000 + 9_000), '45:09');
  assert.equal(formatElapsedTime(start, start + 82 * 60_000), '1h 22m');
  assert.equal(formatElapsedTime(null, start), '00:00');

  assert.equal(getSeatingUrgency(start, start + 40 * 60_000), 'nominal');
  assert.equal(getSeatingUrgency(start, start + 80 * 60_000), 'turn-watch');
  assert.equal(getSeatingUrgency(start, start + 110 * 60_000), 'overdue');
});

test('filterWaitlist filters accurately by party size bucket and search text', () => {
  const { waitlist } = createSeedState(1_700_000_000_000);

  assert.equal(filterWaitlist(waitlist, 'all').length, 4);
  assert.deepEqual(
    filterWaitlist(waitlist, '1-2').map((w) => w.partyName),
    ['Alvarez', 'Brenner']
  );
  assert.deepEqual(
    filterWaitlist(waitlist, '3-4').map((w) => w.partyName),
    ['Chen']
  );
  assert.deepEqual(
    filterWaitlist(waitlist, '5-6').map((w) => w.partyName),
    ['Patel']
  );
  assert.equal(filterWaitlist(waitlist, '7+').length, 0);
  assert.deepEqual(
    filterWaitlist(waitlist, 'all', 'high chair').map((w) => w.partyName),
    ['Chen']
  );
});

test('getCompatibleOpenTables ranks matching room and tightest seat fit first', () => {
  const { tables } = createSeedState(1_700_000_000_000);
  const matches = getCompatibleOpenTables(tables, 4, 'main');
  assert.ok(matches.length > 0);
  assert.equal(matches[0].room, 'main');
  assert.equal(matches[0].seats, 4);
});

test('seatWaitlistParty seats party atomically and rejects undersized or busy tables', () => {
  const now = 1_700_000_000_000;
  const { tables, waitlist } = createSeedState(now);

  // Undersized table T2 (2 seats) cannot seat Chen (4 guests)
  const tooSmall = seatWaitlistParty(tables, waitlist, 'w-1', 't-2', now);
  assert.equal(tooSmall.seated, false);
  assert.match(tooSmall.error!, /seats 2/);

  // Occupied table T1 cannot seat Chen
  const busy = seatWaitlistParty(tables, waitlist, 'w-1', 't-1', now);
  assert.equal(busy.seated, false);

  // Open 4-top T4 seats Chen cleanly
  const ok = seatWaitlistParty(tables, waitlist, 'w-1', 't-4', now + 1000);
  assert.equal(ok.seated, true);
  assert.equal(ok.waitlist.length, waitlist.length - 1);
  const updatedT4 = ok.tables.find((t) => t.id === 't-4')!;
  assert.equal(updatedT4.status, 'seated');
  assert.equal(updatedT4.partyName, 'Chen');
  assert.equal(updatedT4.partySize, 4);
  assert.equal(updatedT4.seatedAt, now + 1000);
});

test('validateWaitlistInput rejects blank names and out-of-range sizes', () => {
  const bad = validateWaitlistInput({ partyName: '   ', partySize: 0 });
  assert.equal(bad.valid, false);
  assert.ok(bad.errors.partyName);
  assert.ok(bad.errors.partySize);

  const good = validateWaitlistInput({ partyName: 'Elena Vance', partySize: 4, quotedMinutes: 15 });
  assert.equal(good.valid, true);
});

test('computeFloorMetrics and estimateWaitMinutes return accurate operational totals', () => {
  const { tables, waitlist } = createSeedState(1_700_000_000_000);
  const allMetrics = computeFloorMetrics(tables, waitlist);
  assert.equal(allMetrics.totalTables, 17);
  assert.equal(allMetrics.openTables, 8);
  assert.equal(allMetrics.seatedTables, 7);
  assert.equal(allMetrics.clearingTables, 2);
  assert.equal(allMetrics.waitingParties, 4);
  assert.equal(allMetrics.waitingGuests, 14);

  const quote = estimateWaitMinutes(tables, waitlist, 4, 'main');
  assert.ok(quote >= 5 && quote <= 90);
});

test('updateSeatedPartyDetails updates guest name and covers without resetting seatedAt timer', () => {
  const now = 1_700_000_000_000;
  const { tables } = createSeedState(now);
  const seatedTable = tables.find((t) => t.id === 't-1')!;
  const originalSeatedAt = seatedTable.seatedAt;

  const updated = updateSeatedPartyDetails(seatedTable, {
    partyName: 'Kowalski-Smith',
    partySize: 3,
    notes: 'Extra chair',
  });
  assert.equal(updated.partyName, 'Kowalski-Smith');
  assert.equal(updated.partySize, 3);
  assert.equal(updated.notes, 'Extra chair');
  assert.equal(updated.seatedAt, originalSeatedAt);
});

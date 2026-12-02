import type {
  DiningTable,
  NewWaitlistInput,
  PartySizeBucket,
  RoomId,
  TablePreset,
  TableStatus,
  ValidationResult,
  WaitlistEntry,
} from '../types/hostStand';

export const GRID_COLS = 10;
export const GRID_ROWS = 6;

export const ROOM_LABELS: Record<RoomId, string> = {
  main: 'Main Dining',
  patio: 'Patio',
  bar: 'Bar Lounge',
};

export const TABLE_PRESETS: TablePreset[] = [
  { id: '2-round', name: '2-Top Round', seats: 2, shape: 'round', colSpan: 1, rowSpan: 1 },
  { id: '4-square', name: '4-Top Square', seats: 4, shape: 'square', colSpan: 1, rowSpan: 1 },
  { id: '4-booth', name: '4-Top Booth', seats: 4, shape: 'booth', colSpan: 1, rowSpan: 1 },
  { id: '6-rect', name: '6-Top Rect', seats: 6, shape: 'rect', colSpan: 2, rowSpan: 1 },
  { id: '8-banquet', name: '8-Top Banquet', seats: 8, shape: 'rect', colSpan: 2, rowSpan: 1 },
];

export const TURN_WATCH_MINUTES = 75;
export const TURN_OVERDUE_MINUTES = 105;

export function canPlaceTable(
  tables: DiningTable[],
  candidate: {
    room: RoomId;
    col: number;
    row: number;
    colSpan: number;
    rowSpan: number;
    excludeId?: string;
  }
): boolean {
  const { room, col, row, colSpan, rowSpan, excludeId } = candidate;

  if (col < 0 || row < 0 || colSpan < 1 || rowSpan < 1) {
    return false;
  }
  if (col + colSpan > GRID_COLS || row + rowSpan > GRID_ROWS) {
    return false;
  }

  for (const existing of tables) {
    if (existing.room !== room) continue;
    if (excludeId && existing.id === excludeId) continue;

    const overlapsX = col < existing.col + existing.colSpan && col + colSpan > existing.col;
    const overlapsY = row < existing.row + existing.rowSpan && row + rowSpan > existing.row;
    if (overlapsX && overlapsY) {
      return false;
    }
  }

  return true;
}

export function getNextTableLabel(tables: DiningTable[], room: RoomId): string {
  const prefix = room === 'main' ? 'T' : room === 'patio' ? 'P' : 'B';
  const existingNumbers = tables
    .filter((t) => t.room === room)
    .map((t) => {
      const match = t.label.match(/^[A-Za-z]+(\d+)$/);
      return match ? parseInt(match[1], 10) : 0;
    })
    .filter((n) => !Number.isNaN(n) && n > 0);

  let next = 1;
  while (existingNumbers.includes(next)) {
    next += 1;
  }
  return `${prefix}${next}`;
}

export function transitionTableStatus(
  table: DiningTable,
  nextStatus: TableStatus,
  now: number,
  seatingDetails?: { partyName?: string; partySize?: number; notes?: string | null }
): DiningTable {
  if (nextStatus === 'open') {
    return {
      ...table,
      status: 'open',
      seatedAt: null,
      clearingAt: null,
      partyName: null,
      partySize: null,
      notes: null,
    };
  }

  if (nextStatus === 'clearing') {
    return {
      ...table,
      status: 'clearing',
      seatedAt: null,
      clearingAt: table.status === 'clearing' && table.clearingAt ? table.clearingAt : now,
      partyName: null,
      partySize: null,
      notes: null,
    };
  }

  // Transitioning to seated
  const resolvedSize = seatingDetails?.partySize ?? table.partySize ?? table.seats;
  const resolvedName =
    seatingDetails?.partyName !== undefined
      ? seatingDetails.partyName.trim() || 'Walk-in'
      : table.partyName || 'Walk-in';

  return {
    ...table,
    status: 'seated',
    seatedAt: table.status === 'seated' && table.seatedAt && !seatingDetails ? table.seatedAt : now,
    clearingAt: null,
    partyName: resolvedName,
    partySize: Math.max(1, Math.min(16, resolvedSize)),
    notes: seatingDetails?.notes !== undefined ? seatingDetails.notes : table.notes,
  };
}

export function updateSeatedPartyDetails(
  table: DiningTable,
  details: { partyName: string; partySize: number; notes?: string | null }
): DiningTable {
  if (table.status !== 'seated') return table;
  return {
    ...table,
    partyName: details.partyName.trim() || 'Walk-in',
    partySize: Math.max(1, Math.min(16, details.partySize)),
    notes: details.notes !== undefined ? details.notes : table.notes,
  };
}

export function getNextCycledStatus(current: TableStatus): TableStatus {
  if (current === 'open') return 'seated';
  if (current === 'seated') return 'clearing';
  return 'open';
}

export function formatElapsedTime(startMs: number | null, nowMs: number): string {
  if (!startMs) return '00:00';
  const totalSeconds = Math.max(0, Math.floor((nowMs - startMs) / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (hours > 0) {
    return `${hours}h ${String(minutes).padStart(2, '0')}m`;
  }
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function getElapsedMinutes(startMs: number | null, nowMs: number): number {
  if (!startMs) return 0;
  return Math.max(0, Math.floor((nowMs - startMs) / 60000));
}

export type SeatingUrgency = 'nominal' | 'turn-watch' | 'overdue';

export function getSeatingUrgency(seatedAt: number | null, nowMs: number): SeatingUrgency {
  const mins = getElapsedMinutes(seatedAt, nowMs);
  if (mins >= TURN_OVERDUE_MINUTES) return 'overdue';
  if (mins >= TURN_WATCH_MINUTES) return 'turn-watch';
  return 'nominal';
}

export function matchesPartySizeBucket(partySize: number, bucket: PartySizeBucket): boolean {
  if (bucket === 'all') return true;
  if (bucket === '1-2') return partySize >= 1 && partySize <= 2;
  if (bucket === '3-4') return partySize >= 3 && partySize <= 4;
  if (bucket === '5-6') return partySize >= 5 && partySize <= 6;
  return partySize >= 7;
}

export function filterWaitlist(
  waitlist: WaitlistEntry[],
  bucket: PartySizeBucket,
  searchQuery = ''
): WaitlistEntry[] {
  const q = searchQuery.trim().toLowerCase();
  return waitlist
    .filter((entry) => matchesPartySizeBucket(entry.partySize, bucket))
    .filter((entry) => {
      if (!q) return true;
      return (
        entry.partyName.toLowerCase().includes(q) ||
        entry.notes.toLowerCase().includes(q) ||
        entry.phone.toLowerCase().includes(q)
      );
    })
    .sort((a, b) => a.addedAt - b.addedAt);
}

export function getCompatibleOpenTables(
  tables: DiningTable[],
  partySize: number,
  roomPreference: RoomId | 'any' = 'any'
): DiningTable[] {
  return tables
    .filter((t) => t.status === 'open' && t.seats >= partySize)
    .sort((a, b) => {
      // Prefer requested room first if specified
      const aRoomMatch = roomPreference !== 'any' && a.room === roomPreference ? 0 : 1;
      const bRoomMatch = roomPreference !== 'any' && b.room === roomPreference ? 0 : 1;
      if (aRoomMatch !== bRoomMatch) return aRoomMatch - bRoomMatch;
      // Prefer tightest seat fit (minimal wasted seats)
      const aWaste = a.seats - partySize;
      const bWaste = b.seats - partySize;
      if (aWaste !== bWaste) return aWaste - bWaste;
      return a.label.localeCompare(b.label, undefined, { numeric: true });
    });
}

export function getCompatibleWaitlistForTable(
  waitlist: WaitlistEntry[],
  table: DiningTable
): WaitlistEntry[] {
  return [...waitlist]
    .filter((entry) => entry.partySize <= table.seats)
    .sort((a, b) => {
      const aPref = a.roomPreference === table.room ? 0 : a.roomPreference === 'any' ? 1 : 2;
      const bPref = b.roomPreference === table.room ? 0 : b.roomPreference === 'any' ? 1 : 2;
      if (aPref !== bPref) return aPref - bPref;
      return a.addedAt - b.addedAt;
    });
}

export function estimateWaitMinutes(
  tables: DiningTable[],
  waitlist: WaitlistEntry[],
  partySize: number,
  roomPreference: RoomId | 'any' = 'any'
): number {
  const openMatches = getCompatibleOpenTables(tables, partySize, roomPreference).filter(
    (t) => roomPreference === 'any' || t.room === roomPreference
  );
  if (openMatches.length > 0 && waitlist.length === 0) {
    return 5;
  }

  const clearingMatches = tables.filter(
    (t) =>
      t.status === 'clearing' &&
      t.seats >= partySize &&
      (roomPreference === 'any' || t.room === roomPreference)
  );

  const aheadSameTier = waitlist.filter(
    (w) =>
      Math.abs(w.partySize - partySize) <= 2 &&
      (roomPreference === 'any' || w.roomPreference === 'any' || w.roomPreference === roomPreference)
  ).length;

  if (openMatches.length > aheadSameTier) {
    return 5;
  }
  if (clearingMatches.length > 0 && aheadSameTier === 0) {
    return 10;
  }

  const base = partySize >= 5 ? 25 : 15;
  return Math.min(90, base + aheadSameTier * 10);
}

export function validateWaitlistInput(input: NewWaitlistInput): ValidationResult {
  const errors: Record<string, string> = {};

  if (!input.partyName || input.partyName.trim().length === 0) {
    errors.partyName = 'Enter a guest or party name.';
  } else if (input.partyName.trim().length > 48) {
    errors.partyName = 'Name must be 48 characters or fewer.';
  }

  if (!Number.isInteger(input.partySize) || input.partySize < 1 || input.partySize > 16) {
    errors.partySize = 'Party size must be between 1 and 16 guests.';
  }

  if (
    input.quotedMinutes !== undefined &&
    (!Number.isFinite(input.quotedMinutes) || input.quotedMinutes < 0 || input.quotedMinutes > 180)
  ) {
    errors.quotedMinutes = 'Quoted wait must be between 0 and 180 minutes.';
  }

  return {
    valid: Object.keys(errors).length === 0,
    errors,
  };
}

export function seatWaitlistParty(
  tables: DiningTable[],
  waitlist: WaitlistEntry[],
  partyId: string,
  tableId: string,
  now: number
): { tables: DiningTable[]; waitlist: WaitlistEntry[]; seated: boolean; error?: string } {
  const party = waitlist.find((w) => w.id === partyId);
  const table = tables.find((t) => t.id === tableId);

  if (!party) {
    return { tables, waitlist, seated: false, error: 'Waitlist party not found.' };
  }
  if (!table) {
    return { tables, waitlist, seated: false, error: 'Table not found.' };
  }
  if (table.status !== 'open') {
    return { tables, waitlist, seated: false, error: `Table ${table.label} is not open.` };
  }
  if (table.seats < party.partySize) {
    return {
      tables,
      waitlist,
      seated: false,
      error: `Table ${table.label} seats ${table.seats}, but party needs ${party.partySize}.`,
    };
  }

  const nextTables = tables.map((t) =>
    t.id === tableId
      ? transitionTableStatus(t, 'seated', now, {
          partyName: party.partyName,
          partySize: party.partySize,
          notes: party.notes || null,
        })
      : t
  );
  const nextWaitlist = waitlist.filter((w) => w.id !== partyId);

  return { tables: nextTables, waitlist: nextWaitlist, seated: true };
}

export function computeFloorMetrics(tables: DiningTable[], waitlist: WaitlistEntry[], room?: RoomId) {
  const scopedTables = room ? tables.filter((t) => t.room === room) : tables;
  let openTables = 0;
  let seatedTables = 0;
  let clearingTables = 0;
  let seatedCovers = 0;
  let totalCapacity = 0;

  for (const t of scopedTables) {
    totalCapacity += t.seats;
    if (t.status === 'open') openTables += 1;
    else if (t.status === 'seated') {
      seatedTables += 1;
      seatedCovers += t.partySize ?? t.seats;
    } else if (t.status === 'clearing') {
      clearingTables += 1;
    }
  }

  const waitingParties = waitlist.length;
  const waitingGuests = waitlist.reduce((sum, w) => sum + w.partySize, 0);

  return {
    totalTables: scopedTables.length,
    openTables,
    seatedTables,
    clearingTables,
    seatedCovers,
    totalCapacity,
    waitingParties,
    waitingGuests,
  };
}

export type RoomId = 'main' | 'patio' | 'bar';

export type FloorViewId = RoomId | 'all';

export type TableStatus = 'open' | 'seated' | 'clearing';

export type TableShape = 'round' | 'square' | 'rect' | 'booth';

export type TableOrientation = 'horizontal' | 'vertical';

export type PartySizeBucket = 'all' | '1-2' | '3-4' | '5-6' | '7+';

export interface DiningTable {
  id: string;
  label: string;
  room: RoomId;
  col: number; // 0-indexed grid column
  row: number; // 0-indexed grid row
  colSpan: number; // 1 or 2
  rowSpan: number; // 1 or 2
  seats: number;
  shape: TableShape;
  status: TableStatus;
  seatedAt: number | null; // epoch ms when seated
  clearingAt: number | null; // epoch ms when clearing began
  partyName: string | null;
  partySize: number | null;
  notes: string | null;
}

export interface WaitlistEntry {
  id: string;
  partyName: string;
  partySize: number;
  phone: string;
  roomPreference: RoomId | 'any';
  notes: string;
  addedAt: number; // epoch ms
  quotedMinutes: number;
  notifiedAt: number | null;
}

export interface TablePreset {
  id: string;
  name: string;
  seats: number;
  shape: TableShape;
  colSpan: number;
  rowSpan: number;
}

export interface HostStandState {
  tables: DiningTable[];
  waitlist: WaitlistEntry[];
}

export interface NewWaitlistInput {
  partyName: string;
  partySize: number;
  phone?: string;
  roomPreference?: RoomId | 'any';
  notes?: string;
  quotedMinutes?: number;
}

export interface ValidationResult {
  valid: boolean;
  errors: Record<string, string>;
}

import { useState, useEffect } from 'react';
import { X, RotateCcw, Trash2, Move, Check, Pencil } from 'lucide-react';
import type {
  DiningTable,
  RoomId,
  TableShape,
  TableStatus,
  WaitlistEntry,
} from '../types/hostStand';
import {
  ROOM_LABELS,
  formatElapsedTime,
  getCompatibleWaitlistForTable,
  getSeatingUrgency,
} from '../utils/floorLogic';

interface TableInspectorProps {
  table: DiningTable;
  now: number;
  editMode: boolean;
  movingTableId: string | null;
  waitlist: WaitlistEntry[];
  onClose: () => void;
  onChangeStatus: (
    tableId: string,
    status: TableStatus,
    details?: { partyName?: string; partySize?: number; notes?: string | null }
  ) => void;
  onUpdateSeatedParty: (
    tableId: string,
    details: { partyName: string; partySize: number; notes?: string | null }
  ) => void;
  onSeatWaitlistParty: (partyId: string, tableId: string) => void;
  onResetTimer: (tableId: string) => void;
  onUpdateTableProps: (
    tableId: string,
    patch: Partial<Pick<DiningTable, 'label' | 'seats' | 'shape' | 'colSpan' | 'rowSpan' | 'room'>>
  ) => string | null;
  onToggleMoveMode: (tableId: string) => void;
  onDeleteTable: (tableId: string) => void;
}

const STATUS_OPTIONS: { value: TableStatus; label: string }[] = [
  { value: 'open', label: 'Open' },
  { value: 'seated', label: 'Seated' },
  { value: 'clearing', label: 'Clearing' },
];

const SHAPE_OPTIONS: { value: TableShape; label: string }[] = [
  { value: 'round', label: 'Round' },
  { value: 'square', label: 'Square' },
  { value: 'booth', label: 'Booth' },
  { value: 'rect', label: 'Long Rect' },
];

export function TableInspector({
  table,
  now,
  editMode,
  movingTableId,
  waitlist,
  onClose,
  onChangeStatus,
  onUpdateSeatedParty,
  onSeatWaitlistParty,
  onResetTimer,
  onUpdateTableProps,
  onToggleMoveMode,
  onDeleteTable,
}: TableInspectorProps) {
  const [quickName, setQuickName] = useState('');
  const [quickSize, setQuickSize] = useState(table.seats);
  const [editingGuest, setEditingGuest] = useState(false);
  const [seatedNotes, setSeatedNotes] = useState('');
  const [editLabel, setEditLabel] = useState(table.label);
  const [editError, setEditError] = useState<string | null>(null);

  useEffect(() => {
    setQuickName(table.partyName ?? '');
    setQuickSize(table.partySize ?? table.seats);
    setSeatedNotes(table.notes ?? '');
    setEditLabel(table.label);
    setEditingGuest(false);
    setEditError(null);
  }, [table.id, table.partyName, table.partySize, table.notes, table.seats, table.label]);

  const compatibleWaitlist = getCompatibleWaitlistForTable(waitlist, table).slice(0, 3);
  const urgency = table.status === 'seated' ? getSeatingUrgency(table.seatedAt, now) : 'nominal';
  const elapsedDisplay =
    table.status === 'seated'
      ? formatElapsedTime(table.seatedAt, now)
      : table.status === 'clearing'
        ? formatElapsedTime(table.clearingAt, now)
        : '—';

  const handleLabelSave = () => {
    const trimmed = editLabel.trim();
    if (!trimmed) {
      setEditError('Table label cannot be empty.');
      return;
    }
    const err = onUpdateTableProps(table.id, { label: trimmed });
    setEditError(err);
  };

  const handleSeatCountChange = (seats: number) => {
    const needsWide = seats >= 6;
    const err = onUpdateTableProps(table.id, {
      seats,
      colSpan: needsWide ? 2 : 1,
      shape: needsWide ? 'rect' : table.shape === 'rect' ? 'square' : table.shape,
    });
    setEditError(err);
  };

  const handleShapeChange = (shape: TableShape) => {
    const colSpan = shape === 'rect' ? 2 : 1;
    const err = onUpdateTableProps(table.id, { shape, colSpan });
    setEditError(err);
  };

  const handleRoomChange = (room: RoomId) => {
    const err = onUpdateTableProps(table.id, { room });
    setEditError(err);
  };

  const handleQuickSeatSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onChangeStatus(table.id, 'seated', {
      partyName: quickName.trim() || 'Walk-in',
      partySize: quickSize,
    });
  };

  const handleSaveSeatedGuest = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateSeatedParty(table.id, {
      partyName: quickName.trim() || 'Walk-in',
      partySize: quickSize,
      notes: seatedNotes.trim() || null,
    });
    setEditingGuest(false);
  };

  return (
    <>
      {/* Mobile Bottom Sheet Backdrop (< lg) */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="lg:hidden fixed inset-0 z-40 bg-[#181715]/35 backdrop-blur-[1.5px]"
      />

      <section
        aria-label={`Table ${table.label} details`}
        className="fixed inset-x-0 bottom-0 z-50 rounded-t-3xl bg-[#FAF9F6] border-t border-[#DDD8CE] shadow-2xl px-5 pt-2.5 pb-6 pb-safe max-h-[82vh] overflow-y-auto lg:static lg:z-auto lg:rounded-none lg:shadow-none lg:px-6 lg:py-3.5 lg:max-h-none lg:overflow-visible"
      >
        {/* Mobile Sheet Drag Handle */}
        <div
          aria-hidden="true"
          className="lg:hidden w-10 h-1 rounded-full bg-[#CFC9BC] mx-auto mb-3"
        />

        <div className="flex flex-wrap items-start justify-between gap-4">
          {/* Table Identity */}
          <div className="min-w-0">
            <div className="flex items-baseline gap-2.5">
              <h2 className="font-display text-lg lg:text-base font-semibold text-[#181715]">
                Table {table.label}
              </h2>
              <span className="text-xs text-[#6E6960]">
                {table.seats} seats · {ROOM_LABELS[table.room]}
              </span>
            </div>

            {table.status === 'seated' && !editingGuest && (
              <div className="mt-0.5 flex flex-wrap items-center gap-2 text-sm text-[#35332F]">
                <span>
                  {table.partyName || 'Walk-in'} ({table.partySize ?? table.seats} guests)
                  {table.notes ? ` · ${table.notes}` : ''}
                </span>
                {!editMode && (
                  <button
                    type="button"
                    onClick={() => setEditingGuest(true)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-[#6E6960] hover:text-[#181715] underline underline-offset-2"
                  >
                    <Pencil className="w-3 h-3" />
                    Edit party
                  </button>
                )}
              </div>
            )}

            {table.status === 'clearing' && (
              <p className="mt-0.5 text-xs text-[#8A4F0B]">
                Bussing in progress · Ready to reopen when set
              </p>
            )}

            {table.status === 'open' && !editMode && (
              <p className="mt-0.5 text-xs text-[#2D6A4F]">
                Ready for up to {table.seats} guests
              </p>
            )}
          </div>

          {/* Service Mode State Toggle & Timer */}
          {!editMode ? (
            <div className="flex flex-wrap items-center gap-3.5 w-full lg:w-auto justify-between lg:justify-end">
              <div
                role="group"
                aria-label={`Set status for Table ${table.label}`}
                className="inline-flex items-center p-1 bg-[#ECE9E2] rounded-xl border border-[#DFDAD0]"
              >
                {STATUS_OPTIONS.map((opt) => {
                  const active = table.status === opt.value;
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      aria-pressed={active}
                      onClick={() => onChangeStatus(table.id, opt.value)}
                      className={`min-h-[36px] lg:min-h-[32px] px-3.5 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] ${
                        active
                          ? opt.value === 'open'
                            ? 'bg-[#2D6A4F] text-white'
                            : opt.value === 'seated'
                              ? 'bg-[#181715] text-[#FAF9F6]'
                              : 'bg-[#B46914] text-white'
                          : 'text-[#5C5850] hover:text-[#181715]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {table.status !== 'open' && (
                <div className="flex items-center gap-2.5 lg:pl-3 lg:border-l border-[#E2DDD3]">
                  <div>
                    <div className="text-[11px] text-[#78736A] leading-none">
                      {table.status === 'seated' ? 'Seated elapsed' : 'Clearing time'}
                    </div>
                    <div
                      className={`mt-1 font-mono text-sm font-semibold tabular-nums leading-none ${
                        urgency === 'overdue'
                          ? 'text-[#9F2B2B]'
                          : urgency === 'turn-watch'
                            ? 'text-[#9A5B13]'
                            : 'text-[#181715]'
                      }`}
                    >
                      {elapsedDisplay}
                      {urgency === 'overdue' && (
                        <span className="ml-2 font-sans text-xs font-medium text-[#9F2B2B]">
                          Overdue
                        </span>
                      )}
                      {urgency === 'turn-watch' && (
                        <span className="ml-2 font-sans text-xs font-medium text-[#9A5B13]">
                          Turn watch
                        </span>
                      )}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => onResetTimer(table.id)}
                    aria-label={`Reset timer for Table ${table.label}`}
                    title="Reset timer"
                    className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-[#6E6960] hover:text-[#181715] hover:bg-[#ECE9E2] rounded-lg transition-colors"
                  >
                    <RotateCcw className="w-4 h-4" />
                  </button>
                </div>
              )}

              <button
                type="button"
                onClick={onClose}
                aria-label="Close table details"
                className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-[#78736A] hover:text-[#181715] hover:bg-[#ECE9E2] rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          ) : (
            /* Edit Floor Mode Controls */
            <div className="flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                onClick={() => onToggleMoveMode(table.id)}
                aria-pressed={movingTableId === table.id}
                className={`min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  movingTableId === table.id
                    ? 'bg-[#181715] text-[#FAF9F6] border-[#181715]'
                    : 'bg-white text-[#181715] border-[#D7D2C7] hover:border-[#181715]'
                }`}
              >
                <Move className="w-3.5 h-3.5" />
                {movingTableId === table.id ? 'Tap Grid Cell to Place' : 'Move Table'}
              </button>

              <button
                type="button"
                onClick={() => onDeleteTable(table.id)}
                aria-label={`Remove Table ${table.label}`}
                className="min-h-[38px] inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#9F2B2B] bg-white border border-[#E5C3C0] rounded-lg hover:bg-[#FDF4F3] transition-colors whitespace-nowrap shrink-0"
              >
                <Trash2 className="w-3.5 h-3.5" />
                Remove
              </button>

              <button
                type="button"
                onClick={onClose}
                aria-label="Close table editor"
                className="min-h-[38px] min-w-[38px] inline-flex items-center justify-center text-[#78736A] hover:text-[#181715] hover:bg-[#ECE9E2] rounded-lg transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* Inline Edit Seated Party Form */}
        {!editMode && table.status === 'seated' && editingGuest && (
          <form
            onSubmit={handleSaveSeatedGuest}
            className="mt-3.5 pt-3 border-t border-[#E6E2D8] flex flex-wrap items-center gap-2"
          >
            <label htmlFor="edit-seated-name" className="sr-only">
              Seated guest name
            </label>
            <input
              id="edit-seated-name"
              type="text"
              value={quickName}
              onChange={(e) => setQuickName(e.target.value)}
              placeholder="Party name"
              className="w-40 px-3 py-1.5 min-h-[38px] text-sm bg-white border border-[#D7D2C7] rounded-lg text-[#181715] focus:outline-none focus:ring-2 focus:ring-[#181715]"
            />
            <label htmlFor="edit-seated-size" className="sr-only">
              Seated party size
            </label>
            <select
              id="edit-seated-size"
              value={quickSize}
              onChange={(e) => setQuickSize(Number(e.target.value))}
              className="px-2.5 py-1.5 min-h-[38px] text-sm bg-white border border-[#D7D2C7] rounded-lg text-[#181715] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#181715]"
            >
              {Array.from({ length: 12 }, (_, i) => i + 1).map((n) => (
                <option key={n} value={n}>
                  {n} {n === 1 ? 'guest' : 'guests'}
                </option>
              ))}
            </select>
            <label htmlFor="edit-seated-notes" className="sr-only">
              Table notes
            </label>
            <input
              id="edit-seated-notes"
              type="text"
              value={seatedNotes}
              onChange={(e) => setSeatedNotes(e.target.value)}
              placeholder="Notes (optional)"
              className="w-44 px-3 py-1.5 min-h-[38px] text-sm bg-white border border-[#D7D2C7] rounded-lg text-[#181715] placeholder:text-[#969086] focus:outline-none focus:ring-2 focus:ring-[#181715]"
            />
            <button
              type="submit"
              className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-[#FAF9F6] bg-[#181715] hover:bg-[#2E2C28] rounded-lg transition-colors"
            >
              Save Party
            </button>
            <button
              type="button"
              onClick={() => setEditingGuest(false)}
              className="min-h-[38px] px-3 py-1.5 text-xs font-medium text-[#5C5850] hover:text-[#181715]"
            >
              Cancel
            </button>
          </form>
        )}

        {/* Open Table Quick-Seat & Waitlist Matches */}
        {!editMode && table.status === 'open' && (
          <div className="mt-3.5 pt-3 border-t border-[#E6E2D8] flex flex-wrap items-center justify-between gap-3">
            <form onSubmit={handleQuickSeatSubmit} className="flex flex-wrap items-center gap-2">
              <label htmlFor="quick-seat-name" className="sr-only">
                Guest name
              </label>
              <input
                id="quick-seat-name"
                type="text"
                value={quickName}
                onChange={(e) => setQuickName(e.target.value)}
                placeholder="Walk-in guest name"
                className="w-44 px-3 py-1.5 min-h-[38px] text-sm bg-white border border-[#D7D2C7] rounded-lg text-[#181715] placeholder:text-[#969086] focus:outline-none focus:ring-2 focus:ring-[#181715]"
              />
              <label htmlFor="quick-seat-size" className="sr-only">
                Party size
              </label>
              <select
                id="quick-seat-size"
                value={quickSize}
                onChange={(e) => setQuickSize(Number(e.target.value))}
                className="px-2.5 py-1.5 min-h-[38px] text-sm bg-white border border-[#D7D2C7] rounded-lg text-[#181715] font-mono tabular-nums focus:outline-none focus:ring-2 focus:ring-[#181715]"
              >
                {Array.from({ length: Math.min(12, table.seats) }, (_, i) => i + 1).map((n) => (
                  <option key={n} value={n}>
                    {n} {n === 1 ? 'guest' : 'guests'}
                  </option>
                ))}
              </select>
              <button
                type="submit"
                className="min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-[#FAF9F6] bg-[#181715] hover:bg-[#2E2C28] rounded-lg transition-colors whitespace-nowrap shrink-0"
              >
                Seat Direct
              </button>
            </form>

            {compatibleWaitlist.length > 0 && (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs text-[#78736A]">From waitlist:</span>
                {compatibleWaitlist.map((party) => (
                  <button
                    key={party.id}
                    type="button"
                    onClick={() => onSeatWaitlistParty(party.id, table.id)}
                    className="min-h-[36px] px-3 py-1 text-xs font-semibold text-[#181715] bg-[#ECE9E2] hover:bg-[#E1DDD3] rounded-lg transition-colors whitespace-nowrap shrink-0"
                  >
                    Seat {party.partyName} ({party.partySize})
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Clearing Quick Action */}
        {!editMode && table.status === 'clearing' && (
          <div className="mt-3.5 pt-3 border-t border-[#E6E2D8] flex flex-wrap items-center justify-between gap-3">
            <span className="text-xs text-[#6E6960]">
              Clearing for{' '}
              <span className="font-mono tabular-nums text-[#181715] font-medium">
                {elapsedDisplay}
              </span>
            </span>
            <button
              type="button"
              onClick={() => onChangeStatus(table.id, 'open')}
              className="min-h-[38px] inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-[#2D6A4F] hover:bg-[#23543E] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Check className="w-3.5 h-3.5" />
              Mark Table Open
            </button>
          </div>
        )}

        {/* Edit Mode Property Controls */}
        {editMode && (
          <div className="mt-3.5 pt-3 border-t border-[#E6E2D8] flex flex-wrap items-end gap-4">
            <div className="flex items-end gap-2">
              <div>
                <label htmlFor="edit-table-label" className="block text-[11px] font-medium text-[#6E6960] mb-1">
                  Table Label
                </label>
                <input
                  id="edit-table-label"
                  type="text"
                  maxLength={8}
                  value={editLabel}
                  onChange={(e) => setEditLabel(e.target.value)}
                  onBlur={handleLabelSave}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') handleLabelSave();
                  }}
                  className="w-24 px-2.5 py-1.5 min-h-[36px] text-sm font-mono bg-white border border-[#D7D2C7] rounded-lg text-[#181715] focus:outline-none focus:ring-2 focus:ring-[#181715]"
                />
              </div>
              <button
                type="button"
                onClick={handleLabelSave}
                className="min-h-[36px] px-3 py-1.5 text-xs font-semibold text-[#181715] bg-[#ECE9E2] hover:bg-[#E1DDD3] rounded-lg transition-colors"
              >
                Rename
              </button>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-[#6E6960] mb-1">Seats</span>
              <div className="inline-flex items-center p-0.5 bg-[#ECE9E2] rounded-lg">
                {[2, 4, 6, 8].map((count) => (
                  <button
                    key={count}
                    type="button"
                    onClick={() => handleSeatCountChange(count)}
                    className={`min-h-[32px] px-2.5 py-1 text-xs font-mono tabular-nums rounded-md transition-colors ${
                      table.seats === count
                        ? 'bg-white text-[#181715] font-semibold shadow-xs'
                        : 'text-[#5C5850] hover:text-[#181715]'
                    }`}
                  >
                    {count}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <span className="block text-[11px] font-medium text-[#6E6960] mb-1">Shape</span>
              <div className="inline-flex items-center p-0.5 bg-[#ECE9E2] rounded-lg">
                {SHAPE_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    type="button"
                    onClick={() => handleShapeChange(opt.value)}
                    className={`min-h-[32px] px-2.5 py-1 text-xs rounded-md transition-colors whitespace-nowrap ${
                      table.shape === opt.value
                        ? 'bg-white text-[#181715] font-semibold shadow-xs'
                        : 'text-[#5C5850] hover:text-[#181715]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label htmlFor="edit-table-room" className="block text-[11px] font-medium text-[#6E6960] mb-1">
                Room
              </label>
              <select
                id="edit-table-room"
                value={table.room}
                onChange={(e) => handleRoomChange(e.target.value as RoomId)}
                className="min-h-[36px] px-2.5 py-1.5 text-xs bg-white border border-[#D7D2C7] rounded-lg text-[#181715] focus:outline-none focus:ring-2 focus:ring-[#181715]"
              >
                <option value="main">Main Dining</option>
                <option value="patio">Patio</option>
                <option value="bar">Bar Lounge</option>
              </select>
            </div>

            {editError && (
              <p role="alert" className="text-xs text-[#9F2B2B] font-medium w-full">
                {editError}
              </p>
            )}
          </div>
        )}
      </section>
    </>
  );
}

import { useState } from 'react';
import { RotateCcw, Plus, X, ArrowRight } from 'lucide-react';
import type {
  DiningTable,
  RoomId,
  TablePreset,
  WaitlistEntry,
} from '../types/hostStand';
import {
  GRID_COLS,
  GRID_ROWS,
  ROOM_LABELS,
  TABLE_PRESETS,
  canPlaceTable,
  formatElapsedTime,
  getCompatibleOpenTables,
  getElapsedMinutes,
  getSeatingUrgency,
  type SeatingUrgency,
} from '../utils/floorLogic';

interface FloorGridProps {
  room: RoomId;
  allTables: DiningTable[];
  now: number;
  editMode: boolean;
  selectedTableId: string | null;
  movingTableId: string | null;
  selectedPreset: TablePreset;
  assigningParty: WaitlistEntry | null;
  onSelectPreset: (preset: TablePreset) => void;
  onSelectTable: (tableId: string) => void;
  onCycleTableStatus: (tableId: string) => void;
  onPlaceTable: (col: number, row: number) => void;
  onMoveTable: (tableId: string, col: number, row: number) => void;
  onAssignPartyToTable: (partyId: string, tableId: string) => void;
  onCancelAssign: () => void;
  onSwitchRoom: (room: RoomId) => void;
  onResetDemo: () => void;
}

const COL_LABELS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J'];

const ROOM_LANDMARKS: Record<
  RoomId,
  { top: string; bottomLeft: string; bottomRight: string; hasBarCounter?: boolean; hasWindowWall?: boolean }
> = {
  main: {
    top: 'Street Window Wall',
    bottomLeft: 'Host Podium · Entrance',
    bottomRight: 'Kitchen Pass',
    hasWindowWall: true,
  },
  patio: {
    top: 'Cedar Garden Trellis',
    bottomLeft: 'Dining Room French Doors',
    bottomRight: 'Outdoor Service Bar',
  },
  bar: {
    top: 'Marble Bar Counter',
    bottomLeft: 'Front Entrance',
    bottomRight: 'Dining Room Archway',
    hasBarCounter: true,
  },
};

function ChairFurniture({
  seats,
  shape,
  status,
  urgency,
}: {
  seats: number;
  shape: DiningTable['shape'];
  status: DiningTable['status'];
  urgency: SeatingUrgency;
}) {
  const tone =
    status === 'open'
      ? 'bg-[#C8C2B6]'
      : status === 'clearing'
        ? 'bg-[#D3A15C]'
        : urgency === 'overdue'
          ? 'bg-[#A63A32]'
          : urgency === 'turn-watch'
            ? 'bg-[#B87324]'
            : 'bg-[#4E4B45]';

  if (shape === 'booth') {
    return (
      <>
        <span
          aria-hidden="true"
          className={`absolute -top-[6px] inset-x-2.5 h-[5px] rounded-t-md rounded-b-xs ${tone}`}
        />
        <span
          aria-hidden="true"
          className={`absolute -bottom-[6px] inset-x-2.5 h-[5px] rounded-b-md rounded-t-xs ${tone}`}
        />
      </>
    );
  }

  if (shape === 'rect') {
    const perSide = seats >= 8 ? 3 : 2;
    return (
      <>
        <div aria-hidden="true" className="absolute -top-[6px] inset-x-4 flex justify-around">
          {Array.from({ length: perSide }).map((_, i) => (
            <span key={`t-${i}`} className={`w-5 h-[4px] rounded-full ${tone}`} />
          ))}
        </div>
        <div aria-hidden="true" className="absolute -bottom-[6px] inset-x-4 flex justify-around">
          {Array.from({ length: perSide }).map((_, i) => (
            <span key={`b-${i}`} className={`w-5 h-[4px] rounded-full ${tone}`} />
          ))}
        </div>
        {seats >= 6 && (
          <>
            <span
              aria-hidden="true"
              className={`absolute -left-[6px] top-1/2 -translate-y-1/2 w-[4px] h-5 rounded-full ${tone}`}
            />
            <span
              aria-hidden="true"
              className={`absolute -right-[6px] top-1/2 -translate-y-1/2 w-[4px] h-5 rounded-full ${tone}`}
            />
          </>
        )}
      </>
    );
  }

  if (seats <= 2) {
    return (
      <>
        <span
          aria-hidden="true"
          className={`absolute -left-[6px] top-1/2 -translate-y-1/2 w-[4px] h-5 rounded-full ${tone}`}
        />
        <span
          aria-hidden="true"
          className={`absolute -right-[6px] top-1/2 -translate-y-1/2 w-[4px] h-5 rounded-full ${tone}`}
        />
      </>
    );
  }

  return (
    <>
      <span
        aria-hidden="true"
        className={`absolute -top-[6px] left-1/2 -translate-x-1/2 w-5 h-[4px] rounded-full ${tone}`}
      />
      <span
        aria-hidden="true"
        className={`absolute -bottom-[6px] left-1/2 -translate-x-1/2 w-5 h-[4px] rounded-full ${tone}`}
      />
      <span
        aria-hidden="true"
        className={`absolute -left-[6px] top-1/2 -translate-y-1/2 w-[4px] h-5 rounded-full ${tone}`}
      />
      <span
        aria-hidden="true"
        className={`absolute -right-[6px] top-1/2 -translate-y-1/2 w-[4px] h-5 rounded-full ${tone}`}
      />
    </>
  );
}

export function FloorGrid({
  room,
  allTables,
  now,
  editMode,
  selectedTableId,
  movingTableId,
  selectedPreset,
  assigningParty,
  onSelectPreset,
  onSelectTable,
  onCycleTableStatus,
  onPlaceTable,
  onMoveTable,
  onAssignPartyToTable,
  onCancelAssign,
  onSwitchRoom,
  onResetDemo,
}: FloorGridProps) {
  const [hoverCell, setHoverCell] = useState<{ col: number; row: number } | null>(null);
  const [draggingTableId, setDraggingTableId] = useState<string | null>(null);

  const roomTables = allTables.filter((t) => t.room === room);
  const activeMoveId = draggingTableId || movingTableId;
  const movingTable = activeMoveId ? allTables.find((t) => t.id === activeMoveId) ?? null : null;

  const occupiedKeys = new Set<string>();
  for (const t of roomTables) {
    for (let dc = 0; dc < t.colSpan; dc += 1) {
      for (let dr = 0; dr < t.rowSpan; dr += 1) {
        occupiedKeys.add(`${t.col + dc}:${t.row + dr}`);
      }
    }
  }

  const allCompatibleForParty = assigningParty
    ? getCompatibleOpenTables(allTables, assigningParty.partySize, assigningParty.roomPreference)
    : [];
  const roomCompatibleIds = new Set(
    allCompatibleForParty.filter((t) => t.room === room).map((t) => t.id)
  );
  const otherRoomMatch =
    assigningParty && roomCompatibleIds.size === 0
      ? allCompatibleForParty.find((t) => t.room !== room) ?? null
      : null;

  const landmarks = ROOM_LANDMARKS[room];

  const handleCellClick = (col: number, row: number) => {
    if (!editMode) return;
    setHoverCell(null);
    if (movingTableId) {
      onMoveTable(movingTableId, col, row);
      return;
    }
    onPlaceTable(col, row);
  };

  const canHoverFit = (col: number, row: number): boolean => {
    if (movingTable) {
      return canPlaceTable(allTables, {
        room,
        col,
        row,
        colSpan: movingTable.colSpan,
        rowSpan: movingTable.rowSpan,
        excludeId: movingTable.id,
      });
    }
    return canPlaceTable(allTables, {
      room,
      col,
      row,
      colSpan: selectedPreset.colSpan,
      rowSpan: selectedPreset.rowSpan,
    });
  };

  return (
    <div className="flex-1 flex flex-col min-h-0">
      {/* Contextual Banner: Seating Assignment Mode */}
      {assigningParty && (
        <div
          role="status"
          className="px-4 lg:px-6 py-2.5 bg-[#EBF3EE] border-b border-[#C5DDD0] flex flex-wrap items-center justify-between gap-3"
        >
          <div className="text-[13px] text-[#143927]">
            <span className="font-semibold">Seating {assigningParty.partyName}</span>
            <span className="text-[#26593F]">
              {' '}
              · {assigningParty.partySize} {assigningParty.partySize === 1 ? 'guest' : 'guests'}
              {roomCompatibleIds.size > 0
                ? ' — Tap a highlighted open table.'
                : ' — No open tables fit in this room.'}
            </span>
          </div>
          <div className="flex items-center gap-2">
            {otherRoomMatch && (
              <button
                type="button"
                onClick={() => onSwitchRoom(otherRoomMatch.room)}
                className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-semibold text-[#143927] bg-white border border-[#B0CEBE] rounded-lg hover:bg-[#F5FAF7] transition-colors whitespace-nowrap"
              >
                Open in {ROOM_LABELS[otherRoomMatch.room]}
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={onCancelAssign}
              className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-[#181715] bg-white border border-[#D8D3C8] rounded-lg hover:bg-[#FAF9F6] transition-colors whitespace-nowrap"
            >
              <X className="w-3.5 h-3.5" />
              Cancel
            </button>
          </div>
        </div>
      )}

      {/* Contextual Toolbar: Edit Floor Palette */}
      {editMode && (
        <div className="px-4 lg:px-6 py-2.5 bg-[#ECEAE4] border-b border-[#DED9CE] flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-medium text-[#5C5850] mr-1">Add table:</span>
            <div role="group" aria-label="Table size presets" className="flex flex-wrap items-center gap-1.5">
              {TABLE_PRESETS.map((preset) => {
                const active = selectedPreset.id === preset.id && !movingTableId;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={active}
                    onClick={() => onSelectPreset(preset)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                      active
                        ? 'bg-[#181715] text-[#FAF9F6] border-[#181715]'
                        : 'bg-[#FAF9F6] text-[#3F3D38] border-[#D7D2C7] hover:border-[#181715]'
                    }`}
                  >
                    <Plus className="w-3 h-3" />
                    {preset.name}
                  </button>
                );
              })}
            </div>
          </div>

          <button
            type="button"
            onClick={onResetDemo}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#5C5850] hover:text-[#181715] hover:bg-[#FAF9F6] rounded-lg transition-colors whitespace-nowrap shrink-0"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Reset Layout
          </button>
        </div>
      )}

      {/* Architectural Dining Room Canvas */}
      <div className="flex-1 overflow-auto px-4 py-4 lg:px-7 lg:py-5 bg-[#F4F3EF]">
        <div className="min-w-[660px] max-w-[1040px] mx-auto">
          {/* Room Header & Architectural North Wall */}
          <div className="flex items-baseline justify-between mb-2 px-1">
            <div className="flex items-baseline gap-2.5">
              <h1 className="font-display text-[17px] font-semibold tracking-[-0.015em] text-[#181715]">
                {ROOM_LABELS[room]}
              </h1>
              <span className="text-xs text-[#78736A] font-mono tabular-nums">
                {roomTables.length} {roomTables.length === 1 ? 'table' : 'tables'}
              </span>
            </div>
            <span className="text-[11px] font-medium tracking-[0.04em] text-[#847E74]">
              {landmarks.top}
            </span>
          </div>

          {/* Architectural Room Shell */}
          <div className="relative rounded-2xl border border-[#DDD8CE] bg-[#FAF9F6] shadow-[0_1px_3px_rgba(24,23,21,0.04)] overflow-hidden">
            {/* Architectural Top Wall Treatment (Window Mullions or Bar Counter) */}
            {landmarks.hasWindowWall && (
              <div
                aria-hidden="true"
                className="h-[5px] w-full border-b border-[#CFC9BC] bg-[repeating-linear-gradient(to_right,#E8E4DA_0,#E8E4DA_68px,#BDB6A8_68px,#BDB6A8_72px)]"
              />
            )}
            {landmarks.hasBarCounter && (
              <div
                aria-hidden="true"
                className="h-5 w-full bg-[#E9E5DC] border-b border-[#D2CCC0] flex items-center justify-around px-16"
              >
                {Array.from({ length: 8 }).map((_, i) => (
                  <span
                    key={i}
                    className="w-3 h-3 rounded-full border border-[#B9B2A4] bg-[#FAF9F6]"
                  />
                ))}
              </div>
            )}

            <div className="p-3.5 lg:p-5 floor-architectural-canvas">
              {/* Coordinate labels only shown in Edit Floor Mode for clean architectural service view */}
              {editMode && (
                <div
                  className="grid gap-2 mb-1.5 pl-6"
                  style={{ gridTemplateColumns: `repeat(${GRID_COLS}, minmax(0, 1fr))` }}
                >
                  {COL_LABELS.map((letter) => (
                    <div
                      key={letter}
                      className="text-center text-[10px] font-mono text-[#948E83] select-none"
                    >
                      {letter}
                    </div>
                  ))}
                </div>
              )}

              <div className={editMode ? 'grid grid-cols-[18px_1fr] gap-1.5' : ''}>
                {editMode && (
                  <div
                    className="grid gap-2"
                    style={{ gridTemplateRows: `repeat(${GRID_ROWS}, 74px)` }}
                  >
                    {Array.from({ length: GRID_ROWS }, (_, r) => (
                      <div
                        key={r}
                        className="flex items-center justify-center text-[10px] font-mono text-[#948E83] select-none"
                      >
                        {r + 1}
                      </div>
                    ))}
                  </div>
                )}

                {/* Dining Floor Spatial Grid */}
                <div
                  data-testid="dining-floor-grid"
                  className="relative"
                  onMouseLeave={() => setHoverCell(null)}
                >
                  <div
                    className="grid gap-2 relative"
                    style={{
                      gridTemplateColumns: `repeat(${GRID_COLS}, minmax(0, 1fr))`,
                      gridTemplateRows: `repeat(${GRID_ROWS}, 74px)`,
                    }}
                  >
                    {/* Blueprint Placement Cells — strictly in Edit Mode */}
                    {editMode &&
                      Array.from({ length: GRID_ROWS }, (_, row) =>
                        Array.from({ length: GRID_COLS }, (_, col) => {
                          const key = `${col}:${row}`;
                          const coord = `${COL_LABELS[col]}${row + 1}`;
                          const isOccupied = occupiedKeys.has(key);
                          if (isOccupied && !activeMoveId) return null;

                          const isHovered =
                            hoverCell !== null && hoverCell.col === col && hoverCell.row === row;
                          const validDrop = isHovered ? canHoverFit(col, row) : false;

                          return (
                            <button
                              key={key}
                              type="button"
                              aria-label={
                                movingTable
                                  ? `Move ${movingTable.label} to ${coord}`
                                  : `Place ${selectedPreset.name} at ${coord}`
                              }
                              onMouseEnter={() => setHoverCell({ col, row })}
                              onClick={() => handleCellClick(col, row)}
                              onDragOver={(e) => {
                                e.preventDefault();
                                setHoverCell({ col, row });
                              }}
                              onDrop={(e) => {
                                e.preventDefault();
                                const droppedId = e.dataTransfer.getData('text/plain');
                                if (droppedId) {
                                  onMoveTable(droppedId, col, row);
                                }
                                setDraggingTableId(null);
                                setHoverCell(null);
                              }}
                              style={{
                                gridColumnStart: col + 1,
                                gridRowStart: row + 1,
                              }}
                              className={`rounded-xl border border-dashed transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] ${
                                isHovered
                                  ? validDrop
                                    ? 'bg-[#EBF3EE] border-[#2D6A4F]'
                                    : 'bg-[#FBECEA] border-[#B43C32]'
                                  : 'border-[#DCD6C9] hover:border-[#ABA395] bg-[#FAF9F6]/65'
                              }`}
                            />
                          );
                        })
                      )}

                    {/* Placed Architectural Tables */}
                    {roomTables.map((table) => {
                      const isSelected = selectedTableId === table.id;
                      const isMoving = movingTableId === table.id;
                      const isCompatibleTarget = assigningParty
                        ? roomCompatibleIds.has(table.id)
                        : false;
                      const isDimmed = Boolean(assigningParty && !isCompatibleTarget);
                      const urgency =
                        table.status === 'seated'
                          ? getSeatingUrgency(table.seatedAt, now)
                          : 'nominal';
                      const elapsedMins =
                        table.status === 'seated' ? getElapsedMinutes(table.seatedAt, now) : 0;
                      const turnProgress = Math.min(100, Math.round((elapsedMins / 90) * 100));
                      const timerText =
                        table.status === 'seated'
                          ? formatElapsedTime(table.seatedAt, now)
                          : table.status === 'clearing'
                            ? formatElapsedTime(table.clearingAt, now)
                            : null;

                      const shapeRadius =
                        table.shape === 'round'
                          ? 'rounded-full'
                          : table.shape === 'booth'
                            ? 'rounded-2xl'
                            : 'rounded-xl';

                      // Refined Hospitality Material States:
                      // Open = Crisp Ivory with sage-forest contour
                      // Seated = Deep Obsidian-Ink (or warm crimson when overdue) with ivory typography
                      // Clearing = Diagonal-hatched warm linen-ochre
                      const surfaceStyles =
                        table.status === 'open'
                          ? 'bg-white border-[#2D6A4F]/75 text-[#181715] shadow-[0_2px_6px_rgba(24,23,21,0.06)] hover:border-[#2D6A4F] hover:shadow-[0_4px_12px_rgba(24,23,21,0.09)]'
                          : table.status === 'clearing'
                            ? 'table-clearing-hatch border-dashed border-[#B46914] text-[#693A06] hover:brightness-[0.98]'
                            : urgency === 'overdue'
                              ? 'bg-[#7F231E] border-[#661A16] text-[#FAF9F6] shadow-[0_3px_10px_rgba(127,35,30,0.22)] hover:bg-[#6D1D18]'
                              : urgency === 'turn-watch'
                                ? 'bg-[#2C241B] border-[#B87324] text-[#FAF9F6] shadow-[0_3px_10px_rgba(24,23,21,0.18)] hover:bg-[#382E22]'
                                : 'bg-[#1E1D1B] border-[#1E1D1B] text-[#FAF9F6] shadow-[0_3px_10px_rgba(24,23,21,0.16)] hover:bg-[#2B2926]';

                      const accessibleLabel = [
                        `Table ${table.label}`,
                        `${table.seats} seats`,
                        table.status === 'open'
                          ? 'Open'
                          : table.status === 'clearing'
                            ? `Clearing ${timerText}`
                            : `Seated ${table.partyName || 'Walk-in'} party of ${table.partySize ?? table.seats} elapsed ${timerText}`,
                        isCompatibleTarget && assigningParty
                          ? `Click to seat ${assigningParty.partyName}`
                          : '',
                      ]
                        .filter(Boolean)
                        .join(', ');

                      return (
                        <button
                          key={table.id}
                          type="button"
                          draggable={editMode}
                          onDragStart={(e) => {
                            if (!editMode) return;
                            e.dataTransfer.setData('text/plain', table.id);
                            e.dataTransfer.effectAllowed = 'move';
                            setDraggingTableId(table.id);
                          }}
                          onDragEnd={() => {
                            setDraggingTableId(null);
                            setHoverCell(null);
                          }}
                          onClick={() => {
                            if (assigningParty && isCompatibleTarget) {
                              onAssignPartyToTable(assigningParty.id, table.id);
                              return;
                            }
                            onSelectTable(table.id);
                          }}
                          onDoubleClick={() => {
                            if (!editMode && !assigningParty) {
                              onCycleTableStatus(table.id);
                            }
                          }}
                          aria-label={accessibleLabel}
                          aria-pressed={isSelected}
                          data-table-id={table.id}
                          data-table-status={table.status}
                          style={{
                            gridColumn: `${table.col + 1} / span ${table.colSpan}`,
                            gridRow: `${table.row + 1} / span ${table.rowSpan}`,
                          }}
                          className={`group relative z-10 m-0.5 flex flex-col items-center justify-center px-2.5 py-1 border-[1.5px] transition-all duration-150 select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] focus-visible:ring-offset-2 focus-visible:ring-offset-[#FAF9F6] active:scale-[0.98] ${shapeRadius} ${surfaceStyles} ${
                            isSelected
                              ? 'ring-2 ring-[#C9A25B] ring-offset-2 ring-offset-[#FAF9F6]'
                              : isCompatibleTarget
                                ? 'ring-2 ring-[#2D6A4F] ring-offset-2 ring-offset-[#FAF9F6] bg-[#F2F8F4]'
                                : ''
                          } ${isMoving ? 'opacity-55 ring-2 ring-dashed ring-[#181715]' : ''} ${
                            isDimmed ? 'opacity-30' : ''
                          } ${editMode ? 'cursor-grab active:cursor-grabbing' : 'cursor-pointer'}`}
                        >
                          <ChairFurniture
                            seats={table.seats}
                            shape={table.shape}
                            status={table.status}
                            urgency={urgency}
                          />

                          {/* Table Number & Capacity */}
                          <div className="flex items-baseline gap-1 leading-none">
                            <span
                              className={`font-sans text-[12px] font-bold tracking-tight ${
                                table.status === 'seated' ? 'text-[#FAF9F6]' : 'text-[#181715]'
                              }`}
                            >
                              {table.label}
                            </span>
                            <span
                              className={`font-mono text-[10px] tabular-nums ${
                                table.status === 'seated' ? 'text-[#B5B0A6]' : 'text-[#7A756C]'
                              }`}
                            >
                              {table.seats}p
                            </span>
                          </div>

                          {/* Status / Guest / Timer */}
                          {isCompatibleTarget && assigningParty ? (
                            <span className="mt-1 text-[11px] font-semibold text-[#1E563D] leading-tight">
                              Seat here
                            </span>
                          ) : table.status === 'open' ? (
                            <span className="mt-1 text-[11px] font-medium text-[#2D6A4F] leading-tight">
                              Open
                            </span>
                          ) : table.status === 'clearing' ? (
                            <>
                              <span className="mt-0.5 text-[10px] font-semibold text-[#8A4F0B] leading-tight">
                                Clearing
                              </span>
                              <span className="font-mono text-[10px] text-[#7A450A] tabular-nums leading-tight">
                                {timerText}
                              </span>
                            </>
                          ) : (
                            <>
                              <span className="mt-0.5 max-w-full truncate text-[11px] font-medium text-[#ECE9E2] leading-tight">
                                {table.partyName || 'Walk-in'}
                              </span>
                              <span
                                className={`font-mono text-[10px] font-medium tabular-nums leading-tight ${
                                  urgency === 'overdue'
                                    ? 'text-[#FFD7D4]'
                                    : urgency === 'turn-watch'
                                      ? 'text-[#F6C87E]'
                                      : 'text-[#C9A25B]'
                                }`}
                              >
                                {timerText}
                              </span>

                              {/* Micro Turn-Duration Bar inside non-round Seated Tables */}
                              {table.shape !== 'round' && (
                                <span
                                  aria-hidden="true"
                                  className="absolute bottom-1.5 inset-x-3 h-[2px] rounded-full bg-white/15 overflow-hidden"
                                >
                                  <span
                                    className={`block h-full rounded-full ${
                                      urgency === 'overdue'
                                        ? 'bg-[#F08C85]'
                                        : urgency === 'turn-watch'
                                          ? 'bg-[#E5A74B]'
                                          : 'bg-[#C9A25B]'
                                    }`}
                                    style={{ width: `${turnProgress}%` }}
                                  />
                                </span>
                              )}
                            </>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>
            </div>

            {/* Architectural Footer Bar inside Room Frame */}
            <div className="px-4 py-2.5 bg-[#F6F4EE] border-t border-[#E6E2D8] flex flex-wrap items-center justify-between gap-3 text-[11px] text-[#6E6960]">
              <div className="flex items-center gap-3">
                <span>{landmarks.bottomLeft}</span>
                <span aria-hidden="true" className="text-[#C7C1B5]">
                  ·
                </span>
                <span>{landmarks.bottomRight}</span>
              </div>

              <div className="flex flex-wrap items-center gap-3.5">
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-[3px] border border-[#2D6A4F] bg-white"
                  />
                  Open
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-[3px] bg-[#1E1D1B]"
                  />
                  Seated
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-[3px] border border-dashed border-[#B46914] bg-[#FBF3E4]"
                  />
                  Clearing
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span
                    aria-hidden="true"
                    className="w-2.5 h-2.5 rounded-[3px] bg-[#7F231E]"
                  />
                  Overdue (105m+)
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

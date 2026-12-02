import { useState, useEffect, useCallback } from 'react';
import { LayoutGrid, SlidersHorizontal } from 'lucide-react';
import type {
  DiningTable,
  FloorViewId,
  HostStandState,
  NewWaitlistInput,
  PartySizeBucket,
  RoomId,
  TablePreset,
  TableStatus,
  WaitlistEntry,
} from './types/hostStand';
import {
  ROOM_LABELS,
  TABLE_PRESETS,
  canPlaceTable,
  computeFloorMetrics,
  getCompatibleOpenTables,
  getNextCycledStatus,
  getNextTableLabel,
  seatWaitlistParty,
  transitionTableStatus,
  updateSeatedPartyDetails,
} from './utils/floorLogic';
import { createSeedState } from './data/seedState';
import {
  clearHostStandState,
  loadHostStandState,
  saveHostStandState,
} from './utils/storage';
import { TopBar } from './components/TopBar';
import { OfflineBanner } from './components/OfflineBanner';
import { PWAInstallButton } from './components/PWAInstallButton';
import { MobileBottomNav, type MobileTabId } from './components/MobileBottomNav';
import { FloorGrid } from './components/FloorGrid';
import { TableInspector } from './components/TableInspector';
import { AllTablesDirectory } from './components/AllTablesDirectory';
import { WaitlistBoard } from './components/WaitlistBoard';
import { WalkInModal } from './components/WalkInModal';

const MOBILE_ROOMS: { id: RoomId; label: string }[] = [
  { id: 'main', label: 'Main Dining' },
  { id: 'patio', label: 'Patio' },
  { id: 'bar', label: 'Bar Lounge' },
];

export default function App() {
  const [state, setState] = useState<HostStandState>(() => loadHostStandState());
  const [now, setNow] = useState<number>(() => Date.now());
  const [activeView, setActiveView] = useState<FloorViewId>('main');
  const [lastRoom, setLastRoom] = useState<RoomId>('main');
  const [editMode, setEditMode] = useState(false);
  const [selectedTableId, setSelectedTableId] = useState<string | null>(null);
  const [movingTableId, setMovingTableId] = useState<string | null>(null);
  const [selectedPreset, setSelectedPreset] = useState<TablePreset>(TABLE_PRESETS[1]);
  const [assigningPartyId, setAssigningPartyId] = useState<string | null>(null);

  const [sizeBucket, setSizeBucket] = useState<PartySizeBucket>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editingEntry, setEditingEntry] = useState<WaitlistEntry | null>(null);
  const [mobileTab, setMobileTab] = useState<MobileTabId>('floor');
  const [feedbackNotice, setFeedbackNotice] = useState<string | null>(null);

  // Live 1-second clock for elapsed seating, clearing, and waitlist timers
  useEffect(() => {
    const interval = window.setInterval(() => {
      setNow(Date.now());
    }, 1000);
    return () => window.clearInterval(interval);
  }, []);

  // Persist floor & waitlist changes to localStorage
  useEffect(() => {
    saveHostStandState(state);
  }, [state]);

  // Auto-dismiss transient operational notices
  useEffect(() => {
    if (!feedbackNotice) return;
    const t = window.setTimeout(() => setFeedbackNotice(null), 4000);
    return () => window.clearTimeout(t);
  }, [feedbackNotice]);

  const activeRoom: RoomId = activeView === 'all' ? lastRoom : activeView;
  const selectedTable = selectedTableId
    ? state.tables.find((t) => t.id === selectedTableId) ?? null
    : null;
  const assigningParty = assigningPartyId
    ? state.waitlist.find((w) => w.id === assigningPartyId) ?? null
    : null;

  const metrics = computeFloorMetrics(
    state.tables,
    state.waitlist,
    activeView === 'all' ? undefined : activeView
  );

  const handleSelectView = useCallback((view: FloorViewId) => {
    setActiveView(view);
    setMovingTableId(null);
    if (view === 'all') {
      setEditMode(false);
      setSelectedTableId(null);
      setMobileTab('tables');
    } else {
      setLastRoom(view);
      setMobileTab('floor');
    }
  }, []);

  const handleSelectMobileTab = useCallback(
    (tab: MobileTabId) => {
      setMobileTab(tab);
      if (tab === 'tables') {
        setActiveView('all');
        setEditMode(false);
        setSelectedTableId(null);
      } else if (tab === 'floor') {
        if (activeView === 'all') {
          setActiveView(lastRoom);
        }
      }
    },
    [activeView, lastRoom]
  );

  const handleToggleEditMode = useCallback(
    (nextEdit: boolean) => {
      setEditMode(nextEdit);
      setMovingTableId(null);
      if (nextEdit) {
        setAssigningPartyId(null);
        if (activeView === 'all') {
          setActiveView(lastRoom);
        }
        setMobileTab('floor');
      }
    },
    [activeView, lastRoom]
  );

  const handleChangeTableStatus = useCallback(
    (
      tableId: string,
      status: TableStatus,
      details?: { partyName?: string; partySize?: number; notes?: string | null }
    ) => {
      const ts = Date.now();
      setNow(ts);
      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) =>
          t.id === tableId ? transitionTableStatus(t, status, ts, details) : t
        ),
      }));
    },
    []
  );

  const handleUpdateSeatedParty = useCallback(
    (
      tableId: string,
      details: { partyName: string; partySize: number; notes?: string | null }
    ) => {
      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) =>
          t.id === tableId ? updateSeatedPartyDetails(t, details) : t
        ),
      }));
      setFeedbackNotice(`Updated party details for ${details.partyName.trim() || 'Walk-in'}.`);
    },
    []
  );

  const handleCycleTableStatus = useCallback((tableId: string) => {
    const ts = Date.now();
    setNow(ts);
    setState((prev) => ({
      ...prev,
      tables: prev.tables.map((t) =>
        t.id === tableId ? transitionTableStatus(t, getNextCycledStatus(t.status), ts) : t
      ),
    }));
  }, []);

  const handleResetTimer = useCallback((tableId: string) => {
    const ts = Date.now();
    setNow(ts);
    setState((prev) => ({
      ...prev,
      tables: prev.tables.map((t) => {
        if (t.id !== tableId) return t;
        if (t.status === 'seated') return { ...t, seatedAt: ts };
        if (t.status === 'clearing') return { ...t, clearingAt: ts };
        return t;
      }),
    }));
  }, []);

  const handlePlaceTable = useCallback(
    (col: number, row: number) => {
      if (activeView === 'all') return;
      const candidate = {
        room: activeView,
        col,
        row,
        colSpan: selectedPreset.colSpan,
        rowSpan: selectedPreset.rowSpan,
      };
      if (!canPlaceTable(state.tables, candidate)) {
        setFeedbackNotice(`Not enough open space at that cell for a ${selectedPreset.name}.`);
        return;
      }

      const newLabel = getNextTableLabel(state.tables, activeView);
      const newTable: DiningTable = {
        id: `tbl-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        label: newLabel,
        room: activeView,
        col,
        row,
        colSpan: selectedPreset.colSpan,
        rowSpan: selectedPreset.rowSpan,
        seats: selectedPreset.seats,
        shape: selectedPreset.shape,
        status: 'open',
        seatedAt: null,
        clearingAt: null,
        partyName: null,
        partySize: null,
        notes: null,
      };

      setState((prev) => ({
        ...prev,
        tables: [...prev.tables, newTable],
      }));
      setSelectedTableId(newTable.id);
      setFeedbackNotice(`Placed Table ${newLabel} (${selectedPreset.seats} seats).`);
    },
    [activeView, selectedPreset, state.tables]
  );

  const handleMoveTable = useCallback(
    (tableId: string, col: number, row: number) => {
      const target = state.tables.find((t) => t.id === tableId);
      if (!target) return;

      const fits = canPlaceTable(state.tables, {
        room: target.room,
        col,
        row,
        colSpan: target.colSpan,
        rowSpan: target.rowSpan,
        excludeId: target.id,
      });

      if (!fits) {
        setFeedbackNotice(
          `Cannot move Table ${target.label} there — space is occupied or out of bounds.`
        );
        return;
      }

      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) => (t.id === tableId ? { ...t, col, row } : t)),
      }));
      setMovingTableId(null);
      setSelectedTableId(tableId);
    },
    [state.tables]
  );

  const handleUpdateTableProps = useCallback(
    (
      tableId: string,
      patch: Partial<Pick<DiningTable, 'label' | 'seats' | 'shape' | 'colSpan' | 'rowSpan' | 'room'>>
    ): string | null => {
      const target = state.tables.find((t) => t.id === tableId);
      if (!target) return 'Table not found.';

      const nextRoom = patch.room ?? target.room;
      const nextColSpan = patch.colSpan ?? target.colSpan;
      const nextRowSpan = patch.rowSpan ?? target.rowSpan;

      let nextCol = target.col;
      let nextRow = target.row;
      if (
        !canPlaceTable(state.tables, {
          room: nextRoom,
          col: nextCol,
          row: nextRow,
          colSpan: nextColSpan,
          rowSpan: nextRowSpan,
          excludeId: target.id,
        })
      ) {
        if (patch.room && patch.room !== target.room) {
          let placed = false;
          for (let r = 0; r < 6 && !placed; r += 1) {
            for (let c = 0; c < 10 && !placed; c += 1) {
              if (
                canPlaceTable(state.tables, {
                  room: nextRoom,
                  col: c,
                  row: r,
                  colSpan: nextColSpan,
                  rowSpan: nextRowSpan,
                  excludeId: target.id,
                })
              ) {
                nextCol = c;
                nextRow = r;
                placed = true;
              }
            }
          }
          if (!placed) return `No open floor space in ${ROOM_LABELS[nextRoom]}.`;
        } else {
          return 'Insufficient adjacent space on the grid for this table size.';
        }
      }

      setState((prev) => ({
        ...prev,
        tables: prev.tables.map((t) =>
          t.id === tableId
            ? {
                ...t,
                ...patch,
                room: nextRoom,
                col: nextCol,
                row: nextRow,
                colSpan: nextColSpan,
                rowSpan: nextRowSpan,
              }
            : t
        ),
      }));

      if (patch.room && patch.room !== activeView && activeView !== 'all') {
        setActiveView(patch.room);
        setLastRoom(patch.room);
      }
      return null;
    },
    [state.tables, activeView]
  );

  const handleDeleteTable = useCallback(
    (tableId: string) => {
      const target = state.tables.find((t) => t.id === tableId);
      setState((prev) => ({
        ...prev,
        tables: prev.tables.filter((t) => t.id !== tableId),
      }));
      setSelectedTableId(null);
      setMovingTableId(null);
      if (target) {
        setFeedbackNotice(`Removed Table ${target.label} from ${ROOM_LABELS[target.room]}.`);
      }
    },
    [state.tables]
  );

  const handleStartAssignParty = useCallback(
    (partyId: string) => {
      const party = state.waitlist.find((w) => w.id === partyId);
      if (!party) return;

      setEditMode(false);
      setMovingTableId(null);
      setSelectedTableId(null);
      setAssigningPartyId(partyId);
      setMobileTab('floor');

      const compatible = getCompatibleOpenTables(
        state.tables,
        party.partySize,
        party.roomPreference
      );
      if (activeView === 'all') {
        const dest =
          compatible[0]?.room ?? (party.roomPreference === 'any' ? 'main' : party.roomPreference);
        setActiveView(dest);
        setLastRoom(dest);
      } else if (compatible.length > 0 && !compatible.some((t) => t.room === activeView)) {
        setActiveView(compatible[0].room);
        setLastRoom(compatible[0].room);
      }
    },
    [state.waitlist, state.tables, activeView]
  );

  const handleSeatPartyAtTable = useCallback(
    (partyId: string, tableId: string) => {
      const ts = Date.now();
      setNow(ts);
      const party = state.waitlist.find((w) => w.id === partyId);
      const table = state.tables.find((t) => t.id === tableId);
      const res = seatWaitlistParty(state.tables, state.waitlist, partyId, tableId, ts);
      if (!res.seated) {
        setFeedbackNotice(res.error || 'Could not seat party at that table.');
        return;
      }

      setState({ tables: res.tables, waitlist: res.waitlist });
      setAssigningPartyId(null);
      setSelectedTableId(tableId);
      if (party && table) {
        setFeedbackNotice(`Seated ${party.partyName} (${party.partySize}) at Table ${table.label}.`);
      }
    },
    [state.tables, state.waitlist]
  );

  const handleSaveWalkIn = useCallback((input: NewWaitlistInput, editingId?: string) => {
    const ts = Date.now();
    setNow(ts);
    if (editingId) {
      setState((prev) => ({
        ...prev,
        waitlist: prev.waitlist.map((w) =>
          w.id === editingId
            ? {
                ...w,
                partyName: input.partyName.trim(),
                partySize: input.partySize,
                phone: input.phone ?? '',
                roomPreference: input.roomPreference ?? 'any',
                notes: input.notes ?? '',
                quotedMinutes: input.quotedMinutes ?? w.quotedMinutes,
              }
            : w
        ),
      }));
      setFeedbackNotice(`Updated ${input.partyName.trim()} on the waitlist.`);
    } else {
      const entry: WaitlistEntry = {
        id: `wl-${ts}-${Math.random().toString(36).slice(2, 6)}`,
        partyName: input.partyName.trim(),
        partySize: input.partySize,
        phone: input.phone ?? '',
        roomPreference: input.roomPreference ?? 'any',
        notes: input.notes ?? '',
        addedAt: ts,
        quotedMinutes: input.quotedMinutes ?? 15,
        notifiedAt: null,
      };
      setState((prev) => ({
        ...prev,
        waitlist: [...prev.waitlist, entry],
      }));
      setFeedbackNotice(`Added ${entry.partyName} (${entry.partySize} guests) to the waitlist.`);
    }
    setEditingEntry(null);
  }, []);

  const handleNotifyParty = useCallback(
    (partyId: string) => {
      const ts = Date.now();
      setNow(ts);
      const target = state.waitlist.find((w) => w.id === partyId);
      setState((prev) => ({
        ...prev,
        waitlist: prev.waitlist.map((w) => (w.id === partyId ? { ...w, notifiedAt: ts } : w)),
      }));
      if (target) {
        setFeedbackNotice(`Marked ${target.partyName} as notified.`);
      }
    },
    [state.waitlist]
  );

  const handleRemoveParty = useCallback(
    (partyId: string) => {
      const target = state.waitlist.find((w) => w.id === partyId);
      setState((prev) => ({
        ...prev,
        waitlist: prev.waitlist.filter((w) => w.id !== partyId),
      }));
      if (assigningPartyId === partyId) {
        setAssigningPartyId(null);
      }
      if (target) {
        setFeedbackNotice(`Removed ${target.partyName} from the waitlist.`);
      }
    },
    [state.waitlist, assigningPartyId]
  );

  const handleResetDemo = useCallback(() => {
    clearHostStandState();
    const fresh = createSeedState(Date.now());
    setState(fresh);
    setSelectedTableId(null);
    setMovingTableId(null);
    setAssigningPartyId(null);
    setFeedbackNotice('Restored default dining room layout and sample queue.');
  }, []);

  const handleInspectInRoom = useCallback((room: RoomId, tableId: string) => {
    setActiveView(room);
    setLastRoom(room);
    setEditMode(false);
    setSelectedTableId(tableId);
    setMobileTab('floor');
  }, []);

  return (
    <div className="min-h-screen lg:h-screen flex flex-col bg-[#F4F3EF] text-[#181715]">
      {/* Top 3-Zone Navigation Bar */}
      <TopBar
        activeView={activeView}
        onSelectView={handleSelectView}
        onOpenAddWalkIn={() => {
          setEditingEntry(null);
          setModalOpen(true);
        }}
      />

      {/* Offline Resilience Indicator */}
      <OfflineBanner />

      {/* Mobile Room Strip (scrollable content area, NOT sticky — respects 15% mobile sticky cap) */}
      {mobileTab === 'floor' && (
        <div className="lg:hidden bg-[#FAF9F6] border-b border-[#E4E0D8] px-4 py-2 flex items-center justify-between gap-2">
          <div role="group" aria-label="Dining rooms" className="flex items-center gap-1 overflow-x-auto">
            {MOBILE_ROOMS.map((r) => {
              const active = activeRoom === r.id;
              return (
                <button
                  key={r.id}
                  type="button"
                  aria-pressed={active}
                  onClick={() => handleSelectView(r.id)}
                  className={`min-h-[34px] px-3 py-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[#181715] text-[#FAF9F6]'
                      : 'text-[#5C5850] hover:text-[#181715]'
                  }`}
                >
                  {r.label}
                </button>
              );
            })}
          </div>
          <PWAInstallButton />
        </div>
      )}

      {/* Operational Summary & Mode Toolbar */}
      <div className="bg-[#FAF9F6] border-b border-[#E4E0D8] px-4 lg:px-6 py-2.5 flex flex-wrap items-center justify-between gap-3">
        <div
          data-testid="floor-summary"
          className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[#66625B]"
        >
          <span className="font-semibold text-[#181715]">
            {activeView === 'all' ? 'All Rooms' : ROOM_LABELS[activeView]}
          </span>
          <span aria-hidden="true" className="text-[#CFC9BC]">
            ·
          </span>
          <span>
            Open{' '}
            <strong className="font-mono font-semibold tabular-nums text-[#2D6A4F]">
              {metrics.openTables}
            </strong>
            <span className="font-mono tabular-nums text-[#969086]">/{metrics.totalTables}</span>
          </span>
          <span aria-hidden="true" className="text-[#CFC9BC]">
            ·
          </span>
          <span>
            Seated{' '}
            <strong className="font-mono font-semibold tabular-nums text-[#181715]">
              {metrics.seatedTables}
            </strong>{' '}
            <span className="font-mono tabular-nums text-[#6E6960]">
              ({metrics.seatedCovers} covers)
            </span>
          </span>
          <span aria-hidden="true" className="text-[#CFC9BC]">
            ·
          </span>
          <span>
            Clearing{' '}
            <strong className="font-mono font-semibold tabular-nums text-[#9A5B13]">
              {metrics.clearingTables}
            </strong>
          </span>
          {feedbackNotice && (
            <>
              <span aria-hidden="true" className="text-[#CFC9BC] hidden sm:inline">
                ·
              </span>
              <span role="status" className="text-[#181715] font-semibold">
                {feedbackNotice}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2.5">
          <div className="hidden lg:block">
            <PWAInstallButton />
          </div>

          {activeView !== 'all' && (
            <div
              role="group"
              aria-label="Floor interaction mode"
              className="inline-flex items-center p-0.5 bg-[#ECE9E2] rounded-xl border border-[#DFDAD0]"
            >
              <button
                type="button"
                aria-pressed={!editMode}
                onClick={() => handleToggleEditMode(false)}
                className={`min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  !editMode
                    ? 'bg-white text-[#181715] shadow-xs'
                    : 'text-[#66625B] hover:text-[#181715]'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                Service
              </button>
              <button
                type="button"
                aria-pressed={editMode}
                onClick={() => handleToggleEditMode(true)}
                className={`min-h-[32px] inline-flex items-center gap-1.5 px-3 py-1 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                  editMode
                    ? 'bg-white text-[#181715] shadow-xs'
                    : 'text-[#66625B] hover:text-[#181715]'
                }`}
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Edit Floor
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Main Split Workspace */}
      <main className="flex-1 flex flex-col lg:flex-row min-h-0 overflow-hidden pb-[60px] lg:pb-0">
        {/* Left / Primary Stage: Floor Map or All Tables Directory */}
        <section
          aria-label="Dining room floor map"
          className={`flex-1 flex flex-col min-w-0 min-h-0 ${
            mobileTab === 'waitlist' ? 'hidden lg:flex' : 'flex'
          }`}
        >
          {activeView === 'all' ? (
            <AllTablesDirectory
              tables={state.tables}
              now={now}
              onChangeStatus={(id, st) => handleChangeTableStatus(id, st)}
              onInspectInRoom={handleInspectInRoom}
            />
          ) : (
            <>
              <FloorGrid
                room={activeRoom}
                allTables={state.tables}
                now={now}
                editMode={editMode}
                selectedTableId={selectedTable?.room === activeRoom ? selectedTable.id : null}
                movingTableId={movingTableId}
                selectedPreset={selectedPreset}
                assigningParty={assigningParty}
                onSelectPreset={(preset) => {
                  setSelectedPreset(preset);
                  setMovingTableId(null);
                }}
                onSelectTable={(id) => {
                  setSelectedTableId(id);
                  if (movingTableId && movingTableId !== id) {
                    setMovingTableId(null);
                  }
                }}
                onCycleTableStatus={handleCycleTableStatus}
                onPlaceTable={handlePlaceTable}
                onMoveTable={handleMoveTable}
                onAssignPartyToTable={handleSeatPartyAtTable}
                onCancelAssign={() => setAssigningPartyId(null)}
                onSwitchRoom={(room) => {
                  setActiveView(room);
                  setLastRoom(room);
                }}
                onResetDemo={handleResetDemo}
              />

              {selectedTable && selectedTable.room === activeRoom && (
                <TableInspector
                  table={selectedTable}
                  now={now}
                  editMode={editMode}
                  movingTableId={movingTableId}
                  waitlist={state.waitlist}
                  onClose={() => {
                    setSelectedTableId(null);
                    setMovingTableId(null);
                  }}
                  onChangeStatus={handleChangeTableStatus}
                  onUpdateSeatedParty={handleUpdateSeatedParty}
                  onSeatWaitlistParty={handleSeatPartyAtTable}
                  onResetTimer={handleResetTimer}
                  onUpdateTableProps={handleUpdateTableProps}
                  onToggleMoveMode={(id) =>
                    setMovingTableId((prev) => (prev === id ? null : id))
                  }
                  onDeleteTable={handleDeleteTable}
                />
              )}
            </>
          )}
        </section>

        {/* Right Panel: Walk-In Waitlist Ledger */}
        <div
          className={`min-h-0 flex ${
            mobileTab !== 'waitlist' ? 'hidden lg:flex' : 'flex flex-1 lg:flex-initial'
          }`}
        >
          <WaitlistBoard
            waitlist={state.waitlist}
            tables={state.tables}
            now={now}
            sizeBucket={sizeBucket}
            searchQuery={searchQuery}
            assigningPartyId={assigningPartyId}
            onChangeSizeBucket={setSizeBucket}
            onChangeSearch={setSearchQuery}
            onStartAssign={handleStartAssignParty}
            onCancelAssign={() => setAssigningPartyId(null)}
            onNotifyParty={handleNotifyParty}
            onEditParty={(entry) => {
              setEditingEntry(entry);
              setModalOpen(true);
            }}
            onRemoveParty={handleRemoveParty}
            onOpenAddWalkIn={() => {
              setEditingEntry(null);
              setModalOpen(true);
            }}
          />
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar (< lg) */}
      <MobileBottomNav
        activeTab={mobileTab}
        waitlistCount={state.waitlist.length}
        onSelectTab={handleSelectMobileTab}
      />

      {/* Add / Edit Walk-In Dialog / Sheet */}
      <WalkInModal
        open={modalOpen}
        editingEntry={editingEntry}
        tables={state.tables}
        waitlist={state.waitlist}
        onClose={() => {
          setModalOpen(false);
          setEditingEntry(null);
        }}
        onSave={handleSaveWalkIn}
      />
    </div>
  );
}

import { Search, Bell, X, Pencil } from 'lucide-react';
import type {
  DiningTable,
  PartySizeBucket,
  WaitlistEntry,
} from '../types/hostStand';
import {
  ROOM_LABELS,
  filterWaitlist,
  getCompatibleOpenTables,
  getElapsedMinutes,
  matchesPartySizeBucket,
} from '../utils/floorLogic';

interface WaitlistBoardProps {
  waitlist: WaitlistEntry[];
  tables: DiningTable[];
  now: number;
  sizeBucket: PartySizeBucket;
  searchQuery: string;
  assigningPartyId: string | null;
  onChangeSizeBucket: (bucket: PartySizeBucket) => void;
  onChangeSearch: (query: string) => void;
  onStartAssign: (partyId: string) => void;
  onCancelAssign: () => void;
  onNotifyParty: (partyId: string) => void;
  onEditParty: (entry: WaitlistEntry) => void;
  onRemoveParty: (partyId: string) => void;
  onOpenAddWalkIn: () => void;
}

const BUCKETS: { id: PartySizeBucket; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: '1-2', label: '1–2' },
  { id: '3-4', label: '3–4' },
  { id: '5-6', label: '5–6' },
  { id: '7+', label: '7+' },
];

export function WaitlistBoard({
  waitlist,
  tables,
  now,
  sizeBucket,
  searchQuery,
  assigningPartyId,
  onChangeSizeBucket,
  onChangeSearch,
  onStartAssign,
  onCancelAssign,
  onNotifyParty,
  onEditParty,
  onRemoveParty,
  onOpenAddWalkIn,
}: WaitlistBoardProps) {
  const filtered = filterWaitlist(waitlist, sizeBucket, searchQuery);
  const totalGuests = waitlist.reduce((sum, w) => sum + w.partySize, 0);

  return (
    <aside
      aria-label="Walk-in waitlist board"
      className="w-full lg:w-[395px] xl:w-[425px] shrink-0 bg-[#FAF9F6] lg:border-l border-[#E4E0D8] flex flex-col min-h-0"
    >
      {/* Header */}
      <div className="px-5 pt-4 pb-3.5 border-b border-[#E4E0D8]">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-[17px] font-semibold tracking-[-0.015em] text-[#181715]">
            Walk-In Waitlist
          </h2>
          <span className="text-xs text-[#6E6960] font-mono tabular-nums">
            {waitlist.length} {waitlist.length === 1 ? 'party' : 'parties'} · {totalGuests}{' '}
            {totalGuests === 1 ? 'guest' : 'guests'}
          </span>
        </div>

        {/* Party Size Filter Control */}
        <div
          role="group"
          aria-label="Filter waitlist by party size"
          className="mt-3 grid grid-cols-5 gap-1 p-1 bg-[#ECE9E2] rounded-xl"
        >
          {BUCKETS.map((bucket) => {
            const count = waitlist.filter((w) =>
              matchesPartySizeBucket(w.partySize, bucket.id)
            ).length;
            const active = sizeBucket === bucket.id;
            const ariaLabel =
              bucket.id === 'all'
                ? `All party sizes (${count})`
                : `${bucket.label} guests (${count})`;
            return (
              <button
                key={bucket.id}
                type="button"
                aria-label={ariaLabel}
                aria-pressed={active}
                onClick={() => onChangeSizeBucket(bucket.id)}
                className={`min-h-[34px] py-1 px-1 text-xs font-medium rounded-lg transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] ${
                  active
                    ? 'bg-white text-[#181715] font-semibold shadow-xs'
                    : 'text-[#66625B] hover:text-[#181715]'
                }`}
              >
                <span>{bucket.label}</span>
                {count > 0 && (
                  <span
                    aria-hidden="true"
                    className={`ml-1 font-mono text-[10px] tabular-nums ${
                      active ? 'text-[#78736A]' : 'text-[#969086]'
                    }`}
                  >
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>

        {/* Search Input */}
        <div className="mt-2.5 relative">
          <Search
            aria-hidden="true"
            className="w-3.5 h-3.5 text-[#8E887E] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
          />
          <label htmlFor="waitlist-search" className="sr-only">
            Search waitlist by guest name or note
          </label>
          <input
            id="waitlist-search"
            type="search"
            value={searchQuery}
            onChange={(e) => onChangeSearch(e.target.value)}
            placeholder="Search name, phone, or note..."
            className="w-full min-h-[38px] pl-8.5 pr-3 py-1.5 text-sm bg-white border border-[#DFDAD0] rounded-xl text-[#181715] placeholder:text-[#969086] focus:outline-none focus:ring-2 focus:ring-[#181715] focus:border-[#181715]"
          />
        </div>
      </div>

      {/* Waitlist Ledger */}
      <div
        className="flex-1 overflow-y-auto divide-y divide-[#EAE6DD] pb-20 lg:pb-2"
        data-testid="waitlist-list"
      >
        {waitlist.length === 0 ? (
          <div className="px-6 py-16 text-center">
            <p className="font-display text-base font-medium text-[#181715]">
              The waitlist is clear
            </p>
            <p className="mt-1.5 text-xs text-[#6E6960] max-w-[240px] mx-auto">
              Add walk-in guests as they arrive to quote wait times and match open tables.
            </p>
            <button
              type="button"
              onClick={onOpenAddWalkIn}
              className="mt-4 min-h-[40px] px-4 py-2 text-xs font-semibold text-[#FAF9F6] bg-[#181715] hover:bg-[#2E2C28] rounded-lg transition-colors"
            >
              Add First Walk-In
            </button>
          </div>
        ) : filtered.length === 0 ? (
          <div className="px-6 py-14 text-center">
            <p className="text-sm font-semibold text-[#181715]">No matching parties</p>
            <p className="mt-1 text-xs text-[#6E6960]">
              No waiting guests match the selected party size or search filter.
            </p>
            <button
              type="button"
              onClick={() => {
                onChangeSizeBucket('all');
                onChangeSearch('');
              }}
              className="mt-4 min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-[#181715] bg-[#ECE9E2] hover:bg-[#E1DDD3] rounded-lg transition-colors"
            >
              Clear Filters
            </button>
          </div>
        ) : (
          filtered.map((entry, idx) => {
            const waitedMins = getElapsedMinutes(entry.addedAt, now);
            const overQuote = waitedMins > entry.quotedMinutes;
            const compatibleTables = getCompatibleOpenTables(
              tables,
              entry.partySize,
              entry.roomPreference
            );
            const isAssigning = assigningPartyId === entry.id;
            const notifiedAgo = entry.notifiedAt ? getElapsedMinutes(entry.notifiedAt, now) : null;

            const metadataParts = [
              entry.roomPreference === 'any' ? 'Any room' : ROOM_LABELS[entry.roomPreference],
              entry.notes || null,
              entry.phone || null,
            ].filter(Boolean);

            return (
              <div
                key={entry.id}
                data-waitlist-id={entry.id}
                className={`px-5 py-3.5 transition-colors ${
                  isAssigning ? 'bg-[#EBF3EE]' : 'hover:bg-[#F3F1EC]'
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  {/* Left: Index + Guest + Details */}
                  <div className="min-w-0 flex-1">
                    <div className="flex items-baseline gap-2">
                      <span className="font-mono text-[11px] text-[#969086] tabular-nums shrink-0">
                        {String(idx + 1).padStart(2, '0')}
                      </span>
                      <span className="text-[14.5px] font-semibold text-[#181715] truncate">
                        {entry.partyName}
                      </span>
                      <span className="text-xs font-medium text-[#5C5850] font-mono tabular-nums whitespace-nowrap shrink-0">
                        · {entry.partySize}p
                      </span>
                    </div>

                    <div className="mt-0.5 pl-6 text-xs text-[#6E6960] truncate">
                      {metadataParts.join(' · ')}
                    </div>

                    <div className="mt-1.5 pl-6 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs">
                      <span
                        className={`font-mono tabular-nums ${
                          overQuote ? 'text-[#9F2B2B] font-semibold' : 'text-[#4A4741]'
                        }`}
                      >
                        {waitedMins}m / {entry.quotedMinutes}m
                        {overQuote ? ' · Over quote' : ''}
                      </span>
                      <span aria-hidden="true" className="text-[#CFC9BC]">
                        ·
                      </span>
                      <span
                        className={
                          compatibleTables.length > 0
                            ? 'text-[#2D6A4F] font-medium'
                            : 'text-[#8E887E]'
                        }
                      >
                        {compatibleTables.length > 0
                          ? `${compatibleTables.length} open fit`
                          : 'No open fit'}
                      </span>
                      {notifiedAgo !== null && (
                        <>
                          <span aria-hidden="true" className="text-[#CFC9BC]">
                            ·
                          </span>
                          <span className="text-[#5C5850]">
                            Texted {notifiedAgo === 0 ? 'now' : `${notifiedAgo}m ago`}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Right: Primary Seat CTA inline for fast thumb reach */}
                  <button
                    type="button"
                    onClick={() => (isAssigning ? onCancelAssign() : onStartAssign(entry.id))}
                    aria-label={
                      isAssigning
                        ? `Cancel seating ${entry.partyName}`
                        : `Seat ${entry.partyName}`
                    }
                    className={`min-h-[38px] px-3.5 py-1.5 text-xs font-semibold rounded-lg transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] ${
                      isAssigning
                        ? 'bg-[#2D6A4F] text-white hover:bg-[#23543E]'
                        : 'bg-[#181715] text-[#FAF9F6] hover:bg-[#2E2C28]'
                    }`}
                  >
                    {isAssigning ? 'Picking...' : 'Seat'}
                  </button>
                </div>

                {/* Quiet Secondary Action Line */}
                <div className="mt-2 pl-6 flex items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => onNotifyParty(entry.id)}
                    aria-label={`Notify ${entry.partyName}`}
                    className="min-h-[32px] inline-flex items-center gap-1.5 text-xs font-medium text-[#5C5850] hover:text-[#181715] transition-colors whitespace-nowrap"
                  >
                    <Bell className="w-3.5 h-3.5" />
                    {entry.notifiedAt ? 'Ping again' : 'Notify guest'}
                  </button>

                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onEditParty(entry)}
                      aria-label={`Edit ${entry.partyName}`}
                      className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center text-[#847E74] hover:text-[#181715] hover:bg-[#EAE6DD] rounded-lg transition-colors"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onRemoveParty(entry.id)}
                      aria-label={`Remove ${entry.partyName} from waitlist`}
                      className="min-h-[34px] min-w-[34px] inline-flex items-center justify-center text-[#847E74] hover:text-[#9F2B2B] hover:bg-[#FBECEA] rounded-lg transition-colors"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>
    </aside>
  );
}

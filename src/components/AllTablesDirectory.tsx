import { useState } from 'react';
import type { DiningTable, RoomId, TableStatus } from '../types/hostStand';
import {
  ROOM_LABELS,
  formatElapsedTime,
  getSeatingUrgency,
} from '../utils/floorLogic';

interface AllTablesDirectoryProps {
  tables: DiningTable[];
  now: number;
  onChangeStatus: (tableId: string, status: TableStatus) => void;
  onInspectInRoom: (room: RoomId, tableId: string) => void;
}

export function AllTablesDirectory({
  tables,
  now,
  onChangeStatus,
  onInspectInRoom,
}: AllTablesDirectoryProps) {
  const [statusFilter, setStatusFilter] = useState<'all' | TableStatus>('all');

  const filtered = tables
    .filter((t) => statusFilter === 'all' || t.status === statusFilter)
    .sort((a, b) => {
      if (a.room !== b.room) return a.room.localeCompare(b.room);
      return a.label.localeCompare(b.label, undefined, { numeric: true });
    });

  return (
    <div className="flex-1 flex flex-col min-h-0 bg-[#FAF9F6]">
      <div className="px-4 lg:px-6 py-3.5 border-b border-[#E4E0D8] flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display text-[17px] font-semibold tracking-[-0.015em] text-[#181715]">
            All Dining Tables
          </h1>
          <p className="text-xs text-[#6E6960]">
            {filtered.length} of {tables.length} tables across Main Dining, Patio, and Bar Lounge
          </p>
        </div>

        <div
          role="group"
          aria-label="Filter tables by status"
          className="inline-flex items-center p-1 bg-[#ECE9E2] rounded-xl"
        >
          {(['all', 'open', 'seated', 'clearing'] as const).map((status) => (
            <button
              key={status}
              type="button"
              aria-pressed={statusFilter === status}
              onClick={() => setStatusFilter(status)}
              className={`min-h-[32px] px-3 py-1 text-xs font-medium rounded-lg capitalize transition-colors whitespace-nowrap ${
                statusFilter === status
                  ? 'bg-white text-[#181715] font-semibold shadow-xs'
                  : 'text-[#66625B] hover:text-[#181715]'
              }`}
            >
              {status}
            </button>
          ))}
        </div>
      </div>

      <div className="flex-1 overflow-auto pb-20 lg:pb-4">
        {filtered.length === 0 ? (
          <div className="py-16 text-center">
            <p className="text-sm text-[#5C5850]">No tables match this status filter.</p>
            <button
              type="button"
              onClick={() => setStatusFilter('all')}
              className="mt-3 min-h-[38px] px-3.5 py-1.5 text-xs font-semibold text-[#181715] bg-[#ECE9E2] hover:bg-[#E1DDD3] rounded-lg transition-colors"
            >
              Show All Tables
            </button>
          </div>
        ) : (
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#E4E0D8] text-xs font-medium text-[#78736A] bg-[#F4F3EF]/80">
                <th className="py-2.5 pl-4 lg:pl-6 pr-3">Table</th>
                <th className="py-2.5 px-3 hidden sm:table-cell">Room</th>
                <th className="py-2.5 px-3 text-right">Seats</th>
                <th className="py-2.5 px-3">Guest</th>
                <th className="py-2.5 px-3 text-right">Elapsed</th>
                <th className="py-2.5 pl-3 pr-4 lg:pr-6 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#EAE6DD] text-sm">
              {filtered.map((table) => {
                const urgency =
                  table.status === 'seated' ? getSeatingUrgency(table.seatedAt, now) : 'nominal';
                const elapsed =
                  table.status === 'seated'
                    ? formatElapsedTime(table.seatedAt, now)
                    : table.status === 'clearing'
                      ? formatElapsedTime(table.clearingAt, now)
                      : '—';

                return (
                  <tr
                    key={table.id}
                    className="hover:bg-[#F3F1EC] transition-colors"
                  >
                    <td className="py-2.5 pl-4 lg:pl-6 pr-3">
                      <button
                        type="button"
                        onClick={() => onInspectInRoom(table.room, table.id)}
                        className="font-semibold text-[#181715] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] rounded"
                      >
                        {table.label}
                      </button>
                      <span className="block sm:hidden text-[11px] text-[#78736A]">
                        {ROOM_LABELS[table.room]}
                      </span>
                    </td>
                    <td className="py-2.5 px-3 text-[#5C5850] hidden sm:table-cell">
                      {ROOM_LABELS[table.room]}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-[#4A4741]">
                      {table.seats}
                    </td>
                    <td className="py-2.5 px-3 text-[#181715]">
                      {table.status === 'seated' ? (
                        <span>
                          {table.partyName || 'Walk-in'}{' '}
                          <span className="text-[#78736A] font-mono text-xs tabular-nums">
                            ({table.partySize ?? table.seats})
                          </span>
                        </span>
                      ) : table.status === 'clearing' ? (
                        <span className="text-[#8A4F0B] text-xs font-medium">Bussing</span>
                      ) : (
                        <span className="text-[#A8A297]">—</span>
                      )}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono text-xs tabular-nums ${
                        urgency === 'overdue'
                          ? 'text-[#9F2B2B] font-semibold'
                          : urgency === 'turn-watch'
                            ? 'text-[#9A5B13] font-semibold'
                            : 'text-[#4A4741]'
                      }`}
                    >
                      {elapsed}
                    </td>
                    <td className="py-2.5 pl-3 pr-4 lg:pr-6 text-right">
                      <div className="inline-flex items-center p-0.5 bg-[#ECE9E2] rounded-lg">
                        {(['open', 'seated', 'clearing'] as TableStatus[]).map((st) => {
                          const active = table.status === st;
                          return (
                            <button
                              key={st}
                              type="button"
                              aria-label={`Set ${table.label} to ${st}`}
                              aria-pressed={active}
                              onClick={() => onChangeStatus(table.id, st)}
                              className={`min-h-[30px] px-2 py-1 text-[11px] font-semibold rounded-md capitalize transition-colors ${
                                active
                                  ? st === 'open'
                                    ? 'bg-[#2D6A4F] text-white'
                                    : st === 'seated'
                                      ? 'bg-[#181715] text-[#FAF9F6]'
                                      : 'bg-[#B46914] text-white'
                                  : 'text-[#66625B] hover:text-[#181715]'
                              }`}
                            >
                              {st}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

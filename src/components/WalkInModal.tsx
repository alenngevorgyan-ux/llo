import { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';
import type { DiningTable, NewWaitlistInput, RoomId, WaitlistEntry } from '../types/hostStand';
import { estimateWaitMinutes, validateWaitlistInput } from '../utils/floorLogic';

interface WalkInModalProps {
  open: boolean;
  editingEntry: WaitlistEntry | null;
  tables: DiningTable[];
  waitlist: WaitlistEntry[];
  onClose: () => void;
  onSave: (input: NewWaitlistInput, editingId?: string) => void;
}

const QUICK_SIZES = [1, 2, 3, 4, 5, 6, 8];

export function WalkInModal({
  open,
  editingEntry,
  tables,
  waitlist,
  onClose,
  onSave,
}: WalkInModalProps) {
  const [partyName, setPartyName] = useState('');
  const [partySize, setPartySize] = useState(2);
  const [phone, setPhone] = useState('');
  const [roomPreference, setRoomPreference] = useState<RoomId | 'any'>('any');
  const [notes, setNotes] = useState('');
  const [quotedMinutes, setQuotedMinutes] = useState(15);
  const [manualQuote, setManualQuote] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const nameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    if (editingEntry) {
      setPartyName(editingEntry.partyName);
      setPartySize(editingEntry.partySize);
      setPhone(editingEntry.phone);
      setRoomPreference(editingEntry.roomPreference);
      setNotes(editingEntry.notes);
      setQuotedMinutes(editingEntry.quotedMinutes);
      setManualQuote(true);
    } else {
      setPartyName('');
      setPartySize(2);
      setPhone('');
      setRoomPreference('any');
      setNotes('');
      setManualQuote(false);
      setQuotedMinutes(estimateWaitMinutes(tables, waitlist, 2, 'any'));
    }
    setErrors({});
    const t = window.setTimeout(() => nameInputRef.current?.focus(), 30);
    return () => window.clearTimeout(t);
  }, [open, editingEntry, tables, waitlist]);

  useEffect(() => {
    if (!open || manualQuote) return;
    setQuotedMinutes(estimateWaitMinutes(tables, waitlist, partySize, roomPreference));
  }, [open, manualQuote, partySize, roomPreference, tables, waitlist]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const payload: NewWaitlistInput = {
      partyName,
      partySize,
      phone: phone.trim(),
      roomPreference,
      notes: notes.trim(),
      quotedMinutes,
    };

    const result = validateWaitlistInput(payload);
    if (!result.valid) {
      setErrors(result.errors);
      return;
    }

    onSave(payload, editingEntry?.id);
    onClose();
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#181715]/45 backdrop-blur-[2px] sm:p-4"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="walkin-modal-title"
        className="w-full sm:max-w-md bg-[#FAF9F6] border border-[#DDD8CE] rounded-t-3xl sm:rounded-2xl shadow-2xl overflow-hidden pb-safe"
      >
        {/* Mobile grab handle */}
        <div
          aria-hidden="true"
          className="sm:hidden w-10 h-1 rounded-full bg-[#CFC9BC] mx-auto mt-2.5"
        />

        <div className="px-6 py-4 border-b border-[#E4E0D8] flex items-center justify-between">
          <h2 id="walkin-modal-title" className="font-display text-lg font-semibold text-[#181715]">
            {editingEntry ? 'Edit Waitlist Party' : 'Add Walk-In Party'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close modal"
            className="min-h-[40px] min-w-[40px] inline-flex items-center justify-center text-[#78736A] hover:text-[#181715] hover:bg-[#ECE9E2] rounded-lg transition-colors"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-6 space-y-4">
          {/* Guest Name */}
          <div>
            <label htmlFor="walkin-name" className="block text-xs font-semibold text-[#4A4741] mb-1.5">
              Guest / Party Name
            </label>
            <input
              ref={nameInputRef}
              id="walkin-name"
              type="text"
              value={partyName}
              onChange={(e) => {
                setPartyName(e.target.value);
                if (errors.partyName) setErrors((prev) => ({ ...prev, partyName: '' }));
              }}
              aria-invalid={Boolean(errors.partyName)}
              placeholder="e.g., Elena Vance"
              className={`w-full min-h-[44px] px-3.5 py-2 text-sm rounded-xl border bg-white text-[#181715] placeholder:text-[#969086] focus:outline-none focus:ring-2 ${
                errors.partyName
                  ? 'border-[#B43C32] focus:ring-[#B43C32]'
                  : 'border-[#D7D2C7] focus:ring-[#181715]'
              }`}
            />
            {errors.partyName && (
              <p role="alert" className="mt-1 text-xs text-[#9F2B2B] font-medium">
                {errors.partyName}
              </p>
            )}
          </div>

          {/* Party Size */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="walkin-size" className="block text-xs font-semibold text-[#4A4741]">
                Party Size
              </label>
              <span className="text-xs text-[#6E6960] font-mono tabular-nums">
                {partySize} {partySize === 1 ? 'guest' : 'guests'}
              </span>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex-1 grid grid-cols-7 gap-1">
                {QUICK_SIZES.map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setPartySize(n)}
                    aria-pressed={partySize === n}
                    className={`min-h-[42px] text-xs font-mono font-semibold rounded-xl border transition-colors ${
                      partySize === n
                        ? 'bg-[#181715] text-[#FAF9F6] border-[#181715]'
                        : 'bg-white text-[#3F3D38] border-[#D7D2C7] hover:border-[#181715]'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
              <input
                id="walkin-size"
                type="number"
                min={1}
                max={16}
                value={partySize}
                onChange={(e) => setPartySize(parseInt(e.target.value, 10) || 0)}
                aria-label="Custom party size"
                className="w-14 min-h-[42px] px-2 text-sm font-mono tabular-nums text-center bg-white border border-[#D7D2C7] rounded-xl focus:outline-none focus:ring-2 focus:ring-[#181715]"
              />
            </div>
            {errors.partySize && (
              <p role="alert" className="mt-1 text-xs text-[#9F2B2B] font-medium">
                {errors.partySize}
              </p>
            )}
          </div>

          {/* Room Preference & Quoted Wait */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="walkin-room" className="block text-xs font-semibold text-[#4A4741] mb-1.5">
                Seating Area
              </label>
              <select
                id="walkin-room"
                value={roomPreference}
                onChange={(e) => setRoomPreference(e.target.value as RoomId | 'any')}
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-[#D7D2C7] rounded-xl text-[#181715] focus:outline-none focus:ring-2 focus:ring-[#181715]"
              >
                <option value="any">Any available</option>
                <option value="main">Main Dining</option>
                <option value="patio">Patio</option>
                <option value="bar">Bar Lounge</option>
              </select>
            </div>

            <div>
              <label htmlFor="walkin-quote" className="block text-xs font-semibold text-[#4A4741] mb-1.5">
                Quoted Wait (min)
              </label>
              <input
                id="walkin-quote"
                type="number"
                min={0}
                max={180}
                step={5}
                value={quotedMinutes}
                onChange={(e) => {
                  setManualQuote(true);
                  setQuotedMinutes(parseInt(e.target.value, 10) || 0);
                }}
                className="w-full min-h-[42px] px-3 py-2 text-sm font-mono tabular-nums bg-white border border-[#D7D2C7] rounded-xl text-[#181715] focus:outline-none focus:ring-2 focus:ring-[#181715]"
              />
            </div>
          </div>

          {/* Phone & Notes */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="walkin-phone" className="block text-xs font-semibold text-[#4A4741] mb-1.5">
                Phone (optional)
              </label>
              <input
                id="walkin-phone"
                type="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="555-0199"
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-[#D7D2C7] rounded-xl text-[#181715] placeholder:text-[#969086] focus:outline-none focus:ring-2 focus:ring-[#181715]"
              />
            </div>

            <div>
              <label htmlFor="walkin-notes" className="block text-xs font-semibold text-[#4A4741] mb-1.5">
                Notes (optional)
              </label>
              <input
                id="walkin-notes"
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="High chair, birthday..."
                className="w-full min-h-[42px] px-3 py-2 text-sm bg-white border border-[#D7D2C7] rounded-xl text-[#181715] placeholder:text-[#969086] focus:outline-none focus:ring-2 focus:ring-[#181715]"
              />
            </div>
          </div>

          {/* Footer Actions */}
          <div className="pt-2 flex items-center justify-end gap-2.5">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] px-4 py-2 text-sm font-medium text-[#5C5850] bg-white border border-[#D7D2C7] hover:text-[#181715] rounded-xl transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="min-h-[44px] px-5 py-2 text-sm font-semibold text-[#FAF9F6] bg-[#181715] hover:bg-[#2E2C28] rounded-xl transition-colors"
            >
              {editingEntry ? 'Save Changes' : 'Add to Waitlist'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

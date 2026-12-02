import type { FloorViewId } from '../types/hostStand';

interface TopBarProps {
  activeView: FloorViewId;
  onSelectView: (view: FloorViewId) => void;
  onOpenAddWalkIn: () => void;
}

const NAV_ITEMS: { id: FloorViewId; label: string }[] = [
  { id: 'main', label: 'Main Dining' },
  { id: 'patio', label: 'Patio' },
  { id: 'bar', label: 'Bar Lounge' },
  { id: 'all', label: 'All Tables' },
];

export function TopBar({ activeView, onSelectView, onOpenAddWalkIn }: TopBarProps) {
  return (
    <header className="sticky top-0 z-30 h-[52px] lg:h-14 bg-[#FAF9F6]/95 backdrop-blur-md border-b border-[#E4E0D8] px-4 lg:px-6 flex items-center justify-between gap-8">
      {/* Zone 1: Editorial Serif Brand Wordmark */}
      <span className="font-display text-[21px] font-semibold tracking-[-0.025em] text-[#181715] whitespace-nowrap shrink-0">
        Couverts
      </span>

      {/* Zone 2: Clean Single-Line Room Navigation (Desktop & Tablet) */}
      <nav
        aria-label="Dining room sections"
        className="hidden lg:flex items-center gap-7 h-full"
      >
        {NAV_ITEMS.map((item) => {
          const isActive = activeView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onSelectView(item.id)}
              aria-current={isActive ? 'page' : undefined}
              className={`relative h-full inline-flex items-center text-[13.5px] font-medium transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] focus-visible:ring-offset-2 ${
                isActive
                  ? 'text-[#181715]'
                  : 'text-[#6E6A62] hover:text-[#181715]'
              }`}
            >
              {item.label}
              {isActive && (
                <span
                  aria-hidden="true"
                  className="absolute inset-x-0 bottom-0 h-[2px] bg-[#181715]"
                />
              )}
            </button>
          );
        })}
      </nav>

      {/* Zone 3: Single Primary Action */}
      <div className="flex items-center shrink-0">
        <button
          type="button"
          onClick={onOpenAddWalkIn}
          className="min-h-[38px] lg:min-h-[36px] px-4 py-1.5 text-[13px] font-semibold text-[#FAF9F6] bg-[#181715] rounded-lg hover:bg-[#2E2C28] active:scale-[0.98] transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#181715] focus-visible:ring-offset-2"
        >
          Add Walk-In
        </button>
      </div>
    </header>
  );
}

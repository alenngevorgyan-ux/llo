import { Map, Users, List } from 'lucide-react';

export type MobileTabId = 'floor' | 'waitlist' | 'tables';

interface MobileBottomNavProps {
  activeTab: MobileTabId;
  waitlistCount: number;
  onSelectTab: (tab: MobileTabId) => void;
}

export function MobileBottomNav({
  activeTab,
  waitlistCount,
  onSelectTab,
}: MobileBottomNavProps) {
  const tabs: { id: MobileTabId; label: string; icon: typeof Map; meta?: string }[] = [
    { id: 'floor', label: 'Floor', icon: Map },
    {
      id: 'waitlist',
      label: waitlistCount > 0 ? `Waitlist (${waitlistCount})` : 'Waitlist',
      icon: Users,
    },
    { id: 'tables', label: 'All Tables', icon: List },
  ];

  return (
    <nav
      aria-label="Mobile host stand navigation"
      className="lg:hidden fixed bottom-0 inset-x-0 z-40 h-[60px] bg-[#FAF9F6]/95 backdrop-blur-md border-t border-[#E2DDD3] grid grid-cols-3 items-center pb-safe"
    >
      {tabs.map((tab) => {
        const Icon = tab.icon;
        const active = activeTab === tab.id;
        return (
          <button
            key={tab.id}
            type="button"
            onClick={() => onSelectTab(tab.id)}
            aria-current={active ? 'page' : undefined}
            className={`min-h-[48px] flex flex-col items-center justify-center gap-0.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#181715] ${
              active ? 'text-[#181715]' : 'text-[#78736A] hover:text-[#181715]'
            }`}
          >
            <Icon className="w-[19px] h-[19px]" strokeWidth={active ? 2.25 : 1.75} />
            <span className={`text-[11px] tracking-tight ${active ? 'font-semibold' : 'font-medium'}`}>
              {tab.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
}

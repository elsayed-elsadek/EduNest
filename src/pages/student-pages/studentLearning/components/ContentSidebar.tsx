import { useEffect, useState } from 'react';
import { ChevronDown, FileText, CheckCircle } from 'lucide-react';
import ContentTypeBadge from '../../../../components/common/ContentTypeBadge';
import type { Week } from '../../../../types/student-role-types/studentMentorshipTypes';
import { Link } from 'react-router-dom';

interface ContentSidebarProps {
  weeks: Week[];
  mentorshipId: string;
  selectedWeekId: string | null;
  selectedItemKey: string | null;
  onSelect: (wId: string, iId: string, type: string) => void;
}

const buildItemKey = (weekId: string, type: string, id: string) => `${weekId}-${type}-${id}`;

const ContentSidebar = ({ 
  weeks, 
  mentorshipId,
  selectedWeekId, 
  selectedItemKey, 
  onSelect 
}: ContentSidebarProps) => {
  const [expandedWeeks, setExpandedWeeks] = useState<Record<string, boolean>>({});

  // Initialize expanded state responsively
  useEffect(() => {
    const newExpanded: Record<string, boolean> = {};
    weeks.forEach(week => {
      newExpanded[week.weekId] = selectedWeekId === week.weekId;
    });
    setExpandedWeeks(newExpanded);
  }, [weeks, selectedWeekId]);

  const toggleWeek = (weekId: string) => {
    setExpandedWeeks(prev => ({
      ...prev,
      [weekId]: !prev[weekId]
    }));
  };

  const isWeekExpanded = (weekId: string) => expandedWeeks[weekId] ?? false;

  return (
    <aside className="w-full lg:w-[350px] flex-shrink-0">
      
      <div className="lg:sticky lg:top-24 space-y-4">
        <div className=" flex gap-3 bg-white rounded-3xl border border-gray-200 p-5 shadow-sm">
          <h2 className="font-bold text-lg text-slate-900">Content</h2>
          <FileText/>
        </div>

        <div className="bg-white rounded-3xl border border-gray-200 p-5 shadow-sm">
          {weeks.map((week) => {
            const isActiveWeek = week.weekId === selectedWeekId;
            const isExpanded = isWeekExpanded(week.weekId);
            const totalCount = week.items.length;
            const completedCount = week.items.filter((item) => item.completed).length;
            const isCompleted = totalCount > 0 && completedCount === totalCount;

            return (
              <div key={week.weekId} className="mb-2 ">
                <button
                  type="button"
                  onClick={() => {
                    toggleWeek(week.weekId);
                  }}
                  className={`w-full flex items-center justify-between p-4 rounded-2xl transition-all duration-200 ${
                    isActiveWeek ? 'bg-slate-100 ring-2 ring-[var(--primary-500)]/20' : 'hover:bg-gray-50'
                  }`}
                >
                  <span className="font-semibold text-sm text-slate-900 flex-1 text-left">
                    {week.weekTitle}
                  </span>
                  <div className="flex items-center gap-2">
                    {totalCount > 0 && (
                      <span
                        className={`text-xs font-semibold px-2 py-1 rounded-full whitespace-nowrap ${
                          isCompleted
                            ? 'bg-emerald-100 text-emerald-700'
                            : completedCount === 0
                              ? 'bg-slate-100 text-slate-600'
                              : 'bg-sky-100 text-sky-700'
                        }`}
                        title={`${completedCount} of ${totalCount} items completed`}
                        aria-label={`${completedCount} of ${totalCount} items completed`}
                      >
                        {isCompleted
                          ? 'Completed'
                          : `${completedCount} of ${totalCount} completed`}
                      </span>
                    )}
                    <ChevronDown 
                      className={`w-4 h-4 transition-transform duration-200 ${
                        isExpanded ? 'rotate-180' : ''
                      } text-slate-500`}
                    />
                  </div>
                </button>
                
                <div className={`overflow-auto  transition-all duration-300 ease-in-out ${
                  isExpanded ? 'max-h-96 opacity-100 pb-3 px-2' : 'max-h-0 opacity-0'
                }`}>
                  <div className="space-y-1 mt-3 pl-6 lg:pl-2">
                    {week.items.map((item, itemIndex) => {
                      const itemKey = buildItemKey(week.weekId, item.type, item.id);
                      const isSelected = itemKey === selectedItemKey;
                      return (
                        <button
                          key={`${week.weekId}-${item.id}-${itemIndex}`}
                          onClick={() => onSelect(week.weekId, item.id, item.type)}
                          className={`w-full flex items-center gap-3 p-3 rounded-xl text-sm transition-all duration-200 ${
                            isSelected 
                              ? 'bg-[var(--primary-500)]/10 text-[var(--primary-500)] ring-1 ring-[var(--primary-500)]/30' 
                              : item.completed
                              ? 'text-emerald-700 bg-emerald-50/50 hover:bg-emerald-50'
                              : 'text-slate-600 hover:bg-gray-50 hover:text-slate-900'
                          }`}
                        >
                          <ContentTypeBadge type={item.type} size="sm" />
                          <span className="truncate flex-1">{item.title}</span>
                          {item.completed && (
                            <CheckCircle className="w-4 h-4 flex-shrink-0 text-emerald-600" />
                          )}
                        </button>
                      );
                    })}

                
                  </div>
                </div>
                
              </div>
            );
          })}
        </div>

        <Link
          to={`/mentorships/${mentorshipId}`}
          className="m-[70px] text-white px-4 py-2.5 mt-4 text-center text-sm rounded-full bg-[var(--primary-500)] hover:bg-[var(--primary-dark)] transition-colors duration-200 block"
        >
          Show Mentorship Details
        </Link>
      </div>
    </aside>
  );
};

export default ContentSidebar;

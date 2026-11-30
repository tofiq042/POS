import React from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, ArrowLeftRight } from 'lucide-react';
import { getTodayString, getPreviousDateString, getNextDateString, formatDisplayDate } from '../utils/dateUtils';

interface DateNavigatorProps {
  currentDate: string;
  onDateChange: (newDate: string) => void;
}

export const DateNavigator: React.FC<DateNavigatorProps> = ({ currentDate, onDateChange }) => {
  const today = getTodayString();
  const yesterday = getPreviousDateString(today);
  const tomorrow = getNextDateString(today);

  const handlePrevDay = () => {
    onDateChange(getPreviousDateString(currentDate));
  };

  const handleNextDay = () => {
    onDateChange(getNextDateString(currentDate));
  };

  return (
    <div className="bg-slate-100 border-b border-slate-200 px-4 py-2.5 flex flex-wrap items-center justify-between gap-3 text-sm shadow-inner">
      {/* Date Stepper Controls */}
      <div className="flex items-center gap-2">
        <button
          onClick={handlePrevDay}
          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 transition flex items-center gap-1 font-semibold text-xs border border-slate-300 shadow-sm cursor-pointer"
          title="Previous Day"
        >
          <ChevronLeft className="w-4 h-4 text-indigo-600" />
          <span className="hidden sm:inline">Prev Day</span>
        </button>

        {/* Date Input Calendar Selector */}
        <div className="relative flex items-center bg-white border border-slate-300 rounded-lg px-3 py-1.5 text-slate-800 shadow-sm hover:border-indigo-500 transition">
          <Calendar className="w-4 h-4 text-indigo-600 mr-2" />
          <input
            type="date"
            value={currentDate}
            onChange={(e) => {
              if (e.target.value) {
                onDateChange(e.target.value);
              }
            }}
            className="bg-transparent text-slate-800 focus:outline-none font-bold text-xs cursor-pointer font-mono"
          />
        </div>

        <button
          onClick={handleNextDay}
          className="px-2.5 py-1.5 rounded-lg bg-white hover:bg-slate-50 text-slate-700 hover:text-slate-900 transition flex items-center gap-1 font-semibold text-xs border border-slate-300 shadow-sm cursor-pointer"
          title="Next Day"
        >
          <span className="hidden sm:inline">Next Day</span>
          <ChevronRight className="w-4 h-4 text-indigo-600" />
        </button>
      </div>

      {/* Quick Jump Date Presets */}
      <div className="flex items-center gap-1 bg-white p-1 rounded-lg border border-slate-300 shadow-sm">
        <button
          onClick={() => onDateChange(yesterday)}
          className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
            currentDate === yesterday
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          Yesterday
        </button>

        <button
          onClick={() => onDateChange(today)}
          className={`px-3 py-1 rounded-md text-xs font-semibold transition flex items-center gap-1 cursor-pointer ${
            currentDate === today
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          <Clock className="w-3 h-3" />
          <span>Today</span>
        </button>

        <button
          onClick={() => onDateChange(tomorrow)}
          className={`px-3 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
            currentDate === tomorrow
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-700 hover:bg-slate-100'
          }`}
        >
          Tomorrow
        </button>
      </div>

      {/* Current selection summary */}
      <div className="text-xs text-slate-600 hidden lg:flex items-center gap-1.5 bg-white px-3 py-1.5 rounded-lg border border-slate-300 shadow-sm">
        <ArrowLeftRight className="w-3.5 h-3.5 text-indigo-600" />
        <span>Selected Record: <strong className="text-slate-900 font-mono">{formatDisplayDate(currentDate)}</strong></span>
      </div>
    </div>
  );
};

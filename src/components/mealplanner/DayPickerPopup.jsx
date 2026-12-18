import React, { useState, useEffect } from 'react';
import { supabase } from '@/api/supabaseClient';
import { useAuth } from '@/lib/SupabaseAuthContext';
import { X, ChevronLeft, ChevronRight } from 'lucide-react';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function DayPickerPopup({ onClose }) {
  const { user } = useAuth();
  const [pendingRecipe, setPendingRecipe] = useState(null);
  const [viewMode, setViewMode] = useState('week');
  const [currentWeek, setCurrentWeek] = useState(getWeekStart(new Date()));
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());

  useEffect(() => {
    const pending = localStorage.getItem('pending_meal_recipe');
    if (pending) {
      try {
        setPendingRecipe(JSON.parse(pending));
        localStorage.removeItem('pending_meal_recipe');
      } catch {}
    }
  }, []);

  function getWeekStart(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    d.setDate(d.getDate() - d.getDay());
    return d;
  }

  function getWeekEnd(start) {
    const end = new Date(start);
    end.setDate(end.getDate() + 6);
    return end;
  }

  function formatDate(date) {
    const d = new Date(date);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  function getWeekDates(weekStart) {
    return DAYS.map((_, i) => {
      const date = new Date(weekStart);
      date.setDate(date.getDate() + i);
      return formatDate(date);
    });
  }

  function getMonthDates(month, year) {
    const dates = [];
    const firstDay = new Date(year, month, 1);
    const lastDay = new Date(year, month + 1, 0);
    const startDay = firstDay.getDay();
    for (let i = startDay - 1; i >= 0; i--) {
      const d = new Date(year, month, -i);
      dates.push({ date: formatDate(d), isCurrentMonth: false });
    }
    for (let i = 1; i <= lastDay.getDate(); i++) {
      const d = new Date(year, month, i);
      dates.push({ date: formatDate(d), isCurrentMonth: true });
    }
    const endDay = lastDay.getDay();
    for (let i = 1; i < 7 - endDay; i++) {
      const d = new Date(year, month + 1, i);
      dates.push({ date: formatDate(d), isCurrentMonth: false });
    }
    return dates;
  }

  const addMeal = async (date) => {
  if (!pendingRecipe) return;
  const { data: profileData } = await supabase
    .from('profiles')
    .select('cookbook_id')
    .eq('id', user.id)
    .single();
  
  await supabase.from('meal_plan').insert({
    user_id: user.id,
    date,
    recipe_id: pendingRecipe.id,
    recipe_title: pendingRecipe.title,
    recipe_ingredients: pendingRecipe.ingredients,
    cookbook_id: profileData?.cookbook_id || null,
  });
  onClose();
};

  const navigateWeek = (direction) => {
    const newWeek = new Date(currentWeek);
    newWeek.setDate(newWeek.getDate() + (direction * 7));
    setCurrentWeek(newWeek);
  };

  const navigateMonth = (direction) => {
    let newMonth = currentMonth + direction;
    let newYear = currentYear;
    if (newMonth < 0) { newMonth = 11; newYear--; }
    if (newMonth > 11) { newMonth = 0; newYear++; }
    setCurrentMonth(newMonth);
    setCurrentYear(newYear);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg max-w-md w-full max-h-[80vh] flex flex-col overflow-hidden">
        <div className="flex justify-between items-center p-4 border-b">
          <div>
            <h3 className="font-bold text-lg">Choose a Day</h3>
            {pendingRecipe && <p className="text-sm text-gray-500">Adding: {pendingRecipe.title}</p>}
          </div>
          <button onClick={onClose}><X className="text-gray-500" size={18} /></button>
        </div>
        <div className="flex items-center justify-between px-4 py-2 border-b bg-gray-50">
          <div className="flex bg-gray-200 rounded-lg p-0.5">
            <button onClick={() => setViewMode('week')} className={`px-3 py-1 rounded text-xs font-medium ${viewMode === 'week' ? 'bg-white shadow text-gray-800' : 'text-gray-500'}`}>Week</button>
            <button onClick={() => setViewMode('month')} className={`px-3 py-1 rounded text-xs font-medium ${viewMode === 'month' ? 'bg-white shadow text-gray-800' : 'text-gray-500'}`}>Month</button>
          </div>
          <div className="flex gap-1">
            <button onClick={() => viewMode === 'week' ? navigateWeek(-1) : navigateMonth(-1)} className="p-1 hover:bg-gray-100 rounded"><ChevronLeft size={16} /></button>
            <span className="text-xs text-gray-600 self-center">
              {viewMode === 'week'
                ? `${getWeekStart(currentWeek).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} - ${getWeekEnd(getWeekStart(currentWeek)).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}`
                : `${MONTHS[currentMonth]} ${currentYear}`}
            </span>
            <button onClick={() => viewMode === 'week' ? navigateWeek(1) : navigateMonth(1)} className="p-1 hover:bg-gray-100 rounded"><ChevronRight size={16} /></button>
          </div>
        </div>
        <div className="overflow-y-auto flex-1 p-4">
          {viewMode === 'week' ? (
            <div className="grid grid-cols-4 gap-2">
              {getWeekDates(getWeekStart(currentWeek)).map(date => {
                const d = new Date(date + 'T00:00:00');
                const isToday = formatDate(new Date()) === date;
                return (
                  <button key={date} onClick={() => addMeal(date)}
                    className={`p-3 rounded-lg text-center transition-colors ${isToday ? 'bg-red-100 text-red-700 border-2 border-red-300' : 'bg-gray-50 text-gray-700 border border-gray-200 hover:bg-red-50 hover:border-red-200'}`}>
                    <div className="text-xs font-semibold">{DAYS[d.getDay()]}</div>
                    <div className="text-lg font-bold">{d.getDate()}</div>
                    <div className="text-[10px] text-gray-400">{MONTHS[d.getMonth()]}</div>
                  </button>
                );
              })}
            </div>
          ) : (
            <div>
              <div className="grid grid-cols-7 gap-1 mb-1">
                {DAYS.map(d => <div key={d} className="text-center text-[10px] text-gray-400">{d}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-1">
                {getMonthDates(currentMonth, currentYear).map(({ date, isCurrentMonth }, i) => {
                  const isToday = formatDate(new Date()) === date;
                  return isCurrentMonth ? (
                    <button key={i} onClick={() => addMeal(date)}
                      className={`p-2 rounded text-center text-xs transition-colors ${isToday ? 'bg-red-100 text-red-700 border border-red-300' : 'bg-gray-50 text-gray-700 border border-gray-200 hover:bg-red-50'}`}>
                      {new Date(date + 'T00:00:00').getDate()}
                    </button>
                  ) : <div key={i} className="p-2" />;
                })}
              </div>
            </div>
          )}
        </div>
        <div className="p-4 border-t">
          <button onClick={onClose} className="w-full bg-gray-200 text-gray-700 py-2 rounded-lg hover:bg-gray-300 text-sm">Cancel</button>
        </div>
      </div>
    </div>
  );
}
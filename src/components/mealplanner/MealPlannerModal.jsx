import React, { useState, useEffect } from 'react';
import { supabase } from '@/api/supabaseClient';
import { useAuth } from '@/lib/SupabaseAuthContext';
import { X, ChevronLeft, ChevronRight, Trash2, ShoppingCart, Eye, Printer, Search } from 'lucide-react';

const DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export default function MealPlannerModal({ onClose, onViewRecipe }) {
  const { user } = useAuth();
  const [viewMode, setViewMode] = useState(() => {
    return localStorage.getItem('mealPlannerViewMode') || 'week';
  });
  const [currentWeek, setCurrentWeek] = useState(getWeekStart(new Date()));
  const [currentMonth, setCurrentMonth] = useState(new Date().getMonth());
  const [currentYear, setCurrentYear] = useState(new Date().getFullYear());
  const [meals, setMeals] = useState({});
  const [selectedDay, setSelectedDay] = useState(null);
  const [selectedDayMeals, setSelectedDayMeals] = useState([]);
  const [recipes, setRecipes] = useState([]);
  const [restaurants, setRestaurants] = useState([]);

  // Takeout popup state
  const [takeoutPopupDate, setTakeoutPopupDate] = useState(null);
  const [selectedTakeoutOption, setSelectedTakeoutOption] = useState('Takeout');

  // Recipe picker popup state
  const [recipePopupDate, setRecipePopupDate] = useState(null);
  const [recipeSearch, setRecipeSearch] = useState('');
  const [selectedRecipeId, setSelectedRecipeId] = useState('');

  useEffect(() => {
    loadMeals(viewMode);
    loadRecipes();
    loadRestaurants();
  }, [currentWeek, currentMonth, currentYear, viewMode]);

  useEffect(() => {
    localStorage.setItem('mealPlannerViewMode', viewMode);
  }, [viewMode]);

  function getWeekStart(date) { const d = new Date(date); d.setHours(0,0,0,0); d.setDate(d.getDate()-d.getDay()); return d; }
  function getWeekEnd(start) { const end = new Date(start); end.setDate(end.getDate()+6); return end; }
  function formatDate(date) { const d = new Date(date); return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,'0')}-${String(d.getDate()).padStart(2,'0')}`; }
  function getWeekDates(ws) { return DAYS.map((_,i)=>{ const d=new Date(ws); d.setDate(d.getDate()+i); return formatDate(d); }); }
  function getMonthDates(m,y) {
    const dates=[], fd=new Date(y,m,1), ld=new Date(y,m+1,0), sd=fd.getDay();
    for(let i=sd-1;i>=0;i--){ const d=new Date(y,m,-i); dates.push({date:formatDate(d),isCurrentMonth:false}); }
    for(let i=1;i<=ld.getDate();i++){ const d=new Date(y,m,i); dates.push({date:formatDate(d),isCurrentMonth:true}); }
    const ed=ld.getDay(); for(let i=1;i<7-ed;i++){ const d=new Date(y,m+1,i); dates.push({date:formatDate(d),isCurrentMonth:false}); }
    return dates;
  }

  const formatRecipeTitle = (title) => {
    const words = title.split(' '); if (words.length <= 2) return title;
    const lines = []; for (let i=0;i<words.length;i+=2) lines.push(words.slice(i,i+2).join(' '));
    return lines.map((line,i)=>(<span key={i}>{line}{i<lines.length-1?<br/>:''}</span>));
  };

  const loadMeals = async () => {
    if (!user) return;
    try {
      let sd, ed;
      if (viewMode === 'week') { sd = formatDate(currentWeek); ed = formatDate(getWeekEnd(currentWeek)); }
      else { sd = formatDate(new Date(currentYear, currentMonth, 1)); ed = formatDate(new Date(currentYear, currentMonth + 1, 0)); }

      const { data: profileData } = await supabase
        .from('profiles')
        .select('cookbook_id')
        .eq('id', user.id)
        .single();
      const sharedId = profileData?.cookbook_id;

      let data;
      if (sharedId) {
        const result = await supabase.from('meal_plan').select('*')
          .or(`user_id.eq.${user.id},cookbook_id.eq.${sharedId}`)
          .gte('date', sd).lte('date', ed);
        data = result.data;
      } else {
        const result = await supabase.from('meal_plan').select('*')
          .eq('user_id', user.id)
          .gte('date', sd).lte('date', ed);
        data = result.data;
      }

      const mm = {};
      data?.forEach(m => { if (!mm[m.date]) mm[m.date] = []; mm[m.date].push(m); });
      setMeals(mm);
    } catch (e) { console.error('Failed to load meals:', e); }
  };

  const loadRecipes = async () => {
    if (!user) return;
    const { data: profileData } = await supabase
      .from('profiles')
      .select('cookbook_id')
      .eq('id', user.id)
      .single();
    const sharedId = profileData?.cookbook_id;

    let query = supabase
      .from('recipes')
      .select('id, title, category, ingredients, instructions, notes')
      .order('title');

    if (sharedId) {
      query = query.or(`user_id.eq.${user.id},cookbook_id.eq.${sharedId}`);
    } else {
      query = query.eq('user_id', user.id);
    }

    const { data } = await query;
    setRecipes(data || []);
  };

  const loadRestaurants = async () => {
    if (!user) return;
    const { data, error } = await supabase
      .from('restaurants')
      .select('*')
      .eq('user_id', user.id)
      .order('name');
    if (!error) setRestaurants(data || []);
  };

  const addSpecialMeal = async (date, mealType, customLabel = null) => {
    const title = customLabel
      ? `🥡 ${customLabel}`
      : mealType === 'leftovers'
        ? '🔄 Leftovers'
        : '🥡 Takeout';

    const { data: profileData } = await supabase
      .from('profiles')
      .select('cookbook_id')
      .eq('id', user.id)
      .single();

    const { data, error } = await supabase.from('meal_plan').insert({
      user_id: user.id,
      date,
      recipe_id: null,
      recipe_title: title,
      recipe_ingredients: [],
      cookbook_id: profileData?.cookbook_id || null,
    }).select().single();

    if (!error && data) {
      setMeals(prev => ({ ...prev, [date]: [...(prev[date] || []), data] }));
    }
  };

  const addRecipeMeal = async (date, recipe) => {
    if (!recipe) return;
    const { data: profileData } = await supabase
      .from('profiles')
      .select('cookbook_id')
      .eq('id', user.id)
      .single();

    const { data, error } = await supabase.from('meal_plan').insert({
      user_id: user.id,
      date,
      recipe_id: recipe.id,
      recipe_title: recipe.title,
      recipe_ingredients: recipe.ingredients || [],
      cookbook_id: profileData?.cookbook_id || null,
    }).select().single();

    if (!error && data) {
      setMeals(prev => ({ ...prev, [date]: [...(prev[date] || []), data] }));
    }
  };

  const openTakeoutPopup = (date) => {
    setTakeoutPopupDate(date);
    setSelectedTakeoutOption('Takeout');
  };

  const handleConfirmTakeout = async () => {
    if (!takeoutPopupDate) return;
    await addSpecialMeal(takeoutPopupDate, 'takeout', selectedTakeoutOption);
    setTakeoutPopupDate(null);
  };

  const openRecipePopup = (date) => {
    setRecipePopupDate(date);
    setRecipeSearch('');
    setSelectedRecipeId('');
  };

  const filteredPopupRecipes = recipes.filter(r =>
    r.title.toLowerCase().includes(recipeSearch.toLowerCase())
  );

  const handleConfirmRecipe = async () => {
    if (!recipePopupDate) return;
    const chosen = filteredPopupRecipes.find(r => r.id === selectedRecipeId) || filteredPopupRecipes[0];
    if (!chosen) return;
    await addRecipeMeal(recipePopupDate, chosen);
    setRecipePopupDate(null);
  };

  const removeMeal = async (mealId, date) => {
    await supabase.from('meal_plan').delete().eq('id', mealId);
    setMeals(p => ({ ...p, [date]: p[date].filter(m => m.id !== mealId) }));
    if (selectedDay === date) setSelectedDayMeals(p => p.filter(m => m.id !== mealId));
  };

  const openDayMeals = (date) => { setSelectedDay(date); setSelectedDayMeals(meals[date] || []); };
  const handleViewRecipe = (meal) => { const r = recipes.find(r => r.id === meal.recipe_id); if (r && onViewRecipe) onViewRecipe(r); };

  const generateShoppingList = () => {
    const ai = [];
    Object.values(meals).forEach(dm => dm.forEach(m => ai.push(...(m.recipe_ingredients || []))));
    const u = [...new Set(ai.map(i => i.toLowerCase()))];
    const s = JSON.parse(localStorage.getItem('shopping_list') || '[]');
    const ex = new Set(s.map(i => i.text.toLowerCase()));
    const ni = u.filter(i => !ex.has(i));
    localStorage.setItem('shopping_list', JSON.stringify([...s, ...ni.map(t => ({ text: t, checked: false }))]));
    return ni.length;
  };

  const handlePrint = () => {
    const printWindow = window.open('', '_blank', 'width=900,height=700');
    let html = `<html><head><title>Meal Planner - ${viewMode==='week'?'Week':'Month'}</title>
    <style>
      @page { margin: 0.25in; size: landscape; }
      * { box-sizing: border-box; }
      body { font-family: Georgia, serif; padding: 0; margin: 0; color: #333; width: 100%; }
      h1 { font-size: 28px; margin-bottom: 6px; }
      .date-range { color: #666; font-size: 18px; margin-bottom: 16px; }
      table { width: 100%; border-collapse: collapse; table-layout: fixed; }
      th { background: #f0f0f0; padding: 10px; text-align: center; font-size: 18px; border: 1px solid #ddd; }
      td { padding: 10px; vertical-align: top; border: 1px solid #ddd; }
      .day-num { font-weight: bold; font-size: 20px; margin-bottom: 8px; }
      .meal { font-size: 16px; line-height: 1.6; padding: 3px 0; white-space: normal; word-wrap: break-word; }
      .empty { color: #ccc; font-style: italic; font-size: 14px; }
      @media print { body { margin: 0; } }
    </style></head><body><h1>📅 Meal Planner</h1><p class="date-range">`;

    if (viewMode === 'week') {
      html += `${currentWeek.toLocaleDateString('en-US',{month:'long',day:'numeric'})} - ${getWeekEnd(currentWeek).toLocaleDateString('en-US',{month:'long',day:'numeric',year:'numeric'})}`;
      html += `</p><table><tr><th style="width:15%">Day</th><th style="width:85%">Meals</th></tr>`;
      const weekDates = getWeekDates(currentWeek);
      weekDates.forEach((date, i) => {
        const dm = meals[date] || [];
        const d = new Date(date + 'T00:00:00');
        const mealCount = dm.length;
        const fontSize = mealCount > 6 ? '13px' : mealCount > 4 ? '14px' : '16px';
        html += `<tr><td><strong style="font-size:18px">${DAYS[i]}</strong><br><span class="day-num">${MONTHS[d.getMonth()]} ${d.getDate()}</span></td><td>`;
        if (dm.length === 0) {
          html += '<span class="empty">No meals planned</span>';
        } else {
          dm.forEach(m => { html += `<div class="meal" style="font-size:${fontSize}">• ${m.recipe_title}</div>`; });
        }
        html += '</td></tr>';
      });
      html += '</table>';
    } else {
      html += `${MONTHS[currentMonth]} ${currentYear}</p><table><tr>${DAYS.map(d => `<th style="font-size:18px">${d}</th>`).join('')}</tr>`;
      const monthDates = getMonthDates(currentMonth, currentYear);
      let maxMeals = 1;
      monthDates.forEach(({ date }) => { const dm = meals[date] || []; if (dm.length > maxMeals) maxMeals = dm.length; });

      const fontSize = maxMeals > 6 ? '11px' : maxMeals > 4 ? '12px' : maxMeals > 2 ? '14px' : '15px';
      const cellHeight = maxMeals > 6 ? '100px' : maxMeals > 4 ? '90px' : maxMeals > 2 ? '80px' : '70px';

      let weekHtml = '';
      monthDates.forEach(({ date, isCurrentMonth }, i) => {
        if (i % 7 === 0) weekHtml += '<tr>';
        const dm = meals[date] || [];
        const d = new Date(date + 'T00:00:00');
        const opacity = isCurrentMonth ? '' : 'style="opacity:0.3"';
        weekHtml += `<td ${opacity} style="height:${cellHeight}"><div class="day-num" style="font-size:18px">${d.getDate()}</div>`;
        if (isCurrentMonth && dm.length > 0) {
          dm.forEach(m => { weekHtml += `<div class="meal" style="font-size:${fontSize}">• ${m.recipe_title}</div>`; });
        } else if (isCurrentMonth) {
          weekHtml += `<div class="empty">-</div>`;
        }
        weekHtml += '</td>';
        if (i % 7 === 6) weekHtml += '</tr>';
      });
      html += weekHtml + '</table>';
    }
    html += '<script>window.onload=function(){window.print()}</script></body></html>';
    printWindow.document.write(html);
    printWindow.document.close();
  };

  const navigateWeek = (d) => { const n=new Date(currentWeek); n.setDate(n.getDate()+(d*7)); setCurrentWeek(n); };
  const navigateMonth = (d) => { let nm=currentMonth+d,ny=currentYear; if(nm<0){nm=11;ny--}if(nm>11){nm=0;ny++}setCurrentMonth(nm);setCurrentYear(ny); };
  const weekDates = getWeekDates(currentWeek);
  const monthDates = getMonthDates(currentMonth, currentYear);

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-2 sm:p-4 z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg max-w-5xl w-full max-h-[95vh] sm:max-h-[90vh] flex flex-col overflow-hidden">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center p-4 sm:p-6 pb-3 sm:pb-4 border-b dark:border-gray-700 flex-shrink-0 gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-gray-800 dark:text-white">📅 Meal Planner</h2>
            <p className="text-xs sm:text-sm text-gray-500 dark:text-gray-400 mt-0.5">
              {viewMode==='week'
                ? `${currentWeek.toLocaleDateString('en-US',{month:'short',day:'numeric'})} - ${getWeekEnd(currentWeek).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'})}`
                : `${MONTHS[currentMonth]} ${currentYear}`}
            </p>
          </div>
          <div className="flex items-center gap-2 sm:gap-3 flex-wrap w-full sm:w-auto justify-between sm:justify-end">
            <div className="flex bg-gray-100 dark:bg-gray-700 rounded-lg p-0.5">
              <button onClick={()=>setViewMode('week')} className={`px-2 sm:px-3 py-1 rounded text-xs font-medium transition-colors ${viewMode==='week'?'bg-white dark:bg-gray-600 shadow text-gray-800 dark:text-white':'text-gray-500 dark:text-gray-400'}`}>Week</button>
              <button onClick={()=>setViewMode('month')} className={`px-2 sm:px-3 py-1 rounded text-xs font-medium transition-colors ${viewMode==='month'?'bg-white dark:bg-gray-600 shadow text-gray-800 dark:text-white':'text-gray-500 dark:text-gray-400'}`}>Month</button>
            </div>
            <div className="flex gap-1">
              <button onClick={handlePrint} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded" title="Print Planner"><Printer size={16}/></button>
              <button onClick={()=>{const c=generateShoppingList();alert(c>0?`Added ${c} ingredients!`:'Already in list.');}} className="bg-yellow-600 text-white px-2 sm:px-3 py-1.5 rounded-lg hover:bg-yellow-700 flex items-center gap-1 text-xs sm:text-sm"><ShoppingCart size={14}/>List</button>
              <div className="flex gap-0.5">
                <button onClick={()=>viewMode==='week'?navigateWeek(-1):navigateMonth(-1)} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"><ChevronLeft size={16}/></button>
                <button onClick={()=>viewMode==='week'?navigateWeek(1):navigateMonth(1)} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded"><ChevronRight size={16}/></button>
              </div>
            </div>
            <button onClick={onClose} className="p-1.5 hover:bg-gray-100 dark:hover:bg-gray-700 rounded ml-1"><X className="text-gray-500 dark:text-gray-400" size={18}/></button>
          </div>
        </div>

        <div className="overflow-y-auto flex-1 p-3 sm:p-6">
          {viewMode === 'week' ? (
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 lg:grid-cols-7 gap-2 sm:gap-3">
              {DAYS.map((day, index) => {
                const date = weekDates[index];
                const dm = meals[date] || [];
                const isToday = formatDate(new Date()) === date;
                return (
                  <div key={day} className={`border dark:border-gray-700 rounded-lg p-2 sm:p-3 min-h-[100px] sm:min-h-[150px] ${isToday ? 'border-red-300 dark:border-red-500 bg-red-50 dark:bg-red-900/30' : 'border-gray-200 dark:border-gray-700'}`}>
                    <div className="flex sm:block items-center sm:text-center mb-1 sm:mb-2 gap-2">
                      <div className="text-xs font-semibold text-gray-500 dark:text-gray-400 sm:mb-0">{day}</div>
                      <div className={`text-base sm:text-lg font-bold ${isToday ? 'text-red-600 dark:text-red-400' : 'text-gray-700 dark:text-gray-300'}`}>
                        {new Date(date + 'T00:00:00').getDate()}
                      </div>
                    </div>
                    <div className="space-y-1">
                      {dm.length === 0 ? (
                        <div className="space-y-1">
                          <button onClick={() => addSpecialMeal(date, 'leftovers')} className="w-full text-xs text-gray-400 dark:text-gray-500 hover:text-orange-600 dark:hover:text-orange-400 italic py-1">🔄 Leftovers</button>
                          <button onClick={() => openTakeoutPopup(date)} className="w-full text-xs text-gray-400 dark:text-gray-500 hover:text-orange-600 dark:hover:text-orange-400 italic py-1">🥡 Takeout</button>
                          <button onClick={() => openRecipePopup(date)} className="w-full text-xs text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 italic py-1">📖 Recipes</button>
                        </div>
                      ) : dm.length === 1 ? (
                        <button onClick={() => handleViewRecipe(dm[0])} className="w-full bg-white dark:bg-gray-700 rounded-lg px-3 py-2 shadow-sm hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors text-left border border-gray-100 dark:border-gray-600 relative">
                          <div className="text-blue-600 dark:text-blue-400 font-medium text-xs">{formatRecipeTitle(dm[0].recipe_title)}</div>
                          <span onClick={(e) => { e.stopPropagation(); removeMeal(dm[0].id, date); }} className="absolute top-1 right-1 text-gray-400 dark:text-gray-500 hover:text-red-500 text-[11px] px-1">✕</span>
                        </button>
                      ) : (
                        <button onClick={() => openDayMeals(date)} className="w-full bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded px-2 py-1.5 text-xs text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 transition-colors">
                          {dm.length} meals
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div>
              <div className="grid grid-cols-7 gap-0.5 sm:gap-1 mb-1 sm:mb-2">
                {DAYS.map(d => <div key={d} className="text-center text-[10px] sm:text-xs font-semibold text-gray-500 dark:text-gray-400 py-0.5 sm:py-1">{d.substring(0, 1)}</div>)}
              </div>
              <div className="grid grid-cols-7 gap-0.5 sm:gap-1">
                {monthDates.map(({ date, isCurrentMonth }, index) => {
                  const dm = meals[date] || [];
                  const isToday = formatDate(new Date()) === date;
                  return (
                    <div key={index} className={`border dark:border-gray-700 rounded p-0.5 sm:p-1 min-h-[50px] sm:min-h-[70px] text-[10px] sm:text-xs ${isCurrentMonth ? (isToday ? 'border-red-300 dark:border-red-500 bg-red-50 dark:bg-red-900/30' : 'border-gray-200 dark:border-gray-700') : 'border-gray-100 dark:border-gray-800 bg-gray-50 dark:bg-gray-800/50 opacity-40 sm:opacity-50'}`}>
                      <div className="text-gray-500 dark:text-gray-400 mb-0.5 font-medium">{new Date(date + 'T00:00:00').getDate()}</div>
                      {isCurrentMonth && dm.length > 0 ? (
                        dm.length === 1 ? (
                          <button onClick={() => handleViewRecipe(dm[0])} className="w-full text-left bg-white dark:bg-gray-700 rounded px-1 sm:px-2 py-1.5 shadow-sm text-blue-600 dark:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/30 transition-colors border border-gray-100 dark:border-gray-600 text-[10px] sm:text-xs font-medium">
                            {dm[0].recipe_title.split(' ').slice(0, 2).join(' ')}
                          </button>
                        ) : (
                          <button onClick={() => openDayMeals(date)} className="w-full bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded px-0.5 sm:px-1 py-0.5 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/40 text-center">
                            {dm.length}
                          </button>
                        )
                      ) : isCurrentMonth && (
                        <div className="space-y-0.5">
                          <button onClick={() => addSpecialMeal(date, 'leftovers')} className="w-full text-[10px] sm:text-xs text-gray-400 dark:text-gray-500 hover:text-orange-600 dark:hover:text-orange-400 italic">🔄 Leftovers</button>
                          <button onClick={() => openTakeoutPopup(date)} className="w-full text-[10px] sm:text-xs text-gray-400 dark:text-gray-500 hover:text-orange-600 dark:hover:text-orange-400 italic">🥡 Takeout</button>
                          <button onClick={() => openRecipePopup(date)} className="w-full text-[10px] sm:text-xs text-gray-400 dark:text-gray-500 hover:text-blue-600 dark:hover:text-blue-400 italic">📖 Recipes</button>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Existing Day Meals Modal */}
      {selectedDay && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[60] p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg max-w-md w-full max-h-[70vh] flex flex-col overflow-hidden">
            <div className="flex justify-between items-center p-4 border-b dark:border-gray-700">
              <h3 className="font-bold text-lg text-gray-800 dark:text-white">
                {new Date(selectedDay + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'long', day: 'numeric' })}
              </h3>
              <button onClick={() => setSelectedDay(null)}><X className="text-gray-500 dark:text-gray-400" size={18} /></button>
            </div>
            <div className="overflow-y-auto flex-1 p-4 space-y-2">
              {selectedDayMeals.length === 0 ? (
                <p className="text-gray-400 dark:text-gray-500 text-center py-4">No meals planned</p>
              ) : selectedDayMeals.map(meal => (
                <div key={meal.id} className="flex items-center justify-between border dark:border-gray-700 rounded-lg p-3 hover:bg-gray-50 dark:hover:bg-gray-700">
                  <div className="flex-1">
                    <p className="font-medium text-gray-800 dark:text-white text-sm">{meal.recipe_title}</p>
                    <div className="flex gap-2 mt-1">
                      <button onClick={() => { handleViewRecipe(meal); setSelectedDay(null); }} className="text-xs text-blue-600 dark:text-blue-400 hover:text-blue-800 flex items-center gap-1"><Eye size={12} />View</button>
                      <button onClick={() => removeMeal(meal.id, selectedDay)} className="text-xs text-red-500 hover:text-red-700 flex items-center gap-1"><Trash2 size={12} />Remove</button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
            <div className="p-4 border-t dark:border-gray-700">
              <button onClick={() => setSelectedDay(null)} className="w-full bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 py-2 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-500 text-sm">Close</button>
            </div>
          </div>
        </div>
      )}

      {/* Takeout Popup with Dropdown */}
      {takeoutPopupDate && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[70] p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg max-w-sm w-full overflow-hidden shadow-xl">
            <div className="flex justify-between items-center p-4 border-b dark:border-gray-700">
              <div>
                <h3 className="font-bold text-lg text-gray-800 dark:text-white">🥡 Takeout</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {new Date(takeoutPopupDate + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                </p>
              </div>
              <button onClick={() => setTakeoutPopupDate(null)}>
                <X className="text-gray-500 dark:text-gray-400" size={18} />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
                  Choose a restaurant
                </label>
                <select
                  value={selectedTakeoutOption}
                  onChange={(e) => setSelectedTakeoutOption(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-orange-500"
                >
                  <option value="Takeout">Takeout</option>
                  {restaurants.map(rest => (
                    <option key={rest.id} value={rest.name}>{rest.name}</option>
                  ))}
                </select>
                {restaurants.length === 0 && (
                  <p className="text-xs text-gray-400 dark:text-gray-500 mt-1.5">
                    Add saved restaurants under Collections → Restaurants.
                  </p>
                )}
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setTakeoutPopupDate(null)}
                  className="flex-1 bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 py-2 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-500 text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmTakeout}
                  className="flex-1 bg-orange-600 text-white py-2 rounded-lg hover:bg-orange-700 text-sm font-medium"
                >
                  Add
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Recipe Picker Popup with Search & 5-Item Scroll Wheel */}
      {recipePopupDate && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-[70] p-4">
          <div className="bg-white dark:bg-gray-800 rounded-lg max-w-sm w-full overflow-hidden shadow-xl">
            <div className="flex justify-between items-center p-4 border-b dark:border-gray-700">
              <div>
                <h3 className="font-bold text-lg text-gray-800 dark:text-white">📖 Choose a Recipe</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {new Date(recipePopupDate + 'T00:00:00').toLocaleDateString('en-US', { weekday: 'long', month: 'short', day: 'numeric' })}
                </p>
              </div>
              <button onClick={() => setRecipePopupDate(null)}>
                <X className="text-gray-500 dark:text-gray-400" size={18} />
              </button>
            </div>
            <div className="p-4 space-y-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="text"
                  placeholder="Search cookbook recipes..."
                  value={recipeSearch}
                  onChange={(e) => setRecipeSearch(e.target.value)}
                  className="w-full pl-9 pr-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-700 dark:text-white focus:outline-none focus:ring-2 focus:ring-blue-500"
                  autoFocus
                />
              </div>

              {/* 5-item visible scroll wheel (5 * 40px = 200px) */}
              <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden bg-gray-50 dark:bg-gray-900">
                {filteredPopupRecipes.length === 0 ? (
                  <div className="h-[200px] flex items-center justify-center text-sm text-gray-400">
                    No matching recipes
                  </div>
                ) : (
                  <div className="h-[200px] overflow-y-auto snap-y snap-mandatory divide-y divide-gray-200 dark:divide-gray-700">
                    {filteredPopupRecipes.map(recipe => {
                      const isSelected = selectedRecipeId === recipe.id || (!selectedRecipeId && filteredPopupRecipes[0]?.id === recipe.id);
                      return (
                        <button
                          key={recipe.id}
                          type="button"
                          onClick={() => setSelectedRecipeId(recipe.id)}
                          onDoubleClick={async () => {
                            await addRecipeMeal(recipePopupDate, recipe);
                            setRecipePopupDate(null);
                          }}
                          className={`w-full h-[40px] px-3 text-left text-sm flex items-center justify-between snap-start transition-colors ${
                            isSelected
                              ? 'bg-blue-600 text-white font-medium'
                              : 'text-gray-800 dark:text-gray-200 hover:bg-blue-50 dark:hover:bg-gray-800'
                          }`}
                        >
                          <span className="truncate">{recipe.title}</span>
                          {recipe.category && (
                            <span className={`text-[10px] ml-2 px-1.5 py-0.5 rounded flex-shrink-0 ${
                              isSelected ? 'bg-blue-500 text-white' : 'bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-400'
                            }`}>
                              {recipe.category}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div className="flex gap-2">
                <button
                  onClick={() => setRecipePopupDate(null)}
                  className="flex-1 bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 py-2 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-500 text-sm"
                >
                  Cancel
                </button>
                <button
                  onClick={handleConfirmRecipe}
                  disabled={filteredPopupRecipes.length === 0}
                  className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-300 dark:disabled:bg-gray-600 text-sm font-medium"
                >
                  Add Recipe
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
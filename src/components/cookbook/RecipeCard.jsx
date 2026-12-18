import { ShoppingCart, CalendarPlus, Star, Clock } from 'lucide-react';
import { useState, useEffect } from 'react';
import { supabase } from '@/api/supabaseClient';

export default function RecipeCard({ recipe, onClick, onAddToShoppingList, onAddToMealPlanner }) {
  const [avgRating, setAvgRating] = useState(null);

  useEffect(() => {
    loadRating();
  }, [recipe.id]);

  const loadRating = async () => {
    const { data } = await supabase
      .from('ratings')
      .select('rating')
      .eq('recipe_id', recipe.id);
    if (data?.length > 0) {
      const avg = data.reduce((sum, r) => sum + r.rating, 0) / data.length;
      setAvgRating(Math.round(avg * 2) / 2);
    }
  };

  const getCookTime = (instructions) => {
    const steps = Array.isArray(instructions) ? instructions.join(' ') : (instructions || '');
    const matches = steps.match(/(\d+)\s*(minute|min|hour|hr)s?/gi) || [];
    let totalMin = 0;
    matches.forEach(m => {
      const num = parseInt(m.match(/\d+/)[0]);
      if (m.match(/hour|hr/i)) totalMin += num * 60;
      else totalMin += num;
    });
    if (totalMin === 0) return null;
    if (totalMin >= 60) {
      const h = Math.floor(totalMin / 60);
      const min = totalMin % 60;
      return min > 0 ? `${h}h ${min}m` : `${h}h`;
    }
    return `${totalMin} min`;
  };

  const cookTime = getCookTime(recipe.instructions);
  const firstIngredient = Array.isArray(recipe.ingredients)
    ? recipe.ingredients[0]
    : (recipe.ingredients || '').split('\n')[0];

  const handleAddToList = (e) => {
    e.stopPropagation();
    const ingredients = Array.isArray(recipe.ingredients)
      ? recipe.ingredients
      : (recipe.ingredients || '').split('\n').filter(l => l.trim());
    onAddToShoppingList?.(ingredients);
  };

  const handleAddToPlanner = (e) => {
    e.stopPropagation();
    onAddToMealPlanner?.(recipe);
  };

  return (
    <div onClick={onClick} className="border border-gray-200 dark:border-gray-700 rounded-lg p-4 hover:shadow-lg cursor-pointer transition-shadow bg-white dark:bg-gray-800">
      {recipe.image_url && (
        <img
          src={recipe.image_url}
          alt={recipe.title}
          className="w-full h-32 object-cover rounded-lg mb-3"
          onError={(e) => { e.target.style.display = 'none'; }}
        />
      )}
      <div className="flex justify-between items-start gap-2 mb-2">
        <h3
          className="font-semibold text-lg text-gray-800 dark:text-white break-words flex-1"
          style={{ overflowWrap: 'break-word', wordBreak: 'normal' }}
        >
          {recipe.title}
        </h3>
        <span className="bg-red-100 dark:bg-red-900 text-red-800 dark:text-red-200 text-xs px-2 py-1 rounded flex-shrink-0">{recipe.category}</span>
      </div>
      <div className="flex items-center gap-3 mb-1">
        {avgRating && (
          <div className="flex items-center gap-1">
            <Star className="text-yellow-400 fill-yellow-400" size={14} />
            <span className="text-xs text-gray-500 dark:text-gray-400">{avgRating}</span>
          </div>
        )}
        {cookTime && (
          <span className="text-xs text-gray-400 dark:text-gray-500 flex items-center gap-1">
            <Clock size={12} /> {cookTime}
          </span>
        )}
      </div>
      {recipe.dietary_tags?.length > 0 && (
        <div className="flex flex-wrap gap-1 mt-1 mb-2">
          {recipe.dietary_tags.slice(0, 3).map(tag => (
            <span key={tag} className="bg-green-50 dark:bg-green-900 text-green-700 dark:text-green-300 text-[10px] px-1.5 py-0.5 rounded-full">{tag}</span>
          ))}
          {recipe.dietary_tags.length > 3 && (
            <span className="text-[10px] text-gray-400">+{recipe.dietary_tags.length - 3}</span>
          )}
        </div>
      )}
      <p className="text-sm text-gray-500 dark:text-gray-400 line-clamp-2 mb-3">
        {firstIngredient}...
      </p>
      <div className="flex gap-2 mt-2 pt-2 border-t border-gray-100 dark:border-gray-700">
        <button
          onClick={handleAddToList}
          className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400 hover:text-green-700 hover:bg-green-50 dark:hover:bg-green-900 px-2 py-1 rounded transition-colors"
          title="Add ingredients to shopping list"
        >
          <ShoppingCart size={14} /> Add to List
        </button>
        <button
          onClick={handleAddToPlanner}
          className="flex items-center gap-1 text-xs text-orange-600 dark:text-orange-400 hover:text-orange-700 hover:bg-orange-50 dark:hover:bg-orange-900 px-2 py-1 rounded transition-colors"
          title="Add to meal planner"
        >
          <CalendarPlus size={14} /> Meal Planner
        </button>
      </div>
    </div>
  );
}
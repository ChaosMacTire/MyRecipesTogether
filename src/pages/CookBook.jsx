import React, { useState, useEffect } from 'react';
import { supabase } from '@/api/supabaseClient';
import { useAuth } from '@/lib/SupabaseAuthContext';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { BookOpen, Share2, Search, Users, LogOut, Plus, ShoppingCart, MessageSquare, CalendarDays, FolderOpen, Shuffle, Moon, Sun } from 'lucide-react';
import CheckerBorder from '@/components/cookbook/CheckerBorder';
import RecipeCard from '@/components/cookbook/RecipeCard';
import RecipeDetail from '@/components/cookbook/RecipeDetail';
import AddRecipeModal from '@/components/cookbook/AddRecipeModal';
import ShareModal from '@/components/cookbook/ShareModal';
import BrowseSharedModal from '@/components/cookbook/BrowseSharedModal';
import ShoppingListModal from '@/components/cookbook/ShoppingListModal';
import MealPlannerModal from '@/components/mealplanner/MealPlannerModal';
import DayPickerPopup from '@/components/mealplanner/DayPickerPopup';
import AdminPanel from '@/components/admin/AdminPanel';
import FeedbackModal from '@/components/FeedbackModal';
import CollectionsModal from '@/components/collections/CollectionsModal';
import ChangelogModal from '@/components/ChangelogModal';
import { toast } from '@/components/ui/use-toast';

const APP_VERSION = '1.2.0';

const dietaryOptions = [
  'Gluten-Free', 'Dairy-Free', 'Keto', 'Low-Carb', 'Paleo',
  'Vegan', 'Vegetarian', 'Pescatarian', 'Whole30', 'Nut-Free',
  'Egg-Free', 'Soy-Free', 'Sugar-Free', 'High-Protein', 'Mediterranean'
];

export default function Cookbook() {
  const { user, profile, logout, updateProfile } = useAuth();
  
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');
  const [filterDietary, setFilterDietary] = useState('all');
  const [selectedRecipe, setSelectedRecipe] = useState(null);
  const [showAddRecipe, setShowAddRecipe] = useState(false);
  const [showSharing, setShowSharing] = useState(false);
  const [showBrowseShared, setShowBrowseShared] = useState(false);
  const [showShoppingList, setShowShoppingList] = useState(false);
  const [showMealPlanner, setShowMealPlanner] = useState(false);
  const [showDayPicker, setShowDayPicker] = useState(false);
  const [showFeedback, setShowFeedback] = useState(false);
  const [showCollections, setShowCollections] = useState(false);
  const [showChangelog, setShowChangelog] = useState(false);
  const [cookingMode, setCookingMode] = useState(false);
  const [cameFromMealPlanner, setCameFromMealPlanner] = useState(false);
  const [showAdminPanel, setShowAdminPanel] = useState(false);
  const [showPasswordPrompt, setShowPasswordPrompt] = useState(false);
  const [adminPassword, setAdminPassword] = useState('');
  const [passwordError, setPasswordError] = useState(false);
  const [darkMode, setDarkMode] = useState(() => {
    return localStorage.getItem('darkMode') === 'true';
  });

  const queryClient = useQueryClient();

  const categories = [
    'entree', 'side', 'dessert', 'breakfast', 'appetizer', 'drink',
    'soup', 'salad', 'bread', 'sauce', 'snack', 'pasta', 'seafood',
    'vegetarian', 'vegan', 'other'
  ];

  useEffect(() => {
    let wakeLock = null;
    const requestWakeLock = async () => {
      if (cookingMode && 'wakeLock' in navigator) {
        try { wakeLock = await navigator.wakeLock.request('screen'); } catch (err) {}
      }
    };
    requestWakeLock();
    return () => { if (wakeLock) wakeLock.release(); };
  }, [cookingMode]);

  useEffect(() => {
    if (darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('darkMode', darkMode);
  }, [darkMode]);

  useEffect(() => {
    const lastVersion = localStorage.getItem('app_version');
    if (lastVersion !== APP_VERSION) {
      setShowChangelog(true);
      localStorage.setItem('app_version', APP_VERSION);
    }
  }, []);

  useEffect(() => {
    const isDesktop = typeof window !== 'undefined' && window.innerWidth >= 768;
    if (!isDesktop) return;
    const handleKeyDown = (e) => {
      if (e.key === '`' && !e.ctrlKey && !e.altKey && !e.metaKey) {
        e.preventDefault();
        setShowPasswordPrompt(true);
        setAdminPassword('');
        setPasswordError(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const { data: recipes = [] } = useQuery({
    queryKey: ['recipes', user?.id, profile?.cookbook_id],
    queryFn: async () => {
      if (!user) return [];
      const sharedId = profile?.cookbook_id;
      if (sharedId) {
        const { data, error } = await supabase
          .from('recipes')
          .select('*')
          .or(`user_id.eq.${user.id},cookbook_id.eq.${sharedId}`)
          .order('title', { ascending: true });
        if (error) throw error;
        return data || [];
      }
      const { data, error } = await supabase
        .from('recipes')
        .select('*')
        .eq('user_id', user.id)
        .order('title', { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!user,
  });

  const deleteMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase.from('recipes').delete().eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recipes'] });
      setSelectedRecipe(null);
    }
  });

  const createRecipe = async (recipeData) => {
    const { data, error } = await supabase.from('recipes').insert({
      user_id: user.id,
      title: recipeData.title,
      category: recipeData.category,
      ingredients: Array.isArray(recipeData.ingredients) ? recipeData.ingredients : recipeData.ingredients.split('\n').filter(l => l.trim()),
      instructions: Array.isArray(recipeData.instructions) ? recipeData.instructions : recipeData.instructions.split('\n').filter(l => l.trim()),
      notes: recipeData.notes || '',
      owner_name: profile?.cookbook_name || profile?.full_name || user.email,
      cookbook_id: profile?.cookbook_id || null,
    }).select().single();
    if (error) throw error;
    return data;
  };

  const updateRecipeMutation = useMutation({
    mutationFn: async ({ id, updates }) => {
      const { error } = await supabase.from('recipes').update({
        title: updates.title,
        category: updates.category,
        ingredients: updates.ingredients,
        instructions: updates.instructions,
        notes: updates.notes,
        updated_at: new Date().toISOString(),
      }).eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['recipes'] });
      setSelectedRecipe(null);
    }
  });

  const filteredRecipes = recipes.filter(recipe => {
    const matchesSearch = recipe.title.toLowerCase().includes(searchTerm.toLowerCase());
    const matchesCategory = filterCategory === 'all' || recipe.category === filterCategory;
    const matchesDietary = filterDietary === 'all' || (recipe.dietary_tags && recipe.dietary_tags.includes(filterDietary));
    return matchesSearch && matchesCategory && matchesDietary;
  });

  const handleDeleteRecipe = (id) => {
    if (window.confirm('Are you sure you want to delete this recipe?')) {
      deleteMutation.mutate(id);
    }
  };

  const handleAddToShoppingList = (ingredients) => {
    const saved = JSON.parse(localStorage.getItem('shopping_list') || '[]');
    const existing = new Set(saved.map(i => i.text.toLowerCase()));
    const newItems = ingredients.filter(i => !existing.has(i.toLowerCase()));
    if (newItems.length === 0) {
      toast({ title: 'Already in list', description: 'All ingredients are already in your shopping list.' });
      return;
    }
    const updated = [...saved, ...newItems.map(text => ({ text, checked: false }))];
    localStorage.setItem('shopping_list', JSON.stringify(updated));
    toast({ title: 'Added!', description: `${newItems.length} ingredient(s) added to shopping list.` });
  };

  const handleAddToMealPlanner = (recipe) => {
    localStorage.setItem('pending_meal_recipe', JSON.stringify(recipe));
    setShowDayPicker(true);
  };

  const handleSurpriseMe = () => {
    const pool = filterCategory === 'all' ? recipes : recipes.filter(r => r.category === filterCategory);
    if (pool.length === 0) return;
    const randomIndex = Math.floor(Math.random() * pool.length);
    setSelectedRecipe(pool[randomIndex]);
  };

  const handleRecipeUpdate = (id, updates) => {
    updateRecipeMutation.mutate({ id, updates });
  };

  const handlePasswordSubmit = (e) => {
    e.preventDefault();
    if (adminPassword === 'Recipes') {
      setShowPasswordPrompt(false);
      setShowAdminPanel(true);
    } else {
      setPasswordError(true);
      setAdminPassword('');
    }
  };

  return (
    <div className="min-h-screen bg-white dark:bg-gray-900 flex flex-col">
      <CheckerBorder />
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
        <div className="max-w-6xl mx-auto flex justify-between items-center flex-wrap gap-3">
          <div>
            <h1 className="text-3xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
              <BookOpen className="text-red-600" />My Cookbook
            </h1>
            {user && (
              <p className="text-sm text-gray-500 dark:text-gray-400 mt-1">
                ☁️ Logged in as <span className="font-semibold">{profile?.full_name || user.email}</span>
                <span className="text-xs text-gray-400 ml-2">v{APP_VERSION}</span>
                <button onClick={() => setShowChangelog(true)} className="text-xs text-blue-600 dark:text-blue-400 hover:underline ml-2">What's New</button>
              </p>
            )}
          </div>
          <div className="flex gap-2 flex-wrap">
            <button onClick={() => setDarkMode(!darkMode)} className="bg-gray-200 dark:bg-gray-700 text-gray-700 dark:text-gray-300 px-3 py-2 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-600">
              {darkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <button onClick={() => setShowMealPlanner(true)} className="bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 flex items-center gap-2"><CalendarDays size={20} />Meal Planner</button>
            <button onClick={() => setShowShoppingList(true)} className="bg-yellow-600 text-white px-4 py-2 rounded-lg hover:bg-yellow-700 flex items-center gap-2"><ShoppingCart size={20} />Shopping List</button>
            <button onClick={() => setShowCollections(true)} className="bg-blue-700 text-white px-4 py-2 rounded-lg hover:bg-blue-800 flex items-center gap-2"><FolderOpen size={20} />Collections</button>
            <button onClick={() => setShowBrowseShared(true)} className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 flex items-center gap-2"><Users size={20} />Browse Shared</button>
            <button onClick={() => setShowSharing(true)} className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2"><Share2 size={20} />Share</button>
            <button onClick={() => setShowFeedback(true)} className="bg-purple-600 text-white px-4 py-2 rounded-lg hover:bg-purple-700 flex items-center gap-2"><MessageSquare size={20} />Feedback</button>
            <button onClick={logout} className="bg-gray-600 text-white px-4 py-2 rounded-lg hover:bg-gray-700 flex items-center gap-2"><LogOut size={20} />Logout</button>
          </div>
        </div>
      </div>
      <div className="flex-1 max-w-6xl mx-auto w-full px-6 py-8">
        <div className="flex flex-col md:flex-row gap-4 mb-6">
          <div className="flex-1 relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={20} />
            <input type="text" placeholder="Search recipes..." value={searchTerm} onChange={(e) => setSearchTerm(e.target.value)} className="w-full pl-10 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 bg-white dark:bg-gray-800 dark:text-white" />
          </div>
          <select value={filterCategory} onChange={(e) => setFilterCategory(e.target.value)} className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 bg-white dark:bg-gray-800 dark:text-white">
            <option value="all">All Categories</option>
            {categories.map(cat => <option key={cat} value={cat}>{cat.charAt(0).toUpperCase() + cat.slice(1)}</option>)}
          </select>
          <select value={filterDietary} onChange={(e) => setFilterDietary(e.target.value)} className="px-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500 bg-white dark:bg-gray-800 dark:text-white">
            <option value="all">All Diets</option>
            {dietaryOptions.map(opt => <option key={opt} value={opt}>{opt}</option>)}
          </select>
          <button onClick={handleSurpriseMe} className="bg-pink-600 text-white px-6 py-2 rounded-lg hover:bg-pink-700 flex items-center gap-2 justify-center"><Shuffle size={20} />Surprise Me</button>
          <button onClick={() => setShowAddRecipe(true)} className="bg-red-600 text-white px-6 py-2 rounded-lg hover:bg-red-700 flex items-center gap-2 justify-center"><Plus size={20} />Add Recipe</button>
        </div>
        {filteredRecipes.length === 0 ? (
          <div className="text-center py-12 text-gray-500 dark:text-gray-400">
            <BookOpen size={48} className="mx-auto mb-4 text-gray-300 dark:text-gray-600" />
            <p>No recipes yet. Start by adding your first recipe!</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredRecipes.map(recipe => (
              <RecipeCard key={recipe.id} recipe={recipe} onClick={() => setSelectedRecipe(recipe)} onAddToShoppingList={handleAddToShoppingList} onAddToMealPlanner={handleAddToMealPlanner} />
            ))}
          </div>
        )}
      </div>
      <CheckerBorder />
      {showAddRecipe && <AddRecipeModal categories={categories} onClose={() => setShowAddRecipe(false)} onSaved={() => { queryClient.invalidateQueries({ queryKey: ['recipes'] }); setShowAddRecipe(false); }} onCreateRecipe={createRecipe} />}
      {selectedRecipe && <RecipeDetail recipe={selectedRecipe} cookingMode={cookingMode} setCookingMode={setCookingMode} onClose={() => { setSelectedRecipe(null); setCookingMode(false); setCameFromMealPlanner(false); }} onDelete={() => handleDeleteRecipe(selectedRecipe.id)} onUpdate={(updates) => handleRecipeUpdate(selectedRecipe.id, updates)} onBack={cameFromMealPlanner ? () => { setSelectedRecipe(null); setShowMealPlanner(true); } : undefined} />}
      {showSharing && <ShareModal user={user} profile={profile} onClose={() => setShowSharing(false)} updateProfile={updateProfile} />}
      {showBrowseShared && <BrowseSharedModal onClose={() => setShowBrowseShared(false)} onImport={() => queryClient.invalidateQueries({ queryKey: ['recipes'] })} currentUserId={user?.id} currentUser={user} currentProfile={profile} />}
      {showShoppingList && <ShoppingListModal onClose={() => setShowShoppingList(false)} />}
      {showMealPlanner && <MealPlannerModal onClose={() => setShowMealPlanner(false)} onViewRecipe={(recipe) => { setShowMealPlanner(false); setSelectedRecipe(recipe); setCameFromMealPlanner(true); }} />}
      {showDayPicker && <DayPickerPopup onClose={() => setShowDayPicker(false)} />}
      {showCollections && <CollectionsModal onClose={() => setShowCollections(false)} />}
      {showChangelog && <ChangelogModal onClose={() => setShowChangelog(false)} />}
      {showFeedback && <FeedbackModal user={user} onClose={() => setShowFeedback(false)} />}
      {showPasswordPrompt && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[200]">
          <div className="bg-white dark:bg-gray-800 rounded-lg max-w-sm w-full p-6">
            <h2 className="text-lg font-bold text-gray-800 dark:text-white mb-1">Developer Menu</h2>
            <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">Enter password to access admin panel</p>
            <form onSubmit={handlePasswordSubmit} className="space-y-3">
              <input type="password" value={adminPassword} onChange={(e) => { setAdminPassword(e.target.value); setPasswordError(false); }} className={`w-full px-3 py-2 border rounded-lg text-sm focus:outline-none focus:ring-2 bg-white dark:bg-gray-700 dark:text-white ${passwordError ? 'border-red-400 focus:ring-red-300' : 'border-gray-300 dark:border-gray-600 focus:ring-red-500'}`} placeholder="Password" autoFocus />
              {passwordError && <p className="text-xs text-red-500">Incorrect password</p>}
              <div className="flex gap-2">
                <button type="submit" className="flex-1 bg-red-600 text-white py-2 rounded-lg hover:bg-red-700 text-sm">Unlock</button>
                <button type="button" onClick={() => setShowPasswordPrompt(false)} className="flex-1 bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 py-2 rounded-lg hover:bg-gray-300 dark:hover:bg-gray-500 text-sm">Cancel</button>
              </div>
            </form>
          </div>
        </div>
      )}
      {showAdminPanel && <AdminPanel currentUser={{ ...user, ...profile }} onClose={() => setShowAdminPanel(false)} />}
    </div>
  );
}
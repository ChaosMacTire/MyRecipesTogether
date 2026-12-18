import React, { useState, useEffect } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import { supabase } from '@/api/supabaseClient';
import { useAuth } from '@/lib/SupabaseAuthContext';
import { BookOpen, Download, Star, Printer, Check } from 'lucide-react';
import { toast } from '@/components/ui/use-toast';

export default function SharedRecipe() {
  const [searchParams] = useSearchParams();
  const { user, isAuthenticated } = useAuth();
  const [recipe, setRecipe] = useState(null);
  const [ownerName, setOwnerName] = useState('');
  const [loading, setLoading] = useState(true);
  const [imported, setImported] = useState(false);
  const [favorited, setFavorited] = useState(false);

  useEffect(() => {
    const loadRecipe = async () => {
      const recipeId = searchParams.get('recipe');
      if (recipeId) {
        const { data } = await supabase
          .from('recipes')
          .select('*')
          .eq('id', recipeId)
          .single();
        if (data) {
          setRecipe(data);
          // Get owner name from profiles
          const { data: profile } = await supabase
            .from('profiles')
            .select('cookbook_name, full_name, email')
            .eq('id', data.user_id)
            .single();
          setOwnerName(profile?.cookbook_name || profile?.full_name || profile?.email || 'A home cook');
        }
      }
      setLoading(false);
    };
    loadRecipe();
  }, [searchParams]);

  const handleSaveRecipe = async () => {
    if (!user) {
      toast({ title: 'Please log in', description: 'Create an account to save recipes.' });
      return;
    }

    // Check if already imported
    const { data: existing } = await supabase
      .from('recipes')
      .select('id')
      .eq('user_id', user.id)
      .eq('title', recipe.title)
      .single();

    if (existing) {
      setImported(true);
      toast({ title: 'Already saved', description: 'This recipe is already in your cookbook.' });
      return;
    }

    try {
      const { error } = await supabase.from('recipes').insert({
        user_id: user.id,
        title: recipe.title,
        category: recipe.category,
        ingredients: recipe.ingredients,
        instructions: recipe.instructions,
        notes: recipe.notes || '',
        owner_name: ownerName,
      });

      if (error) throw error;
      setImported(true);
      toast({ title: 'Saved!', description: 'Recipe added to your cookbook.' });
    } catch (e) {
      toast({ title: 'Failed to save', description: e.message });
    }
  };

  const handleFavoriteCookbook = async () => {
    if (!user || !recipe.user_id) return;

    try {
      const { error } = await supabase.from('favorites').insert({
        user_id: user.id,
        owner_id: recipe.user_id,
        owner_name: ownerName,
      });

      if (error && !error.message.includes('duplicate')) throw error;
      setFavorited(true);
      toast({ title: 'Favorited!', description: `${ownerName}'s cookbook added to favorites.` });
    } catch (e) {
      toast({ title: 'Already favorited', description: 'This cookbook is already in your favorites.' });
    }
  };

  const handlePrint = () => {
    const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];
    const instructions = Array.isArray(recipe.instructions) ? recipe.instructions : [];
    const printWindow = window.open('', '_blank', 'width=700,height=900');
    printWindow.document.write(`
      <html><head><title>${recipe.title || 'Recipe'}</title>
        <style>
          body { font-family: Georgia, serif; max-width: 600px; margin: 40px auto; padding: 0 20px; color: #333; }
          h1 { font-size: 24px; border-bottom: 2px solid #dc2626; padding-bottom: 10px; }
          h2 { font-size: 16px; color: #dc2626; margin-top: 20px; }
          ul, ol { padding-left: 20px; } li { margin-bottom: 6px; line-height: 1.5; }
          .category { display: inline-block; background: #dbeafe; color: #1e40af; padding: 2px 10px; border-radius: 4px; font-size: 12px; margin-bottom: 15px; }
          @media print { body { margin: 0; } }
        </style></head><body>
          <h1>${recipe.title || 'Untitled Recipe'}</h1>
          <span class="category">${recipe.category}</span>
          <h2>By ${ownerName}</h2>
          ${ingredients.length > 0 ? `<h2>Ingredients</h2><ul>${ingredients.map(i => `<li>${i}</li>`).join('')}</ul>` : ''}
          ${instructions.length > 0 ? `<h2>Instructions</h2><ol>${instructions.map(s => `<li>${s}</li>`).join('')}</ol>` : ''}
          ${recipe.notes ? `<div class="notes"><strong>Notes:</strong> ${recipe.notes}</div>` : ''}
          <script>window.onload = function() { window.print(); }</script>
        </body></html>
    `);
    printWindow.document.close();
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900">
        <div className="w-8 h-8 border-4 border-gray-200 dark:border-gray-700 border-t-red-600 rounded-full animate-spin"></div>
      </div>
    );
  }

  if (!recipe) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-gray-900 p-6">
        <div className="text-center max-w-md">
          <BookOpen className="mx-auto text-gray-300 dark:text-gray-600 mb-4" size={48} />
          <h1 className="text-2xl font-bold text-gray-800 dark:text-white mb-2">Recipe Not Found</h1>
          <p className="text-gray-600 dark:text-gray-400 mb-4">This recipe link is invalid or may have been deleted.</p>
          <Link to="/" className="text-red-600 hover:underline font-medium">Go to My Cookbook</Link>
        </div>
      </div>
    );
  }

  const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : [];
  const instructions = Array.isArray(recipe.instructions) ? recipe.instructions : [];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900">
      <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-6 py-4">
        <div className="max-w-2xl mx-auto flex justify-between items-center">
          <div className="flex items-center gap-2">
            <BookOpen className="text-red-600" size={24} />
            <h1 className="text-xl font-bold text-gray-800 dark:text-white">My Recipes Together</h1>
          </div>
          <Link to={isAuthenticated ? "/" : "/login"} className="text-red-600 hover:underline text-sm font-medium">
            {isAuthenticated ? 'My Cookbook' : 'Sign In'}
          </Link>
        </div>
      </div>

      <div className="max-w-2xl mx-auto px-4 py-8">
        <div className="bg-white dark:bg-gray-800 rounded-lg shadow-sm border dark:border-gray-700 p-6">
          <h2 className="text-2xl font-bold text-gray-800 dark:text-white mb-2">{recipe.title}</h2>
          <span className="bg-blue-100 dark:bg-blue-900 text-blue-800 dark:text-blue-200 text-xs px-2 py-1 rounded inline-block mb-4">
            {recipe.category}
          </span>
          <p className="text-sm text-gray-500 dark:text-gray-400 mb-6">Shared by {ownerName}</p>

          <div className="flex flex-wrap gap-2 mb-6 pb-6 border-b dark:border-gray-700">
            {isAuthenticated && !imported && (
              <button onClick={handleSaveRecipe}
                className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2 text-sm">
                <Download size={18} /> Add to My Cookbook
              </button>
            )}
            {imported && (
              <button disabled className="bg-green-100 dark:bg-green-900 text-green-700 dark:text-green-300 px-4 py-2 rounded-lg flex items-center gap-2 text-sm">
                <Check size={18} /> Added to Cookbook
              </button>
            )}
            {isAuthenticated && !favorited && recipe.user_id && (
              <button onClick={handleFavoriteCookbook}
                className="bg-yellow-50 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 border border-yellow-300 dark:border-yellow-700 px-4 py-2 rounded-lg hover:bg-yellow-100 dark:hover:bg-yellow-900/50 flex items-center gap-2 text-sm">
                <Star size={18} /> Favorite this Cookbook
              </button>
            )}
            {favorited && (
              <button disabled className="bg-yellow-50 dark:bg-yellow-900/30 text-yellow-700 dark:text-yellow-400 px-4 py-2 rounded-lg flex items-center gap-2 text-sm">
                <Star size={18} className="fill-yellow-400" /> Favorited
              </button>
            )}
            <button onClick={handlePrint}
              className="bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-lg hover:bg-gray-200 dark:hover:bg-gray-600 flex items-center gap-2 text-sm">
              <Printer size={18} /> Print
            </button>
          </div>

          {ingredients.length > 0 && (
            <div className="mb-6">
              <h3 className="font-semibold text-lg text-gray-700 dark:text-gray-300 mb-2">Ingredients</h3>
              <ul className="list-disc list-inside space-y-1 text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4">
                {ingredients.map((ing, idx) => <li key={idx}>{ing}</li>)}
              </ul>
            </div>
          )}

          {instructions.length > 0 && (
            <div className="mb-6">
              <h3 className="font-semibold text-lg text-gray-700 dark:text-gray-300 mb-2">Instructions</h3>
              <ol className="list-decimal list-inside space-y-2 text-gray-600 dark:text-gray-400 bg-gray-50 dark:bg-gray-700/50 rounded-lg p-4">
                {instructions.map((step, idx) => <li key={idx}>{step}</li>)}
              </ol>
            </div>
          )}

          {recipe.notes && (
            <div>
              <h3 className="font-semibold text-lg text-gray-700 dark:text-gray-300 mb-2">Notes</h3>
              <div className="bg-yellow-50 dark:bg-yellow-900/20 rounded-lg p-4 text-gray-600 dark:text-gray-400">
                <p className="whitespace-pre-wrap">{recipe.notes}</p>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
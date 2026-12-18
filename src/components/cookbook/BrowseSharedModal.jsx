import React, { useState, useEffect } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { X, Download, Star, StarOff, Trash2, Eye, Printer, Search } from 'lucide-react';
import { supabase } from '@/api/supabaseClient';

export default function BrowseSharedModal({ onClose, onImport, currentUserId, currentUser }) {
  const [codeInput, setCodeInput] = useState('');
  const [sharedRecipes, setSharedRecipes] = useState(null);
  const [ownerName, setOwnerName] = useState('');
  const [ownerIdViewing, setOwnerIdViewing] = useState('');
  const [loading, setLoading] = useState(false);
  const [importing, setImporting] = useState({});
  const [previewRecipe, setPreviewRecipe] = useState(null);
  const [searchTerm, setSearchTerm] = useState('');
  const [filterCategory, setFilterCategory] = useState('all');

  const queryClient = useQueryClient();

  const categories = [
    'entree', 'side', 'dessert', 'breakfast', 'appetizer', 'drink',
    'soup', 'salad', 'bread', 'sauce', 'snack', 'pasta', 'seafood',
    'vegetarian', 'vegan', 'other'
  ];

  // Scroll lock
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  const { data: favorites = [] } = useQuery({
    queryKey: ['favoriteCookbooks', currentUserId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('favorites')
        .select('*')
        .eq('user_id', currentUserId)
        .order('owner_name', { ascending: true });
      if (error) throw error;
      return data || [];
    },
    enabled: !!currentUserId,
  });

  const addFavoriteMutation = useMutation({
    mutationFn: async ({ owner_id, owner_name }) => {
      const { error } = await supabase
        .from('favorites')
        .insert({ user_id: currentUserId, owner_id, owner_name });
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['favoriteCookbooks'] }),
  });

  const removeFavoriteMutation = useMutation({
    mutationFn: async (id) => {
      const { error } = await supabase
        .from('favorites')
        .delete()
        .eq('id', id);
      if (error) throw error;
    },
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['favoriteCookbooks'] }),
  });

  const isFavorited = favorites.some(f => f.owner_id === ownerIdViewing);
  const existingFavorite = favorites.find(f => f.owner_id === ownerIdViewing);

  const loadSharedCookbook = async (ownerId, name) => {
    let id = ownerId || codeInput.trim();
    if (!id) { alert('Please enter a cookbook code'); return; }

    let parsedName = name;
    if (!parsedName && id.includes('.')) {
      const dotIndex = id.indexOf('.');
      const encodedPart = id.substring(0, dotIndex);
      const userIdPart = id.substring(dotIndex + 1);
      if (userIdPart.length > 10) {
        try {
          parsedName = decodeURIComponent(escape(atob(encodedPart)));
          id = userIdPart;
        } catch {}
      }
    }

    setLoading(true);
    try {
      const { data: recipes, error } = await supabase
        .from('recipes')
        .select('*')
        .eq('user_id', id)
        .order('title', { ascending: true });
      
      if (error) throw error;
      
      if (!recipes || recipes.length === 0) {
        alert('No recipes found for that code.');
        setLoading(false);
        return;
      }
      setSharedRecipes(recipes);
      setOwnerIdViewing(id);
      setSearchTerm('');
      setFilterCategory('all');
      
      if (parsedName) {
        setOwnerName(parsedName);
      } else {
        if (id === currentUser?.id) {
          setOwnerName(currentUser?.cookbook_name || currentUser?.email || 'My Cookbook');
        } else {
          // Try to look up the user's profile
          const { data: profiles } = await supabase
            .from('profiles')
            .select('cookbook_name, full_name, email')
            .eq('id', id);
          
          const ownerProfile = profiles?.[0];
          setOwnerName(ownerProfile?.cookbook_name || ownerProfile?.full_name || ownerProfile?.email || 'Shared Cookbook');
        }
      }
    } catch (error) {
      alert('Failed to load cookbook: ' + error.message);
    }
    setLoading(false);
  };

  const handleToggleFavorite = () => {
    if (isFavorited) {
      removeFavoriteMutation.mutate(existingFavorite.id);
    } else {
      addFavoriteMutation.mutate({ owner_id: ownerIdViewing, owner_name: ownerName });
    }
  };

  const importRecipe = async (recipe) => {
    setImporting(prev => ({ ...prev, [recipe.id]: true }));
    try {
      const { error } = await supabase
        .from('recipes')
        .insert({
          user_id: currentUserId,
          title: recipe.title,
          category: recipe.category,
          ingredients: recipe.ingredients,
          instructions: recipe.instructions,
          notes: recipe.notes,
        });
      
      if (error) throw error;
      onImport();
      alert(`"${recipe.title}" imported to your cookbook!`);
    } catch (error) {
      alert('Failed to import recipe: ' + error.message);
    }
    setImporting(prev => ({ ...prev, [recipe.id]: false }));
  };

  const handlePrint = (recipe) => {
    const ingredients = Array.isArray(recipe.ingredients) ? recipe.ingredients : (recipe.ingredients || '').split('\n').filter(l => l.trim());
    const instructions = Array.isArray(recipe.instructions) ? recipe.instructions : (recipe.instructions || '').split('\n').filter(l => l.trim());
    
    const printWindow = window.open('', '_blank', 'width=700,height=900');
    printWindow.document.write(`
      <html>
        <head>
          <title>${recipe.title || 'Recipe'}</title>
          <style>
            body { font-family: Georgia, serif; max-width: 600px; margin: 40px auto; padding: 0 20px; color: #333; }
            h1 { font-size: 24px; border-bottom: 2px solid #dc2626; padding-bottom: 10px; }
            h2 { font-size: 16px; color: #dc2626; margin-top: 20px; }
            ul, ol { padding-left: 20px; } li { margin-bottom: 6px; line-height: 1.5; }
            .category { display: inline-block; background: #dbeafe; color: #1e40af; padding: 2px 10px; border-radius: 4px; font-size: 12px; margin-bottom: 15px; }
            .notes { background: #fef9c3; padding: 12px; border-radius: 8px; margin-top: 15px; font-style: italic; }
            @media print { body { margin: 0; } }
          </style>
        </head>
        <body>
          <h1>${recipe.title || 'Untitled Recipe'}</h1>
          <span class="category">${recipe.category}</span>
          ${ingredients.length > 0 ? `<h2>Ingredients</h2><ul>${ingredients.map(i => `<li>${i}</li>`).join('')}</ul>` : ''}
          ${instructions.length > 0 ? `<h2>Instructions</h2><ol>${instructions.map(s => `<li>${s}</li>`).join('')}</ol>` : ''}
          ${recipe.notes ? `<div class="notes"><strong>Notes:</strong> ${recipe.notes}</div>` : ''}
          <script>window.onload = function() { window.print(); }</script>
        </body>
      </html>
    `);
    printWindow.document.close();
  };

  const handleBack = () => {
    setSharedRecipes(null);
    setCodeInput('');
    setOwnerName('');
    setOwnerIdViewing('');
    setPreviewRecipe(null);
    setSearchTerm('');
    setFilterCategory('all');
  };

  // Filter and sort recipes
  const filteredRecipes = sharedRecipes
    ? sharedRecipes
        .filter(recipe => {
          const matchesSearch = recipe.title.toLowerCase().includes(searchTerm.toLowerCase());
          const matchesCategory = filterCategory === 'all' || recipe.category === filterCategory;
          return matchesSearch && matchesCategory;
        })
    : [];

  // Recipe Preview Popup
  if (previewRecipe) {
    const ingredients = Array.isArray(previewRecipe.ingredients) ? previewRecipe.ingredients : (previewRecipe.ingredients || '').split('\n').filter(l => l.trim());
    const instructions = Array.isArray(previewRecipe.instructions) ? previewRecipe.instructions : (previewRecipe.instructions || '').split('\n').filter(l => l.trim());

    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white rounded-lg max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden">
          <div className="flex justify-between items-start p-6 pb-4 border-b flex-shrink-0">
            <div>
              <h2 className="text-2xl font-bold text-gray-800">{previewRecipe.title || 'Untitled'}</h2>
              <span className="bg-blue-100 text-blue-800 text-sm px-3 py-1 rounded inline-block mt-2">
                {previewRecipe.category}
              </span>
            </div>
            <button onClick={() => setPreviewRecipe(null)}>
              <X className="text-gray-500 hover:text-gray-700" size={20} />
            </button>
          </div>

          <div className="px-6 py-3 border-b flex-shrink-0 flex gap-2">
            <button
              onClick={() => { importRecipe(previewRecipe); setPreviewRecipe(null); }}
              disabled={importing[previewRecipe.id]}
              className="flex-1 bg-green-600 text-white py-2 rounded-lg hover:bg-green-700 disabled:bg-green-300 flex items-center justify-center gap-2 text-sm font-medium"
            >
              <Download size={18} />
              {importing[previewRecipe.id] ? 'Adding...' : 'Add to My Cookbook'}
            </button>
            <button
              onClick={() => handlePrint(previewRecipe)}
              className="px-4 py-2 border border-gray-300 rounded-lg hover:bg-gray-50 flex items-center gap-1 text-sm text-gray-600"
              title="Print"
            >
              <Printer size={18} />
            </button>
          </div>

          <div className="overflow-y-auto p-6 space-y-6 flex-1">
            <div>
              <h3 className="font-semibold text-lg mb-2 text-gray-700">Ingredients</h3>
              <div className="bg-gray-50 rounded-lg p-4">
                <ul className="list-disc list-inside space-y-1 text-gray-600">
                  {ingredients.map((ing, idx) => <li key={idx}>{ing}</li>)}
                </ul>
              </div>
            </div>

            <div>
              <h3 className="font-semibold text-lg mb-2 text-gray-700">Instructions</h3>
              <div className="bg-gray-50 rounded-lg p-4">
                <ol className="list-decimal list-inside space-y-2 text-gray-600">
                  {instructions.map((step, idx) => <li key={idx}>{step}</li>)}
                </ol>
              </div>
            </div>

            {previewRecipe.notes && (
              <div>
                <h3 className="font-semibold text-lg mb-2 text-gray-700">Notes</h3>
                <div className="bg-yellow-50 rounded-lg p-4">
                  <p className="whitespace-pre-wrap text-gray-600">{previewRecipe.notes}</p>
                </div>
              </div>
            )}
          </div>

          <div className="px-6 py-4 border-t flex-shrink-0">
            <button
              onClick={() => setPreviewRecipe(null)}
              className="w-full bg-gray-100 text-gray-700 py-2 rounded-lg hover:bg-gray-200 text-sm"
            >
              ← Back to Shared Cookbook
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-4xl w-full max-h-[90vh] overflow-y-auto p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold text-gray-800">Browse Shared Cookbooks</h2>
          <button onClick={() => { onClose(); setSharedRecipes(null); }}>
            <X className="text-gray-500 hover:text-gray-700" />
          </button>
        </div>

        {!sharedRecipes ? (
          <div className="space-y-6">
            <div>
              <p className="text-gray-600 mb-3">Enter someone's personal cookbook code:</p>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Paste cookbook code here..."
                  value={codeInput}
                  onChange={(e) => setCodeInput(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && loadSharedCookbook()}
                  className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
                <button
                  onClick={() => loadSharedCookbook()}
                  disabled={loading}
                  className="bg-blue-600 text-white px-6 py-2 rounded-lg hover:bg-blue-700 disabled:bg-blue-300"
                >
                  {loading ? 'Loading...' : 'Load'}
                </button>
              </div>
            </div>

            {favorites.length > 0 && (
              <div>
                <h3 className="text-lg font-semibold text-gray-700 mb-3 flex items-center gap-2">
                  <Star size={18} className="text-yellow-500 fill-yellow-400" />
                  Favorite Cookbooks
                </h3>
                <div className="space-y-2">
                  {favorites.map(fav => (
                    <div key={fav.id} className="flex items-center justify-between border rounded-lg px-4 py-3 hover:bg-gray-50">
                      <span className="font-medium text-gray-800">{fav.owner_name}</span>
                      <div className="flex gap-2">
                        <button
                          onClick={() => loadSharedCookbook(fav.owner_id, fav.owner_name)}
                          className="bg-blue-600 text-white px-4 py-1.5 rounded-lg text-sm hover:bg-blue-700"
                        >
                          Browse
                        </button>
                        <button
                          onClick={() => removeFavoriteMutation.mutate(fav.id)}
                          className="text-gray-400 hover:text-red-500 p-1.5"
                          title="Remove favorite"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        ) : (
          <div>
            <div className="mb-4 flex justify-between items-center flex-wrap gap-2">
              <div>
                <h3 className="text-lg font-semibold">{ownerName}</h3>
                <p className="text-sm text-gray-500">{filteredRecipes.length} of {sharedRecipes.length} recipes</p>
              </div>
              <div className="flex gap-2 items-center">
                <button
                  onClick={handleToggleFavorite}
                  className={`flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-sm transition ${
                    isFavorited
                      ? 'bg-yellow-50 border-yellow-400 text-yellow-700 hover:bg-yellow-100'
                      : 'border-gray-300 text-gray-600 hover:border-yellow-400 hover:text-yellow-600'
                  }`}
                >
                  {isFavorited ? <StarOff size={15} /> : <Star size={15} />}
                  {isFavorited ? 'Remove Favorite' : 'Add to Favorites'}
                </button>
                <button onClick={handleBack} className="text-blue-600 hover:underline text-sm">
                  ← Back
                </button>
              </div>
            </div>

            {/* Search and Filter */}
            <div className="flex flex-col md:flex-row gap-3 mb-4">
              <div className="flex-1 relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                <input
                  type="text"
                  placeholder="Search recipes..."
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
                />
              </div>
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 text-sm"
              >
                <option value="all">All Categories</option>
                {categories.map(cat => (
                  <option key={cat} value={cat}>{cat.charAt(0).toUpperCase() + cat.slice(1)}</option>
                ))}
              </select>
            </div>

            {/* Recipe Grid */}
            {filteredRecipes.length === 0 ? (
              <div className="text-center py-8 text-gray-400">
                <p>No recipes match your search.</p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {filteredRecipes.map(recipe => (
                  <div key={recipe.id} className="border rounded-lg p-4 hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start mb-2">
                      <div className="flex-1 cursor-pointer" onClick={() => setPreviewRecipe(recipe)}>
                        <h3 className="font-semibold text-gray-800 hover:text-blue-600 transition-colors">{recipe.title}</h3>
                        <span className="bg-blue-100 text-blue-800 text-xs px-2 py-1 rounded mt-1 inline-block">
                          {recipe.category}
                        </span>
                      </div>
                      <div className="flex gap-1 flex-shrink-0 ml-2">
                        <button
                          onClick={() => setPreviewRecipe(recipe)}
                          className="text-gray-400 hover:text-blue-600 p-1"
                          title="Preview Recipe"
                        >
                          <Eye size={16} />
                        </button>
                        <button
                          onClick={() => importRecipe(recipe)}
                          disabled={importing[recipe.id]}
                          className="bg-green-600 text-white px-2 py-1 rounded text-xs flex items-center gap-1 hover:bg-green-700 disabled:bg-green-300"
                        >
                          <Download size={14} />
                          {importing[recipe.id] ? '...' : 'Add'}
                        </button>
                      </div>
                    </div>
                    {recipe.ingredients?.length > 0 && (
                      <p 
                        className="text-xs text-gray-500 line-clamp-2 cursor-pointer hover:text-gray-700"
                        onClick={() => setPreviewRecipe(recipe)}
                      >
                        {Array.isArray(recipe.ingredients) ? recipe.ingredients[0] : recipe.ingredients}...
                      </p>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
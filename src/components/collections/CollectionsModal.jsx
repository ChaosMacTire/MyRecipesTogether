import React, { useState, useEffect } from 'react';
import { supabase } from '@/api/supabaseClient';
import { useAuth } from '@/lib/SupabaseAuthContext';
import { X, Plus, Trash2, FolderOpen, Edit3, Check, UtensilsCrossed } from 'lucide-react';

export default function CollectionsModal({ onClose, onSelectCollection }) {
  const { user } = useAuth();
  const [activeTab, setActiveTab] = useState('collections');

  // Collections state
  const [collections, setCollections] = useState([]);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');

  // Restaurants state
  const [restaurants, setRestaurants] = useState([]);
  const [newRestaurantName, setNewRestaurantName] = useState('');
  const [editingRestaurantId, setEditingRestaurantId] = useState(null);
  const [editRestaurantName, setEditRestaurantName] = useState('');

  useEffect(() => {
    loadCollections();
    loadRestaurants();
  }, []);

  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  // --- Collections handlers ---
  const loadCollections = async () => {
    const { data } = await supabase
      .from('collections')
      .select('*')
      .eq('user_id', user.id)
      .order('name');
    setCollections(data || []);
  };

  const createCollection = async () => {
    if (!newName.trim()) return;
    const { data, error } = await supabase
      .from('collections')
      .insert({ user_id: user.id, name: newName.trim() })
      .select()
      .single();
    if (!error && data) {
      setCollections(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
      setNewName('');
    }
  };

  const deleteCollection = async (id) => {
    if (!window.confirm("Delete this collection? Recipes won't be deleted.")) return;
    await supabase.from('collections').delete().eq('id', id);
    setCollections(prev => prev.filter(c => c.id !== id));
  };

  const startEdit = (collection) => {
    setEditingId(collection.id);
    setEditName(collection.name);
  };

  const saveEdit = async (id) => {
    if (!editName.trim()) return;
    await supabase.from('collections').update({ name: editName.trim() }).eq('id', id);
    setCollections(prev => prev.map(c => c.id === id ? { ...c, name: editName.trim() } : c));
    setEditingId(null);
  };

  // --- Restaurants handlers ---
  const loadRestaurants = async () => {
    const { data, error } = await supabase
      .from('restaurants')
      .select('*')
      .eq('user_id', user.id)
      .order('name');
    if (error) {
      console.error('Failed to load restaurants:', error);
      return;
    }
    setRestaurants(data || []);
  };

  const createRestaurant = async () => {
    if (!newRestaurantName.trim()) return;
    const { data, error } = await supabase
      .from('restaurants')
      .insert({ user_id: user.id, name: newRestaurantName.trim() })
      .select()
      .single();
    if (error) {
      alert('Failed to save restaurant: ' + error.message);
      return;
    }
    if (data) {
      setRestaurants(prev => [...prev, data].sort((a, b) => a.name.localeCompare(b.name)));
      setNewRestaurantName('');
    }
  };

  const deleteRestaurant = async (id) => {
    if (!window.confirm('Delete this saved restaurant?')) return;
    const { error } = await supabase.from('restaurants').delete().eq('id', id);
    if (error) {
      alert('Failed to delete restaurant: ' + error.message);
      return;
    }
    setRestaurants(prev => prev.filter(r => r.id !== id));
  };

  const startEditRestaurant = (restaurant) => {
    setEditingRestaurantId(restaurant.id);
    setEditRestaurantName(restaurant.name);
  };

  const saveEditRestaurant = async (id) => {
    if (!editRestaurantName.trim()) return;
    const { error } = await supabase
      .from('restaurants')
      .update({ name: editRestaurantName.trim() })
      .eq('id', id);
    if (error) {
      alert('Failed to update restaurant: ' + error.message);
      return;
    }
    setRestaurants(prev => prev.map(r => r.id === id ? { ...r, name: editRestaurantName.trim() } : r));
    setEditingRestaurantId(null);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg max-w-md w-full max-h-[80vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex justify-between items-center p-6 pb-4 border-b dark:border-gray-700 flex-shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
              {activeTab === 'collections' ? (
                <>
                  <FolderOpen className="text-blue-600" size={20} />
                  Collections
                </>
              ) : (
                <>
                  <UtensilsCrossed className="text-orange-600" size={20} />
                  Restaurants
                </>
              )}
            </h2>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              {activeTab === 'collections'
                ? 'Organize recipes into folders'
                : 'Save favorite spots for the Meal Planner'}
            </p>
          </div>
          <button onClick={onClose}>
            <X className="text-gray-500 dark:text-gray-400" size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b dark:border-gray-700 flex-shrink-0">
          <button
            onClick={() => setActiveTab('collections')}
            className={`flex-1 py-2.5 text-sm font-medium transition-colors flex items-center justify-center gap-1.5 ${
              activeTab === 'collections'
                ? 'text-blue-600 border-b-2 border-blue-600'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <FolderOpen size={14} /> Collections ({collections.length})
          </button>
          <button
            onClick={() => setActiveTab('restaurants')}
            className={`flex-1 py-2.5 text-sm font-medium transition-colors flex items-center justify-center gap-1.5 ${
              activeTab === 'restaurants'
                ? 'text-orange-600 border-b-2 border-orange-600'
                : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'
            }`}
          >
            <UtensilsCrossed size={14} /> Restaurants ({restaurants.length})
          </button>
        </div>

        {activeTab === 'collections' ? (
          <>
            <div className="px-6 py-3 border-b dark:border-gray-700 flex-shrink-0">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && createCollection()}
                  placeholder="New collection name..."
                  className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 dark:text-white"
                />
                <button
                  onClick={createCollection}
                  disabled={!newName.trim()}
                  className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-300 flex items-center gap-1 text-sm"
                >
                  <Plus size={16} /> Add
                </button>
              </div>
            </div>

            <div className="overflow-y-auto flex-1 p-6">
              {collections.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                  <FolderOpen size={32} className="mx-auto mb-2" />
                  <p>No collections yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {collections.map(col => (
                    <div key={col.id} className="flex items-center justify-between border dark:border-gray-700 rounded-lg px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700">
                      {editingId === col.id ? (
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            type="text"
                            value={editName}
                            onChange={(e) => setEditName(e.target.value)}
                            className="flex-1 px-2 py-1 border dark:border-gray-600 rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700 dark:text-white"
                            autoFocus
                            onKeyDown={(e) => e.key === 'Enter' && saveEdit(col.id)}
                          />
                          <button onClick={() => saveEdit(col.id)} className="text-green-600 p-1">
                            <Check size={16} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <button
                            onClick={() => onSelectCollection?.(col)}
                            className="flex-1 text-left font-medium text-gray-800 dark:text-white text-sm hover:text-blue-600"
                          >
                            📁 {col.name}
                          </button>
                          <div className="flex gap-1">
                            <button onClick={() => startEdit(col)} className="text-gray-400 hover:text-blue-600 p-1">
                              <Edit3 size={14} />
                            </button>
                            <button onClick={() => deleteCollection(col.id)} className="text-gray-400 hover:text-red-500 p-1">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <>
            <div className="px-6 py-3 border-b dark:border-gray-700 flex-shrink-0">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newRestaurantName}
                  onChange={(e) => setNewRestaurantName(e.target.value)}
                  onKeyDown={(e) => e.key === 'Enter' && createRestaurant()}
                  placeholder="Enter restaurant name..."
                  className="flex-1 px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white dark:bg-gray-700 dark:text-white"
                />
                <button
                  onClick={createRestaurant}
                  disabled={!newRestaurantName.trim()}
                  className="bg-orange-600 text-white px-4 py-2 rounded-lg hover:bg-orange-700 disabled:bg-gray-300 flex items-center gap-1 text-sm"
                >
                  <Plus size={16} /> Save
                </button>
              </div>
            </div>

            <div className="overflow-y-auto flex-1 p-6">
              {restaurants.length === 0 ? (
                <div className="text-center py-8 text-gray-400">
                  <UtensilsCrossed size={32} className="mx-auto mb-2" />
                  <p>No restaurants saved yet</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {restaurants.map(rest => (
                    <div key={rest.id} className="flex items-center justify-between border dark:border-gray-700 rounded-lg px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700">
                      {editingRestaurantId === rest.id ? (
                        <div className="flex items-center gap-2 flex-1">
                          <input
                            type="text"
                            value={editRestaurantName}
                            onChange={(e) => setEditRestaurantName(e.target.value)}
                            className="flex-1 px-2 py-1 border dark:border-gray-600 rounded text-sm focus:outline-none focus:ring-2 focus:ring-orange-500 bg-white dark:bg-gray-700 dark:text-white"
                            autoFocus
                            onKeyDown={(e) => e.key === 'Enter' && saveEditRestaurant(rest.id)}
                          />
                          <button onClick={() => saveEditRestaurant(rest.id)} className="text-green-600 p-1">
                            <Check size={16} />
                          </button>
                        </div>
                      ) : (
                        <>
                          <span className="flex-1 text-left font-medium text-gray-800 dark:text-white text-sm">
                            🥡 {rest.name}
                          </span>
                          <div className="flex gap-1">
                            <button onClick={() => startEditRestaurant(rest)} className="text-gray-400 hover:text-orange-600 p-1">
                              <Edit3 size={14} />
                            </button>
                            <button onClick={() => deleteRestaurant(rest.id)} className="text-gray-400 hover:text-red-500 p-1">
                              <Trash2 size={14} />
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}
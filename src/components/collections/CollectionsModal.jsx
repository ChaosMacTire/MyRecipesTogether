import React, { useState, useEffect } from 'react';
import { supabase } from '@/api/supabaseClient';
import { useAuth } from '@/lib/SupabaseAuthContext';
import { X, Plus, Trash2, FolderOpen, Edit3, Check } from 'lucide-react';

export default function CollectionsModal({ onClose, onSelectCollection }) {
  const { user } = useAuth();
  const [collections, setCollections] = useState([]);
  const [newName, setNewName] = useState('');
  const [editingId, setEditingId] = useState(null);
  const [editName, setEditName] = useState('');

  useEffect(() => { loadCollections(); }, []);

useEffect(() => {
  const originalOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  return () => {
    document.body.style.overflow = originalOverflow;
  };
}, []);

  const loadCollections = async () => {
    const { data } = await supabase.from('collections').select('*').eq('user_id', user.id).order('name');
    setCollections(data || []);
  };

  const createCollection = async () => {
    if (!newName.trim()) return;
    const { data, error } = await supabase.from('collections').insert({
      user_id: user.id, name: newName.trim()
    }).select().single();
    if (!error && data) {
      setCollections(prev => [...prev, data]);
      setNewName('');
    }
  };

  const deleteCollection = async (id) => {
    if (!window.confirm('Delete this collection? Recipes won\'t be deleted.')) return;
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

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') createCollection();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full max-h-[80vh] flex flex-col overflow-hidden">
        <div className="flex justify-between items-center p-6 pb-4 border-b flex-shrink-0">
          <div>
            <h2 className="text-xl font-bold text-gray-800 flex items-center gap-2">
              <FolderOpen className="text-blue-600" size={20} />
              Collections
            </h2>
            <p className="text-xs text-gray-500 mt-1">Organize recipes into folders</p>
          </div>
          <button onClick={onClose}><X className="text-gray-500" size={20} /></button>
        </div>

        {/* Add new */}
        <div className="px-6 py-3 border-b flex-shrink-0">
          <div className="flex gap-2">
            <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)}
              onKeyDown={handleKeyDown} placeholder="New collection name..."
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-blue-500" />
            <button onClick={createCollection} disabled={!newName.trim()}
              className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:bg-gray-300 flex items-center gap-1">
              <Plus size={16} /> Add
            </button>
          </div>
        </div>

        {/* List */}
        <div className="overflow-y-auto flex-1 p-6">
          {collections.length === 0 ? (
            <div className="text-center py-8 text-gray-400">
              <FolderOpen size={32} className="mx-auto mb-2" />
              <p>No collections yet</p>
            </div>
          ) : (
            <div className="space-y-2">
              {collections.map(col => (
                <div key={col.id} className="flex items-center justify-between border rounded-lg px-4 py-3 hover:bg-gray-50">
                  {editingId === col.id ? (
                    <div className="flex items-center gap-2 flex-1">
                      <input type="text" value={editName} onChange={(e) => setEditName(e.target.value)}
                        className="flex-1 px-2 py-1 border rounded text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                        autoFocus onKeyDown={(e) => e.key === 'Enter' && saveEdit(col.id)} />
                      <button onClick={() => saveEdit(col.id)} className="text-green-600 p-1"><Check size={16} /></button>
                    </div>
                  ) : (
                    <>
                      <button onClick={() => onSelectCollection?.(col)} className="flex-1 text-left font-medium text-gray-800 text-sm hover:text-blue-600">
                        📁 {col.name}
                      </button>
                      <div className="flex gap-1">
                        <button onClick={() => startEdit(col)} className="text-gray-400 hover:text-blue-600 p-1"><Edit3 size={14} /></button>
                        <button onClick={() => deleteCollection(col.id)} className="text-gray-400 hover:text-red-500 p-1"><Trash2 size={14} /></button>
                      </div>
                    </>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
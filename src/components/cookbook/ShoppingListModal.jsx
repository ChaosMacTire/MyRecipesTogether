import React, { useState, useEffect } from 'react';
import { X, Plus, Trash2, RotateCcw, Check, Share2, Copy } from 'lucide-react';

export default function ShoppingListModal({ onClose }) {
  const [items, setItems] = useState(() => {
    const saved = localStorage.getItem('shopping_list');
    return saved ? JSON.parse(saved) : [];
  });
  const [newItem, setNewItem] = useState('');
  const [copied, setCopied] = useState(false);

  // Scroll lock
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  // Save to localStorage whenever items change
  const saveItems = (newItems) => {
    setItems(newItems);
    localStorage.setItem('shopping_list', JSON.stringify(newItems));
  };

  const addItem = () => {
    if (!newItem.trim()) return;
    saveItems([...items, { text: newItem.trim(), checked: false }]);
    setNewItem('');
  };

  const addMultipleItems = (ingredients) => {
    const existing = new Set(items.map(i => i.text.toLowerCase()));
    const newItems = ingredients.filter(i => !existing.has(i.toLowerCase()));
    if (newItems.length > 0) {
      saveItems([...items, ...newItems.map(text => ({ text, checked: false }))]);
    }
  };

  const toggleItem = (index) => {
    const updated = items.map((item, i) =>
      i === index ? { ...item, checked: !item.checked } : item
    );
    saveItems(updated);
  };

  const deleteItem = (index) => {
    saveItems(items.filter((_, i) => i !== index));
  };

  const clearAll = () => {
    if (window.confirm('Clear all items from shopping list?')) {
      saveItems([]);
    }
  };

  const clearChecked = () => {
    saveItems(items.filter(item => !item.checked));
  };

  const shareList = () => {
    const unchecked = items.filter(i => !i.checked);
    const checked = items.filter(i => i.checked);
    let text = '🛒 Shopping List\n\n';
    if (unchecked.length > 0) {
      text += unchecked.map(i => `☐ ${i.text}`).join('\n');
    }
    if (checked.length > 0) {
      text += '\n\n✅ Got it:\n';
      text += checked.map(i => `☑ ${i.text}`).join('\n');
    }
    
    if (navigator.share) {
      navigator.share({ title: 'Shopping List', text });
    } else {
      navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') addItem();
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-lg w-full max-h-[85vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="flex justify-between items-center p-6 pb-4 border-b flex-shrink-0">
          <div>
            <h2 className="text-2xl font-bold text-gray-800">🛒 Shopping List</h2>
            <p className="text-sm text-gray-500 mt-1">{items.filter(i => !i.checked).length} items needed</p>
          </div>
          <button onClick={onClose}><X className="text-gray-500 hover:text-gray-700" size={20} /></button>
        </div>

        {/* Add item input */}
        <div className="px-6 py-3 border-b flex-shrink-0">
          <div className="flex gap-2">
            <input
              type="text"
              value={newItem}
              onChange={(e) => setNewItem(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Add ingredient..."
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
              autoFocus
            />
            <button
              onClick={addItem}
              disabled={!newItem.trim()}
              className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 disabled:bg-gray-300 flex items-center gap-1"
            >
              <Plus size={18} />
              Add
            </button>
          </div>
        </div>

        {/* List */}
        <div className="overflow-y-auto flex-1 p-6">
          {items.length === 0 ? (
            <div className="text-center py-12 text-gray-400">
              <p className="text-lg">Your shopping list is empty</p>
              <p className="text-sm mt-1">Add ingredients manually or from recipe cards</p>
            </div>
          ) : (
            <div className="space-y-1">
              {items.map((item, index) => (
                <div
                  key={index}
                  className={`flex items-center gap-3 p-2 rounded-lg transition-colors ${
                    item.checked ? 'bg-gray-50' : 'hover:bg-gray-50'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={item.checked}
                    onChange={() => toggleItem(index)}
                    className="w-4 h-4 rounded border-gray-300 cursor-pointer flex-shrink-0"
                  />
                  <span
                    className={`flex-1 text-sm ${
                      item.checked
                        ? 'line-through text-gray-400'
                        : 'text-gray-700'
                    }`}
                  >
                    {item.text}
                  </span>
                  <button
                    onClick={() => deleteItem(index)}
                    className="text-gray-300 hover:text-red-500 p-1 flex-shrink-0 transition-colors"
                    title="Remove"
                  >
                    <X size={14} />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer actions */}
        {items.length > 0 && (
          <div className="px-6 py-3 border-t flex-shrink-0 flex gap-2">
            <button
              onClick={clearChecked}
              disabled={!items.some(i => i.checked)}
              className="flex-1 bg-gray-100 text-gray-600 py-2 rounded-lg hover:bg-gray-200 disabled:opacity-50 text-sm flex items-center justify-center gap-1"
            >
              <RotateCcw size={14} />
              Clear Checked
            </button>
            <button
              onClick={clearAll}
              className="flex-1 bg-red-50 text-red-600 py-2 rounded-lg hover:bg-red-100 text-sm flex items-center justify-center gap-1"
            >
              <Trash2 size={14} />
              Clear All
            </button>
            <button
              onClick={shareList}
              className="flex-1 bg-blue-600 text-white py-2 rounded-lg hover:bg-blue-700 text-sm flex items-center justify-center gap-1"
            >
              {copied ? <Check size={14} /> : <Share2 size={14} />}
              {copied ? 'Copied!' : 'Share'}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
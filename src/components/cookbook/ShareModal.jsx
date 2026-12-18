import React, { useState, useEffect } from 'react';
import { supabase } from '@/api/supabaseClient';
import { X, Copy, Check, Save } from 'lucide-react';

export default function ShareModal({ user, profile, onClose, updateProfile }) {
  const [copied, setCopied] = useState(false);
  const [cookbookName, setCookbookName] = useState(profile?.cookbook_name || '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);

  const cookbookCode = user?.id || '';
  
  const shareString = cookbookName.trim() 
    ? `${btoa(unescape(encodeURIComponent(cookbookName.trim())))}.${cookbookCode}`
    : cookbookCode;

  useEffect(() => {
    if (profile?.cookbook_name) {
      setCookbookName(profile.cookbook_name);
    }
  }, [profile]);

useEffect(() => {
  const originalOverflow = document.body.style.overflow;
  document.body.style.overflow = 'hidden';
  return () => {
    document.body.style.overflow = originalOverflow;
  };
}, []);

  const copyToClipboard = () => {
    navigator.clipboard.writeText(shareString);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const saveCookbookName = async () => {
    if (!cookbookName.trim()) return;
    setSaving(true);
    try {
      await updateProfile({ cookbook_name: cookbookName.trim() });
      setSaved(true);
      setTimeout(() => setSaved(false), 2000);
    } catch (error) {
      alert('Failed to save cookbook name: ' + error.message);
    }
    setSaving(false);
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white rounded-lg max-w-md w-full p-6">
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-2xl font-bold text-gray-800">Share Your Cookbook</h2>
          <button onClick={onClose}><X className="text-gray-500 hover:text-gray-700" /></button>
        </div>

        <div className="mb-4">
          <label className="block text-sm font-medium text-gray-700 mb-1">Cookbook Name</label>
          <div className="flex gap-2">
            <input
              type="text"
              value={cookbookName}
              onChange={(e) => setCookbookName(e.target.value)}
              placeholder="My Family Recipes"
              className="flex-1 px-3 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-green-500"
            />
            <button
              onClick={saveCookbookName}
              disabled={saving || !cookbookName.trim()}
              className="bg-green-600 text-white px-3 py-2 rounded-lg hover:bg-green-700 disabled:bg-gray-300 flex items-center gap-1"
            >
              <Save size={16} />
              {saved ? 'Saved!' : 'Save'}
            </button>
          </div>
          <p className="text-xs text-gray-400 mt-1">This name will be shown to people you share with</p>
        </div>

        <p className="text-gray-600 mb-4">Share this code with others so they can browse your recipes:</p>

        <div className="bg-gray-50 border-2 border-gray-300 rounded-lg p-4 mb-4">
          <div className="flex justify-between items-center gap-2">
            <code className="text-base font-mono text-gray-800 break-all">{shareString}</code>
            <button onClick={copyToClipboard} className="ml-2 p-2 hover:bg-gray-200 rounded flex-shrink-0">
              {copied ? <Check className="text-green-600" size={20} /> : <Copy className="text-gray-600" size={20} />}
            </button>
          </div>
        </div>

        <p className="text-sm text-gray-500">
          Anyone with this code can view your recipes (read-only). They can also import individual recipes into their own cookbook.
        </p>
      </div>
    </div>
  );
}
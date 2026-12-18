import React, { useState } from 'react';
import { supabase } from '@/api/supabaseClient';
import { X, MessageSquare, Star, Loader, Send } from 'lucide-react';

export default function FeedbackModal({ user, onClose }) {
  const [rating, setRating] = useState(0);
  const [hoverRating, setHoverRating] = useState(0);
  const [feedback, setFeedback] = useState('');
  const [category, setCategory] = useState('general');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const categories = [
    { value: 'general', label: 'General Feedback' },
    { value: 'bug', label: 'Bug Report' },
    { value: 'feature', label: 'Feature Request' },
    { value: 'ui', label: 'UI/UX' },
    { value: 'other', label: 'Other' },
  ];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    try {
      const { error } = await supabase.from('feedback').insert({
        user_id: user?.id,
        user_email: user?.email,
        user_name: user?.user_metadata?.full_name || user?.email,
        rating,
        category,
        feedback,
      });
      if (error) throw error;
      setSubmitted(true);
    } catch (error) {
      alert('Failed to submit feedback: ' + error.message);
    }
    setSubmitting(false);
  };

  if (submitted) {
    return (
      <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
        <div className="bg-white dark:bg-gray-800 rounded-lg max-w-md w-full p-6 text-center">
          <div className="text-green-500 mb-3"><Send size={48} className="mx-auto" /></div>
          <h2 className="text-xl font-bold text-gray-800 dark:text-white mb-2">Thank You!</h2>
          <p className="text-gray-600 dark:text-gray-400 mb-4">Your feedback has been submitted.</p>
          <button onClick={onClose} className="bg-red-600 text-white px-6 py-2 rounded-lg hover:bg-red-700">Close</button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-50">
      <div className="bg-white dark:bg-gray-800 rounded-lg max-w-md w-full max-h-[90vh] overflow-y-auto p-6">
        <div className="flex justify-between items-center mb-4">
          <div className="flex items-center gap-2">
            <MessageSquare className="text-red-600" size={20} />
            <h2 className="text-xl font-bold text-gray-800 dark:text-white">Feedback</h2>
          </div>
          <button onClick={onClose}><X className="text-gray-500 dark:text-gray-400" size={20} /></button>
        </div>
        <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">Help us improve My Recipes Together.</p>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Category</label>
            <select value={category} onChange={(e) => setCategory(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500 bg-white dark:bg-gray-700 dark:text-white">
              {categories.map(cat => <option key={cat.value} value={cat.value}>{cat.label}</option>)}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Rating</label>
            <div className="flex gap-1">
              {[1, 2, 3, 4, 5].map(star => (
                <button key={star} type="button" onClick={() => setRating(star)}
                  onMouseEnter={() => setHoverRating(star)} onMouseLeave={() => setHoverRating(0)}
                  className="p-1 transition-colors">
                  <Star size={28} className={`${star <= (hoverRating || rating) ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300 dark:text-gray-600'}`} />
                </button>
              ))}
              {rating > 0 && <span className="text-sm text-gray-500 dark:text-gray-400 ml-2 self-center">{rating}/5</span>}
            </div>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Your Feedback</label>
            <textarea value={feedback} onChange={(e) => setFeedback(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500 h-32 resize-none bg-white dark:bg-gray-700 dark:text-white"
              placeholder="Tell us what you think..." required />
          </div>
          <button type="submit" disabled={submitting || !feedback.trim()}
            className="w-full bg-red-600 text-white py-2 rounded-lg hover:bg-red-700 disabled:bg-gray-300 dark:disabled:bg-gray-600 disabled:cursor-not-allowed flex items-center justify-center gap-2 text-sm">
            {submitting ? <><Loader className="animate-spin" size={16} /> Submitting...</> : <><Send size={16} /> Submit Feedback</>}
          </button>
        </form>
      </div>
    </div>
  );
}
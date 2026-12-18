import React, { useState, useEffect } from 'react';
import { supabase } from '@/api/supabaseClient';
import { X, Shield, UserCheck, UserX, Search, Loader, MessageSquare, Star, Trash2 } from 'lucide-react';

export default function AdminPanel({ currentUser, onClose }) {
  const [users, setUsers] = useState([]);
  const [searchEmail, setSearchEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [updating, setUpdating] = useState({});
  const [activeTab, setActiveTab] = useState('users');
  const [feedbacks, setFeedbacks] = useState([]);
  const [deletingFeedbackId, setDeletingFeedbackId] = useState(null);
  const [clearingFeedback, setClearingFeedback] = useState(false);

  // Scroll lock
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = originalOverflow;
    };
  }, []);

  useEffect(() => {
    loadUsers();
    loadFeedback();
  }, []);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const { data, error } = await supabase.from('profiles').select('*').order('email');
      if (error) throw error;
      setUsers(data || []);
    } catch (error) {
      console.error('Failed to load users:', error);
    }
    setLoading(false);
  };

  const loadFeedback = async () => {
    try {
      const { data, error } = await supabase
        .from('feedback')
        .select('*')
        .order('created_at', { ascending: false });
      if (error) throw error;
      setFeedbacks(data || []);
    } catch (error) {
      console.error('Failed to load feedback:', error);
      alert('Failed to load feedback: ' + error.message);
    }
  };

  const deleteFeedback = async (id) => {
    if (!id) return;
    setDeletingFeedbackId(id);
    try {
      const { data, error } = await supabase
        .from('feedback')
        .delete()
        .eq('id', id)
        .select();
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error('No feedback row was deleted. Check your Supabase Row Level Security (RLS) DELETE policy on the feedback table.');
      }
      setFeedbacks(prev => prev.filter(fb => fb.id !== id));
    } catch (error) {
      console.error('Failed to delete feedback:', error);
      alert('Failed to delete feedback: ' + error.message);
    } finally {
      setDeletingFeedbackId(null);
    }
  };

  const clearAllFeedback = async () => {
    if (!window.confirm('Delete all feedback? This cannot be undone.')) return;
    setClearingFeedback(true);
    try {
      const ids = feedbacks.map(fb => fb.id).filter(Boolean);
      if (ids.length === 0) {
        setFeedbacks([]);
        return;
      }
      const { data, error } = await supabase
        .from('feedback')
        .delete()
        .in('id', ids)
        .select();
      if (error) throw error;
      if (!data || data.length === 0) {
        throw new Error('No feedback rows were deleted. Check your Supabase Row Level Security (RLS) DELETE policy on the feedback table.');
      }
      setFeedbacks([]);
    } catch (error) {
      console.error('Failed to clear feedback:', error);
      alert('Failed to clear feedback: ' + error.message);
    } finally {
      setClearingFeedback(false);
    }
  };

  const filteredUsers = searchEmail
    ? users.filter(u => (u.email || '').toLowerCase().includes(searchEmail.toLowerCase()))
    : users;

  const toggleAdmin = async (userId, currentRole) => {
    setUpdating(prev => ({ ...prev, [userId]: true }));
    try {
      const newRole = currentRole === 'admin' ? 'user' : 'admin';
      const { error } = await supabase.from('profiles').update({ role: newRole }).eq('id', userId);
      if (error) throw error;
      setUsers(prev => prev.map(u => u.id === userId ? { ...u, role: newRole } : u));
    } catch (error) {
      alert('Failed to update user role: ' + error.message);
    }
    setUpdating(prev => ({ ...prev, [userId]: false }));
  };

  const renderStars = (rating) => {
    return Array.from({ length: 5 }, (_, i) => (
      <Star key={i} size={12} className={i < rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300 dark:text-gray-600'} />
    ));
  };

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center p-4 z-[200]">
      <div className="bg-white dark:bg-gray-800 rounded-lg max-w-2xl w-full max-h-[80vh] flex flex-col overflow-hidden">
        <div className="flex justify-between items-center p-6 pb-4 border-b dark:border-gray-700 flex-shrink-0">
          <div className="flex items-center gap-2">
            <Shield className="text-red-600" size={24} />
            <div>
              <h2 className="text-xl font-bold text-gray-800 dark:text-white">Admin Panel</h2>
              <p className="text-xs text-gray-500 dark:text-gray-400">Manage users and view feedback</p>
            </div>
          </div>
          <button onClick={onClose}><X className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300" size={20} /></button>
        </div>

        <div className="flex border-b dark:border-gray-700 flex-shrink-0">
          <button onClick={() => setActiveTab('users')}
            className={`flex-1 py-2.5 text-sm font-medium transition-colors ${activeTab === 'users' ? 'text-red-600 border-b-2 border-red-600' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'}`}>
            <UserCheck size={14} className="inline mr-1" /> Users ({users.length})
          </button>
          <button onClick={() => { setActiveTab('feedback'); loadFeedback(); }}
            className={`flex-1 py-2.5 text-sm font-medium transition-colors ${activeTab === 'feedback' ? 'text-red-600 border-b-2 border-red-600' : 'text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300'}`}>
            <MessageSquare size={14} className="inline mr-1" /> Feedback ({feedbacks.length})
          </button>
        </div>

        {activeTab === 'users' && (
          <>
            <div className="px-6 py-3 border-b dark:border-gray-700 flex-shrink-0">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400" size={16} />
                <input type="text" placeholder="Search users by email..." value={searchEmail}
                  onChange={(e) => setSearchEmail(e.target.value)}
                  className="w-full pl-9 pr-4 py-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-red-500 bg-white dark:bg-gray-700 dark:text-white" />
              </div>
            </div>

            <div className="overflow-y-auto flex-1 p-6">
              {loading ? (
                <div className="text-center py-8"><Loader className="animate-spin mx-auto text-red-600 mb-2" size={32} /><p className="text-gray-500 dark:text-gray-400 text-sm">Loading users...</p></div>
              ) : filteredUsers.length === 0 ? (
                <div className="text-center py-8 text-gray-400 dark:text-gray-500"><p>No users found</p></div>
              ) : (
                <div className="space-y-2">
                  {filteredUsers.map(user => (
                    <div key={user.id} className="flex items-center justify-between border dark:border-gray-700 rounded-lg px-4 py-3 hover:bg-gray-50 dark:hover:bg-gray-700">
                      <div>
                        <p className="font-medium text-gray-800 dark:text-white text-sm">{user.email || 'No email'}</p>
                        <p className="text-xs text-gray-500 dark:text-gray-400">
                          {user.full_name || 'No name'} • <span className={`ml-1 px-1.5 py-0.5 rounded text-xs ${user.role === 'admin' ? 'bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300' : 'bg-gray-100 dark:bg-gray-600 text-gray-600 dark:text-gray-300'}`}>{user.role || 'user'}</span>
                        </p>
                      </div>
                      <button onClick={() => toggleAdmin(user.id, user.role)} disabled={updating[user.id]}
                        className={`flex items-center gap-1 px-3 py-1.5 rounded-lg text-xs font-medium transition-colors ${user.role === 'admin' ? 'bg-red-50 dark:bg-red-900/30 text-red-600 dark:text-red-400 hover:bg-red-100 dark:hover:bg-red-900/50' : 'bg-green-50 dark:bg-green-900/30 text-green-600 dark:text-green-400 hover:bg-green-100 dark:hover:bg-green-900/50'} disabled:opacity-50`}>
                        {updating[user.id] ? <Loader className="animate-spin" size={14} /> : user.role === 'admin' ? <><UserX size={14} /> Remove Admin</> : <><UserCheck size={14} /> Make Admin</>}
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="px-6 py-3 border-t dark:border-gray-700 flex-shrink-0 bg-gray-50 dark:bg-gray-800">
              <p className="text-xs text-gray-500 dark:text-gray-400">{users.length} total users • {users.filter(u => u.role === 'admin').length} admins</p>
            </div>
          </>
        )}

        {activeTab === 'feedback' && (
          <>
            <div className="overflow-y-auto flex-1 p-6">
              {feedbacks.length === 0 ? (
                <div className="text-center py-8 text-gray-400 dark:text-gray-500"><MessageSquare size={32} className="mx-auto mb-2" /><p>No feedback submitted yet</p></div>
              ) : (
                <div className="space-y-3">
                  {feedbacks.map(fb => (
                    <div key={fb.id} className="border dark:border-gray-700 rounded-lg p-4 hover:bg-gray-50 dark:hover:bg-gray-700">
                      <div className="flex justify-between items-start mb-2">
                        <div>
                          <div className="flex items-center gap-2 mb-1">
                            <span className={`text-xs px-2 py-0.5 rounded ${fb.category === 'bug' ? 'bg-red-100 dark:bg-red-900 text-red-700 dark:text-red-300' : fb.category === 'feature' ? 'bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300' : fb.category === 'ui' ? 'bg-purple-100 dark:bg-purple-900 text-purple-700 dark:text-purple-300' : 'bg-gray-100 dark:bg-gray-600 text-gray-600 dark:text-gray-300'}`}>{fb.category}</span>
                            <div className="flex">{renderStars(fb.rating)}</div>
                          </div>
                          <p className="text-sm text-gray-700 dark:text-gray-300 whitespace-pre-wrap">{fb.feedback}</p>
                        </div>
                        <button
                          onClick={() => deleteFeedback(fb.id)}
                          disabled={deletingFeedbackId === fb.id}
                          className="text-gray-300 dark:text-gray-600 hover:text-red-500 disabled:opacity-50 p-1 flex-shrink-0"
                          title="Delete"
                        >
                          {deletingFeedbackId === fb.id ? <Loader className="animate-spin" size={14} /> : <Trash2 size={14} />}
                        </button>
                      </div>
                      <div className="flex justify-between text-xs text-gray-400 dark:text-gray-500 mt-2">
                        <span>{fb.user_name || fb.user_email || 'Anonymous'}</span>
                        <span>{new Date(fb.created_at).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
            {feedbacks.length > 0 && (
              <div className="px-6 py-3 border-t dark:border-gray-700 flex-shrink-0 bg-gray-50 dark:bg-gray-800 flex justify-between items-center">
                <p className="text-xs text-gray-500 dark:text-gray-400">{feedbacks.length} feedback submissions</p>
                <button
                  onClick={clearAllFeedback}
                  disabled={clearingFeedback}
                  className="text-xs text-red-500 hover:text-red-700 disabled:opacity-50 flex items-center gap-1"
                >
                  {clearingFeedback ? <Loader className="animate-spin" size={12} /> : <Trash2 size={12} />} Clear All
                </button>
              </div>
            )}
          </>
        )}
      </div>
    </div>
  );
}
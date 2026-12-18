import React, { useState, useEffect } from 'react';
import { supabase } from '@/api/supabaseClient';
import { Download, Smartphone } from 'lucide-react';

const CURRENT_VERSION = '1.0.0';

export default function AndroidDownload() {
  const [latestVersion, setLatestVersion] = useState(null);
  const [downloadUrl, setDownloadUrl] = useState('');
  const [showUpdatePrompt, setShowUpdatePrompt] = useState(false);
  const [isAndroid, setIsAndroid] = useState(false);

  useEffect(() => {
    const ua = navigator.userAgent.toLowerCase();
    setIsAndroid(ua.includes('android'));
    loadLatestVersion();

    if (window.Capacitor?.isNativePlatform?.()) {
      const pendingVersion = localStorage.getItem('pending_update_version');
      const pendingUrl = localStorage.getItem('pending_update_url');
      if (pendingVersion && pendingUrl) {
        setLatestVersion(pendingVersion);
        setDownloadUrl(pendingUrl);
        setShowUpdatePrompt(true);
      }
    }
  }, []);

  const loadLatestVersion = async () => {
    const { data } = await supabase
      .from('app_versions')
      .select('*')
      .order('created_at', { ascending: false })
      .limit(1)
      .single();
    if (data) {
      setLatestVersion(data.version);
      setDownloadUrl(data.download_url);
    }
  };

  if (showUpdatePrompt) {
    return (
      <div className="fixed bottom-4 inset-x-4 z-50 bg-white dark:bg-gray-800 border dark:border-gray-700 rounded-lg shadow-lg p-4">
        <div className="flex items-center justify-between">
          <div>
            <p className="font-semibold text-gray-800 dark:text-white">Update Available</p>
            <p className="text-sm text-gray-500 dark:text-gray-400">Version {latestVersion} is ready to download</p>
          </div>
          <div className="flex gap-2">
            <button
              onClick={() => window.open(downloadUrl, '_blank')}
              className="bg-red-600 text-white px-4 py-2 rounded-lg text-sm"
            >
              Update
            </button>
            <button
              onClick={() => {
                setShowUpdatePrompt(false);
                localStorage.removeItem('pending_update_version');
                localStorage.removeItem('pending_update_url');
              }}
              className="bg-gray-200 dark:bg-gray-600 text-gray-700 dark:text-gray-300 px-4 py-2 rounded-lg text-sm"
            >
              Later
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!isAndroid || window.Capacitor?.isNativePlatform?.()) return null;

  return (
    <button
      onClick={() => window.open(downloadUrl, '_blank')}
      className="fixed bottom-4 right-4 z-40 bg-green-600 text-white px-4 py-2 rounded-full shadow-lg flex items-center gap-2 hover:bg-green-700"
    >
      <Smartphone size={18} />
      Get Android App
    </button>
  );
}
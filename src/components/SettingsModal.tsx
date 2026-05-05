import React, { useState, useEffect } from 'react';
import { X, Save, Key, Cpu } from 'lucide-react';
import { getSettings, updateSettings, AppSettings } from '../services/geminiService';
import { getUserErrorMessage } from '../services/apiError';

interface SettingsModalProps {
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ onClose }) => {
  const [settings, setSettings] = useState<AppSettings>({ hasApiKey: false, model: 'gemini-2.5-flash' });
  const [newApiKey, setNewApiKey] = useState('');
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);

  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const current = await getSettings();
        setSettings(current);
      } catch (err) {
        setError(getUserErrorMessage(err));
      } finally {
        setLoading(false);
      }
    };
    fetchSettings();
  }, []);

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setSuccess(false);
    try {
      await updateSettings({
        model: settings.model,
        apiKey: newApiKey.trim() || undefined,
      });
      setSuccess(true);
      setTimeout(() => onClose(), 1500);
    } catch (err) {
      setError(getUserErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm">
      <div className="bg-[#12121A] border border-brand-border rounded-lg shadow-2xl w-[450px] overflow-hidden flex flex-col">
        {/* Header */}
        <div className="h-12 border-b border-brand-border bg-brand-surface flex items-center justify-between px-4">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 bg-brand-surface-light rounded flex items-center justify-center">
              <span className="font-bold text-xs text-white">⚙</span>
            </div>
            <span className="font-bold text-xs tracking-widest text-[#E0E0E0] uppercase">Nova.AI Settings</span>
          </div>
          <button onClick={onClose} className="text-text-muted hover:text-white transition-colors">
            <X size={16} />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 space-y-6">
          {loading ? (
            <div className="text-center text-text-muted text-xs animate-pulse">Loading settings...</div>
          ) : (
            <>
              {error && <div className="p-2 bg-red-500/10 border border-red-500/20 text-red-400 text-xs rounded">{error}</div>}
              {success && <div className="p-2 bg-green-500/10 border border-green-500/20 text-green-400 text-xs rounded">Settings saved successfully!</div>}
              
              <div className="space-y-4">
                <div className="space-y-1.5">
                  <label className="flex items-center gap-2 text-[10px] font-bold text-text-muted uppercase tracking-widest">
                    <Key size={12} /> Gemini API Key
                  </label>
                  <input 
                    type="password"
                    value={newApiKey}
                    onChange={(e) => setNewApiKey(e.target.value)}
                    placeholder={settings.hasApiKey ? "******** (leave blank to keep current key)" : "Paste new Gemini API key"}
                    className="w-full bg-[#0A0A0F] border border-brand-border rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-primary transition-colors font-mono"
                  />
                  <p className="text-[9px] text-text-dim">
                    {settings.hasApiKey ? 'A key is already configured on server. Enter a new key only when rotating.' : 'Required for AI Analysis and Copilot Chat.'}
                  </p>
                </div>

                <div className="space-y-1.5">
                  <label className="flex items-center gap-2 text-[10px] font-bold text-text-muted uppercase tracking-widest">
                    <Cpu size={12} /> AI Model
                  </label>
                  <select 
                    value={settings.model}
                    onChange={(e) => setSettings({...settings, model: e.target.value})}
                    className="w-full bg-[#0A0A0F] border border-brand-border rounded px-3 py-2 text-xs text-white focus:outline-none focus:border-brand-primary transition-colors"
                  >
                    <option value="gemini-2.5-flash">Gemini 2.5 Flash (Fast & Recommended)</option>
                    <option value="gemini-2.5-pro">Gemini 2.5 Pro (Advanced)</option>
                    <option value="gemini-2.0-flash">Gemini 2.0 Flash</option>
                    <option value="gemini-3.1-pro-preview">Gemini 3.1 Pro Preview (Experimental)</option>
                  </select>
                </div>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="h-14 border-t border-brand-border bg-[#0A0A0F] flex items-center justify-end px-4 gap-3">
          <button 
            onClick={onClose}
            className="px-4 py-1.5 text-xs font-bold text-text-muted hover:text-white transition-colors"
          >
            CANCEL
          </button>
          <button 
            onClick={handleSave}
            disabled={loading || saving}
            className="flex items-center gap-2 bg-brand-primary hover:bg-brand-primary-hover px-4 py-1.5 rounded text-white font-bold text-xs transition-colors disabled:opacity-50"
          >
            {saving ? <div className="w-3 h-3 border-2 border-white/20 border-t-white rounded-full animate-spin" /> : <Save size={14} />}
            SAVE SETTINGS
          </button>
        </div>
      </div>
    </div>
  );
};

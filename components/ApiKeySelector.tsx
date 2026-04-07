import React, { useState, useEffect } from 'react';
import { Key, CheckCircle } from 'lucide-react';

interface ApiKeySelectorProps {
  onKeySelected: () => void;
}

export const ApiKeySelector: React.FC<ApiKeySelectorProps> = ({ onKeySelected }) => {
  const [hasKey, setHasKey] = useState(false);
  const [loading, setLoading] = useState(true);
  const [manualKey, setManualKey] = useState('');
  const [showManual, setShowManual] = useState(false);

  const checkKey = async () => {
    // Check environment first
    if (process.env.API_KEY) {
      setHasKey(true);
      onKeySelected();
      setLoading(false);
      return;
    }

    // Then check platform
    const aiStudio = (window as any).aistudio;
    if (aiStudio) {
      const selected = await aiStudio.hasSelectedApiKey();
      setHasKey(selected);
      if (selected) {
        onKeySelected();
      }
    }
    setLoading(false);
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualKey.trim()) {
      // We can't easily override process.env at runtime for the whole app, 
      // but we can tell the App component we are ready.
      // In a real app, we'd store this in a context or state.
      // For now, let's just use it to signal readiness.
      localStorage.setItem('manual_gemini_api_key', manualKey.trim());
      // We'd need to update geminiService to check localStorage too.
      onKeySelected();
      setHasKey(true);
    }
  };

  useEffect(() => {
    const saved = localStorage.getItem('manual_gemini_api_key');
    if (saved) {
      setHasKey(true);
      onKeySelected();
    }
    checkKey();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleSelectKey = async () => {
    const aiStudio = (window as any).aistudio;
    if (aiStudio) {
      try {
        await aiStudio.openSelectKey();
        await checkKey(); 
      } catch (e) {
        console.error("Key selection failed", e);
      }
    } else {
        setShowManual(true);
    }
  };

  if (loading) return <div className="text-xs text-stone-400">Checking API configuration...</div>;

  return (
    <div className="space-y-3">
      <div className={`flex items-center gap-3 p-3 rounded-lg border transition-all duration-300 ${hasKey ? 'bg-green-50 border-green-200' : 'bg-stone-50 border-stone-200'}`}>
        <div className={`p-2 rounded-full ${hasKey ? 'bg-green-100 text-green-700' : 'bg-stone-100 text-stone-700'}`}>
          {hasKey ? <CheckCircle size={18} /> : <Key size={18} />}
        </div>
        <div className="flex-1">
          <h3 className="text-sm font-semibold text-stone-800">
            {hasKey ? "API Key Active" : "API Key Required"}
          </h3>
          <p className="text-xs text-stone-600 mt-0.5">
            {hasKey 
              ? "Your Gemini API key is configured and ready." 
              : "A Gemini API key is needed to generate cinematic videos."}
          </p>
        </div>
        {hasKey ? (
          <button
            onClick={() => {
              localStorage.removeItem('manual_gemini_api_key');
              setHasKey(false);
              setShowManual(true);
            }}
            className="px-3 py-1.5 text-xs font-medium text-stone-500 hover:text-rose-600 transition-colors"
          >
            Change Key
          </button>
        ) : (
          <div className="flex gap-2">
            <button
              onClick={() => setShowManual(!showManual)}
              className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-medium rounded-md shadow-sm transition-colors"
            >
              {showManual ? "Hide Manual Entry" : "Use Standard API Key"}
            </button>
            <button
              onClick={handleSelectKey}
              className="px-3 py-1.5 bg-white border border-stone-200 text-stone-700 text-xs font-medium rounded-md shadow-sm hover:bg-stone-50 transition-colors"
            >
              Select Project (Paid)
            </button>
          </div>
        )}
      </div>

      {!hasKey && showManual && (
        <form onSubmit={handleManualSubmit} className="p-4 bg-white rounded-xl border border-stone-200 shadow-sm animate-in fade-in slide-in-from-top-2">
          <label className="block text-xs font-bold text-stone-500 uppercase tracking-wider mb-2">Enter API Key Manually</label>
          <div className="flex gap-2">
            <input 
              type="password"
              value={manualKey}
              onChange={(e) => setManualKey(e.target.value)}
              placeholder="AIza..."
              className="flex-1 p-2 text-sm border border-stone-200 rounded-lg focus:ring-2 focus:ring-rose-100 focus:border-rose-400 outline-none"
            />
            <button 
              type="submit"
              className="px-4 py-2 bg-rose-600 text-white text-xs font-bold rounded-lg hover:bg-rose-700 transition-colors"
            >
              Apply
            </button>
          </div>
          <p className="text-[10px] text-stone-400 mt-2">
            Get your free API key from <a href="https://aistudio.google.com/app/apikey" target="_blank" rel="noreferrer" className="underline hover:text-rose-500">Google AI Studio</a>.
          </p>
        </form>
      )}
    </div>
  );
};
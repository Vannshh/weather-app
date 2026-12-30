import { useEffect, useRef, useState } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { LocateFixed, MapPin, Mic, MicOff, Search, Sparkles, X } from 'lucide-react';
import type { Place, QueryResponse } from '../types/weather';
import { searchCities } from '../services/weatherApi';

interface CommandBarProps {
  onSelectPlace: (place: Place) => void;
  onUseLocation: () => void;
  onAskQuestion: (query: string) => QueryResponse;
  onCommandAction: (action: NonNullable<QueryResponse['action']>) => void;
  locating: boolean;
}

const QUICK_PROMPTS = [
  'Umbrella today?',
  'Best run time?',
  'What to wear?',
  'Laundry drying?',
  'Golden hour?',
  'Storm mode',
];

type SpeechRecognitionCtor = new () => {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  start: () => void;
  stop: () => void;
  onresult: ((ev: { results: ArrayLike<ArrayLike<{ transcript: string }>> }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
};

export function CommandBar({
  onSelectPlace,
  onUseLocation,
  onAskQuestion,
  onCommandAction,
  locating,
}: CommandBarProps) {
  const [query, setQuery] = useState('');
  const [suggestions, setSuggestions] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [listening, setListening] = useState(false);
  const [response, setResponse] = useState<QueryResponse | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const wrapRef = useRef<HTMLDivElement | null>(null);

  const speechCtor =
    typeof window !== 'undefined'
      ? ((window as unknown as { SpeechRecognition?: SpeechRecognitionCtor; webkitSpeechRecognition?: SpeechRecognitionCtor })
          .SpeechRecognition ??
        (window as unknown as { webkitSpeechRecognition?: SpeechRecognitionCtor }).webkitSpeechRecognition)
      : undefined;

  // ⌘K / Ctrl+K shortcut
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        inputRef.current?.focus();
      }
      if (e.key === 'Escape') {
        setOpen(false);
        setResponse(null);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  // Close dropdown on outside click
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    window.addEventListener('mousedown', onClick);
    return () => window.removeEventListener('mousedown', onClick);
  }, []);

  // Debounced geocoding
  useEffect(() => {
    const trimmed = query.trim();
    const looksLikeQuestion = /\?|should|best|what|wear|umbrella|laundry|run|wash|aqi|uv|sleep|headache|mode|focus|compare|postcard/i.test(
      trimmed,
    );
    if (trimmed.length < 2 || looksLikeQuestion) {
      setSuggestions([]);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    const id = setTimeout(async () => {
      try {
        const list = await searchCities(trimmed, ctrl.signal);
        setSuggestions(list);
      } catch {
        setSuggestions([]);
      } finally {
        setLoading(false);
      }
    }, 260);

    return () => {
      clearTimeout(id);
      ctrl.abort();
    };
  }, [query]);

  async function runQuery(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    setOpen(false);

    const looksLikeQuestion = /\?|should|best|what|wear|umbrella|laundry|run|wash|aqi|uv|sleep|headache|mode|storm|snow|rain|fog|night|live|focus|compare|postcard/i.test(
      trimmed,
    );

    if (looksLikeQuestion) {
      const res = onAskQuestion(trimmed);
      setResponse(res);
      if (res.action) onCommandAction(res.action);
      return;
    }

    if (suggestions.length > 0) {
      onSelectPlace(suggestions[0]);
      setQuery('');
      setSuggestions([]);
      return;
    }

    try {
      const list = await searchCities(trimmed);
      if (list.length > 0) {
        onSelectPlace(list[0]);
        setQuery('');
      } else {
        setResponse(onAskQuestion(trimmed));
      }
    } catch {
      setResponse({ category: 'Notice', answer: `Could not find "${trimmed}". Try a city name or ask a weather question.` });
    }
  }

  function handleVoice() {
    if (!speechCtor || listening) return;
    try {
      const rec = new speechCtor();
      rec.lang = 'en-US';
      rec.interimResults = false;
      rec.maxAlternatives = 1;
      setListening(true);
      rec.onresult = (ev) => {
        const transcript = ev.results[0]?.[0]?.transcript ?? '';
        if (transcript) {
          setQuery(transcript);
          void runQuery(transcript);
        }
      };
      rec.onerror = () => setListening(false);
      rec.onend = () => setListening(false);
      rec.start();
    } catch {
      setListening(false);
    }
  }

  return (
    <div ref={wrapRef} className="w-full relative z-30 space-y-2.5">
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void runQuery(query);
        }}
        className="lumina-beam rounded-full shadow-2xl"
      >
        <div className="flex items-center gap-2 rounded-full bg-[#090f1d]/90 backdrop-blur-xl px-3.5 py-2">
          <Search className="w-4 h-4 text-sky-300 shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onFocus={() => setOpen(true)}
            onChange={(e) => {
              setQuery(e.target.value);
              setOpen(true);
            }}
            placeholder='Search city or ask: "Umbrella today?" / "Storm mode"'
            aria-label="Search city or ask a weather question"
            className="flex-1 min-w-0 bg-transparent text-sm text-white placeholder:text-slate-400 focus:outline-none"
          />

          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setSuggestions([]);
                inputRef.current?.focus();
              }}
              className="p-1 text-slate-400 hover:text-white transition cursor-pointer"
              aria-label="Clear search"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}

          <button
            type="button"
            onClick={handleVoice}
            disabled={!speechCtor}
            title={speechCtor ? 'Voice search' : 'Voice search unavailable in this browser'}
            aria-label="Voice search"
            className={`p-2 rounded-full transition cursor-pointer shrink-0 ${
              listening
                ? 'bg-rose-500 text-white animate-pulse'
                : speechCtor
                  ? 'bg-white/10 text-slate-200 hover:bg-white/20'
                  : 'bg-white/5 text-slate-500 cursor-not-allowed'
            }`}
          >
            {listening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
          </button>

          <button
            type="button"
            onClick={onUseLocation}
            title="Use my location"
            aria-label="Use my location"
            className="p-2 rounded-full bg-white/10 text-slate-200 hover:bg-white/20 transition cursor-pointer shrink-0"
          >
            <LocateFixed className={`w-3.5 h-3.5 ${locating ? 'animate-spin text-sky-300' : ''}`} />
          </button>

          <span className="hidden md:inline-flex items-center px-2 py-0.5 rounded-full bg-white/10 text-[11px] font-mono-tech text-slate-300 shrink-0">
            ⌘K
          </span>
        </div>
      </form>

      {/* Quick Starter Chips */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5">
        <span className="text-[11px] font-medium text-white/70 shrink-0 flex items-center gap-1 mr-1">
          <Sparkles className="w-3 h-3 text-amber-300" />
          Ask:
        </span>
        {QUICK_PROMPTS.map((chip) => (
          <button
            key={chip}
            type="button"
            onClick={() => {
              setQuery(chip);
              void runQuery(chip);
            }}
            className="aether-pill px-2.5 py-1 rounded-full text-xs text-white/85 hover:text-white hover:bg-white/15 transition whitespace-nowrap cursor-pointer shrink-0"
          >
            {chip}
          </button>
        ))}
      </div>

      {/* Autocomplete Dropdown */}
      <AnimatePresence>
        {open && (suggestions.length > 0 || loading) && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -6 }}
            className="aether-glass-strong absolute left-0 right-0 top-[54px] rounded-2xl overflow-hidden z-40"
          >
            {loading && suggestions.length === 0 ? (
              <div className="px-4 py-3 text-xs text-slate-300">Searching cities...</div>
            ) : (
              <ul>
                {suggestions.map((place) => (
                  <li key={place.id}>
                    <button
                      type="button"
                      onClick={() => {
                        onSelectPlace(place);
                        setQuery('');
                        setSuggestions([]);
                        setOpen(false);
                      }}
                      className="w-full px-4 py-2.5 flex items-center gap-2.5 text-left text-sm text-white hover:bg-white/10 transition cursor-pointer"
                    >
                      <MapPin className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                      <span className="font-medium">{place.name}</span>
                      <span className="text-xs text-slate-300 truncate">
                        {[place.admin1, place.country].filter(Boolean).join(', ')}
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Instant Answer Card */}
      <AnimatePresence>
        {response && (
          <motion.div
            initial={{ opacity: 0, y: -6, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -6 }}
            className="aether-glass-strong rounded-2xl px-4 py-3 flex items-start justify-between gap-3"
          >
            <div className="space-y-0.5 min-w-0">
              <span className="text-[11px] font-mono-tech uppercase tracking-wider text-sky-300 font-semibold">
                ✦ {response.category}
              </span>
              <p className="text-xs sm:text-sm text-white/95 leading-relaxed">{response.answer}</p>
            </div>
            <button
              type="button"
              onClick={() => setResponse(null)}
              className="p-1 text-slate-300 hover:text-white transition shrink-0 cursor-pointer"
              aria-label="Dismiss answer"
            >
              <X className="w-4 h-4" />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

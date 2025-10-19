import React, { useState, useRef, useEffect } from 'react';
import { ChevronDown, Check } from 'lucide-react';

interface Voice {
  id: string;
  name: string;
}

interface VoiceSelectorProps {
  selectedVoice: string;
  onVoiceChange: (voiceId: string) => void;
  voices: Voice[];
  isDisabled: boolean;
}

export const VoiceSelector: React.FC<VoiceSelectorProps> = ({ selectedVoice, onVoiceChange, voices, isDisabled }) => {
  const [isOpen, setIsOpen] = useState(false);
  const selectorRef = useRef<HTMLDivElement>(null);

  const selectedVoiceName = voices.find(v => v.id === selectedVoice)?.name || 'Voz Padrão';

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (selectorRef.current && !selectorRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleSelect = (voiceId: string) => {
    onVoiceChange(voiceId);
    setIsOpen(false);
  };

  return (
    <div ref={selectorRef} className="relative w-40 sm:w-auto">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        disabled={isDisabled}
        className="flex items-center justify-between w-full px-3 py-1 text-sm bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-sm focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 dark:focus:ring-offset-gray-800 disabled:opacity-50 disabled:cursor-not-allowed"
      >
        <span>{selectedVoiceName}</span>
        <ChevronDown size={16} className={`ml-2 transition-transform duration-200 ${isOpen ? 'rotate-180' : ''}`} />
      </button>

      {isOpen && (
        <div className="absolute z-10 w-full mt-1 bg-white dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md shadow-lg right-0">
          <ul className="py-1">
            {voices.map(voice => (
              <li key={voice.id}>
                <button
                  onClick={() => handleSelect(voice.id)}
                  className="flex items-center justify-between w-full px-3 py-2 text-sm text-left hover:bg-slate-100 dark:hover:bg-gray-600"
                >
                  <span>{voice.name}</span>
                  {selectedVoice === voice.id && <Check size={16} className="text-blue-500" />}
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
};

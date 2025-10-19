import React, { useState, useCallback } from 'react';
import { useAudioPlayback } from '../hooks/useAudioPlayback';
import { speakText } from '../services/geminiService';
import { ToggleSwitch } from './ToggleSwitch';
import { Volume2, VolumeX, Smile, Meh, Frown, Trash2, Repeat, Drama, Angry, CircleAlert } from 'lucide-react';

const GREETINGS = [
    'Bom dia, pai',
    'Bom dia, mãe',
    'Olá, como vai?',
    'Sim',
    'Não',
    'Mãe!',
    'Paz do Senhor, Pai',
    'Paz do Senhor, mamãe',
    'Paz do Senhor, amado',
    'Paz do Senhor, amada',
    'Glória a Deus',
    'Deus seja Louvado',
    'Amém',
];

const MOODS: { id: 'happy' | 'neutral' | 'sad' | 'nervous' | 'angry' | 'surprised'; label: string; icon: React.ReactNode }[] = [
    { id: 'happy', label: 'Feliz', icon: <Smile size={20} /> },
    { id: 'neutral', label: 'Neutra', icon: <Meh size={20} /> },
    { id: 'sad', label: 'Triste', icon: <Frown size={20} /> },
    { id: 'nervous', label: 'Nervosa', icon: <Drama size={20} /> },
    { id: 'angry', label: 'Raiva', icon: <Angry size={20} /> },
    { id: 'surprised', label: 'Surpresa', icon: <CircleAlert size={20} /> },
];

export const TTSView: React.FC = () => {
  const [text, setText] = useState<string>('');
  const [isSpeakModeActive, setIsSpeakModeActive] = useState<boolean>(true);
  const [isSilentMode, setIsSilentMode] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSpokenText, setLastSpokenText] = useState<string>('');
  const [selectedMood, setSelectedMood] = useState<'happy' | 'neutral' | 'sad' | 'nervous' | 'angry' | 'surprised'>('neutral');
  const { queueAudio, isPlaying } = useAudioPlayback();

  // FIX: The TTS model was failing because the instructions for mood were in English
  // while the text to be spoken was in Portuguese. Translating the instructions
  // to Portuguese aligns with the content and resolves the API error.
  const formatTextWithMood = (text: string, mood: typeof selectedMood): string => {
    switch (mood) {
        case 'happy':
            return `Fale com alegria: ${text}`;
        case 'sad':
            return `Fale com tristeza: ${text}`;
        case 'nervous':
            return `Fale com nervosismo: ${text}`;
        case 'angry':
            return `Fale com raiva, gritando: ${text}`;
        case 'surprised':
            return `Fale com surpresa: ${text}`;
        case 'neutral':
        default:
            return text;
    }
  };

  const speak = useCallback(async (textToSpeak: string) => {
    if (isSilentMode) {
      setError(null);
      return;
    }

    if (!textToSpeak.trim() || !isSpeakModeActive || isLoading || isPlaying) {
      if (!isSpeakModeActive && textToSpeak.trim()) {
        setError('O modo de falar está desativado.');
      }
      return;
    }

    setIsLoading(true);
    setError(null);

    try {
      const textWithMood = formatTextWithMood(textToSpeak, selectedMood);
      const audioB64 = await speakText(textWithMood);
      if (audioB64) {
          queueAudio(audioB64);
          setLastSpokenText(textToSpeak);
      }
    } catch (e) {
      console.error("Error generating or playing speech:", e);
      setError("Desculpe, não consegui gerar o áudio. Tente novamente.");
    } finally {
      setIsLoading(false);
    }
  }, [isSpeakModeActive, isSilentMode, isLoading, isPlaying, queueAudio, selectedMood]);

  const handleSpeak = () => speak(text);

  const handleRepeat = () => {
    if (lastSpokenText) {
        speak(lastSpokenText);
    }
  };
  
  const handleGreetingClick = (greeting: string) => {
    setText(greeting);
    speak(greeting);
  };


  return (
    <div className="max-w-4xl mx-auto flex flex-col gap-4 h-full">
      <div className="grid grid-cols-1 md:grid-cols-2 items-center justify-items-center gap-4 p-3 bg-white dark:bg-gray-800 rounded-lg shadow">
        <div className="flex items-center gap-3 w-full justify-between md:justify-center">
            <div className="flex items-center gap-2">
                <Volume2 className="text-blue-500" size={20}/>
                <span className="font-semibold text-sm">Modo Falar</span>
            </div>
            <ToggleSwitch id="tts-toggle" checked={isSpeakModeActive} onChange={setIsSpeakModeActive} />
        </div>
        <div className="flex items-center gap-3 w-full justify-between md:justify-center">
             <div className="flex items-center gap-2">
                <VolumeX className="text-orange-500" size={20}/>
                <span className="font-semibold text-sm">Modo Silencioso</span>
            </div>
            <ToggleSwitch id="silent-mode-toggle" checked={isSilentMode} onChange={setIsSilentMode}/>
        </div>
        <div className="md:col-span-2 flex flex-col sm:flex-row items-center gap-3 w-full">
            <span className="font-semibold text-sm shrink-0">Tom de Voz</span>
            <div className="flex items-center gap-2 p-1 flex-wrap justify-center">
                {MOODS.map(mood => (
                    <button
                        key={mood.id}
                        onClick={() => setSelectedMood(mood.id)}
                        className={`flex items-center gap-1.5 px-3 py-1 rounded-full transition-colors text-sm font-medium ${selectedMood === mood.id ? 'bg-blue-500 text-white shadow' : 'bg-slate-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 hover:bg-slate-300 dark:hover:bg-gray-600'}`}
                        aria-label={mood.label}
                    >
                        {mood.icon}
                        <span>{mood.label}</span>
                    </button>
                ))}
            </div>
        </div>
      </div>
      
      <div className="p-3 bg-white dark:bg-gray-800 rounded-lg shadow">
        <h3 className="text-sm font-semibold mb-2 text-slate-600 dark:text-slate-400">Saudações Rápidas</h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {GREETINGS.map((greeting) => (
                <button
                    key={greeting}
                    onClick={() => handleGreetingClick(greeting)}
                    className="p-2 text-center bg-slate-100 dark:bg-gray-700 rounded-lg shadow-sm hover:bg-slate-200 dark:hover:bg-gray-600 transition-colors text-sm font-medium"
                >
                    {greeting}
                </button>
            ))}
        </div>
      </div>

      {error && <div className="text-red-500 text-center p-2 bg-red-100 dark:bg-red-900/50 rounded-md">{error}</div>}

      <div className="relative flex-grow">
        <textarea
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Escreva o que você quer dizer..."
          className="w-full h-full p-4 text-lg border-2 border-slate-300 dark:border-gray-600 rounded-lg resize-none focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700"
          rows={10}
        />
      </div>

      <div className="flex flex-col sm:flex-row gap-2">
         <button
            onClick={() => setText('')}
            disabled={!text}
            className="w-full sm:w-auto flex justify-center items-center gap-2 bg-slate-200 dark:bg-gray-700 text-slate-700 dark:text-slate-200 font-bold py-3 px-4 rounded-lg transition-colors hover:bg-slate-300 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
            <Trash2 size={20} />
            <span>Limpar</span>
        </button>
        <button
            onClick={handleRepeat}
            disabled={!lastSpokenText || isLoading || isPlaying}
            className="w-full sm:w-auto flex justify-center items-center gap-2 bg-slate-200 dark:bg-gray-700 text-slate-700 dark:text-slate-200 font-bold py-3 px-4 rounded-lg transition-colors hover:bg-slate-300 dark:hover:bg-gray-600 disabled:opacity-50 disabled:cursor-not-allowed"
        >
            <Repeat size={20} />
            <span>Repetir</span>
        </button>
        <button
          onClick={handleSpeak}
          disabled={!isSpeakModeActive || isLoading || isPlaying || !text.trim()}
          className="w-full sm:flex-grow flex justify-center items-center gap-2 text-white font-bold py-3 px-4 rounded-lg transition-all duration-300 ease-in-out text-xl disabled:opacity-50 disabled:cursor-not-allowed bg-gradient-to-r from-blue-500 to-teal-400 hover:from-blue-600 hover:to-teal-500 disabled:from-slate-400 disabled:to-slate-500"
        >
          {isLoading || isPlaying ? (
            <>
              <div className="animate-spin rounded-full h-6 w-6 border-b-2 border-white"></div>
              Processando...
            </>
          ) : (
            <>
              <Volume2 size={28} />
              Falar
            </>
          )}
        </button>
      </div>
    </div>
  );
};
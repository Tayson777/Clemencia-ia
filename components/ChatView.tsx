import React, { useState, useEffect, useRef, useCallback } from 'react';
import type { ChatMessage } from '../types';
import { useAudioPlayback } from '../hooks/useAudioPlayback';
import { getChatResponseStream, speakText } from '../services/geminiService';
import { ToggleSwitch } from './ToggleSwitch';
import { Send, Mic, Smile } from 'lucide-react';
import { VoiceSelector } from './VoiceSelector';

const INITIAL_GREETING = "Olá Clemência! Eu sou a sua amiga digital, Clemência AI. Como você está?";
const CHAT_HISTORY_KEY = 'clemencia_ai_chat_history';
const VOICE_KEY = 'clemencia_ai_voice';

const VOICES = [
  { id: 'Kore', name: 'Voz Feminina 1' },
  { id: 'Zephyr', name: 'Voz Feminina 2' },
  { id: 'Puck', name: 'Voz Masculina 1' },
  { id: 'Charon', name: 'Voz Masculina 2' },
  { id: 'Fenrir', name: 'Voz Masculina 3' },
];

const EMOJIS = ['😀', '😂', '😍', '🤔', '😢', '🙏', '👍', '❤️', '🎉', '👋', '😊', '🥳'];


export const ChatView: React.FC = () => {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [userInput, setUserInput] = useState('');
  const [isVoiceActive, setIsVoiceActive] = useState(true);
  const [isLoading, setIsLoading] = useState(false);
  const [selectedVoice, setSelectedVoice] = useState<string>(() => localStorage.getItem(VOICE_KEY) || 'Kore');
  const [showEmojiPicker, setShowEmojiPicker] = useState(false);

  const { queueAudio, isPlaying } = useAudioPlayback();
  const bottomOfChatRef = useRef<HTMLDivElement>(null);
  const emojiPickerRef = useRef<HTMLDivElement>(null);
  const emojiButtonRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    bottomOfChatRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isLoading]);

  useEffect(() => {
    if (messages.length > 0) {
      try {
        localStorage.setItem(CHAT_HISTORY_KEY, JSON.stringify(messages));
      } catch (error) {
        console.error("Failed to save chat history:", error);
      }
    }
  }, [messages]);
  
  useEffect(() => {
    localStorage.setItem(VOICE_KEY, selectedVoice);
  }, [selectedVoice]);

  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (
        emojiPickerRef.current && !emojiPickerRef.current.contains(event.target as Node) &&
        emojiButtonRef.current && !emojiButtonRef.current.contains(event.target as Node)
      ) {
        setShowEmojiPicker(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const speakAndAddMessage = useCallback(async (text: string) => {
    if (isVoiceActive) {
      // O bloco try-catch foi removido pois `speakText` agora trata os erros internamente
      // e retorna uma string vazia em caso de falha, não lançando mais exceções.
      const audioB64 = await speakText(text, selectedVoice);
      if (audioB64) {
        queueAudio(audioB64);
      }
    }
  }, [isVoiceActive, queueAudio, selectedVoice]);
  
  useEffect(() => {
    const initializeChat = () => {
      try {
        const savedHistory = localStorage.getItem(CHAT_HISTORY_KEY);
        const parsedHistory = savedHistory ? JSON.parse(savedHistory) : [];
        if (Array.isArray(parsedHistory) && parsedHistory.length > 0) {
          setMessages(parsedHistory);
        } else {
            const initialMessage = { role: 'model' as const, text: INITIAL_GREETING };
            setMessages([initialMessage]);
            speakAndAddMessage(INITIAL_GREETING);
        }
      } catch (error) {
        console.error("Failed to load or parse chat history:", error);
        const initialMessage = { role: 'model' as const, text: INITIAL_GREETING };
        setMessages([initialMessage]);
        speakAndAddMessage(INITIAL_GREETING);
      }
    };
    initializeChat();
  }, [speakAndAddMessage]);

  const handleSendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!userInput.trim() || isLoading) return;

    const userMessage: ChatMessage = { role: 'user', text: userInput };
    const historyForAPI = [...messages]; // History before adding the new user message.
    const currentInput = userInput;

    setMessages(prev => [...prev, userMessage]);
    setUserInput('');
    setIsLoading(true);

    try {
      setMessages(prev => [...prev, { role: 'model', text: '' }]);
      
      const stream = getChatResponseStream(currentInput, historyForAPI);
      let sentenceBuffer = '';
      let processedTextForMessage = '';

      for await (const chunk of stream) {
        sentenceBuffer += chunk;
        
        const MIN_CHUNK_LENGTH = 15;
        let lastSplit = 0;

        for (let i = 0; i < sentenceBuffer.length; i++) {
          const isSentenceEnd = '.?!'.includes(sentenceBuffer[i]);
          const isClauseEnd = ','.includes(sentenceBuffer[i]);
          const chunkSoFar = sentenceBuffer.substring(lastSplit, i + 1);

          if (isSentenceEnd || (isClauseEnd && chunkSoFar.length >= MIN_CHUNK_LENGTH)) {
            const sentenceToProcess = chunkSoFar.trim();
            if (sentenceToProcess) {
                // First, trigger the speech synthesis for the sentence.
                speakAndAddMessage(sentenceToProcess);
                
                // Then, append the sentence to our text accumulator.
                processedTextForMessage += sentenceToProcess + ' ';
                
                // Finally, update the UI to show the new sentence.
                setMessages(prev => {
                    const newMessages = [...prev];
                    newMessages[newMessages.length - 1].text = processedTextForMessage.trim();
                    return newMessages;
                });
            }
            lastSplit = i + 1;
          }
        }
        
        sentenceBuffer = sentenceBuffer.substring(lastSplit);
      }
      
      // After the stream is finished, speak and display any remaining text in the buffer.
      if (sentenceBuffer.trim()) {
        const remainingText = sentenceBuffer.trim();
        speakAndAddMessage(remainingText);
        processedTextForMessage += remainingText;
        setMessages(prev => {
            const newMessages = [...prev];
            newMessages[newMessages.length - 1].text = processedTextForMessage.trim();
            return newMessages;
        });
      }

    } catch (error) {
      console.error("Error getting chat response:", error);
      // Replace the optimistic empty message with an error message for better UX.
      setMessages(prev => {
        const newMessages = [...prev];
        const lastMessageIndex = newMessages.length - 1;
        const lastMessage = newMessages[lastMessageIndex];
        
        if (lastMessage && lastMessage.role === 'model' && lastMessage.text === '') {
            newMessages[lastMessageIndex] = { ...lastMessage, text: 'Desculpe, ocorreu um erro. Por favor, tente novamente.' };
        } else {
            // Fallback in case the state is unexpected
            newMessages.push({ role: 'model', text: 'Desculpe, ocorreu um erro. Por favor, tente novamente.' });
        }
        return newMessages;
      });
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="max-w-4xl mx-auto flex flex-col h-full bg-white dark:bg-gray-800 rounded-lg shadow-lg overflow-hidden">
      <div className="flex flex-col sm:flex-row justify-between items-center p-3 border-b border-slate-200 dark:border-gray-700 gap-3">
        <h2 className="text-lg font-semibold">Conversa com Amiga</h2>
        <div className="flex items-center gap-4 w-full sm:w-auto justify-between">
          <div className="flex items-center gap-2">
            <VoiceSelector
              voices={VOICES}
              selectedVoice={selectedVoice}
              onVoiceChange={setSelectedVoice}
              isDisabled={!isVoiceActive}
            />
          </div>
          <div className="flex items-center gap-2">
            <Mic size={20} className={isVoiceActive ? 'text-blue-500' : 'text-gray-400'} />
            <ToggleSwitch
              id="chat-voice-toggle"
              checked={isVoiceActive}
              onChange={() => setIsVoiceActive(!isVoiceActive)}
            />
          </div>
        </div>
      </div>

      <div className="flex-grow p-4 overflow-y-auto space-y-4">
        {messages.map((msg, index) => (
          <div key={index} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`max-w-xs md:max-w-md lg:max-w-lg px-4 py-2 rounded-2xl ${msg.role === 'user' ? 'bg-blue-500 text-white rounded-br-none' : 'bg-slate-200 dark:bg-gray-700 text-slate-800 dark:text-slate-200 rounded-bl-none'}`}>
              <p className="whitespace-pre-wrap">{msg.text}</p>
            </div>
          </div>
        ))}
        {isLoading && (
          <div className="flex justify-start">
            <div className="max-w-xs md:max-w-md lg:max-w-lg px-4 py-3 rounded-2xl bg-slate-200 dark:bg-gray-700 rounded-bl-none">
              <div className="flex items-center space-x-2 text-sm text-slate-500 dark:text-slate-400">
                <span>Amiga Digital está a digitar</span>
                <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-pulse [animation-delay:-0.3s]"></div>
                <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-pulse [animation-delay:-0.15s]"></div>
                <div className="w-1.5 h-1.5 bg-slate-500 rounded-full animate-pulse"></div>
              </div>
            </div>
          </div>
        )}
        <div ref={bottomOfChatRef} />
      </div>

      <div className="p-3 border-t border-slate-200 dark:border-gray-700 bg-slate-50 dark:bg-gray-800/50">
        <form onSubmit={handleSendMessage} className="flex items-center gap-2">
          <div className="relative flex-grow">
             {showEmojiPicker && (
              <div ref={emojiPickerRef} className="absolute bottom-full mb-2 w-full max-w-xs sm:w-64 bg-white dark:bg-gray-700 border border-gray-200 dark:border-gray-600 rounded-lg shadow-lg p-2 z-10">
                <div className="grid grid-cols-6 gap-1">
                  {EMOJIS.map(emoji => (
                    <button
                      key={emoji}
                      type="button"
                      onClick={() => {
                        setUserInput(prev => prev + emoji);
                        setShowEmojiPicker(false);
                      }}
                      className="text-2xl rounded-md hover:bg-slate-100 dark:hover:bg-gray-600 p-1 transition-colors"
                      aria-label={emoji}
                    >
                      {emoji}
                    </button>
                  ))}
                </div>
              </div>
            )}
            <input
              type="text"
              value={userInput}
              onChange={(e) => setUserInput(e.target.value)}
              placeholder="Digite sua mensagem..."
              className="flex-grow w-full pl-12 pr-4 py-2 text-base border-2 border-slate-300 dark:border-gray-600 rounded-full focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white dark:bg-gray-700"
              disabled={isLoading}
            />
            <button
                ref={emojiButtonRef}
                type="button"
                onClick={() => setShowEmojiPicker(prev => !prev)}
                className="absolute left-0 top-1/2 -translate-y-1/2 ml-3 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 transition-colors"
                aria-label="Adicionar emoji"
            >
                <Smile size={22} />
            </button>
          </div>
          <button
            type="submit"
            disabled={!userInput.trim() || isLoading || isPlaying}
            className="bg-blue-500 text-white rounded-full p-3 hover:bg-blue-600 disabled:bg-slate-400 disabled:cursor-not-allowed transition-colors"
            aria-label="Enviar mensagem"
          >
            <Send size={20} />
          </button>
        </form>
      </div>
    </div>
  );
};
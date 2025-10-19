
import React, { useState } from 'react';
import { TTSView } from './components/TTSView';
import { ChatView } from './components/ChatView';
import { Header } from './components/Header';
import { MessageSquareText, Volume2 } from 'lucide-react';

type View = 'tts' | 'chat';

const App: React.FC = () => {
  const [view, setView] = useState<View>('tts');

  const renderView = () => {
    switch (view) {
      case 'tts':
        return <TTSView />;
      case 'chat':
        return <ChatView />;
      default:
        return <TTSView />;
    }
  };

  return (
    <div className="flex flex-col h-screen font-sans bg-slate-100 dark:bg-gray-900 text-slate-800 dark:text-slate-200">
      <Header />
      <main className="flex-grow p-4 md:p-6 overflow-y-auto">
        {renderView()}
      </main>
      <nav className="border-t border-slate-200 dark:border-gray-700 bg-white dark:bg-gray-800 p-2 shadow-lg">
        <div className="max-w-4xl mx-auto flex justify-around items-center">
          <NavButton
            label="Falar"
            icon={<Volume2 size={24} />}
            isActive={view === 'tts'}
            onClick={() => setView('tts')}
          />
          <NavButton
            label="Amiga Digital"
            icon={<MessageSquareText size={24} />}
            isActive={view === 'chat'}
            onClick={() => setView('chat')}
          />
        </div>
      </nav>
    </div>
  );
};

interface NavButtonProps {
  label: string;
  icon: React.ReactNode;
  isActive: boolean;
  onClick: () => void;
}

const NavButton: React.FC<NavButtonProps> = ({ label, icon, isActive, onClick }) => {
  const baseClasses = "flex flex-col items-center justify-center w-full px-4 py-2 rounded-lg transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-blue-500 dark:focus-visible:ring-offset-gray-800";
  const activeClasses = "bg-blue-100 dark:bg-blue-900/50 text-blue-600 dark:text-blue-300";
  const inactiveClasses = "text-gray-500 dark:text-gray-400 hover:bg-slate-100 dark:hover:bg-gray-700";

  return (
    <button
      onClick={onClick}
      className={`${baseClasses} ${isActive ? activeClasses : inactiveClasses}`}
    >
      {icon}
      <span className="text-sm mt-1 font-medium">{label}</span>
    </button>
  );
};


export default App;

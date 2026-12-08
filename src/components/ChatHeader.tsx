import { AudioLines, Menu, MessageSquarePlus, Volume2, VolumeX } from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations.ts';
import type { Language } from '../types/chat.ts';
import { SeraLogo } from './SeraLogo.tsx';

interface ChatHeaderProps {
  title: string;
  hasMessages: boolean;
  language: Language;
  autoSpeak: boolean;
  isVoiceMode: boolean;
  t: TranslationBundle;
  onOpenMobileSidebar: () => void;
  onNewChat: () => void;
  onChangeLanguage: (lang: Language) => void;
  onToggleAutoSpeak: () => void;
  onToggleVoiceMode: () => void;
}

export function ChatHeader({
  title,
  hasMessages,
  language,
  autoSpeak,
  isVoiceMode,
  t,
  onOpenMobileSidebar,
  onNewChat,
  onChangeLanguage,
  onToggleAutoSpeak,
  onToggleVoiceMode,
}: ChatHeaderProps) {
  return (
    <header className="h-14 shrink-0 border-b border-slate-200 bg-white px-3 sm:px-6 flex items-center justify-between gap-2 sm:gap-4">
      <div className="flex items-center gap-2.5 min-w-0">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label={t.openSidebar}
          className="lg:hidden p-2 -ml-1 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors min-w-[40px] min-h-[40px] flex items-center justify-center shrink-0"
        >
          <Menu className="w-5 h-5" />
        </button>

        <div className="flex items-center lg:hidden shrink-0">
          <SeraLogo className="w-6 h-6" />
        </div>

        <h1 className="text-sm sm:text-[15px] font-semibold text-slate-900 truncate">
          {hasMessages ? title : t.brandName}
        </h1>
      </div>

      <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
        {/* Auto-voice response toggle */}
        <button
          type="button"
          onClick={onToggleAutoSpeak}
          aria-pressed={autoSpeak}
          title={t.autoVoiceLabel}
          className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
            autoSpeak
              ? 'border-teal-700/40 bg-teal-50 text-teal-900'
              : 'border-slate-200 bg-white text-slate-600 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          {autoSpeak ? (
            <Volume2 className="w-3.5 h-3.5 text-teal-700 shrink-0" />
          ) : (
            <VolumeX className="w-3.5 h-3.5 shrink-0" />
          )}
          <span className="hidden md:inline">{t.autoVoiceLabel}</span>
        </button>

        {/* Voice Conversation Mode toggle */}
        <button
          type="button"
          onClick={onToggleVoiceMode}
          aria-pressed={isVoiceMode}
          title={isVoiceMode ? t.voiceModeExitLabel : t.voiceModeLabel}
          className={`inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border text-xs font-medium transition-colors whitespace-nowrap shrink-0 min-h-[36px] ${
            isVoiceMode
              ? 'border-teal-700 bg-teal-700 text-white'
              : 'border-slate-200 bg-white text-slate-700 hover:text-slate-900 hover:bg-slate-50'
          }`}
        >
          <AudioLines className="w-3.5 h-3.5 shrink-0" />
          <span className="hidden sm:inline">{t.voiceModeLabel}</span>
        </button>

        {/* Quick language toggle */}
        <div
          role="group"
          aria-label={t.languageLabel}
          className="flex items-center gap-0.5 p-0.5 rounded-lg bg-slate-100 border border-slate-200 shrink-0"
        >
          <button
            type="button"
            onClick={() => onChangeLanguage('en')}
            className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              language === 'en'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            EN
          </button>
          <button
            type="button"
            onClick={() => onChangeLanguage('am')}
            className={`px-2 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
              language === 'am'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            አማ
          </button>
        </div>

        <button
          type="button"
          onClick={onNewChat}
          aria-label={t.newChat}
          title={t.newChat}
          className="lg:hidden p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100 transition-colors min-w-[36px] min-h-[36px] flex items-center justify-center shrink-0"
        >
          <MessageSquarePlus className="w-4 h-4" />
        </button>
      </div>
    </header>
  );
}

import { ArrowUpRight } from 'lucide-react';
import type { SuggestedPromptItem, TranslationBundle } from '../i18n/translations.ts';
import { SeraLogo } from './SeraLogo.tsx';

interface WelcomeScreenProps {
  t: TranslationBundle;
  onSelectPrompt: (item: SuggestedPromptItem) => void;
}

export function WelcomeScreen({ t, onSelectPrompt }: WelcomeScreenProps) {
  return (
    <div className="flex-1 overflow-y-auto px-4 sm:px-6 py-8 sm:py-12 flex flex-col justify-center">
      <div className="w-full max-w-3xl mx-auto">
        {/* Brand Anchor */}
        <div className="flex items-center gap-3.5 mb-6">
          <SeraLogo className="w-11 h-11 shrink-0" />
          <div>
            <h2 className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-slate-900">
              {t.brandName}
            </h2>
            <p className="text-sm text-slate-500">{t.tagline}</p>
          </div>
        </div>

        {/* Bilingual Welcome Statement */}
        <div className="rounded-xl border border-slate-200 bg-white p-5 sm:p-6 mb-8">
          <div className="space-y-2.5 text-[15px] sm:text-base leading-relaxed text-slate-800">
            <p className="font-medium text-slate-900">{t.welcomeGreetingLines[0]}</p>
            <p className="text-slate-600">{t.welcomeGreetingLines[1]}</p>
            <p className="font-semibold text-teal-800 pt-1">{t.welcomeGreetingLines[2]}</p>
          </div>
        </div>

        {/* Suggested Prompts */}
        <div>
          <h3 className="text-xs font-semibold text-slate-500 mb-3 px-0.5">
            {t.suggestedPromptsHeading}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {t.suggestedPrompts.map((item, idx) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectPrompt(item)}
                className={`group text-left rounded-xl border border-slate-200 bg-white hover:border-teal-700/60 hover:bg-teal-50/30 p-4 transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 ${
                  idx === t.suggestedPrompts.length - 1 ? 'sm:col-span-2' : ''
                }`}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-teal-800 mb-1">
                      {item.category}
                    </div>
                    <div className="text-sm font-medium text-slate-900 leading-snug">
                      {item.label}
                    </div>
                  </div>
                  <ArrowUpRight className="w-4 h-4 text-slate-400 group-hover:text-teal-700 shrink-0 mt-0.5 transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5" />
                </div>
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

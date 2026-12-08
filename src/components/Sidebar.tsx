import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  MessageSquarePlus,
  Pencil,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import type { TranslationBundle } from '../i18n/translations.ts';
import type { Conversation, Language } from '../types/chat.ts';
import { SeraLogo } from './SeraLogo.tsx';

interface SidebarProps {
  conversations: Conversation[];
  activeConversationId: string | null;
  language: Language;
  t: TranslationBundle;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
  onNewChat: () => void;
  onSelectConversation: (id: string) => void;
  onRenameConversation: (id: string, newTitle: string) => void;
  onDeleteConversation: (id: string) => void;
  onChangeLanguage: (lang: Language) => void;
}

function getDateBucket(timestamp: number): 'today' | 'yesterday' | 'previous' {
  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
  if (timestamp >= startOfToday) return 'today';
  if (timestamp >= startOfYesterday) return 'yesterday';
  return 'previous';
}

export function Sidebar({
  conversations,
  activeConversationId,
  language,
  t,
  isMobileOpen,
  onCloseMobile,
  onNewChat,
  onSelectConversation,
  onRenameConversation,
  onDeleteConversation,
  onChangeLanguage,
}: SidebarProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const renameInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (editingId && renameInputRef.current) {
      renameInputRef.current.focus();
      renameInputRef.current.select();
    }
  }, [editingId]);

  useEffect(() => {
    if (!isMobileOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onCloseMobile();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMobileOpen, onCloseMobile]);

  const filteredConversations = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const sorted = [...conversations].sort((a, b) => b.updatedAt - a.updatedAt);
    if (!q) return sorted;
    return sorted.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        c.messages.some((m) => m.content.toLowerCase().includes(q))
    );
  }, [conversations, searchQuery]);

  const grouped = useMemo(() => {
    const groups: Record<'today' | 'yesterday' | 'previous', Conversation[]> = {
      today: [],
      yesterday: [],
      previous: [],
    };
    for (const conv of filteredConversations) {
      groups[getDateBucket(conv.updatedAt)].push(conv);
    }
    return groups;
  }, [filteredConversations]);

  const startEditing = (conv: Conversation) => {
    setConfirmDeleteId(null);
    setEditingId(conv.id);
    setDraftTitle(conv.title);
  };

  const commitRename = (id: string) => {
    const trimmed = draftTitle.trim();
    if (trimmed) {
      onRenameConversation(id, trimmed);
    }
    setEditingId(null);
  };

  const renderGroup = (
    key: 'today' | 'yesterday' | 'previous',
    label: string,
    items: Conversation[]
  ) => {
    if (items.length === 0) return null;
    return (
      <div key={key} className="mb-4">
        <div className="px-2.5 pb-1.5 text-xs font-medium text-slate-500">
          {label}
        </div>
        <ul className="space-y-1">
          {items.map((conv) => {
            const isActive = conv.id === activeConversationId;
            const isEditing = editingId === conv.id;
            const isConfirmingDelete = confirmDeleteId === conv.id;

            return (
              <li key={conv.id}>
                <div
                  className={`group relative flex items-center gap-1.5 rounded-lg px-2.5 py-2 text-sm transition-colors ${
                    isActive
                      ? 'bg-white text-slate-900 border border-slate-200 shadow-xs'
                      : 'text-slate-700 hover:bg-slate-200/60 border border-transparent'
                  }`}
                >
                  {isEditing ? (
                    <div className="flex items-center gap-1 w-full">
                      <input
                        ref={renameInputRef}
                        type="text"
                        value={draftTitle}
                        onChange={(e) => setDraftTitle(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') {
                            e.preventDefault();
                            commitRename(conv.id);
                          } else if (e.key === 'Escape') {
                            setEditingId(null);
                          }
                        }}
                        aria-label={t.rename}
                        className="w-full min-w-0 rounded border border-teal-700 bg-white px-2 py-1 text-sm text-slate-900 focus:outline-none"
                      />
                      <button
                        type="button"
                        onClick={() => commitRename(conv.id)}
                        aria-label={t.save}
                        className="p-1.5 rounded text-teal-700 hover:bg-teal-50 shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setEditingId(null)}
                        aria-label={t.cancel}
                        className="p-1.5 rounded text-slate-500 hover:bg-slate-200 shrink-0"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ) : isConfirmingDelete ? (
                    <div className="flex items-center justify-between gap-2 w-full py-0.5">
                      <span className="text-xs font-medium text-red-700 truncate">
                        {conv.title}
                      </span>
                      <div className="flex items-center gap-1 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteConversation(conv.id);
                            setConfirmDeleteId(null);
                          }}
                          className="px-2 py-1 text-xs font-medium rounded bg-red-600 text-white hover:bg-red-700 whitespace-nowrap"
                        >
                          {t.confirmDelete}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="px-2 py-1 text-xs font-medium rounded bg-slate-200 text-slate-700 hover:bg-slate-300 whitespace-nowrap"
                        >
                          {t.cancel}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <button
                        type="button"
                        onClick={() => {
                          onSelectConversation(conv.id);
                          onCloseMobile();
                        }}
                        className="flex-1 min-w-0 text-left truncate py-0.5 font-medium focus:outline-none"
                        title={conv.title}
                      >
                        {conv.title}
                      </button>
                      <div
                        className={`flex items-center gap-0.5 shrink-0 transition-opacity ${
                          isActive
                            ? 'opacity-100'
                            : 'opacity-100 sm:opacity-0 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100'
                        }`}
                      >
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            startEditing(conv);
                          }}
                          aria-label={`${t.rename}: ${conv.title}`}
                          title={t.rename}
                          className="p-1.5 rounded text-slate-500 hover:text-slate-900 hover:bg-slate-200/70 transition-colors"
                        >
                          <Pencil className="w-3.5 h-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setEditingId(null);
                            setConfirmDeleteId(conv.id);
                          }}
                          aria-label={`${t.delete}: ${conv.title}`}
                          title={t.delete}
                          className="p-1.5 rounded text-slate-500 hover:text-red-700 hover:bg-red-50 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      </div>
    );
  };

  const sidebarContent = (
    <aside
      aria-label="Conversation history"
      className="flex flex-col h-full w-[276px] bg-slate-100 border-r border-slate-200 select-none"
    >
      {/* Brand Header */}
      <div className="flex items-center justify-between gap-3 px-4 pt-4 pb-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="flex items-center gap-2.5 text-left focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 rounded-lg"
        >
          <SeraLogo className="w-8 h-8 shrink-0" />
          <div className="min-w-0">
            <div className="font-display text-base font-bold tracking-tight text-slate-900 leading-tight">
              {t.brandName}
            </div>
            <div className="text-[11px] text-slate-500 truncate leading-tight">
              {t.tagline}
            </div>
          </div>
        </button>

        <button
          type="button"
          onClick={onCloseMobile}
          aria-label={t.closeSidebar}
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:text-slate-900 hover:bg-slate-200/70"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Primary Action: New Chat */}
      <div className="px-3 pb-3">
        <button
          type="button"
          onClick={() => {
            onNewChat();
            onCloseMobile();
          }}
          className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-teal-700 hover:bg-teal-800 active:bg-teal-900 text-white text-sm font-medium transition-colors whitespace-nowrap focus:outline-none focus-visible:ring-2 focus-visible:ring-teal-700 focus-visible:ring-offset-2"
        >
          <MessageSquarePlus className="w-4 h-4 shrink-0" />
          <span>{t.newChat}</span>
        </button>
      </div>

      {/* Conversation Search */}
      <div className="px-3 pb-3">
        <div className="relative flex items-center">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 pointer-events-none" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={t.searchChatsPlaceholder}
            aria-label={t.searchChatsPlaceholder}
            className="w-full rounded-lg border border-slate-200 bg-white pl-8 pr-8 py-1.5 text-xs text-slate-800 placeholder:text-slate-400 focus:border-teal-700 focus:outline-none"
          />
          {searchQuery && (
            <button
              type="button"
              onClick={() => setSearchQuery('')}
              aria-label={t.cancel}
              className="absolute right-2 p-1 text-slate-400 hover:text-slate-700"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Conversation List */}
      <div className="flex-1 overflow-y-auto px-3 py-1">
        {conversations.length === 0 ? (
          <p className="px-2 py-6 text-xs leading-relaxed text-slate-500">
            {t.noConversationsYet}
          </p>
        ) : filteredConversations.length === 0 ? (
          <p className="px-2 py-6 text-xs leading-relaxed text-slate-500">
            {t.noSearchResults}
          </p>
        ) : (
          <>
            {renderGroup('today', t.today, grouped.today)}
            {renderGroup('yesterday', t.yesterday, grouped.yesterday)}
            {renderGroup('previous', t.previous, grouped.previous)}
          </>
        )}
      </div>

      {/* Language Selector Footer */}
      <div className="p-3 border-t border-slate-200 bg-slate-100">
        <div className="text-[11px] font-medium text-slate-500 mb-1.5 px-1">
          {t.languageLabel}
        </div>
        <div
          role="group"
          aria-label={t.languageLabel}
          className="grid grid-cols-2 gap-1 p-1 rounded-lg bg-slate-200/80"
        >
          <button
            type="button"
            onClick={() => onChangeLanguage('en')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              language === 'en'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.englishLabel}
          </button>
          <button
            type="button"
            onClick={() => onChangeLanguage('am')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
              language === 'am'
                ? 'bg-white text-slate-900 shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            {t.amharicLabel}
          </button>
        </div>
      </div>
    </aside>
  );

  return (
    <>
      {/* Desktop persistent sidebar */}
      <div className="hidden lg:block h-full shrink-0">{sidebarContent}</div>

      {/* Mobile slide-over drawer */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <div className="relative z-50 h-full shadow-xl">{sidebarContent}</div>
        </div>
      )}
    </>
  );
}

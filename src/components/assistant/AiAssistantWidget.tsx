'use client';

import React, { useState, useMemo, useRef, useEffect } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useApp } from '@/context/AppContext';
import {
  computeInstanceReminders,
  answerAssistantQuestion,
  InstanceReminder,
  AssistantReply,
} from '@/lib/aiAssistantEngine';
import {
  Sparkles,
  X,
  BellRing,
  MessageSquare,
  Send,
  AlertTriangle,
  Clock,
  ExternalLink,
  Megaphone,
  CheckCircle2,
  Bot,
} from 'lucide-react';

interface AiChatEntry {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  highlights?: InstanceReminder[];
  actions?: { label: string; href: string }[];
  time: string;
}

const QUICK_PROMPTS = [
  'Mes instances urgentes',
  'Activités en retard DLVS',
  'Synthèse par service',
  'Alertes sanitaires actives',
  'Courriers en attente',
];

export const AiAssistantWidget: React.FC = () => {
  const pathname = usePathname();
  const {
    currentUser,
    allUsers,
    activities,
    incomingMails,
    outgoingMails,
    folders,
    signals,
    alerts,
    unreadChatCount,
    sendChatMessage,
    showToast,
  } = useApp();

  const [isOpen, setIsOpen] = useState(false);
  const [activeTab, setActiveTab] = useState<'reminders' | 'chat'>('reminders');
  const [reminderScope, setReminderScope] = useState<'mine' | 'all'>(
    currentUser.role === 'admin' || currentUser.role === 'chef_service' ? 'all' : 'mine'
  );
  const [question, setQuestion] = useState('');
  const [chatHistory, setChatHistory] = useState<AiChatEntry[]>([]);
  const chatEndRef = useRef<HTMLDivElement>(null);

  const ctxData = useMemo(
    () => ({
      currentUser,
      allUsers,
      activities,
      allTasks: activities.flatMap(a => a.tasks || []),
      incomingMails,
      outgoingMails,
      folders,
      signals,
      alerts,
    }),
    [currentUser, allUsers, activities, incomingMails, outgoingMails, folders, signals, alerts]
  );

  const reminders = useMemo(
    () => computeInstanceReminders(ctxData, reminderScope),
    [ctxData, reminderScope]
  );

  const myUrgentCount = useMemo(() => {
    const mine = computeInstanceReminders(ctxData, 'mine');
    return mine.filter(r => r.severity === 'critique' || r.severity === 'urgent').length;
  }, [ctxData]);

  const totalBadgeCount = useMemo(() => {
    const scopeList = computeInstanceReminders(
      ctxData,
      currentUser.role === 'admin' || currentUser.role === 'chef_service' ? 'all' : 'mine'
    );
    return scopeList.filter(r => r.severity === 'critique' || r.severity === 'urgent').length;
  }, [ctxData, currentUser.role]);

  useEffect(() => {
    if (isOpen && activeTab === 'chat') {
      chatEndRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [chatHistory.length, isOpen, activeTab]);

  const askQuestion = (qText: string) => {
    const trimmed = qText.trim();
    if (!trimmed) return;
    const nowTime = new Date().toTimeString().substring(0, 5);
    const reply: AssistantReply = answerAssistantQuestion(trimmed, ctxData);
    setChatHistory(prev => [
      ...prev,
      { id: `u-${Date.now()}`, role: 'user', text: trimmed, time: nowTime },
      {
        id: `a-${Date.now() + 1}`,
        role: 'assistant',
        text: reply.text,
        highlights: reply.highlights,
        actions: reply.actions,
        time: nowTime,
      },
    ]);
    setQuestion('');
    setActiveTab('chat');
  };

  const handleSendReminderToChat = (r: InstanceReminder, toAll: boolean) => {
    const delayTxt =
      r.daysDiff !== undefined
        ? r.daysDiff < 0
          ? ` (en retard de ${Math.abs(r.daysDiff)} jour(s), échéance : ${r.dueDate})`
          : ` (échéance dans ${r.daysDiff} jour(s) : ${r.dueDate})`
        : '';
    const msg = `🔔 Rappel d'instance [${r.category} ${r.code}] : ${r.title}${delayTxt}. Responsable : ${r.ownerName}. Merci de faire le point sur ACTIVIA.`;
    const targetId = toAll ? 'ALL' : r.ownerId || 'ALL';
    sendChatMessage(targetId, msg, r.link);
    showToast(
      toAll
        ? 'Rappel diffusé à tous les agents dans la Messagerie !'
        : `Rappel envoyé en message direct à ${r.ownerName} !`,
      'success'
    );
  };

  const formatDelay = (r: InstanceReminder) => {
    if (r.daysDiff === undefined) return r.dueDate || 'En cours';
    if (r.daysDiff < 0) return `En retard de ${Math.abs(r.daysDiff)}j`;
    if (r.daysDiff === 0) return "Échéance aujourd'hui";
    return `Dans ${r.daysDiff}j (${r.dueDate})`;
  };

  return (
    <>
      {/* Boutons flottants circulaires compacts : Messagerie + Assistant IA */}
      {!isOpen && (
        <div className="fixed bottom-4 right-4 z-40 flex items-center gap-2.5">
          {!pathname?.startsWith('/messages') && (
            <Link
              href="/messages"
              className="relative w-11 h-11 rounded-full bg-emerald-600 hover:bg-emerald-700 text-white shadow-lg hover:shadow-xl hover:scale-105 transition-all flex items-center justify-center border border-white/25"
              title="Messagerie instantanée DLVS"
              aria-label="Messagerie instantanée"
            >
              <MessageSquare className="w-5 h-5" />
              {unreadChatCount > 0 && (
                <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white">
                  {unreadChatCount > 99 ? '99+' : unreadChatCount}
                </span>
              )}
            </Link>
          )}

          <button
            onClick={() => setIsOpen(true)}
            className="relative w-11 h-11 rounded-full bg-gradient-to-br from-blue-600 to-indigo-600 hover:from-blue-700 hover:to-indigo-700 text-white shadow-lg hover:shadow-xl hover:scale-105 transition-all flex items-center justify-center cursor-pointer border border-white/25"
            title={
              totalBadgeCount > 0
                ? `Assistant IA ACTIVIA — ${totalBadgeCount} rappel(s) actif(s)`
                : "Assistant IA ACTIVIA — Rappels & Instances"
            }
            aria-label="Assistant IA"
          >
            <Sparkles className="w-5 h-5" />
            {totalBadgeCount > 0 && (
              <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center ring-2 ring-white">
                {totalBadgeCount > 99 ? '99+' : totalBadgeCount}
              </span>
            )}
          </button>
        </div>
      )}

      {/* Panneau Assistant IA */}
      {isOpen && (
        <div className="fixed bottom-4 right-4 z-50 w-[calc(100vw-2rem)] sm:w-[420px] h-[min(620px,calc(100vh-5rem))] bg-white rounded-2xl shadow-2xl border border-slate-200 flex flex-col overflow-hidden">
          {/* En-tête */}
          <div className="bg-gradient-to-r from-slate-900 via-blue-900 to-emerald-900 text-white px-4 py-3.5 flex items-center justify-between shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-white/15 backdrop-blur-xs flex items-center justify-center shrink-0">
                <Bot className="w-5 h-5 text-emerald-300" />
              </div>
              <div className="min-w-0">
                <h3 className="text-sm font-black tracking-tight flex items-center gap-1.5">
                  Assistant IA ACTIVIA
                  <span className="text-[9px] font-bold px-1.5 py-0.5 rounded bg-emerald-500/25 text-emerald-200 border border-emerald-400/30">
                    TEMPS RÉEL
                  </span>
                </h3>
                <p className="text-[11px] text-slate-300 truncate">
                  Rappels d&apos;instances, délais &amp; pilotage DLVS
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsOpen(false)}
              className="p-1.5 rounded-lg hover:bg-white/10 text-slate-200 transition-colors cursor-pointer"
              title="Fermer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Onglets */}
          <div className="grid grid-cols-2 border-b border-slate-200 bg-slate-50 shrink-0">
            <button
              onClick={() => setActiveTab('reminders')}
              className={`py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'reminders'
                  ? 'border-emerald-600 text-emerald-700 bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <BellRing className="w-3.5 h-3.5" />
              Rappels ({reminders.length})
            </button>
            <button
              onClick={() => setActiveTab('chat')}
              className={`py-2.5 text-xs font-bold flex items-center justify-center gap-1.5 border-b-2 transition-colors cursor-pointer ${
                activeTab === 'chat'
                  ? 'border-blue-600 text-blue-700 bg-white'
                  : 'border-transparent text-slate-500 hover:text-slate-800'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              Discuter avec l&apos;IA
            </button>
          </div>

          {/* Contenu Onglet 1 : Rappels d'instances */}
          {activeTab === 'reminders' && (
            <div className="flex-1 flex flex-col min-h-0">
              {/* Filtre périmètre */}
              <div className="px-3.5 py-2.5 bg-slate-50 border-b border-slate-100 flex items-center justify-between gap-2 shrink-0">
                <div className="flex items-center gap-1 bg-white p-0.5 rounded-lg border border-slate-200">
                  <button
                    onClick={() => setReminderScope('mine')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      reminderScope === 'mine'
                        ? 'bg-emerald-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Mes instances ({myUrgentCount})
                  </button>
                  <button
                    onClick={() => setReminderScope('all')}
                    className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                      reminderScope === 'all'
                        ? 'bg-blue-600 text-white'
                        : 'text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    Toute la DLVS
                  </button>
                </div>
                <Link
                  href="/messages"
                  onClick={() => setIsOpen(false)}
                  className="text-[11px] font-bold text-emerald-700 hover:underline flex items-center gap-1"
                >
                  <MessageSquare className="w-3 h-3" />
                  Messagerie
                </Link>
              </div>

              {/* Liste des rappels */}
              <div className="flex-1 overflow-y-auto p-3 space-y-2.5 bg-slate-50/50">
                {reminders.length === 0 ? (
                  <div className="h-full flex flex-col items-center justify-center text-center p-6">
                    <CheckCircle2 className="w-10 h-10 text-emerald-500 mb-2" />
                    <p className="text-xs font-bold text-slate-800">Aucune instance urgente ou en retard</p>
                    <p className="text-[11px] text-slate-500 mt-1">
                      Tous les délais suivis sur ce périmètre sont actuellement sous contrôle.
                    </p>
                  </div>
                ) : (
                  reminders.slice(0, 30).map(r => (
                    <div
                      key={r.id}
                      className={`bg-white rounded-xl p-3 border shadow-2xs space-y-2 ${
                        r.severity === 'critique'
                          ? 'border-rose-200 border-l-4 border-l-rose-500'
                          : r.severity === 'urgent'
                          ? 'border-amber-200 border-l-4 border-l-amber-500'
                          : 'border-slate-200 border-l-4 border-l-blue-500'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span
                            className={`text-[10px] font-extrabold px-1.5 py-0.5 rounded uppercase ${
                              r.severity === 'critique'
                                ? 'bg-rose-50 text-rose-700'
                                : r.severity === 'urgent'
                                ? 'bg-amber-50 text-amber-700'
                                : 'bg-blue-50 text-blue-700'
                            }`}
                          >
                            {r.category} • {r.code}
                          </span>
                        </div>
                        <span
                          className={`text-[10px] font-bold inline-flex items-center gap-1 shrink-0 ${
                            r.severity === 'critique' ? 'text-rose-600' : 'text-amber-700'
                          }`}
                        >
                          {r.severity === 'critique' ? (
                            <AlertTriangle className="w-3 h-3" />
                          ) : (
                            <Clock className="w-3 h-3" />
                          )}
                          {formatDelay(r)}
                        </span>
                      </div>

                      <p className="text-xs font-bold text-slate-900 leading-snug">{r.title}</p>

                      <div className="flex items-center justify-between gap-2 pt-1 border-t border-slate-100">
                        <span className="text-[11px] text-slate-500 truncate">
                          Resp. : <strong className="text-slate-700">{r.ownerName}</strong>
                        </span>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {(currentUser.role === 'admin' || currentUser.role === 'chef_service' || currentUser.is_hidden) && (
                            <button
                              onClick={() => handleSendReminderToChat(r, false)}
                              className="px-2 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 text-[10px] font-bold flex items-center gap-1 cursor-pointer"
                              title="Envoyer un rappel en message direct au responsable"
                            >
                              <Send className="w-2.5 h-2.5" />
                              Relancer
                            </button>
                          )}
                          {(currentUser.role === 'admin' || currentUser.is_hidden) && (
                            <button
                              onClick={() => handleSendReminderToChat(r, true)}
                              className="p-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-600 cursor-pointer"
                              title="Diffuser ce rappel à toutes les équipes (Directrice uniquement)"
                            >
                              <Megaphone className="w-3 h-3" />
                            </button>
                          )}
                          <Link
                            href={r.link}
                            onClick={() => setIsOpen(false)}
                            className="p-1 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700"
                            title="Ouvrir le module"
                          >
                            <ExternalLink className="w-3 h-3" />
                          </Link>
                        </div>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {/* Contenu Onglet 2 : Discussion IA */}
          {activeTab === 'chat' && (
            <div className="flex-1 flex flex-col min-h-0">
              <div className="flex-1 overflow-y-auto p-3.5 space-y-3 bg-slate-50/60">
                {chatHistory.length === 0 ? (
                  <div className="space-y-3">
                    <div className="bg-white border border-slate-200 rounded-2xl p-3.5 text-xs text-slate-700 leading-relaxed shadow-2xs">
                      Bonjour <strong className="text-slate-900">{currentUser.first_name}</strong> ! Posez-moi une question sur vos instances, les retards, les courriers, les dossiers, ou le bilan d&apos;un collègue.
                    </div>
                    <div className="space-y-1.5">
                      <p className="text-[10px] font-extrabold uppercase tracking-wider text-slate-400 px-1">
                        Questions rapides
                      </p>
                      <div className="flex flex-wrap gap-1.5">
                        {QUICK_PROMPTS.map(prompt => (
                          <button
                            key={prompt}
                            onClick={() => askQuestion(prompt)}
                            className="px-2.5 py-1.5 rounded-xl bg-white border border-blue-200 hover:bg-blue-50 text-blue-700 text-[11px] font-semibold transition-colors cursor-pointer text-left"
                          >
                            {prompt}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                ) : (
                  chatHistory.map(entry => (
                    <div
                      key={entry.id}
                      className={`flex flex-col ${entry.role === 'user' ? 'items-end' : 'items-start'}`}
                    >
                      <div
                        className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs leading-relaxed whitespace-pre-wrap shadow-2xs ${
                          entry.role === 'user'
                            ? 'bg-blue-600 text-white rounded-tr-xs'
                            : 'bg-white text-slate-800 border border-slate-200 rounded-tl-xs'
                        }`}
                      >
                        <p>{entry.text.replace(/\*\*/g, '')}</p>

                        {entry.highlights && entry.highlights.length > 0 && (
                          <div className="mt-2.5 space-y-1.5">
                            {entry.highlights.map(h => (
                              <Link
                                key={h.id}
                                href={h.link}
                                onClick={() => setIsOpen(false)}
                                className="block p-2 rounded-lg bg-slate-50 hover:bg-blue-50 border border-slate-200 transition-colors"
                              >
                                <div className="flex items-center justify-between gap-2 text-[10px] font-bold">
                                  <span className="text-blue-700">{h.category} • {h.code}</span>
                                  <span className={h.severity === 'critique' ? 'text-rose-600' : 'text-amber-700'}>
                                    {formatDelay(h)}
                                  </span>
                                </div>
                                <div className="text-[11px] font-semibold text-slate-900 truncate mt-0.5">
                                  {h.title}
                                </div>
                              </Link>
                            ))}
                          </div>
                        )}

                        {entry.actions && entry.actions.length > 0 && (
                          <div className="mt-2.5 flex flex-wrap gap-1.5">
                            {entry.actions.map(act => (
                              <Link
                                key={act.label}
                                href={act.href}
                                onClick={() => setIsOpen(false)}
                                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-[11px] font-bold border border-emerald-200"
                              >
                                {act.label}
                                <ExternalLink className="w-2.5 h-2.5" />
                              </Link>
                            ))}
                          </div>
                        )}
                      </div>
                      <span className="text-[10px] text-slate-400 mt-0.5 px-1">{entry.time}</span>
                    </div>
                  ))
                )}
                <div ref={chatEndRef} />
              </div>

              {/* Zone de saisie IA */}
              <form
                onSubmit={e => {
                  e.preventDefault();
                  askQuestion(question);
                }}
                className="p-2.5 border-t border-slate-200 bg-white flex items-center gap-2 shrink-0"
              >
                <input
                  type="text"
                  value={question}
                  onChange={e => setQuestion(e.target.value)}
                  placeholder="Demandez un rappel, un bilan, une référence..."
                  className="flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs focus:outline-none focus:border-blue-500 focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={!question.trim()}
                  className="p-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:opacity-40 text-white cursor-pointer transition-colors shrink-0"
                  title="Envoyer"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </>
  );
};

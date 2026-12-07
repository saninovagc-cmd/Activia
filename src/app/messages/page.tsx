'use client';

import React, { useState, useEffect, useRef, useMemo } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AppLayout } from '@/components/layout/AppLayout';
import { useApp } from '@/context/AppContext';
import { ChatAttachment } from '@/types';
import {
  MessageSquare,
  Send,
  Users,
  Search,
  RefreshCw,
  Megaphone,
  ArrowLeft,
  ExternalLink,
  CheckCheck,
  User as UserIcon,
  X,
  Paperclip,
  FileText,
  Download,
  Image as ImageIcon,
} from 'lucide-react';

export default function MessagesPage() {
  const router = useRouter();
  const {
    currentUser,
    allUsers,
    chatMessages,
    sendChatMessage,
    markChatThreadAsRead,
    refreshChatMessages,
    showToast,
  } = useApp();

  // 'ALL' = Canal Général (écrire à tous), sinon UUID d'un agent
  const [selectedThread, setSelectedThread] = useState<string>('ALL');
  const [mobileShowChat, setMobileShowChat] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [messageInput, setMessageInput] = useState<string>('');
  const [pendingAttachment, setPendingAttachment] = useState<ChatAttachment | null>(null);
  const [isRefreshing, setIsRefreshing] = useState<boolean>(false);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const colleagues = useMemo(() => {
    return allUsers.filter(u => u.id !== currentUser.id && !u.is_hidden);
  }, [allUsers, currentUser.id]);

  // Messages du fil actif
  const activeMessages = useMemo(() => {
    const filtered = chatMessages.filter(m => {
      if (selectedThread === 'ALL') {
        return m.scope === 'all' || m.recipient_id === 'ALL';
      }
      return (
        m.scope === 'dm' &&
        ((m.sender_id === currentUser.id && m.recipient_id === selectedThread) ||
          (m.sender_id === selectedThread && m.recipient_id === currentUser.id))
      );
    });
    return [...filtered].sort((a, b) => a.created_at.localeCompare(b.created_at));
  }, [chatMessages, selectedThread, currentUser.id]);

  // Dernier message par fil pour trier les contacts
  const lastMsgByThread = useMemo(() => {
    const map: Record<string, { content: string; created_at: string; sender_name: string }> = {};
    chatMessages.forEach(m => {
      if (m.scope === 'all' || m.recipient_id === 'ALL') {
        if (!map['ALL'] || m.created_at >= map['ALL'].created_at) {
          map['ALL'] = { content: m.content, created_at: m.created_at, sender_name: m.sender_name };
        }
      } else if (m.scope === 'dm') {
        const peer = m.sender_id === currentUser.id ? m.recipient_id : m.recipient_id === currentUser.id ? m.sender_id : null;
        if (peer && (!map[peer] || m.created_at >= map[peer].created_at)) {
          map[peer] = { content: m.content, created_at: m.created_at, sender_name: m.sender_name };
        }
      }
    });
    return map;
  }, [chatMessages, currentUser.id]);

  // Compteur de non-lus par contact (DM uniquement)
  const unreadByPeer = useMemo(() => {
    const counts: Record<string, number> = {};
    chatMessages.forEach(m => {
      if (m.scope === 'dm' && m.recipient_id === currentUser.id && m.sender_id !== currentUser.id && !m.is_read) {
        counts[m.sender_id] = (counts[m.sender_id] || 0) + 1;
      }
    });
    return counts;
  }, [chatMessages, currentUser.id]);

  const sortedColleagues = useMemo(() => {
    const q = searchQuery.toLowerCase().trim();
    const list = colleagues.filter(u => {
      if (!q) return true;
      return (
        u.full_name.toLowerCase().includes(q) ||
        (u.department || '').toLowerCase().includes(q) ||
        (u.role_label || '').toLowerCase().includes(q)
      );
    });
    return list.sort((a, b) => {
      const la = lastMsgByThread[a.id]?.created_at || '';
      const lb = lastMsgByThread[b.id]?.created_at || '';
      if (la !== lb) return lb.localeCompare(la);
      return (a.order || 99) - (b.order || 99);
    });
  }, [colleagues, searchQuery, lastMsgByThread]);

  const selectedColleague = useMemo(() => {
    if (selectedThread === 'ALL') return null;
    return allUsers.find(u => u.id === selectedThread) || null;
  }, [selectedThread, allUsers]);

  // Marquer lu à l'ouverture d'un fil
  useEffect(() => {
    markChatThreadAsRead(selectedThread);
  }, [selectedThread, activeMessages.length]);

  // Auto-scroll en bas lors de nouveaux messages
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [activeMessages.length, selectedThread]);

  const handleSelectThread = (threadId: string) => {
    setSelectedThread(threadId);
    setMobileShowChat(true);
    markChatThreadAsRead(threadId);
  };

  const handleCloseMessaging = () => {
    if (typeof window !== 'undefined' && window.history.length > 1) {
      router.back();
    } else {
      router.push('/dashboard');
    }
  };

  const handleFileSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    const maxBytes = 3 * 1024 * 1024; // 3 Mo max
    if (!file.type.startsWith('image/') && file.size > maxBytes) {
      showToast('Le fichier dépasse 3 Mo. Veuillez compresser le document avant envoi.', 'warning');
      return;
    }

    const detectType = (f: File) => {
      if (f.type.startsWith('image/')) return 'Image';
      if (f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')) return 'PDF';
      if (f.name.toLowerCase().match(/\.docx?$/)) return 'Word';
      if (f.name.toLowerCase().match(/\.xlsx?$/)) return 'Excel';
      return 'Autre';
    };

    try {
      let dataUrl: string;
      let sizeKb = Math.max(1, Math.round(file.size / 1024));

      if (file.type.startsWith('image/') && file.size > 300 * 1024) {
        // Compression automatique des images volumineuses
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => {
            const img = new window.Image();
            img.onload = () => {
              const canvas = document.createElement('canvas');
              const maxDim = 1280;
              let w = img.width;
              let h = img.height;
              if (w > maxDim || h > maxDim) {
                const ratio = Math.min(maxDim / w, maxDim / h);
                w = Math.round(w * ratio);
                h = Math.round(h * ratio);
              }
              canvas.width = w;
              canvas.height = h;
              const ctx = canvas.getContext('2d');
              ctx?.drawImage(img, 0, 0, w, h);
              resolve(canvas.toDataURL('image/jpeg', 0.78));
            };
            img.onerror = reject;
            img.src = reader.result as string;
          };
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
        sizeKb = Math.max(1, Math.round((dataUrl.length * 3) / 4 / 1024));
      } else {
        dataUrl = await new Promise<string>((resolve, reject) => {
          const reader = new FileReader();
          reader.onload = () => resolve(reader.result as string);
          reader.onerror = reject;
          reader.readAsDataURL(file);
        });
      }

      setPendingAttachment({
        name: file.name,
        file_type: detectType(file),
        size_kb: sizeKb,
        data_url: dataUrl,
      });
    } catch {
      showToast("Impossible de lire la pièce jointe sélectionnée.", 'error');
    }
  };

  const handleSend = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!messageInput.trim() && !pendingAttachment) return;
    sendChatMessage(selectedThread, messageInput.trim(), undefined, pendingAttachment || undefined);
    setMessageInput('');
    setPendingAttachment(null);
  };

  const handleManualRefresh = async () => {
    setIsRefreshing(true);
    await refreshChatMessages();
    setTimeout(() => setIsRefreshing(false), 300);
  };

  const getInitials = (name: string) => {
    const cleaned = name.replace(/^(Dr\.|M\.|Mme\.?)\s*/i, '').trim();
    const parts = cleaned.split(/\s+/);
    return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'AG';
  };

  return (
    <AppLayout>
      <div className="space-y-4">
        {/* En-tête de page */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-sm">
                <MessageSquare className="w-5 h-5" />
              </div>
              Messagerie Instantanée DLVS
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Échangez en direct avec un collègue ou diffusez un message à toute la Direction
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => handleSelectThread('ALL')}
              className={`px-3 py-2 rounded-xl text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer border ${
                selectedThread === 'ALL'
                  ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-emerald-50 hover:text-emerald-700'
              }`}
            >
              <Megaphone className="w-3.5 h-3.5" />
              Écrire à tous
            </button>
            <button
              onClick={handleManualRefresh}
              className="px-3 py-2 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
              title="Actualiser les messages"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isRefreshing ? 'animate-spin text-emerald-600' : ''}`} />
              Actualiser
            </button>
            <button
              onClick={handleCloseMessaging}
              className="px-3 py-2 bg-rose-50 border border-rose-200 hover:bg-rose-100 text-rose-700 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
              title="Fermer la messagerie et revenir à la page précédente"
            >
              <X className="w-4 h-4" />
              Fermer
            </button>
          </div>
        </div>

        {/* Conteneur principal Messagerie */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden grid grid-cols-1 lg:grid-cols-12 h-[calc(100vh-14.5rem)] min-h-[500px]">
          {/* Colonne gauche : Canal Général + Liste des Agents */}
          <div
            className={`lg:col-span-4 border-r border-slate-200 flex flex-col bg-slate-50/50 min-h-0 ${
              mobileShowChat ? 'hidden lg:flex' : 'flex'
            }`}
          >
            {/* Barre de recherche */}
            <div className="p-3 border-b border-slate-200 bg-white">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder="Rechercher un agent ou service..."
                  className="w-full pl-9 pr-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                />
              </div>
            </div>

            {/* Liste scrollable */}
            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {/* Canal Général : Écrire à tous */}
              <button
                onClick={() => handleSelectThread('ALL')}
                className={`w-full p-3.5 text-left flex items-start gap-3 transition-colors cursor-pointer ${
                  selectedThread === 'ALL'
                    ? 'bg-emerald-50/90 border-l-4 border-l-emerald-600'
                    : 'hover:bg-slate-100/80 border-l-4 border-l-transparent'
                }`}
              >
                <div className="w-10 h-10 rounded-xl bg-gradient-to-br from-emerald-600 to-teal-700 text-white flex items-center justify-center shrink-0 shadow-xs">
                  <Users className="w-5 h-5" />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-extrabold text-slate-900 truncate">
                      Tous les agents (DLVS)
                    </span>
                    <span className="text-[10px] font-bold px-1.5 py-0.5 rounded-md bg-emerald-100 text-emerald-800 shrink-0">
                      Général
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-500 truncate mt-0.5">
                    {lastMsgByThread['ALL']
                      ? `${lastMsgByThread['ALL'].sender_name.split(' ').slice(0, 2).join(' ')} : ${lastMsgByThread['ALL'].content}`
                      : `Diffusion à toute l'équipe (${allUsers.filter(u => !u.is_hidden).length} agents)`}
                  </p>
                </div>
              </button>

              {/* Séparateur */}
              <div className="px-3.5 py-2 bg-slate-100/70 text-[10px] font-extrabold uppercase tracking-wider text-slate-500 flex items-center justify-between">
                <span>Messages directs ({sortedColleagues.length})</span>
              </div>

              {/* Agents de la DLVS */}
              {sortedColleagues.map(agent => {
                const last = lastMsgByThread[agent.id];
                const unread = unreadByPeer[agent.id] || 0;
                const isActive = selectedThread === agent.id;
                return (
                  <button
                    key={agent.id}
                    onClick={() => handleSelectThread(agent.id)}
                    className={`w-full p-3 text-left flex items-center gap-3 transition-colors cursor-pointer ${
                      isActive
                        ? 'bg-blue-50/90 border-l-4 border-l-blue-600'
                        : 'hover:bg-slate-100/70 border-l-4 border-l-transparent'
                    }`}
                  >
                    <div className="relative shrink-0">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-black ${
                          isActive
                            ? 'bg-blue-600 text-white'
                            : 'bg-slate-200 text-slate-700'
                        }`}
                      >
                        {getInitials(agent.full_name)}
                      </div>
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 ring-2 ring-white absolute -bottom-0.5 -right-0.5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold text-slate-900 truncate">
                          {agent.full_name}
                        </span>
                        {unread > 0 && (
                          <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-rose-600 text-white text-[10px] font-black flex items-center justify-center">
                            {unread}
                          </span>
                        )}
                      </div>
                      <p className="text-[11px] text-slate-500 truncate">
                        {last ? last.content : agent.role_label || agent.department}
                      </p>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Colonne droite : Fil de conversation actif */}
          <div
            className={`lg:col-span-8 flex flex-col bg-white min-h-0 ${
              mobileShowChat ? 'flex' : 'hidden lg:flex'
            }`}
          >
            {/* En-tête du fil */}
            <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between gap-3 bg-white shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => setMobileShowChat(false)}
                  className="lg:hidden p-1.5 rounded-lg hover:bg-slate-100 text-slate-600 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                {selectedThread === 'ALL' ? (
                  <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                    <Megaphone className="w-5 h-5" />
                  </div>
                ) : (
                  <div className="w-10 h-10 rounded-full bg-blue-600 text-white flex items-center justify-center text-xs font-black shrink-0">
                    {selectedColleague ? getInitials(selectedColleague.full_name) : <UserIcon className="w-4 h-4" />}
                  </div>
                )}
                <div className="min-w-0">
                  <h2 className="text-sm font-black text-slate-900 truncate">
                    {selectedThread === 'ALL'
                      ? 'Canal Général — Tous les agents (DLVS)'
                      : selectedColleague?.full_name || 'Agent'}
                  </h2>
                  <p className="text-[11px] text-slate-500 truncate">
                    {selectedThread === 'ALL'
                      ? `Visible par l'ensemble des ${allUsers.filter(u => !u.is_hidden).length} collaborateurs de la Direction`
                      : `${selectedColleague?.role_label || 'Agent'} • ${selectedColleague?.department || 'DLVS'}`}
                  </p>
                </div>
              </div>

              <span className="hidden sm:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-bold shrink-0">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                Synchronisé temps réel
              </span>
            </div>

            {/* Zone des messages */}
            <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50/70">
              {activeMessages.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center p-6">
                  <div className="w-14 h-14 rounded-2xl bg-slate-100 text-slate-400 flex items-center justify-center mb-3">
                    {selectedThread === 'ALL' ? (
                      <Megaphone className="w-7 h-7" />
                    ) : (
                      <MessageSquare className="w-7 h-7" />
                    )}
                  </div>
                  <p className="text-sm font-bold text-slate-700">
                    {selectedThread === 'ALL'
                      ? 'Aucun message dans le canal général pour le moment'
                      : `Démarrez la conversation avec ${selectedColleague?.full_name}`}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 max-w-sm">
                    {selectedThread === 'ALL'
                      ? 'Envoyez une information, un rappel d’instance ou une note rapide visible par tous les agents.'
                      : 'Vos échanges directs sont enregistrés et synchronisés en temps réel sur la plateforme.'}
                  </p>
                </div>
              ) : (
                activeMessages.map(msg => {
                  const isMine = msg.sender_id === currentUser.id;
                  return (
                    <div
                      key={msg.id}
                      className={`flex flex-col ${isMine ? 'items-end' : 'items-start'}`}
                    >
                      <div className="flex items-center gap-2 mb-1 px-1">
                        <span className="text-[11px] font-bold text-slate-700">
                          {isMine ? 'Vous' : msg.sender_name}
                        </span>
                        <span className="text-[10px] text-slate-400">{msg.created_at}</span>
                      </div>
                      <div
                        className={`max-w-[85%] sm:max-w-[72%] rounded-2xl px-4 py-2.5 text-xs sm:text-sm leading-relaxed shadow-2xs whitespace-pre-wrap break-words ${
                          isMine
                            ? 'bg-emerald-600 text-white rounded-tr-xs'
                            : 'bg-white text-slate-800 border border-slate-200 rounded-tl-xs'
                        }`}
                      >
                        {msg.content && <p>{msg.content}</p>}

                        {msg.attachment && (
                          <div className={msg.content ? 'mt-2.5' : ''}>
                            {msg.attachment.file_type === 'Image' && msg.attachment.data_url?.startsWith('data:image/') ? (
                              <a
                                href={msg.attachment.data_url}
                                download={msg.attachment.name}
                                target="_blank"
                                rel="noreferrer"
                                className="block group"
                              >
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img
                                  src={msg.attachment.data_url}
                                  alt={msg.attachment.name}
                                  className="max-h-56 rounded-xl border border-black/10 object-contain bg-black/5"
                                />
                                <span
                                  className={`mt-1 inline-flex items-center gap-1 text-[10px] font-semibold ${
                                    isMine ? 'text-emerald-100' : 'text-slate-500'
                                  }`}
                                >
                                  <Download className="w-3 h-3" />
                                  {msg.attachment.name} ({msg.attachment.size_kb} Ko)
                                </span>
                              </a>
                            ) : (
                              <a
                                href={msg.attachment.data_url}
                                download={msg.attachment.name}
                                className={`flex items-center gap-2.5 p-2.5 rounded-xl border transition-colors ${
                                  isMine
                                    ? 'bg-emerald-700/60 border-emerald-400/40 text-white hover:bg-emerald-700'
                                    : 'bg-slate-50 border-slate-200 text-slate-800 hover:bg-slate-100'
                                }`}
                              >
                                <div
                                  className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                                    isMine ? 'bg-white/15 text-white' : 'bg-blue-50 text-blue-600'
                                  }`}
                                >
                                  <FileText className="w-4 h-4" />
                                </div>
                                <div className="min-w-0 flex-1">
                                  <p className="text-xs font-bold truncate">{msg.attachment.name}</p>
                                  <p className={`text-[10px] ${isMine ? 'text-emerald-100' : 'text-slate-500'}`}>
                                    {msg.attachment.file_type} • {msg.attachment.size_kb} Ko
                                  </p>
                                </div>
                                <Download className="w-4 h-4 shrink-0 opacity-80" />
                              </a>
                            )}
                          </div>
                        )}

                        {msg.reference_link && (
                          <Link
                            href={msg.reference_link}
                            className={`mt-2 inline-flex items-center gap-1 text-[11px] font-bold underline underline-offset-2 ${
                              isMine ? 'text-emerald-100 hover:text-white' : 'text-blue-600 hover:text-blue-800'
                            }`}
                          >
                            <ExternalLink className="w-3 h-3" />
                            Ouvrir l&apos;instance concernée
                          </Link>
                        )}
                      </div>
                      {isMine && (
                        <span className="text-[10px] text-slate-400 mt-0.5 px-1 inline-flex items-center gap-1">
                          <CheckCheck className="w-3 h-3 text-emerald-600" />
                          Transmis
                        </span>
                      )}
                    </div>
                  );
                })
              )}
              <div ref={messagesEndRef} />
            </div>

            {/* Zone de saisie */}
            <form
              onSubmit={handleSend}
              className="p-3 border-t border-slate-200 bg-white shrink-0 space-y-2"
            >
              {/* Sélecteur rapide de destinataire (Tous vs Agent) */}
              <div className="flex flex-wrap items-center gap-2 text-[11px]">
                <span className="font-bold text-slate-500">Destinataire :</span>
                <select
                  value={selectedThread}
                  onChange={e => handleSelectThread(e.target.value)}
                  className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-1 text-xs font-semibold text-slate-800 focus:outline-none focus:border-emerald-500"
                >
                  <option value="ALL">📢 Tous les agents (Canal Général DLVS)</option>
                  {colleagues.map(u => (
                    <option key={u.id} value={u.id}>
                      👤 {u.full_name} — {u.department}
                    </option>
                  ))}
                </select>
              </div>

              {/* Aperçu de la pièce jointe sélectionnée */}
              {pendingAttachment && (
                <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-xl bg-emerald-50 border border-emerald-200 text-xs">
                  <div className="flex items-center gap-2 min-w-0">
                    {pendingAttachment.file_type === 'Image' ? (
                      <ImageIcon className="w-4 h-4 text-emerald-700 shrink-0" />
                    ) : (
                      <FileText className="w-4 h-4 text-emerald-700 shrink-0" />
                    )}
                    <span className="font-bold text-emerald-900 truncate">{pendingAttachment.name}</span>
                    <span className="text-[11px] text-emerald-700 shrink-0">({pendingAttachment.size_kb} Ko)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setPendingAttachment(null)}
                    className="p-1 rounded-lg hover:bg-emerald-200/70 text-emerald-800 cursor-pointer"
                    title="Retirer la pièce jointe"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}

              <div className="flex items-end gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  onChange={handleFileSelected}
                  accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg,.webp,.txt"
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50 hover:bg-emerald-50 hover:border-emerald-300 hover:text-emerald-700 text-slate-600 transition-colors cursor-pointer shrink-0"
                  title="Joindre un fichier (PDF, Image, Word, Excel)"
                >
                  <Paperclip className="w-4 h-4" />
                </button>
                <textarea
                  rows={2}
                  value={messageInput}
                  onChange={e => setMessageInput(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && !e.shiftKey) {
                      e.preventDefault();
                      handleSend();
                    }
                  }}
                  placeholder={
                    selectedThread === 'ALL'
                      ? 'Écrire un message à tous les agents de la DLVS... (Entrée pour envoyer)'
                      : `Écrire un message privé à ${selectedColleague?.full_name || 'cet agent'}... (Entrée pour envoyer)`
                  }
                  className="flex-1 resize-none rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs sm:text-sm focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500 focus:bg-white"
                />
                <button
                  type="submit"
                  disabled={!messageInput.trim() && !pendingAttachment}
                  className="px-4 py-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-40 disabled:cursor-not-allowed text-white font-bold text-xs flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer shrink-0"
                >
                  <Send className="w-4 h-4" />
                  <span className="hidden sm:inline">Envoyer</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </AppLayout>
  );
}

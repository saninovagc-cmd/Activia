'use client';

import React, { useState, useMemo } from 'react';
import { AppLayout } from '@/components/layout/AppLayout';
import { useApp } from '@/context/AppContext';
import {
  computeDateRangeForPreset,
  generateDirectionAiReport,
  ReportPeriodPreset,
  DateRange,
} from '@/lib/aiReportEngine';
import { evaluateActivityPerformance, getTodayIsoDate } from '@/lib/activityPerformanceUtils';
import { ExportButton } from '@/components/common/ExportButton';
import { ExportConfig } from '@/lib/exportUtils';
import { Badge } from '@/components/ui/Badge';
import {
  Sparkles,
  Calendar,
  Building2,
  Users,
  CheckCircle2,
  AlertTriangle,
  Clock,
  Paperclip,
  Copy,
  Printer,
  Send,
  TrendingUp,
  Lightbulb,
  FileText,
  Search,
  User as UserIcon,
  RotateCcw,
} from 'lucide-react';

const PERIOD_OPTIONS: { id: ReportPeriodPreset; label: string }[] = [
  { id: 'this_week', label: 'Cette semaine' },
  { id: 'last_week', label: 'Semaine dernière' },
  { id: 'this_month', label: 'Ce mois' },
  { id: 'last_month', label: 'Mois dernier' },
  { id: 'this_quarter', label: 'Ce trimestre' },
  { id: 'this_year', label: 'Cette année' },
  { id: 'custom', label: 'Période personnalisée' },
];

const MONTHS_FR = [
  { value: '01', label: 'Janvier' },
  { value: '02', label: 'Février' },
  { value: '03', label: 'Mars' },
  { value: '04', label: 'Avril' },
  { value: '05', label: 'Mai' },
  { value: '06', label: 'Juin' },
  { value: '07', label: 'Juillet' },
  { value: '08', label: 'Août' },
  { value: '09', label: 'Septembre' },
  { value: '10', label: 'Octobre' },
  { value: '11', label: 'Novembre' },
  { value: '12', label: 'Décembre' },
];

const SERVICE_FILTERS = [
  { value: 'all', label: 'Tous les services' },
  { value: 'DLVS', label: 'Direction (DLVS)' },
  { value: 'SL', label: 'Service des Licences (SL)' },
  { value: 'SVPS', label: 'Service des Vigilances des Produits de Santé (SVPS)' },
  { value: 'SSMUR', label: 'Service Surveillance Marché (SSMUR)' },
];

const matchServiceCode = (dept: string | undefined, code: string): boolean => {
  if (code === 'all') return true;
  const d = (dept || '').toLowerCase();
  if (code === 'SL') return d.includes('licences') || d.includes('(sl)');
  if (code === 'SVPS') return d.includes('vigilance') || d.includes('svps');
  if (code === 'SSMUR') return d.includes('surveillance') || d.includes('marché') || d.includes('ssmur');
  if (code === 'DLVS') return !matchServiceCode(dept, 'SL') && !matchServiceCode(dept, 'SVPS') && !matchServiceCode(dept, 'SSMUR');
  return true;
};

export default function ActivitiesAiReportPage() {
  const {
    currentUser,
    allUsers,
    activities,
    incomingMails,
    outgoingMails,
    folders,
    signals,
    sendChatMessage,
    showToast,
  } = useApp();

  const isDirector = currentUser.role === 'admin' || Boolean(currentUser.is_hidden);

  // Filtres de périodicité & mois
  const [preset, setPreset] = useState<ReportPeriodPreset>('this_month');
  const [selectedYear, setSelectedYear] = useState<string>(String(new Date().getFullYear()));
  const [selectedMonth, setSelectedMonth] = useState<string>('all'); // 'all' = utiliser le preset, '01'..'12' = mois précis
  const [customStart, setCustomStart] = useState<string>(() => {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
  });
  const [customEnd, setCustomEnd] = useState<string>(getTodayIsoDate());

  // Filtres Service, Agent & Recherche
  const [selectedService, setSelectedService] = useState<string>('all');
  const [selectedAgentId, setSelectedAgentId] = useState<string>('all');
  const [agentSearch, setAgentSearch] = useState('');
  const [onlyActiveAgents, setOnlyActiveAgents] = useState(false);
  const [viewSection, setViewSection] = useState<'all' | 'direction' | 'services' | 'agents'>('all');

  const visibleUsers = useMemo(
    () => allUsers.filter(u => !u.is_hidden).sort((a, b) => (a.order ?? 99) - (b.order ?? 99)),
    [allUsers]
  );

  // Calcul de la plage de dates (Mois choisi prioritaire si != 'all', sinon Preset)
  const range: DateRange = useMemo(() => {
    if (selectedMonth !== 'all') {
      const y = parseInt(selectedYear, 10) || new Date().getFullYear();
      const mIdx = parseInt(selectedMonth, 10) - 1;
      const lastDay = new Date(y, mIdx + 1, 0).getDate();
      const startDate = `${y}-${selectedMonth}-01`;
      const endDate = `${y}-${selectedMonth}-${String(lastDay).padStart(2, '0')}`;
      const mLabel = MONTHS_FR.find(m => m.value === selectedMonth)?.label || selectedMonth;
      return { startDate, endDate, label: `${mLabel} ${y}` };
    }
    return computeDateRangeForPreset(preset, customStart, customEnd);
  }, [selectedMonth, selectedYear, preset, customStart, customEnd]);

  const report = useMemo(
    () =>
      generateDirectionAiReport(
        { allUsers, activities, incomingMails, outgoingMails, folders, signals },
        range
      ),
    [allUsers, activities, incomingMails, outgoingMails, folders, signals, range]
  );

  // Mon bilan personnel (pour affichage prioritaire en premier pour tout agent connecté)
  const myAgentReport = useMemo(
    () => report.agents.find(a => a.userId === currentUser.id) || null,
    [report.agents, currentUser.id]
  );

  // Services filtrés
  const filteredServices = useMemo(() => {
    if (selectedService === 'all') return report.services;
    return report.services.filter(s => s.shortCode === selectedService);
  }, [report.services, selectedService]);

  // Agents filtrés — avec l'agent connecté TOUJOURS classé en premier (sauf si un autre agent précis est sélectionné)
  const filteredAgents = useMemo(() => {
    const q = agentSearch.toLowerCase().trim();
    const list = report.agents.filter(a => {
      if (selectedService !== 'all' && !matchServiceCode(a.department, selectedService)) return false;
      if (selectedAgentId !== 'all' && a.userId !== selectedAgentId) return false;
      if (onlyActiveAgents && a.totalActivities === 0 && a.mailsHandled === 0 && a.foldersHandled === 0) {
        return false;
      }
      if (q) {
        const hit =
          a.fullName.toLowerCase().includes(q) ||
          a.department.toLowerCase().includes(q) ||
          a.roleLabel.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });

    // Place l'utilisateur connecté en tout premier
    return [...list].sort((a, b) => {
      if (a.userId === currentUser.id) return -1;
      if (b.userId === currentUser.id) return 1;
      return a.order - b.order;
    });
  }, [report.agents, selectedService, selectedAgentId, agentSearch, onlyActiveAgents, currentUser.id]);

  const hasFilters =
    selectedMonth !== 'all' ||
    selectedService !== 'all' ||
    selectedAgentId !== 'all' ||
    Boolean(agentSearch.trim()) ||
    onlyActiveAgents;

  const resetAllFilters = () => {
    setSelectedMonth('all');
    setPreset('this_month');
    setSelectedService('all');
    setSelectedAgentId('all');
    setAgentSearch('');
    setOnlyActiveAgents(false);
  };

  const buildPlainTextSummary = (): string => {
    const lines: string[] = [
      `RAPPORT SYNTHÉTIQUE IA — ABMed / DIRECTION DLVS`,
      `Période : ${report.range.label}`,
      `Généré le : ${report.generatedAt}`,
      ``,
      `1. SYNTHÈSE GLOBALE DE LA DIRECTION`,
      report.executiveNarrative,
      ``,
      `2. SYNTHÈSE PAR SERVICE`,
      ...filteredServices.map(s => `• ${s.serviceName} : ${s.aiNarrative}`),
      ``,
      `3. SYNTHÈSE PAR AGENT`,
      ...filteredAgents.map(a => `• ${a.fullName} (${a.department}) : ${a.aiNarrative}`),
      ``,
      `4. RECOMMANDATIONS IA`,
      ...report.recommendations.map(r => `- ${r}`),
    ];
    return lines.join('\n');
  };

  const handleCopyReport = async () => {
    try {
      await navigator.clipboard.writeText(buildPlainTextSummary());
      showToast('Rapport synthétique copié dans le presse-papiers !', 'success');
    } catch {
      showToast('Impossible de copier automatiquement.', 'warning');
    }
  };

  const handleShareToChat = () => {
    const shortMsg = `RAPPORT SYNTHÉTIQUE IA (${report.range.label})\n${report.executiveNarrative}`;
    sendChatMessage('ALL', shortMsg, '/activities/report');
    showToast('Synthèse diffusée dans la Messagerie DLVS !', 'success');
  };

  const getExportConfig = (): ExportConfig => ({
    title: `Rapport Synthétique IA — ${report.range.label}`,
    subtitle: 'Agence béninoise du Médicament et des autres produits de Santé (ABMed) — Direction DLVS',
    filename: `rapport_ia_activites_${report.range.startDate}_${report.range.endDate}`,
    headers: [
      'Agent',
      'Service',
      'Total Activités',
      'Réalisées',
      'En cours',
      'En retard',
      'Taux Réalisation',
      'Respect Délais',
      'Preuves',
      'Synthèse IA',
    ],
    rows: filteredAgents.map(a => [
      a.fullName,
      a.department,
      String(a.totalActivities),
      String(a.completedActivities),
      String(a.inProgressActivities),
      String(a.overdueActivities),
      `${a.completionRate}%`,
      `${a.onTimeRate}%`,
      String(a.proofsCount),
      a.aiNarrative,
    ]),
  });

  return (
    <AppLayout>
      <div className="space-y-5">
        {/* En-tête de page */}
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-emerald-600 text-white flex items-center justify-center shadow-sm">
                <Sparkles className="w-5 h-5" />
              </div>
              Rapport Synthétique IA des Activités
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              {isDirector
                ? 'Vue Direction globale — Synthèse par agent, par service et pour toute la DLVS'
                : `Mon bilan personnel en priorité, suivi de la synthèse des services et des collègues (${currentUser.full_name})`}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleCopyReport}
              className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" />
              Copier texte
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-2xs cursor-pointer"
            >
              <Printer className="w-3.5 h-3.5" />
              Imprimer / PDF
            </button>
            <ExportButton getConfig={getExportConfig} />
            {isDirector && (
              <button
                type="button"
                onClick={handleShareToChat}
                className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs cursor-pointer"
              >
                <Send className="w-3.5 h-3.5" />
                Diffuser (DLVS)
              </button>
            )}
          </div>
        </div>

        {/* Barre complète de filtres en haut : Périodes + Mois/Année + Service + Agent */}
        <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="text-xs font-extrabold text-slate-800 uppercase tracking-wide flex items-center gap-1.5">
              <Calendar className="w-4 h-4 text-blue-600" />
              Périodicité &amp; Filtres du rapport
            </span>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-0.5 rounded-full">
                {report.range.label}
              </span>
              {hasFilters && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-[11px] font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  Réinitialiser
                </button>
              )}
            </div>
          </div>

          {/* Ligne 1 : Raccourcis de périodes */}
          <div className="flex flex-wrap items-center gap-1.5">
            {PERIOD_OPTIONS.map(opt => (
              <button
                key={opt.id}
                type="button"
                onClick={() => {
                  setSelectedMonth('all');
                  setPreset(opt.id);
                }}
                className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors cursor-pointer border ${
                  selectedMonth === 'all' && preset === opt.id
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {selectedMonth === 'all' && preset === 'custom' && (
            <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-100 text-xs">
              <div className="flex items-center gap-2">
                <label className="font-bold text-slate-600">Du :</label>
                <input
                  type="date"
                  value={customStart}
                  onChange={e => setCustomStart(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 font-semibold text-slate-900"
                />
              </div>
              <div className="flex items-center gap-2">
                <label className="font-bold text-slate-600">Au :</label>
                <input
                  type="date"
                  value={customEnd}
                  onChange={e => setCustomEnd(e.target.value)}
                  className="px-3 py-1.5 rounded-lg border border-slate-300 bg-slate-50 font-semibold text-slate-900"
                />
              </div>
            </div>
          )}

          {/* Ligne 2 : Filtres directs Mois, Année, Service, Agent */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5 pt-2 border-t border-slate-100 text-xs">
            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Choisir un mois</label>
              <select
                value={selectedMonth}
                onChange={e => setSelectedMonth(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800 focus:outline-none focus:border-blue-500"
              >
                <option value="all">Selon la période choisie</option>
                {MONTHS_FR.map(m => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Année</label>
              <select
                value={selectedYear}
                onChange={e => setSelectedYear(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800 focus:outline-none focus:border-blue-500"
              >
                {['2026', '2025', '2024'].map(y => (
                  <option key={y} value={y}>
                    {y}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Filtrer par Service</label>
              <select
                value={selectedService}
                onChange={e => setSelectedService(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800 focus:outline-none focus:border-blue-500"
              >
                {SERVICE_FILTERS.map(s => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase text-slate-500 mb-1">Filtrer par Agent</label>
              <select
                value={selectedAgentId}
                onChange={e => setSelectedAgentId(e.target.value)}
                className="w-full px-2.5 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800 focus:outline-none focus:border-blue-500"
              >
                <option value="all">Tous les agents ({visibleUsers.length})</option>
                {visibleUsers.map(u => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} {u.id === currentUser.id ? '(Moi)' : ''}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Ligne 3 : Onglets de vue */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
            <div className="inline-flex flex-wrap bg-slate-100 p-1 rounded-xl gap-1">
              {[
                { id: 'all', label: 'Rapport complet' },
                { id: 'direction', label: 'Direction (DLVS)' },
                { id: 'services', label: `Par Service (${filteredServices.length})` },
                { id: 'agents', label: `Par Agent (${filteredAgents.length})` },
              ].map(tab => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setViewSection(tab.id as any)}
                  className={`px-3 py-1 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                    viewSection === tab.id ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
            <span className="text-[11px] text-slate-400">
              Analyse générée en temps réel le {report.generatedAt}
            </span>
          </div>
        </div>

        {/* ============================================================
            POUR UN AGENT / CHEF DE SERVICE : MON BILAN EN PREMIER !
            ============================================================ */}
        {!isDirector && myAgentReport && (selectedAgentId === 'all' || selectedAgentId === currentUser.id) && (
          <div className="bg-white rounded-2xl border-2 border-emerald-500/70 shadow-sm overflow-hidden">
            <div className="px-5 py-3 bg-emerald-700 text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <UserIcon className="w-4 h-4 text-emerald-200" />
                <h2 className="text-sm font-black uppercase tracking-tight">
                  Mon Bilan Personnel — {myAgentReport.fullName}
                </h2>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/15">
                {myAgentReport.department}
              </span>
            </div>

            <div className="p-4 space-y-3">
              <div className="flex flex-wrap items-center gap-2 text-xs font-bold">
                <span className="px-2.5 py-1 rounded-lg bg-slate-100 text-slate-800">
                  {myAgentReport.totalActivities} activité(s)
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                  {myAgentReport.completedActivities} réalisée(s) ({myAgentReport.completionRate}%)
                </span>
                <span className="px-2.5 py-1 rounded-lg bg-blue-50 text-blue-700 border border-blue-200">
                  Respect délais : {myAgentReport.onTimeRate}%
                </span>
                {myAgentReport.overdueActivities > 0 && (
                  <span className="px-2.5 py-1 rounded-lg bg-rose-50 text-rose-700 border border-rose-200">
                    {myAgentReport.overdueActivities} retard(s)
                  </span>
                )}
                <span className="px-2.5 py-1 rounded-lg bg-amber-50 text-amber-800 border border-amber-200 inline-flex items-center gap-1">
                  <Paperclip className="w-3 h-3" />
                  {myAgentReport.proofsCount} preuve(s)
                </span>
              </div>

              <p className="text-xs sm:text-sm text-slate-800 leading-relaxed bg-emerald-50/60 p-3.5 rounded-xl border border-emerald-200/80 font-medium">
                {myAgentReport.aiNarrative}
              </p>

              {myAgentReport.activities.length > 0 && (
                <div className="divide-y divide-slate-100 border border-slate-200 rounded-xl overflow-hidden">
                  {myAgentReport.activities.map(act => {
                    const perf = evaluateActivityPerformance(act);
                    return (
                      <div
                        key={act.id}
                        className="px-3 py-2 bg-white flex flex-wrap items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 flex-1 flex items-center gap-2">
                          <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                            {act.code}
                          </span>
                          <span className="font-semibold text-slate-900 truncate">{act.title}</span>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <Badge status={perf.isOverdue ? 'en_retard' : act.status} />
                          <span className="text-[10px] font-bold text-slate-600">{perf.label}</span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}

        {/* ============================================================
            NIVEAU 1 : SYNTHÈSE GLOBALE DE LA DIRECTION (DLVS)
            ============================================================ */}
        {(viewSection === 'all' || viewSection === 'direction') && (
          <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div className="px-5 py-3.5 bg-gradient-to-r from-slate-900 via-blue-950 to-emerald-950 text-white flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-emerald-300" />
                <h2 className="text-sm font-black tracking-tight uppercase">
                  Synthèse Exécutive IA — Toute la Direction (DLVS)
                </h2>
              </div>
              <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-white/15">
                {report.totals.totalActivities} activité(s) analysée(s)
              </span>
            </div>

            <div className="p-5 space-y-5">
              {/* KPI consolidés */}
              <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <span className="text-[10px] font-bold uppercase text-slate-500 block">Activités</span>
                  <span className="text-xl font-black text-slate-900">{report.totals.totalActivities}</span>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <span className="text-[10px] font-bold uppercase text-emerald-700 block">Réalisées</span>
                  <span className="text-xl font-black text-emerald-700">{report.totals.completedActivities}</span>
                  <span className="text-[10px] text-emerald-600 font-bold block">{report.totals.completionRate}%</span>
                </div>
                <div className="p-3 rounded-xl bg-blue-50 border border-blue-200">
                  <span className="text-[10px] font-bold uppercase text-blue-700 block">En cours</span>
                  <span className="text-xl font-black text-blue-700">{report.totals.inProgressActivities}</span>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                  <span className="text-[10px] font-bold uppercase text-rose-700 block">En retard</span>
                  <span className="text-xl font-black text-rose-700">{report.totals.overdueActivities}</span>
                </div>
                <div className="p-3 rounded-xl bg-indigo-50 border border-indigo-200">
                  <span className="text-[10px] font-bold uppercase text-indigo-700 block">Respect délais</span>
                  <span className="text-xl font-black text-indigo-700">{report.totals.onTimeRate}%</span>
                </div>
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200">
                  <span className="text-[10px] font-bold uppercase text-amber-800 block">Preuves jointes</span>
                  <span className="text-xl font-black text-amber-800">{report.totals.proofsCount}</span>
                </div>
              </div>

              {/* Texte de synthèse IA */}
              <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200/80 text-xs sm:text-sm text-slate-800 leading-relaxed">
                <p className="font-medium">{report.executiveNarrative}</p>
              </div>

              {/* Faits marquants & Recommandations */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2">
                  <h3 className="font-extrabold text-slate-900 flex items-center gap-1.5 uppercase text-[11px]">
                    <TrendingUp className="w-4 h-4 text-blue-600" />
                    Constats clés de la période
                  </h3>
                  <ul className="space-y-1.5 text-slate-700">
                    {report.keyFindings.map((f, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-blue-600 mt-1.5 shrink-0" />
                        <span>{f}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="p-4 rounded-xl bg-emerald-50/50 border border-emerald-200 space-y-2">
                  <h3 className="font-extrabold text-emerald-900 flex items-center gap-1.5 uppercase text-[11px]">
                    <Lightbulb className="w-4 h-4 text-emerald-600" />
                    Recommandations IA
                  </h3>
                  <ul className="space-y-1.5 text-emerald-950">
                    {report.recommendations.map((r, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-600 mt-1.5 shrink-0" />
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ============================================================
            NIVEAU 2 : SYNTHÈSE PAR SERVICE (DLVS, SL, SVPS, SSMUR)
            ============================================================ */}
        {(viewSection === 'all' || viewSection === 'services') && (
          <div className="space-y-3">
            <h2 className="text-sm font-black text-slate-900 uppercase tracking-wide flex items-center gap-2">
              <Building2 className="w-4 h-4 text-blue-600" />
              Synthèse IA par Service
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredServices.map(srv => (
                <div
                  key={srv.shortCode}
                  className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-3"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[10px] font-black px-2 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                        {srv.shortCode}
                      </span>
                      <h3 className="text-sm font-black text-slate-900 mt-1">{srv.serviceName}</h3>
                    </div>
                    <div className="text-right shrink-0">
                      <span className="text-lg font-black text-emerald-700">{srv.completionRate}%</span>
                      <span className="text-[10px] text-slate-500 block">Réalisation</span>
                    </div>
                  </div>

                  {/* Mini compteurs sans emojis */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold">
                    <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-700">
                      {srv.totalActivities} activité(s)
                    </span>
                    <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700">
                      {srv.completedActivities} réalisée(s)
                    </span>
                    {srv.overdueActivities > 0 && (
                      <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700">
                        {srv.overdueActivities} retard(s)
                      </span>
                    )}
                    <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-700">
                      Délais : {srv.onTimeRate}%
                    </span>
                  </div>

                  <p className="text-xs text-slate-700 leading-relaxed bg-slate-50 p-3 rounded-xl border border-slate-100">
                    {srv.aiNarrative}
                  </p>

                  {srv.topHighlights.length > 0 && (
                    <div className="space-y-1 pt-1">
                      <span className="text-[10px] font-bold uppercase text-slate-400">Principales activités :</span>
                      {srv.topHighlights.map((hl, idx) => (
                        <div key={idx} className="text-[11px] text-slate-700 truncate flex items-center gap-1.5">
                          <FileText className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate">{hl}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ============================================================
            NIVEAU 3 : SYNTHÈSE INDIVIDUELLE PAR AGENT (Autres collègues en bas)
            ============================================================ */}
        {(viewSection === 'all' || viewSection === 'agents') && (
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <h2 className="text-sm font-black text-slate-900 uppercase tracking-wide flex items-center gap-2">
                <Users className="w-4 h-4 text-emerald-600" />
                {isDirector
                  ? `Synthèse Individuelle — Tous les Agents (${filteredAgents.length})`
                  : `Synthèse Individuelle par Agent (${filteredAgents.length})`}
              </h2>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={agentSearch}
                    onChange={e => setAgentSearch(e.target.value)}
                    placeholder="Rechercher un agent..."
                    className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-200 rounded-xl focus:outline-none focus:border-blue-500"
                  />
                </div>
                <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-200 px-2.5 py-1.5 rounded-xl cursor-pointer">
                  <input
                    type="checkbox"
                    checked={onlyActiveAgents}
                    onChange={e => setOnlyActiveAgents(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-600"
                  />
                  Avec activité uniquement
                </label>
              </div>
            </div>

            <div className="space-y-3">
              {filteredAgents.map(agent => {
                const isSelf = agent.userId === currentUser.id;
                return (
                  <div
                    key={agent.userId}
                    className={`bg-white rounded-2xl border p-4 shadow-xs space-y-3 ${
                      isSelf ? 'border-emerald-300 ring-1 ring-emerald-200/70' : 'border-slate-200'
                    }`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
                      <div>
                        <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
                          {agent.fullName}
                          {isSelf && (
                            <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                              Mon profil
                            </span>
                          )}
                        </h3>
                        <p className="text-[11px] text-slate-500">
                          {agent.roleLabel} • <strong className="text-slate-700">{agent.department}</strong>
                        </p>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] font-bold">
                        <span className="px-2 py-0.5 rounded-full bg-slate-100 text-slate-800">
                          {agent.totalActivities} activité(s)
                        </span>
                        <span className="px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {agent.completedActivities} réalisée(s) ({agent.completionRate}%)
                        </span>
                        {agent.overdueActivities > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-rose-50 text-rose-700 border border-rose-200">
                            {agent.overdueActivities} retard(s)
                          </span>
                        )}
                        {agent.proofsCount > 0 && (
                          <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-700 border border-blue-200 inline-flex items-center gap-1">
                            <Paperclip className="w-3 h-3" />
                            {agent.proofsCount} preuve(s)
                          </span>
                        )}
                      </div>
                    </div>

                    <p className="text-xs text-slate-700 leading-relaxed bg-slate-50/80 p-3 rounded-xl border border-slate-100">
                      {agent.aiNarrative}
                    </p>

                    {agent.activities.length > 0 && (
                      <div className="divide-y divide-slate-100 border border-slate-100 rounded-xl overflow-hidden">
                        {agent.activities.map(act => {
                          const perf = evaluateActivityPerformance(act);
                          return (
                            <div
                              key={act.id}
                              className="px-3 py-2 bg-white flex flex-wrap items-center justify-between gap-2 text-xs"
                            >
                              <div className="min-w-0 flex-1 flex items-center gap-2">
                                <span className="font-mono text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200 shrink-0">
                                  {act.code}
                                </span>
                                <span className="font-semibold text-slate-900 truncate">{act.title}</span>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                <Badge status={perf.isOverdue ? 'en_retard' : act.status} />
                                <span
                                  className={`text-[10px] font-bold inline-flex items-center gap-1 ${
                                    perf.tone === 'rose'
                                      ? 'text-rose-600'
                                      : perf.tone === 'emerald'
                                      ? 'text-emerald-700'
                                      : 'text-slate-600'
                                  }`}
                                >
                                  {perf.tone === 'rose' ? (
                                    <AlertTriangle className="w-3 h-3" />
                                  ) : perf.tone === 'emerald' ? (
                                    <CheckCircle2 className="w-3 h-3" />
                                  ) : (
                                    <Clock className="w-3 h-3" />
                                  )}
                                  {perf.label}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </AppLayout>
  );
}

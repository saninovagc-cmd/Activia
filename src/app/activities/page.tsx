'use client';

import React, { useState, useMemo, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { AppLayout } from '@/components/layout/AppLayout';
import { ActivityTable } from '@/components/activities/ActivityTable';
import { ActivityKanban } from '@/components/activities/ActivityKanban';
import { ActivityCalendar } from '@/components/activities/ActivityCalendar';
import { ActivityModal } from '@/components/activities/ActivityModal';
import { ActivityDetailModal } from '@/components/activities/ActivityDetailModal';
import { useApp } from '@/context/AppContext';
import { Activity, ActivityStatus, ActivityType, PriorityLevel } from '@/types';
import { 
  Table as TableIcon, 
  Kanban as KanbanIcon, 
  Calendar as CalendarIcon, 
  Plus, 
  Search, 
  Filter, 
  RefreshCw,
  X,
  AlertTriangle,
  Clock,
  CheckCircle2,
  Paperclip,
  BellRing,
  Download,
  ChevronDown
} from 'lucide-react';
import { evaluateActivityPerformance } from '@/lib/activityPerformanceUtils';
import { ExportModal } from '@/components/common/ExportModal';
import { ExportConfig } from '@/lib/exportUtils';
import { DatePeriodFilter } from '@/components/common/DatePeriodFilter';
import { matchesDateFilter, extractUniqueYears } from '@/lib/dateFilterUtils';

function ActivitiesContent() {
  const searchParams = useSearchParams();
  const initialSearch = searchParams.get('search') || '';

  const { currentUser, activities, allUsers, sendChatMessage, showToast } = useApp();

  const isDirector = currentUser.role === 'admin' || Boolean(currentUser.is_hidden);
  const isChefService = currentUser.role === 'chef_service';

  // Périmètre d'affichage : par défaut, tout personnel (sauf la Directrice) voit d'abord uniquement son service
  const [serviceScope, setServiceScope] = useState<'my_service' | 'other_services'>('my_service');

  useEffect(() => {
    setServiceScope('my_service');
  }, [currentUser.id]);

  const matchesUserService = (dept?: string): boolean => {
    const myDept = (currentUser.department || '').toLowerCase();
    const d = (dept || '').toLowerCase();
    if (!myDept || !d) return false;
    if (d === myDept) return true;
    if (myDept.includes('svps') || myDept.includes('vigilance')) return d.includes('svps') || d.includes('vigilance');
    if (myDept.includes('ssmur') || myDept.includes('surveillance') || myDept.includes('marché')) return d.includes('ssmur') || d.includes('surveillance') || d.includes('marché');
    if (myDept.includes('licences') || myDept.includes('(sl)')) return d.includes('licences') || d.includes('(sl)');
    if (myDept.includes('dlvs') || myDept.includes('direction')) return d.includes('dlvs') || d.includes('direction');
    return false;
  };

  const isActivityInMyService = (act: Activity): boolean => {
    if (matchesUserService(act.department)) return true;
    // Inclure également les activités où l'agent est directement responsable ou impliqué
    if (act.manager_id === currentUser.id) return true;
    if ((act.collaborators || []).some(c => c.id === currentUser.id)) return true;
    return false;
  };

  const myServiceActivitiesCount = useMemo(
    () => activities.filter(isActivityInMyService).length,
    [activities, currentUser.id, currentUser.department]
  );

  const otherServicesActivitiesCount = useMemo(
    () => activities.filter(a => !isActivityInMyService(a)).length,
    [activities, currentUser.id, currentUser.department]
  );

  // Activités visibles selon le périmètre (Directrice = tout ; Personnel = son service par défaut, ou autres services sur clic)
  const scopedActivities = useMemo(() => {
    if (isDirector) return activities;
    if (serviceScope === 'my_service') {
      return activities.filter(isActivityInMyService);
    }
    return activities.filter(a => !isActivityInMyService(a));
  }, [activities, isDirector, serviceScope, currentUser.id, currentUser.department]);

  const [viewMode, setViewMode] = useState<'table' | 'kanban' | 'calendar'>('table');
  const [search, setSearch] = useState(initialSearch);
  const [selectedStatus, setSelectedStatus] = useState<string>('all');
  const [selectedPriority, setSelectedPriority] = useState<string>('all');
  const [selectedType, setSelectedType] = useState<string>('all');
  const [selectedDept, setSelectedDept] = useState<string>('all');
  const [selectedManager, setSelectedManager] = useState<string>('all');

  // Filtres temporels (Jour, Mois, Année)
  const [yearFilter, setYearFilter] = useState('all');
  const [monthFilter, setMonthFilter] = useState('all');
  const [dateFilter, setDateFilter] = useState('');

  const availableYears = useMemo(() => {
    return extractUniqueYears(
      activities,
      (a) => a.due_date || a.start_date,
      ['2026', '2025', '2024', '2023']
    );
  }, [activities]);

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [activityToEdit, setActivityToEdit] = useState<Activity | null>(null);
  const [selectedActivityDetail, setSelectedActivityDetail] = useState<Activity | null>(null);
  const [showExportMenu, setShowExportMenu] = useState(false);
  const [exportModalConfig, setExportModalConfig] = useState<ExportConfig | null>(null);

  const activeActivityDetail = useMemo(() => {
    if (!selectedActivityDetail) return null;
    return activities.find(a => a.id === selectedActivityDetail.id) || selectedActivityDetail;
  }, [activities, selectedActivityDetail]);

  const [departments, setDepartments] = useState<string[]>([]);

  // Types list conformes aux 4 missions réelles
  const types: ActivityType[] = [
    'Réglementaire',
    'Inspection',
    'Signalements',
    'Notifications des EI / MAPI',
    'Ruptures de stock',
    'Échantillonnage',
    'Évaluation Dossier',
    'Formation',
    'Réunion Technique',
    'Autre'
  ];

  // Filtering
  const filteredActivities = useMemo(() => {
    return scopedActivities.filter((act) => {
      if (selectedStatus !== 'all') {
        if (selectedStatus === 'en_retard') {
          if (!evaluateActivityPerformance(act).isOverdue) return false;
        } else if (act.status !== selectedStatus) {
          return false;
        }
      }
      if (selectedPriority !== 'all' && act.priority !== selectedPriority) return false;
      if (selectedType !== 'all' && act.activity_type !== selectedType) return false;
      if (selectedDept !== 'all') {
        const matchService = act.department === selectedDept || 
          (selectedDept.includes('DLVS') && (act.department?.includes('DLVS') || act.department?.includes('Direction'))) ||
          (selectedDept.includes('SL') && (act.department?.includes('Licences') || act.department?.includes('SL'))) ||
          (selectedDept.includes('SSMUR') && (act.department?.includes('Surveillance') || act.department?.includes('SSMUR') || act.department?.includes('Marché'))) ||
          (selectedDept.includes('SVPS') && (act.department?.includes('Vigilance') || act.department?.includes('SVPS')));
        if (!matchService) return false;
      }
      if (selectedManager !== 'all' && act.manager_id !== selectedManager) return false;

      // Filtre temporel (Jour, Mois, Année)
      if (!matchesDateFilter(act.due_date || act.start_date, { year: yearFilter, month: monthFilter, exactDate: dateFilter })) {
        return false;
      }

      if (search.trim()) {
        const q = search.toLowerCase();
        const matchCode = act.code.toLowerCase().includes(q);
        const matchTitle = act.title.toLowerCase().includes(q);
        const matchDesc = (act.description || '').toLowerCase().includes(q);
        const matchManager = act.manager_name.toLowerCase().includes(q);
        const matchFolder = (act.associated_folder || '').toLowerCase().includes(q);
        if (!matchCode && !matchTitle && !matchDesc && !matchManager && !matchFolder) {
          return false;
        }
      }

      return true;
    });
  }, [scopedActivities, selectedStatus, selectedPriority, selectedType, selectedDept, selectedManager, search, yearFilter, monthFilter, dateFilter]);

  const resetFilters = () => {
    setSearch('');
    setSelectedStatus('all');
    setSelectedPriority('all');
    setSelectedType('all');
    setSelectedDept('all');
    setSelectedManager('all');
    setYearFilter('all');
    setMonthFilter('all');
    setDateFilter('');
  };

  const hasActiveFilters = search || selectedStatus !== 'all' || selectedPriority !== 'all' || selectedType !== 'all' || selectedDept !== 'all' || selectedManager !== 'all' || yearFilter !== 'all' || monthFilter !== 'all' || Boolean(dateFilter);

  const isOwnActivity = (act: Activity): boolean =>
    act.manager_id === currentUser.id || (act.collaborators || []).some(c => c.id === currentUser.id);

  // Applique les filtres actifs (statut, priorité, type, période, recherche) sur une liste d'activités donnée
  const applyActiveFilters = (source: Activity[]): Activity[] => {
    return source.filter((act) => {
      if (selectedStatus !== 'all') {
        if (selectedStatus === 'en_retard') {
          if (!evaluateActivityPerformance(act).isOverdue) return false;
        } else if (act.status !== selectedStatus) {
          return false;
        }
      }
      if (selectedPriority !== 'all' && act.priority !== selectedPriority) return false;
      if (selectedType !== 'all' && act.activity_type !== selectedType) return false;
      if (selectedManager !== 'all' && act.manager_id !== selectedManager) return false;
      if (!matchesDateFilter(act.due_date || act.start_date, { year: yearFilter, month: monthFilter, exactDate: dateFilter })) {
        return false;
      }
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchCode = act.code.toLowerCase().includes(q);
        const matchTitle = act.title.toLowerCase().includes(q);
        const matchDesc = (act.description || '').toLowerCase().includes(q);
        const matchManager = act.manager_name.toLowerCase().includes(q);
        const matchFolder = (act.associated_folder || '').toLowerCase().includes(q);
        if (!matchCode && !matchTitle && !matchDesc && !matchManager && !matchFolder) return false;
      }
      return true;
    });
  };

  const buildExportConfig = (scope: 'mine' | 'my_service' | 'all'): ExportConfig => {
    let targetList: Activity[];
    let title: string;
    let filenamePrefix: string;

    if (scope === 'mine') {
      targetList = applyActiveFilters(activities.filter(isOwnActivity));
      title = `Mes Activités — ${currentUser.full_name}`;
      filenamePrefix = 'mes_activites';
    } else if (scope === 'my_service') {
      targetList = applyActiveFilters(activities.filter(isActivityInMyService));
      title = `Activités du Service — ${currentUser.department || 'Mon service'}`;
      filenamePrefix = 'activites_service';
    } else {
      targetList = filteredActivities;
      title = 'Activités & Missions Réglementaires — Toute la Direction (DLVS)';
      filenamePrefix = 'activites_direction_dlvs';
    }

    return {
      title,
      subtitle: 'Agence béninoise du Médicament et des autres produits de Santé (ABMed) — Direction DLVS',
      filename: `${filenamePrefix}_${new Date().toISOString().split('T')[0]}`,
      headers: ['Code', 'Titre de l’activité', 'Typologie', 'Département', 'Responsable', 'Priorité', 'Statut', 'Avancement', 'Échéance', 'Date de réalisation'],
      rows: targetList.map(a => [
        a.code,
        a.title,
        a.activity_type,
        a.department,
        a.manager_name,
        a.priority,
        a.status,
        `${a.progress_percentage}%`,
        a.due_date,
        a.completed_at ? a.completed_at.substring(0, 10) : '-',
      ]),
      summaryKpis: [
        { label: 'Total Activités', value: targetList.length },
        { label: 'En Cours', value: targetList.filter(a => a.status === 'en_cours').length },
        { label: 'Terminées', value: targetList.filter(a => a.status === 'termine').length },
        { label: 'En Retard', value: targetList.filter(a => evaluateActivityPerformance(a).isOverdue).length },
      ],
    };
  };

  const handleOpenExport = (scope: 'mine' | 'my_service' | 'all') => {
    setShowExportMenu(false);
    setExportModalConfig(buildExportConfig(scope));
  };

  // Indicateurs de performance & détection automatique des retards (alignés sur le périmètre affiché)
  const perfStats = useMemo(() => {
    const evaluated = scopedActivities.map(a => ({ act: a, perf: evaluateActivityPerformance(a) }));
    const overdueList = evaluated.filter(e => e.perf.isOverdue);
    const dueSoonList = evaluated.filter(e => e.perf.isDueSoon);
    const completedList = evaluated.filter(e => e.perf.isCompleted);
    const onTimeCompleted = completedList.filter(e => e.perf.completedOnTime === true).length;
    const withProofs = completedList.filter(e => e.perf.proofCount > 0).length;
    const onTimeRate = completedList.length > 0 ? Math.round((onTimeCompleted / completedList.length) * 100) : 100;
    return {
      overdueList,
      dueSoonList,
      completedCount: completedList.length,
      onTimeCompleted,
      withProofs,
      onTimeRate,
    };
  }, [scopedActivities]);

  const matchesChefService = matchesUserService;

  const handleAlertOverdueViaChat = () => {
    if (!isDirector && !isChefService) return;

    if (isDirector) {
      if (perfStats.overdueList.length === 0) return;
      const lines = perfStats.overdueList.slice(0, 6).map(
        ({ act, perf }) => `• ${act.code} (${act.manager_name}) : ${act.title} — ${perf.label}`
      );
      const msg = `ALERTE DÉLAIS DIRECTION DLVS — ${perfStats.overdueList.length} activité(s) en retard détectée(s) :\n${lines.join('\n')}\nMerci de mettre à jour l'avancement ou de déclarer la réalisation avec preuves.`;
      sendChatMessage('ALL', msg, '/activities');
      showToast(`Alerte diffusée à toutes les équipes pour ${perfStats.overdueList.length} activité(s) en retard !`, 'success');
    } else if (isChefService) {
      const myServiceOverdue = perfStats.overdueList.filter(({ act }) => matchesChefService(act.department));
      if (myServiceOverdue.length === 0) {
        showToast('Aucune activité en retard détectée dans votre service.', 'info');
        return;
      }
      const serviceAgents = allUsers.filter(
        u => !u.is_hidden && u.id !== currentUser.id && matchesChefService(u.department)
      );
      const lines = myServiceOverdue.slice(0, 6).map(
        ({ act, perf }) => `• ${act.code} (${act.manager_name}) : ${act.title} — ${perf.label}`
      );
      const msg = `ALERTE DÉLAIS (${currentUser.department}) — ${myServiceOverdue.length} activité(s) en retard dans notre service :\n${lines.join('\n')}\nMerci de faire le point et joindre les preuves de réalisation.`;
      serviceAgents.forEach(agent => {
        sendChatMessage(agent.id, msg, '/activities');
      });
      showToast(`Alerte envoyée aux ${serviceAgents.length} agent(s) de votre service !`, 'success');
    }
  };

  return (
    <AppLayout>
      <div className="space-y-5">
        {/* Header bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight">
              Activités de la Direction
            </h1>
            <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
              Pilotage des missions réglementaires, inspections, signalements, notifications et surveillance du marché
            </p>
          </div>

          <div className="flex items-center gap-2">
            {/* View Switcher: Table, Kanban, Calendar */}
            <div className="bg-slate-200/80 p-1 rounded-xl flex items-center gap-1 text-xs">
              <button
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-lg transition-all ${
                  viewMode === 'table' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Vue Tableau"
              >
                <TableIcon className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('kanban')}
                className={`p-1.5 rounded-lg transition-all ${
                  viewMode === 'kanban' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Vue Kanban"
              >
                <KanbanIcon className="w-4 h-4" />
              </button>
              <button
                onClick={() => setViewMode('calendar')}
                className={`p-1.5 rounded-lg transition-all ${
                  viewMode === 'calendar' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600 hover:text-slate-900'
                }`}
                title="Vue Calendrier"
              >
                <CalendarIcon className="w-4 h-4" />
              </button>
            </div>

            {/* Export gouverné par rôle : Agent = ses activités ; Chef Service = lui ou son service ; Directrice = tout */}
            {!isDirector && !isChefService ? (
              <button
                type="button"
                onClick={() => handleOpenExport('mine')}
                className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                title="Exporter uniquement mes activités (Excel ou PDF)"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Exporter mes activités</span>
              </button>
            ) : (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setShowExportMenu(prev => !prev)}
                  className="px-3 py-1.5 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-2xs transition-colors cursor-pointer"
                  title="Choisir le périmètre d'exportation (Excel ou PDF)"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>Exporter</span>
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                </button>

                {showExportMenu && (
                  <>
                    <div
                      className="fixed inset-0 z-30"
                      onClick={() => setShowExportMenu(false)}
                    />
                    <div className="absolute right-0 mt-1.5 w-64 bg-white border border-slate-200 rounded-xl shadow-lg py-1.5 z-40 text-xs">
                      <button
                        type="button"
                        onClick={() => handleOpenExport('mine')}
                        className="w-full text-left px-3.5 py-2 hover:bg-slate-50 text-slate-800 font-semibold flex items-center justify-between cursor-pointer"
                      >
                        <span>Mes activités uniquement</span>
                        <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-slate-100 text-slate-600">
                          {applyActiveFilters(activities.filter(isOwnActivity)).length}
                        </span>
                      </button>

                      {isChefService && (
                        <button
                          type="button"
                          onClick={() => handleOpenExport('my_service')}
                          className="w-full text-left px-3.5 py-2 hover:bg-emerald-50 text-emerald-800 font-semibold flex items-center justify-between cursor-pointer border-t border-slate-100"
                        >
                          <span>Tout mon service</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-emerald-100 text-emerald-700">
                            {applyActiveFilters(activities.filter(isActivityInMyService)).length}
                          </span>
                        </button>
                      )}

                      {isDirector && (
                        <button
                          type="button"
                          onClick={() => handleOpenExport('all')}
                          className="w-full text-left px-3.5 py-2 hover:bg-blue-50 text-blue-800 font-semibold flex items-center justify-between cursor-pointer border-t border-slate-100"
                        >
                          <span>Toute la Direction (Tous)</span>
                          <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-100 text-blue-700">
                            {filteredActivities.length}
                          </span>
                        </button>
                      )}
                    </div>
                  </>
                )}
              </div>
            )}

            <button
              onClick={() => {
                setActivityToEdit(null);
                setIsCreateModalOpen(true);
              }}
              className="px-4 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>Nouvelle Activité</span>
            </button>
          </div>
        </div>

        {/* Sélecteur de périmètre pour le personnel (hors Directrice qui voit tout par défaut) */}
        {!isDirector && (
          <div className="bg-white p-2.5 rounded-xl border border-slate-200 shadow-xs flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setServiceScope('my_service');
                  setSelectedDept('all');
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  serviceScope === 'my_service'
                    ? 'bg-emerald-700 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>Activités de mon service ({currentUser.department || 'Mon service'})</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                    serviceScope === 'my_service'
                      ? 'bg-white/20 text-white'
                      : 'bg-white text-slate-700'
                  }`}
                >
                  {myServiceActivitiesCount}
                </span>
              </button>

              <button
                type="button"
                onClick={() => {
                  setServiceScope('other_services');
                  setSelectedDept('all');
                }}
                className={`px-3.5 py-2 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-2 ${
                  serviceScope === 'other_services'
                    ? 'bg-blue-700 text-white shadow-xs'
                    : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
                }`}
              >
                <span>Voir les activités des autres services</span>
                <span
                  className={`px-1.5 py-0.5 rounded-full text-[10px] font-extrabold ${
                    serviceScope === 'other_services'
                      ? 'bg-white/20 text-white'
                      : 'bg-white text-slate-700'
                  }`}
                >
                  {otherServicesActivitiesCount}
                </span>
              </button>
            </div>

            <span className="text-[11px] text-slate-500 font-medium px-1">
              {serviceScope === 'my_service'
                ? 'Affichage prioritaire sur votre service'
                : 'Consultation des activités des autres services de la DLVS'}
            </span>
          </div>
        )}

        {/* Bandeau Suivi de Performance & Alertes Automatiques de Délais */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <button
            type="button"
            onClick={() => setSelectedStatus(selectedStatus === 'en_retard' ? 'all' : 'en_retard')}
            className={`p-3.5 rounded-xl border text-left transition-all cursor-pointer flex items-center justify-between gap-2 ${
              perfStats.overdueList.length > 0
                ? 'bg-rose-50/90 border-rose-200 hover:border-rose-400'
                : 'bg-white border-slate-200 hover:border-slate-300'
            }`}
          >
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-rose-700 block">
                En retard (Auto)
              </span>
              <span className="text-xl font-black text-rose-700">{perfStats.overdueList.length}</span>
              <span className="text-[11px] text-rose-600/90 block">Cliquer pour filtrer</span>
            </div>
            <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-600 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5" />
            </div>
          </button>

          <div className="p-3.5 rounded-xl border bg-amber-50/70 border-amber-200 flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-amber-800 block">
                Échéance ≤ 3 jours
              </span>
              <span className="text-xl font-black text-amber-800">{perfStats.dueSoonList.length}</span>
              <span className="text-[11px] text-amber-700/90 block">À finaliser rapidement</span>
            </div>
            <div className="w-9 h-9 rounded-xl bg-amber-100 text-amber-700 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5" />
            </div>
          </div>

          <div className="p-3.5 rounded-xl border bg-emerald-50/70 border-emerald-200 flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-emerald-800 block">
                Respect des délais
              </span>
              <span className="text-xl font-black text-emerald-800">{perfStats.onTimeRate}%</span>
              <span className="text-[11px] text-emerald-700/90 block">
                {perfStats.onTimeCompleted}/{perfStats.completedCount} réalisée(s) à temps
              </span>
            </div>
            <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
          </div>

          <div className="p-3.5 rounded-xl border bg-blue-50/70 border-blue-200 flex items-center justify-between gap-2">
            <div>
              <span className="text-[10px] font-extrabold uppercase tracking-wider text-blue-800 block">
                Preuves de réalisation
              </span>
              <span className="text-xl font-black text-blue-800">
                {perfStats.withProofs}/{perfStats.completedCount}
              </span>
              <span className="text-[11px] text-blue-700/90 block">Activités justifiées</span>
            </div>
            <div className="w-9 h-9 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center shrink-0">
              <Paperclip className="w-5 h-5" />
            </div>
          </div>
        </div>

        {/* Alerte rouge actionnable si des activités sont en retard (Directrice -> Tous, Chef de service -> Son service) */}
        {perfStats.overdueList.length > 0 && (
          <div className="px-4 py-3 rounded-xl bg-rose-600 text-white flex flex-wrap items-center justify-between gap-3 shadow-sm">
            <div className="flex items-center gap-2.5 text-xs">
              <BellRing className="w-4 h-4 shrink-0 animate-pulse" />
              <span>
                <strong>Alerte Performance :</strong> {perfStats.overdueList.length} activité(s) ont dépassé leur délai d’exécution sans être déclarées réalisées.
              </span>
            </div>
            {(isDirector || isChefService) && (
              <button
                type="button"
                onClick={handleAlertOverdueViaChat}
                className="px-3 py-1.5 rounded-lg bg-white text-rose-700 hover:bg-rose-50 text-xs font-extrabold transition-colors cursor-pointer shrink-0"
              >
                {isDirector ? 'Alerter toutes les équipes via Messagerie' : 'Alerter mon service via Messagerie'}
              </button>
            )}
          </div>
        )}

        {/* Filter Bar (Section 9) */}
        <div className="bg-white p-4 rounded-xl border border-slate-200 shadow-xs space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-3 text-xs">
            {/* Search input */}
            <div className="lg:col-span-2 relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"

                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-600 focus:bg-white"
              />
            </div>

            {/* Filter Statut */}
            <div>
              <select
                value={selectedStatus}
                onChange={(e) => setSelectedStatus(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800"
              >
                <option value="all">Tous les statuts</option>
                <option value="a_faire">À faire</option>
                <option value="en_cours">En cours</option>
                <option value="en_attente">En attente</option>
                <option value="en_suspens">En suspens</option>
                <option value="termine">Terminé</option>
                <option value="en_retard">En retard</option>
              </select>
            </div>

            {/* Filter Priorité */}
            <div>
              <select
                value={selectedPriority}
                onChange={(e) => setSelectedPriority(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800"
              >
                <option value="all">Toutes priorités</option>
                <option value="urgente">Urgente</option>
                <option value="haute">Haute</option>
                <option value="moyenne">Moyenne</option>
                <option value="basse">Basse</option>
              </select>
            </div>

            {/* Filter Type */}
            <div>
              <select
                value={selectedType}
                onChange={(e) => setSelectedType(e.target.value)}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800"
              >
                <option value="all">Tous types</option>
                {types.map(t => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
            </div>

            {/* Filter Service (DLVS, SL, SVPS, SSMUR) */}
            <div>
              <select
                value={selectedDept}
                onChange={(e) => setSelectedDept(e.target.value)}
                disabled={!isDirector && serviceScope === 'my_service'}
                className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-200 rounded-lg font-medium text-slate-800 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                <option value="all">
                  {!isDirector && serviceScope === 'my_service'
                    ? currentUser.department || 'Mon service'
                    : !isDirector && serviceScope === 'other_services'
                    ? 'Tous les autres services'
                    : 'Tous les services'}
                </option>
                {(isDirector || !matchesUserService('Direction (DLVS)')) && (
                  <option value="Direction (DLVS)">Direction (DLVS)</option>
                )}
                {(isDirector || !matchesUserService('Service des Licences (SL)')) && (
                  <option value="Service des Licences (SL)">Service des Licences (SL)</option>
                )}
                {(isDirector || !matchesUserService('Service de la Vigilance des Produits de Santé (SVPS)')) && (
                  <option value="Service de la Vigilance des Produits de Santé (SVPS)">Service Vigilance Produits (SVPS)</option>
                )}
                {(isDirector || !matchesUserService('Service de la Surveillance du Marché (SSMUR)')) && (
                  <option value="Service de la Surveillance du Marché (SSMUR)">Service Surveillance Marché (SSMUR)</option>
                )}
              </select>
            </div>
          </div>

          {/* Filtres temporels (Jour, Mois, Année) */}
          <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
            <DatePeriodFilter
              selectedYear={yearFilter}
              onYearChange={setYearFilter}
              selectedMonth={monthFilter}
              onMonthChange={setMonthFilter}
              selectedDate={dateFilter}
              onDateChange={setDateFilter}
              years={availableYears}
            />

            <span className="text-xs text-slate-500 font-medium">
              Résultats : <strong className="text-slate-800 font-bold">{filteredActivities.length}</strong> activité(s)
            </span>
          </div>

          {/* Active filters indicators */}
          {hasActiveFilters && (
            <div className="flex items-center justify-between pt-2 border-t border-slate-100 text-xs text-slate-500">
              <span className="font-medium">
                {filteredActivities.length} activité(s) trouvée(s) sur {activities.length} au total
              </span>
              <button
                onClick={resetFilters}
                className="text-blue-600 hover:text-blue-800 font-semibold flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                Réinitialiser les filtres
              </button>
            </div>
          )}
        </div>

        {/* View Mode Switching */}
        {viewMode === 'table' && (
          <ActivityTable
            activities={filteredActivities}
            onSelect={(act) => setSelectedActivityDetail(act)}
            onEdit={(act) => {
              setActivityToEdit(act);
              setIsCreateModalOpen(true);
            }}
          />
        )}

        {viewMode === 'kanban' && (
          <ActivityKanban
            activities={filteredActivities}
            onSelect={(act) => setSelectedActivityDetail(act)}
          />
        )}

        {viewMode === 'calendar' && (
          <ActivityCalendar
            activities={filteredActivities}
            onSelect={(act) => setSelectedActivityDetail(act)}
          />
        )}

        {/* Modal Création / Édition */}
        <ActivityModal
          isOpen={isCreateModalOpen}
          onClose={() => setIsCreateModalOpen(false)}
          activityToEdit={activityToEdit}
        />

        {/* Modal Fiche Détaillée 5 Onglets Réactive */}
        <ActivityDetailModal
          activity={activeActivityDetail}
          onClose={() => setSelectedActivityDetail(null)}
          onEdit={(act) => {
            setSelectedActivityDetail(null);
            setActivityToEdit(act);
            setIsCreateModalOpen(true);
          }}
        />
      </div>
      {/* Modal d'export gouverné par rôle */}
      {exportModalConfig && (
        <ExportModal
          isOpen={Boolean(exportModalConfig)}
          onClose={() => setExportModalConfig(null)}
          config={exportModalConfig}
        />
      )}
    </AppLayout>
  );
}

export default function ActivitiesPage() {
  return (
    <Suspense fallback={<div className="p-8 text-xs text-slate-500">Chargement des activités...</div>}>
      <ActivitiesContent />
    </Suspense>
  );
}



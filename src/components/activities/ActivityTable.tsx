'use client';

import React, { useState } from 'react';
import { Activity } from '@/types';
import { Badge } from '@/components/ui/Badge';
import { UserAvatar } from '@/components/common/UserAvatar';
import { evaluateActivityPerformance, canEditActivity, getCompletionDeclaredAt } from '@/lib/activityPerformanceUtils';
import { 
  Eye, 
  Edit3, 
  Trash2, 
  Calendar, 
  ArrowUpDown, 
  Folder,
  Paperclip,
  AlertTriangle,
  Clock,
  CheckCircle2
} from 'lucide-react';
import { useApp } from '@/context/AppContext';

interface ActivityTableProps {
  activities: Activity[];
  onSelect: (activity: Activity) => void;
  onEdit: (activity: Activity) => void;
}

export const ActivityTable: React.FC<ActivityTableProps> = ({
  activities,
  onSelect,
  onEdit,
}) => {
  const { deleteActivity, currentUser, allUsers } = useApp();
  const [sortField, setSortField] = useState<keyof Activity>('due_date');
  const [sortAsc, setSortAsc] = useState<boolean>(true);
  const [groupBy, setGroupBy] = useState<'personnel' | 'service'>('personnel');
  const [globalQuickFilter, setGlobalQuickFilter] = useState<'all' | 'todo' | 'done'>('all');
  const [groupQuickFilters, setGroupQuickFilters] = useState<Record<string, 'all' | 'todo' | 'done'>>({});

  const getGroupFilter = (groupKey: string): 'all' | 'todo' | 'done' =>
    groupQuickFilters[groupKey] ?? globalQuickFilter;

  const setGroupFilter = (groupKey: string, mode: 'all' | 'todo' | 'done') => {
    setGroupQuickFilters(prev => ({ ...prev, [groupKey]: mode }));
  };

  const handleGlobalQuickFilter = (mode: 'all' | 'todo' | 'done') => {
    setGlobalQuickFilter(mode);
    setGroupQuickFilters({});
  };

  const filterByQuickMode = (items: Activity[], mode: 'all' | 'todo' | 'done'): Activity[] => {
    if (mode === 'todo') return items.filter(a => a.status !== 'termine' && a.status !== 'annule');
    if (mode === 'done') return items.filter(a => a.status === 'termine');
    return items;
  };

  const globalTodoCount = activities.filter(a => a.status !== 'termine' && a.status !== 'annule').length;
  const globalDoneCount = activities.filter(a => a.status === 'termine').length;

  const canDelete = currentUser.role === 'admin' || currentUser.role === 'chef_service';

  const handleSort = (field: keyof Activity) => {
    if (sortField === field) {
      setSortAsc(!sortAsc);
    } else {
      setSortField(field);
      setSortAsc(true);
    }
  };

  // Classement prioritaire : activités à faire / en cours / en retard en haut, terminées / annulées en bas
  const getStatusRank = (status: Activity['status']): number => {
    if (status === 'termine') return 2;
    if (status === 'annule') return 3;
    return 0;
  };

  const sortedActivities = [...activities].sort((a, b) => {
    const rankDiff = getStatusRank(a.status) - getStatusRank(b.status);
    if (rankDiff !== 0) return rankDiff;
    const aVal = a[sortField] || '';
    const bVal = b[sortField] || '';
    if (aVal < bVal) return sortAsc ? -1 : 1;
    if (aVal > bVal) return sortAsc ? 1 : -1;
    return 0;
  });

  // Regroupement par Personnel (par défaut) ou par Service
  const SERVICE_ORDER = [
    'Direction (DLVS)',
    'Service des Licences (SL)',
    'Service des Vigilances des Produits de Santé (SVPS)',
    'Service de la Surveillance du Marché (SSMUR)',
  ];

  const getInitials = (name: string) => {
    const cleaned = name.replace(/^(Dr\.|M\.|Mme\.?)\s*/i, '').trim();
    const parts = cleaned.split(/\s+/);
    return ((parts[0]?.[0] || '') + (parts[1]?.[0] || '')).toUpperCase() || 'AG';
  };

  interface ActivityGroup {
    key: string;
    title: string;
    subtitle?: string;
    avatarUrl?: string;
    items: Activity[];
  }

  const resolveManagerUser = (managerId?: string, managerName?: string) => {
    if (managerId) {
      const byId = allUsers.find(u => u.id === managerId);
      if (byId) return byId;
    }
    if (managerName) {
      const norm = managerName.trim().toLowerCase();
      return allUsers.find(u => u.full_name.trim().toLowerCase() === norm);
    }
    return undefined;
  };

  const resolveManagerName = (managerId?: string, managerName?: string): string => {
    const matched = resolveManagerUser(managerId, managerName);
    return matched?.full_name || managerName || 'Agent non assigné';
  };

  const normalizeDepartment = (dept: string | undefined, managerId?: string, managerName?: string): string => {
    if (!dept || dept.toLowerCase().includes('si réglementaire') || dept.toLowerCase().includes('si reglementaire')) {
      const userMatch = resolveManagerUser(managerId, managerName);
      return userMatch?.department || 'Direction (DLVS)';
    }
    const lower = dept.toLowerCase();
    if (lower.includes('svps') || lower.includes('vigilance')) {
      return 'Service des Vigilances des Produits de Santé (SVPS)';
    }
    return dept;
  };

  const groupedActivities: ActivityGroup[] = (() => {
    const map = new Map<string, ActivityGroup>();
    sortedActivities.forEach(a => {
      const cleanDept = normalizeDepartment(a.department, a.manager_id, a.manager_name);
      if (groupBy === 'personnel') {
        const userMatch = resolveManagerUser(a.manager_id, a.manager_name);
        const key = userMatch?.id || a.manager_id || a.manager_name || 'unassigned';
        const displayName = userMatch?.full_name || a.manager_name || 'Agent non assigné';
        if (!map.has(key)) {
          map.set(key, {
            key,
            title: displayName,
            subtitle: userMatch?.department || cleanDept,
            avatarUrl: userMatch?.avatar_url,
            items: [],
          });
        }
        map.get(key)!.items.push(a);
      } else {
        const key = cleanDept;
        if (!map.has(key)) {
          map.set(key, { key, title: key, items: [] });
        }
        map.get(key)!.items.push(a);
      }
    });

    const groups = Array.from(map.values());
    if (groupBy === 'personnel') {
      return groups.sort((a, b) => {
        const ua = allUsers.find(u => u.id === a.key || u.full_name === a.title);
        const ub = allUsers.find(u => u.id === b.key || u.full_name === b.title);
        const oa = ua?.order ?? 99;
        const ob = ub?.order ?? 99;
        if (oa !== ob) return oa - ob;
        return a.title.localeCompare(b.title);
      });
    }
    return groups.sort((a, b) => {
      const ia = SERVICE_ORDER.indexOf(a.key);
      const ib = SERVICE_ORDER.indexOf(b.key);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    });
  })();

  const totalCols = groupBy === 'personnel' ? 7 : 8;

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden w-full max-w-full">
      {/* Table Header Summary */}
      <div className="px-4 py-3 border-b border-slate-200 bg-slate-50/80 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="w-2 h-4 rounded-full bg-blue-600 shrink-0" />
          <h3 className="text-xs font-bold text-slate-800 uppercase tracking-wide">
            {groupBy === 'personnel'
              ? 'Plan Opérationnel des Activités par Personnel (DLVS)'
              : 'Plan Opérationnel des Activités par Service (DLVS)'}
          </h3>
          <span className="text-[11px] font-semibold text-blue-700 bg-blue-100/80 px-2 py-0.5 rounded-full shrink-0">
            {activities.length} activité(s) • {groupedActivities.length} {groupBy === 'personnel' ? 'agent(s)' : 'service(s)'}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-2.5 text-[11px] text-slate-500 font-medium">
          {/* Filtre rapide global : À faire / Réalisé / Tout */}
          <div className="inline-flex bg-white p-0.5 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => handleGlobalQuickFilter('todo')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                globalQuickFilter === 'todo' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              À faire ({globalTodoCount})
            </button>
            <button
              type="button"
              onClick={() => handleGlobalQuickFilter('done')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                globalQuickFilter === 'done' ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Réalisé ({globalDoneCount})
            </button>
            <button
              type="button"
              onClick={() => handleGlobalQuickFilter('all')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                globalQuickFilter === 'all' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Tout ({activities.length})
            </button>
          </div>

          {/* Bascule rapide Par Personnel / Par Service */}
          <div className="inline-flex bg-white p-0.5 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setGroupBy('personnel')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                groupBy === 'personnel' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Par Personnel
            </button>
            <button
              type="button"
              onClick={() => setGroupBy('service')}
              className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                groupBy === 'service' ? 'bg-slate-900 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              Par Service
            </button>
          </div>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-blue-500" />
            {activities.filter(a => a.status === 'en_cours').length} en cours
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-rose-500" />
            {activities.filter(a => evaluateActivityPerformance(a).isOverdue).length} en retard
          </span>
          <span className="flex items-center gap-1">
            <span className="w-2 h-2 rounded-full bg-emerald-500" />
            {activities.filter(a => a.status === 'termine').length} terminées
          </span>
        </div>
      </div>

      {/* =========================================================================
          VUE MOBILE & TABLETTE (< 1024px) : Cartes fluides 100% SANS défilement
          ========================================================================= */}
      <div className="block lg:hidden divide-y divide-slate-100">
        {sortedActivities.length === 0 ? (
          <div className="p-8 text-center text-slate-400 text-sm">
            Aucune activité ne correspond aux filtres appliqués.
          </div>
        ) : (
          groupedActivities.map((group) => {
            const lateCount = group.items.filter(a => evaluateActivityPerformance(a).isOverdue).length;
            const doneCount = group.items.filter(a => a.status === 'termine').length;
            return (
              <div key={group.key} className="p-3 bg-slate-50/50">
                {/* Group Header (Nom du personnel affiché une seule fois) */}
                <div className="flex items-center justify-between gap-2 py-2.5 px-3 mb-2 rounded-lg bg-slate-900 text-white text-xs font-bold">
                  <div className="flex items-center gap-2 min-w-0">
                    {groupBy === 'personnel' && (
                      <span className="w-6 h-6 rounded-full bg-emerald-500 text-white text-[10px] font-black flex items-center justify-center shrink-0">
                        {getInitials(group.title)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <span className="truncate block">{group.title}</span>
                      {group.subtitle && (
                        <span className="text-[10px] font-normal text-slate-300 truncate block">{group.subtitle}</span>
                      )}
                    </div>
                  </div>
                  <span className="text-[10px] font-semibold bg-white/20 px-2 py-0.5 rounded-full shrink-0">
                    {group.items.length} act. {doneCount > 0 ? `• ${doneCount} réalisée(s)` : ''} {lateCount > 0 ? `• ${lateCount} retard` : ''}
                  </span>
                </div>

                {/* Cards for items */}
                <div className="space-y-2.5">
                  {group.items.map((act) => {
                    const perf = evaluateActivityPerformance(act);
                    const isOverdue = perf.isOverdue;
                    return (
                      <div
                        key={act.id}
                        onClick={() => onSelect(act)}
                        className="p-3.5 bg-white rounded-xl border border-slate-200/90 shadow-2xs hover:border-blue-400 transition-all cursor-pointer space-y-2.5"
                      >
                        {/* Top: Code + Badges */}
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <span className="font-mono font-bold text-xs text-blue-700 bg-blue-50 px-2 py-0.5 rounded border border-blue-200">
                            {act.code}
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <Badge priority={act.priority} />
                            <Badge status={isOverdue ? 'en_retard' : act.status} />
                          </div>
                        </div>

                        {/* Title & Type */}
                        <div>
                          <h4 className="font-bold text-slate-900 text-xs sm:text-sm leading-snug">
                            {act.title}
                          </h4>
                          <div className="flex items-center gap-2 mt-1 text-[11px] text-slate-500 flex-wrap">
                            <span className="font-semibold text-slate-600">{act.activity_type}</span>
                            {act.associated_folder && (
                              <span className="flex items-center gap-1 text-slate-400">
                                • <Folder className="w-3 h-3" /> {act.associated_folder}
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Info details */}
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                          <div>
                            <span className="text-slate-400 block text-[10px] uppercase font-bold">
                              {groupBy === 'personnel' ? 'Service' : 'Responsable'}
                            </span>
                            <span className="font-semibold text-slate-800 truncate block">
                              {groupBy === 'personnel' ? act.department : act.manager_name}
                            </span>
                          </div>
                          <div>
                            <span className="text-slate-400 block text-[10px] uppercase font-bold">Échéance &amp; Délai</span>
                            <span className={`font-semibold flex items-center gap-1 ${isOverdue ? 'text-rose-600 font-bold' : 'text-slate-700'}`}>
                              <Calendar className="w-3 h-3 text-slate-400" />
                              {act.due_date} ({perf.plannedDays}j)
                            </span>
                          </div>
                        </div>

                        {/* Progress bar */}
                        <div className="space-y-1">
                          <div className="flex justify-between text-[10px] font-semibold text-slate-500">
                            <span>Avancement</span>
                            <span className="font-bold text-slate-700">{act.progress_percentage}%</span>
                          </div>
                          <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden">
                            <div
                              className={`h-1.5 rounded-full ${
                                act.status === 'termine' ? 'bg-emerald-500' : isOverdue ? 'bg-rose-500' : 'bg-blue-600'
                              }`}
                              style={{ width: `${act.progress_percentage}%` }}
                            />
                          </div>
                        </div>

                        {/* Action buttons */}
                        <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100" onClick={(e) => e.stopPropagation()}>
                          <button
                            onClick={() => onSelect(act)}
                            className="px-2.5 py-1 text-xs font-semibold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg flex items-center gap-1 transition-colors"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Détails</span>
                          </button>
                          {canEditActivity(currentUser, act) && (
                            <button
                              onClick={() => onEdit(act)}
                              className="px-2.5 py-1 text-xs font-semibold text-amber-800 bg-amber-50 hover:bg-amber-100 rounded-lg flex items-center gap-1 transition-colors"
                            >
                              <Edit3 className="w-3.5 h-3.5" />
                              <span>Modifier</span>
                            </button>
                          )}
                          {canDelete && canEditActivity(currentUser, act) && (
                            <button
                              onClick={() => {
                                if (confirm(`Confirmez-vous la suppression de l'activité ${act.code} ?`)) {
                                  deleteActivity(act.id);
                                }
                              }}
                              className="p-1 text-rose-500 hover:bg-rose-50 rounded-lg transition-colors"
                              title="Supprimer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* =========================================================================
          VUE DESKTOP (>= 1024px) : Tableau fluide 100% SANS barre de défilement
          ========================================================================= */}
      <div className="hidden lg:block w-full max-w-full">
        <table className="w-full text-xs text-left text-slate-800 table-fixed border-collapse">
          <thead className="bg-slate-100/90 text-slate-700 uppercase tracking-wider border-b-2 border-slate-300/80 text-[11px]">
            <tr className="divide-x divide-slate-200/90">
              <th 
                onClick={() => handleSort('code')}
                className="py-3 px-2.5 font-bold cursor-pointer hover:text-slate-900 transition-colors w-[15%] text-center"
              >
                <div className="flex items-center justify-center gap-1">
                  Code
                  <ArrowUpDown className="w-3 h-3" />
                </div>
              </th>
              <th 
                onClick={() => handleSort('title')}
                className={`py-3 px-2.5 font-bold cursor-pointer hover:text-slate-900 transition-colors ${groupBy === 'personnel' ? 'w-[38%]' : 'w-[29%]'}`}
              >
                <div className="flex items-center gap-1">
                  Titre & Périmètre
                  <ArrowUpDown className="w-3 h-3" />
                </div>
              </th>
              <th className="py-3 px-1.5 font-bold w-[8%] text-center">Priorité</th>
              <th 
                onClick={() => handleSort('status')}
                className="py-3 px-1.5 font-bold cursor-pointer hover:text-slate-900 transition-colors w-[10%] text-center"
              >
                <div className="flex items-center justify-center gap-1">
                  Statut
                  <ArrowUpDown className="w-3 h-3" />
                </div>
              </th>
              <th className="py-3 px-1.5 font-bold text-center w-[9%]">Avancement</th>
              {groupBy === 'service' && (
                <th className="py-3 px-2 font-bold w-[15%]">Responsable</th>
              )}
              <th 
                onClick={() => handleSort('due_date')}
                className={`py-3 px-2 font-bold cursor-pointer hover:text-slate-900 transition-colors ${groupBy === 'personnel' ? 'w-[15%]' : 'w-[11%]'}`}
              >
                <div className="flex items-center gap-1">
                  Échéance &amp; Délai
                  <ArrowUpDown className="w-3 h-3" />
                </div>
              </th>
              <th className="py-3 px-1.5 font-bold text-center w-[5%]"></th>
            </tr>
          </thead>

          <tbody className="divide-y divide-slate-200">
            {sortedActivities.length === 0 ? (
              <tr>
                <td colSpan={totalCols} className="py-12 text-center text-slate-400 text-sm">
                  Aucune activité ne correspond aux filtres appliqués.
                </td>
              </tr>
            ) : (
              groupedActivities.map((group) => {
                const lateCount = group.items.filter(a => evaluateActivityPerformance(a).isOverdue).length;
                const doneCount = group.items.filter(a => a.status === 'termine').length;
                const todoCount = group.items.filter(a => a.status !== 'termine' && a.status !== 'annule').length;
                const activeMode = getGroupFilter(group.key);
                const visibleItems = filterByQuickMode(group.items, activeMode);
                return (
                  <React.Fragment key={group.key}>
                    <tr className="table-group-row border-y border-slate-700/80">
                      <td colSpan={totalCols} className="py-2.5 px-3">
                        <div className="flex flex-wrap items-center justify-between gap-2.5">
                          <div className="flex items-center gap-2.5 min-w-0">
                            {groupBy === 'personnel' ? (
                              <UserAvatar
                                name={group.title}
                                avatarUrl={group.avatarUrl}
                                sizeClass="w-7 h-7"
                                textClass="text-[10px]"
                                bgClass="bg-emerald-500 text-white"
                                ringClass="ring-1 ring-white/40"
                              />
                            ) : (
                              <span className="w-1.5 h-4 rounded-full bg-blue-400 shrink-0" />
                            )}
                            <span className="font-extrabold text-white truncate">{group.title}</span>
                            {group.subtitle && (
                              <span className="text-[11px] font-normal text-slate-300 truncate hidden xl:inline">
                                — {group.subtitle}
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1.5 text-[10px] font-bold shrink-0">
                            <button
                              type="button"
                              onClick={() => setGroupFilter(group.key, 'todo')}
                              className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                                activeMode === 'todo'
                                  ? 'bg-blue-500 text-white shadow-xs'
                                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
                              }`}
                            >
                              À faire ({todoCount})
                            </button>
                            <button
                              type="button"
                              onClick={() => setGroupFilter(group.key, 'done')}
                              className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                                activeMode === 'done'
                                  ? 'bg-emerald-500 text-white shadow-xs'
                                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
                              }`}
                            >
                              Réalisé ({doneCount})
                            </button>
                            <button
                              type="button"
                              onClick={() => setGroupFilter(group.key, 'all')}
                              className={`px-2.5 py-1 rounded-full transition-colors cursor-pointer ${
                                activeMode === 'all'
                                  ? 'bg-white text-slate-900 shadow-xs'
                                  : 'bg-white/10 text-slate-200 hover:bg-white/20'
                              }`}
                            >
                              Tout ({group.items.length})
                            </button>
                            {lateCount > 0 && (
                              <span className="px-2 py-1 rounded-full bg-rose-500 text-white ml-1">
                                {lateCount} en retard
                              </span>
                            )}
                          </div>
                        </div>
                      </td>
                    </tr>
                    {visibleItems.length === 0 ? (
                      <tr>
                        <td colSpan={totalCols} className="py-4 px-4 text-center text-xs text-slate-400 italic bg-slate-50/40">
                          Aucune activité {activeMode === 'done' ? 'réalisée' : 'à faire'} pour {group.title}.
                        </td>
                      </tr>
                    ) : (
                      visibleItems.map((act) => {
                      const perf = evaluateActivityPerformance(act);
                      const isOverdue = perf.isOverdue;
                      return (
                        <tr
                          key={act.id}
                          className="divide-x divide-slate-200/75 even:bg-slate-50/50 hover:bg-blue-50/50 transition-colors cursor-pointer group"
                          onClick={() => onSelect(act)}
                        >
                          {/* Code */}
                          <td className="py-3 px-2 font-mono font-bold text-blue-700 align-top">
                            <span className="bg-blue-50 px-1.5 py-1 rounded border border-blue-200 block text-center break-all whitespace-normal text-[11px] leading-tight">
                              {act.code}
                            </span>
                          </td>

                          {/* Titre */}
                          <td className="py-3 px-2.5 align-top">
                            <p className="font-bold text-slate-900 group-hover:text-blue-700 transition-colors leading-snug break-words whitespace-normal">
                              {act.title}
                            </p>
                            <div className="flex flex-wrap items-center gap-1.5 mt-1 text-xs text-slate-500">
                              <span className="font-semibold text-slate-700">{act.activity_type}</span>
                              {act.associated_folder && (
                                <span className="flex items-center gap-1 text-slate-500 break-all">
                                  • <Folder className="w-3 h-3 shrink-0" /> {act.associated_folder}
                                </span>
                              )}
                            </div>
                          </td>

                          {/* Priorité */}
                          <td className="py-3 px-1.5 text-center align-top">
                            <Badge priority={act.priority} />
                          </td>

                          {/* Statut */}
                          <td className="py-3 px-1.5 text-center align-top">
                            <Badge status={isOverdue ? 'en_retard' : act.status} />
                          </td>

                          {/* Avancement */}
                          <td className="py-3 px-1.5 text-center align-top">
                            <div className="inline-flex flex-col items-center gap-1">
                              <span className="text-xs font-bold text-slate-700">
                                {act.progress_percentage}%
                              </span>
                              <div className="w-12 bg-slate-200 rounded-full h-1.5 overflow-hidden">
                                <div
                                  className={`h-1.5 rounded-full ${
                                    act.status === 'termine' ? 'bg-emerald-500' : isOverdue ? 'bg-rose-500' : 'bg-blue-600'
                                  }`}
                                  style={{ width: `${act.progress_percentage}%` }}
                                />
                              </div>
                            </div>
                          </td>

                          {/* Responsable (affiché uniquement en regroupement par Service) */}
                          {groupBy === 'service' && (
                            <td className="py-3 px-2 align-top">
                              <div className="flex items-start gap-1.5">
                                <UserAvatar
                                  name={resolveManagerName(act.manager_id, act.manager_name)}
                                  avatarUrl={resolveManagerUser(act.manager_id, act.manager_name)?.avatar_url}
                                  sizeClass="w-6 h-6 mt-0.5"
                                  textClass="text-[10px]"
                                  bgClass="bg-slate-200 text-slate-700"
                                />
                                <span className="font-medium text-slate-800 text-xs leading-snug break-words whitespace-normal">{resolveManagerName(act.manager_id, act.manager_name)}</span>
                              </div>
                            </td>
                          )}

                          {/* Échéance & Performance */}
                          <td className="py-3 px-2 align-top">
                            <div className={`flex items-center gap-1 font-semibold text-xs whitespace-nowrap ${isOverdue ? 'text-rose-600 font-bold' : 'text-slate-700'}`}>
                              <Calendar className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                              <span>{act.due_date}</span>
                              {perf.plannedDays > 0 && (
                                <span className="text-[10px] font-bold text-slate-400">({perf.plannedDays}j)</span>
                              )}
                            </div>
                            <div className="mt-1 flex flex-wrap items-center gap-1">
                              <span
                                className={`inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded leading-tight ${
                                  perf.tone === 'rose'
                                    ? 'bg-rose-50 text-rose-700 border border-rose-200'
                                    : perf.tone === 'amber'
                                    ? 'bg-amber-50 text-amber-800 border border-amber-200'
                                    : perf.tone === 'emerald'
                                    ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                    : 'bg-slate-100 text-slate-600'
                                }`}
                              >
                                {perf.tone === 'rose' && <AlertTriangle className="w-2.5 h-2.5 shrink-0" />}
                                {perf.tone === 'amber' && <Clock className="w-2.5 h-2.5 shrink-0" />}
                                {perf.tone === 'emerald' && <CheckCircle2 className="w-2.5 h-2.5 shrink-0" />}
                                <span>{perf.label}</span>
                              </span>
                              {perf.proofCount > 0 && (
                                <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 border border-blue-200">
                                  <Paperclip className="w-2.5 h-2.5" />
                                  {perf.proofCount}
                                </span>
                              )}
                            </div>
                            {perf.isCompleted && (
                              <div className="mt-1 space-y-0.5 text-[10px] text-slate-500">
                                {act.completed_at && (
                                  <div>
                                    Réalisée le : <strong className="text-slate-700">{act.completed_at.substring(0, 10)}</strong>
                                  </div>
                                )}
                                {(() => {
                                  const decl = getCompletionDeclaredAt(act);
                                  return decl ? (
                                    <div>
                                      Mis à jour le : <strong className="text-slate-600">{decl.substring(0, 10)}</strong>
                                    </div>
                                  ) : null;
                                })()}
                              </div>
                            )}
                          </td>

                          {/* Actions */}
                          <td className="py-3 px-1.5 text-center align-top" onClick={(e) => e.stopPropagation()}>
                            <div className="flex items-center justify-end gap-1">
                              <button
                                onClick={() => onSelect(act)}
                                className="p-1.5 text-slate-500 hover:text-blue-600 hover:bg-slate-100 rounded-md transition-colors"
                                title="Consulter la fiche"
                              >
                                <Eye className="w-3.5 h-3.5" />
                              </button>
                              {canEditActivity(currentUser, act) && (
                                <button
                                  onClick={() => onEdit(act)}
                                  className="p-1.5 text-slate-500 hover:text-amber-600 hover:bg-slate-100 rounded-md transition-colors"
                                  title="Modifier"
                                >
                                  <Edit3 className="w-3.5 h-3.5" />
                                </button>
                              )}
                              {canDelete && canEditActivity(currentUser, act) && (
                                <button
                                  onClick={() => {
                                    if (confirm(`Confirmez-vous la suppression de l'activité ${act.code} ?`)) {
                                      deleteActivity(act.id);
                                    }
                                  }}
                                  className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-slate-100 rounded-md transition-colors"
                                  title="Supprimer"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    }))}
                  </React.Fragment>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

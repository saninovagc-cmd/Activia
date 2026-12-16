'use client';

import React, { useState, useEffect, useMemo } from 'react';
import { Activity, ActivityStatus, ActivityType, PriorityLevel, Task } from '@/types';
import { useApp } from '@/context/AppContext';
import { addDaysToIsoDate, diffDaysIso, getTodayIsoDate } from '@/lib/activityPerformanceUtils';
import {
  ACTIVITY_CATALOG,
  OTHER_ACTIVITY_VALUE,
  findCatalogActivity,
} from '@/lib/activityCatalog';
import { X, Save, Calendar, Clock, Plus, Trash2, Users, ChevronDown, ListChecks } from 'lucide-react';

interface DraftSubActivity {
  tempId: string;
  title: string;
  description: string;
  assigneeId: string;
  priority: PriorityLevel;
  delayMode: 'days' | 'date';
  durationDays: number;
  dueDate: string;
}

interface ActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
  activityToEdit?: Activity | null;
}

const CUSTOM_TITLES_STORAGE_KEY = 'activia_custom_activity_titles';

const loadStoredCustomTitles = (): string[] => {
  if (typeof window === 'undefined') return [];
  try {
    const raw = localStorage.getItem(CUSTOM_TITLES_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((t): t is string => typeof t === 'string' && t.trim().length > 0) : [];
  } catch {
    return [];
  }
};

const persistCustomTitle = (rawTitle: string): string[] => {
  const clean = rawTitle.trim();
  if (!clean || findCatalogActivity(clean)) return loadStoredCustomTitles();
  const existing = loadStoredCustomTitles();
  const exists = existing.some(t => t.trim().toLowerCase() === clean.toLowerCase());
  const next = exists ? existing : [...existing, clean];
  try {
    localStorage.setItem(CUSTOM_TITLES_STORAGE_KEY, JSON.stringify(next));
  } catch {}
  return next;
};

export const ActivityModal: React.FC<ActivityModalProps> = ({
  isOpen,
  onClose,
  activityToEdit,
}) => {
  const { allUsers, currentUser, activities, addActivity, updateActivity, addTask, showToast } = useApp();
  const [savedCustomTitles, setSavedCustomTitles] = useState<string[]>([]);

  // Liste dynamique des activités personnalisées déjà saisies via "Autre" (locales + base Supabase)
  const customActivityTitles = useMemo(() => {
    const map = new Map<string, string>();
    const addCandidate = (raw?: string) => {
      const clean = (raw || '').trim();
      if (!clean) return;
      if (findCatalogActivity(clean)) return;
      const key = clean.toLowerCase();
      if (!map.has(key)) map.set(key, clean);
    };
    savedCustomTitles.forEach(addCandidate);
    activities.forEach(a => addCandidate(a.title));
    return Array.from(map.values()).sort((a, b) => a.localeCompare(b, 'fr'));
  }, [savedCustomTitles, activities]);

  const [selectedCatalogTitle, setSelectedCatalogTitle] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [activityType, setActivityType] = useState<ActivityType>('Réglementaire');
  const [customActivityType, setCustomActivityType] = useState('');
  const [priority, setPriority] = useState<PriorityLevel>('moyenne');
  const [status, setStatus] = useState<ActivityStatus>('a_faire');
  const [progress, setProgress] = useState(0);
  const [department, setDepartment] = useState('');
  const [managerId, setManagerId] = useState('');
  const [collaboratorIds, setCollaboratorIds] = useState<string[]>([]);
  const [showCollabDropdown, setShowCollabDropdown] = useState(false);
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [completedAt, setCompletedAt] = useState('');
  const [delayMode, setDelayMode] = useState<'date' | 'days'>('days');
  const [durationDays, setDurationDays] = useState<number>(7);
  const [associatedFolder, setAssociatedFolder] = useState('');

  // Sous-activités dynamiques
  const [hasSubActivities, setHasSubActivities] = useState(false);
  const [subActivities, setSubActivities] = useState<DraftSubActivity[]>([]);

  const departments = [
    'Direction (DLVS)',
    'Service des Licences (SL)',
    'Service de la Vigilance des Produits de Santé (SVPS)',
    'Service de la Surveillance du Marché (SSMUR)',
  ];

  const activityTypes: ActivityType[] = [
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

  useEffect(() => {
    if (isOpen) {
      setSavedCustomTitles(loadStoredCustomTitles());
    }
    if (activityToEdit) {
      const match = findCatalogActivity(activityToEdit.title);
      if (match) {
        setSelectedCatalogTitle(match.title);
      } else {
        const customMatch = customActivityTitles.find(
          t => t.trim().toLowerCase() === activityToEdit.title.trim().toLowerCase()
        );
        setSelectedCatalogTitle(customMatch || OTHER_ACTIVITY_VALUE);
      }
      setTitle(activityToEdit.title);
      setDescription(activityToEdit.description);
      const isKnownType = activityTypes.includes(activityToEdit.activity_type);
      if (isKnownType) {
        setActivityType(activityToEdit.activity_type);
        setCustomActivityType('');
      } else {
        setActivityType('Autre');
        setCustomActivityType(activityToEdit.activity_type || '');
      }
      setPriority(activityToEdit.priority);
      setStatus(activityToEdit.status);
      setProgress(activityToEdit.progress_percentage);
      setDepartment(activityToEdit.department);
      setManagerId(activityToEdit.manager_id);
      setCollaboratorIds((activityToEdit.collaborators || []).map(c => c.id));
      setShowCollabDropdown(false);
      setStartDate(activityToEdit.start_date);
      setDueDate(activityToEdit.due_date);
      setCompletedAt(activityToEdit.completed_at ? activityToEdit.completed_at.substring(0, 10) : '');
      setDurationDays(Math.max(1, diffDaysIso(activityToEdit.start_date, activityToEdit.due_date)));
      setDelayMode('date');
      setAssociatedFolder(activityToEdit.associated_folder || '');
      setHasSubActivities(false);
      setSubActivities([]);
    } else {
      const today = new Date().toISOString().split('T')[0];
      setSelectedCatalogTitle('');
      setTitle('');
      setDescription('');
      setActivityType('Réglementaire');
      setCustomActivityType('');
      setPriority('moyenne');
      setStatus('a_faire');
      setProgress(0);
      setDepartment(currentUser.department || 'Direction (DLVS)');
      setManagerId(currentUser.id);
      setCollaboratorIds([]);
      setShowCollabDropdown(false);
      setStartDate(today);
      setDurationDays(7);
      setDueDate(addDaysToIsoDate(today, 7));
      setCompletedAt('');
      setDelayMode('days');
      setAssociatedFolder('');
      setHasSubActivities(false);
      setSubActivities([]);
    }
  }, [activityToEdit, currentUser, isOpen]);

  if (!isOpen) return null;

  const visibleUsers = allUsers.filter(u => !u.is_hidden);

  const createEmptySubActivity = (): DraftSubActivity => {
    const defaultDays = Math.min(3, Math.max(1, durationDays || 3));
    return {
      tempId: `sub-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: '',
      description: '',
      assigneeId: managerId || currentUser.id,
      priority: 'moyenne',
      delayMode: 'days',
      durationDays: defaultDays,
      dueDate: addDaysToIsoDate(startDate || new Date().toISOString().split('T')[0], defaultDays),
    };
  };

  const handleToggleSubActivities = (checked: boolean) => {
    setHasSubActivities(checked);
    if (checked && subActivities.length === 0) {
      setSubActivities([createEmptySubActivity()]);
    }
  };

  const addSubActivityRow = () => {
    setSubActivities(prev => [...prev, createEmptySubActivity()]);
  };

  const updateSubActivityRow = (tempId: string, patch: Partial<DraftSubActivity>) => {
    setSubActivities(prev => prev.map(s => (s.tempId === tempId ? { ...s, ...patch } : s)));
  };

  const removeSubActivityRow = (tempId: string) => {
    setSubActivities(prev => prev.filter(s => s.tempId !== tempId));
  };

  const toggleCollaborator = (uid: string) => {
    setCollaboratorIds(prev => (prev.includes(uid) ? prev.filter(id => id !== uid) : [...prev, uid]));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanTitle = title.trim();
    if (!cleanTitle) return;

    // Enregistrer automatiquement toute nouvelle activité saisie via "Autre" pour la proposer dans la liste déroulante
    if (!findCatalogActivity(cleanTitle)) {
      setSavedCustomTitles(persistCustomTitle(cleanTitle));
    }

    const manager = allUsers.find(u => u.id === managerId) || currentUser;
    const collaborators = collaboratorIds
      .filter(id => id !== manager.id)
      .map(id => {
        const u = allUsers.find(user => user.id === id);
        return u ? { id: u.id, name: u.full_name } : null;
      })
      .filter((c): c is { id: string; name: string } => c !== null);

    const validDraftSubs = hasSubActivities
      ? subActivities.filter(s => s.title.trim().length > 0)
      : [];

    const finalActivityType: ActivityType =
      activityType === 'Autre' && customActivityType.trim()
        ? customActivityType.trim()
        : activityType;

    if (activityToEdit) {
      const todayIso = getTodayIsoDate();
      const hasCompletedDate = completedAt.trim().length > 0;
      if (hasCompletedDate && completedAt.trim() > todayIso) {
        showToast('error', `La date de réalisation ne peut pas dépasser la date du jour (${todayIso}).`);
        return;
      }
      const finalStatus: ActivityStatus = hasCompletedDate ? 'termine' : status;
      const finalProgress = hasCompletedDate ? 100 : progress;
      const declaredNow = new Date().toISOString().replace('T', ' ').substring(0, 16);
      const prevCompleted = activityToEdit.completed_at ? activityToEdit.completed_at.substring(0, 10) : '';
      const completionChanged = hasCompletedDate && completedAt.trim() !== prevCompleted;

      updateActivity(activityToEdit.id, {
        title: cleanTitle,
        description,
        activity_type: finalActivityType,
        priority,
        status: finalStatus,
        progress_percentage: finalProgress,
        department,
        manager_id: manager.id,
        manager_name: manager.full_name,
        collaborators,
        start_date: startDate,
        due_date: dueDate,
        completed_at: hasCompletedDate ? completedAt.trim() : undefined,
        ...(completionChanged ? { completion_declared_at: declaredNow } : {}),
        associated_folder: associatedFolder,
      });
      validDraftSubs.forEach(s => {
        const assignee = allUsers.find(u => u.id === s.assigneeId) || manager;
        addTask({
          activity_id: activityToEdit.id,
          title: s.title.trim(),
          description: s.description.trim(),
          assignee_id: assignee.id,
          assignee_name: assignee.full_name,
          priority: s.priority,
          status: 'a_faire',
          due_date: s.dueDate || dueDate,
        });
      });
    } else {
      const preparedTasks: Task[] = validDraftSubs.map(s => {
        const assignee = allUsers.find(u => u.id === s.assigneeId) || manager;
        return {
          id: '',
          activity_id: '',
          title: s.title.trim(),
          description: s.description.trim(),
          assignee_id: assignee.id,
          assignee_name: assignee.full_name,
          priority: s.priority,
          status: 'a_faire',
          due_date: s.dueDate || dueDate,
          created_at: new Date().toISOString().split('T')[0],
        };
      });

      addActivity({
        title,
        description,
        activity_type: finalActivityType,
        priority,
        status,
        progress_percentage: progress,
        department,
        manager_id: manager.id,
        manager_name: manager.full_name,
        collaborators,
        start_date: startDate,
        due_date: dueDate,
        associated_folder: associatedFolder,
        tasks: preparedTasks,
      });
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Modal Header */}
        <div className="p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-slate-900">
              {activityToEdit ? `Modifier l'activité ${activityToEdit.code}` : 'Créer une nouvelle activité'}
            </h3>
            <p className="text-xs text-slate-500">
              Enregistrement dans le registre centralisé ACTIVIA
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Modal Form */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          {/* Activité à réaliser : Liste déroulante standardisée par service + option Autre */}
          <div className="space-y-2.5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Activité à réaliser (Référentiel DLVS) <span className="text-rose-500">*</span>
              </label>
              <select
                required
                value={selectedCatalogTitle}
                onChange={(e) => {
                  const val = e.target.value;
                  setSelectedCatalogTitle(val);
                  if (val === OTHER_ACTIVITY_VALUE) {
                    setTitle('');
                  } else {
                    setTitle(val);
                    const catalogItem = findCatalogActivity(val);
                    if (catalogItem) {
                      setDepartment(catalogItem.department);
                      setActivityType(catalogItem.defaultType);
                    }
                  }
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-semibold focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
              >
                <option value="">-- Sélectionner une grande activité du service --</option>
                {ACTIVITY_CATALOG.map((group) => (
                  <optgroup key={group.serviceKey} label={`── ${group.serviceLabel} ──`}>
                    {group.items.map((item) => (
                      <option key={item.title} value={item.title}>
                        {item.title}
                      </option>
                    ))}
                  </optgroup>
                ))}
                {customActivityTitles.length > 0 && (
                  <optgroup label="── Activités ajoutées par le personnel ──">
                    {customActivityTitles.map((customTitle) => (
                      <option key={customTitle} value={customTitle}>
                        {customTitle}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="── Autre activité ──">
                  <option value={OTHER_ACTIVITY_VALUE}>Autre (saisir un intitulé personnalisé)</option>
                </optgroup>
              </select>
            </div>

            {selectedCatalogTitle === OTHER_ACTIVITY_VALUE && (
              <div className="p-3 rounded-xl bg-amber-50/70 border border-amber-200">
                <label className="block text-xs font-bold text-amber-900 mb-1">
                  Précisez l’intitulé de l’activité <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  required
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Saisissez l’intitulé précis de l’activité..."
                  className="w-full px-3 py-2 bg-white border border-amber-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              </div>
            )}

            {/* Case à cocher : Sous-activités */}
            <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-3">
              <label className="flex items-center justify-between gap-2 cursor-pointer select-none">
                <span className="flex items-center gap-2 font-bold text-slate-800 text-xs">
                  <input
                    type="checkbox"
                    checked={hasSubActivities}
                    onChange={(e) => handleToggleSubActivities(e.target.checked)}
                    className="w-4 h-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 cursor-pointer"
                  />
                  <ListChecks className="w-4 h-4 text-emerald-600" />
                  <span>
                    {activityToEdit
                      ? 'Ajouter de nouvelles sous-activités à cette activité'
                      : 'Cette activité comporte des sous-activités'}
                  </span>
                </span>
                {hasSubActivities && (
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800">
                    {subActivities.length} sous-activité(s)
                  </span>
                )}
              </label>

              {hasSubActivities && (
                <div className="space-y-2.5 pt-2 border-t border-slate-200">
                  {subActivities.map((sub, idx) => (
                    <div
                      key={sub.tempId}
                      className="p-3 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-extrabold text-emerald-700 uppercase tracking-wide">
                          Sous-activité #{idx + 1}
                        </span>
                        <button
                          type="button"
                          onClick={() => removeSubActivityRow(sub.tempId)}
                          className="p-1 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-md transition-colors cursor-pointer"
                          title="Supprimer cette sous-activité"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        <div className="sm:col-span-2">
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Intitulé de la sous-activité <span className="text-rose-500">*</span>
                          </label>
                          <input
                            type="text"
                            required={hasSubActivities}
                            value={sub.title}
                            onChange={(e) => updateSubActivityRow(sub.tempId, { title: e.target.value })}
                            placeholder="Ex: Préparer les convocations, collecter les dossiers, rédiger le PV..."
                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-medium focus:bg-white focus:border-emerald-500 focus:outline-none"
                          />
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Agent chargé
                          </label>
                          <select
                            value={sub.assigneeId}
                            onChange={(e) => updateSubActivityRow(sub.tempId, { assigneeId: e.target.value })}
                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-medium"
                          >
                            {visibleUsers.map(u => (
                              <option key={u.id} value={u.id}>
                                {u.full_name}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                            Priorité
                          </label>
                          <select
                            value={sub.priority}
                            onChange={(e) => updateSubActivityRow(sub.tempId, { priority: e.target.value as PriorityLevel })}
                            className="w-full px-2.5 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-medium"
                          >
                            <option value="basse">Basse</option>
                            <option value="moyenne">Moyenne</option>
                            <option value="haute">Haute</option>
                            <option value="urgente">Urgente</option>
                          </select>
                        </div>

                        {/* Délai de la sous-activité : Nombre de jours OU Date limite */}
                        <div className="sm:col-span-2 p-2.5 rounded-lg bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2">
                          <div className="inline-flex bg-white rounded-md p-0.5 border border-slate-200">
                            <button
                              type="button"
                              onClick={() => updateSubActivityRow(sub.tempId, { delayMode: 'days' })}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                sub.delayMode === 'days' ? 'bg-emerald-600 text-white' : 'text-slate-600'
                              }`}
                            >
                              Nb de jours
                            </button>
                            <button
                              type="button"
                              onClick={() => updateSubActivityRow(sub.tempId, { delayMode: 'date' })}
                              className={`px-2 py-0.5 rounded text-[10px] font-bold cursor-pointer ${
                                sub.delayMode === 'date' ? 'bg-emerald-600 text-white' : 'text-slate-600'
                              }`}
                            >
                              Date limite
                            </button>
                          </div>

                          {sub.delayMode === 'days' ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="number"
                                min={0}
                                max={365}
                                value={sub.durationDays}
                                onChange={(e) => {
                                  const d = Math.max(0, parseInt(e.target.value || '0', 10) || 0);
                                  updateSubActivityRow(sub.tempId, {
                                    durationDays: d,
                                    dueDate: addDaysToIsoDate(startDate || new Date().toISOString().split('T')[0], d),
                                  });
                                }}
                                className="w-20 px-2 py-1 bg-white border border-emerald-300 rounded-md font-bold text-slate-900"
                              />
                              <span className="text-[11px] font-semibold text-slate-600">
                                jour(s) → <strong>{sub.dueDate}</strong>
                              </span>
                            </div>
                          ) : (
                            <input
                              type="date"
                              value={sub.dueDate}
                              onChange={(e) => {
                                const nd = e.target.value;
                                updateSubActivityRow(sub.tempId, {
                                  dueDate: nd,
                                  durationDays: Math.max(0, diffDaysIso(startDate || new Date().toISOString().split('T')[0], nd)),
                                });
                              }}
                              className="px-2 py-1 bg-white border border-emerald-300 rounded-md font-bold text-slate-900"
                            />
                          )}
                        </div>
                      </div>
                    </div>
                  ))}

                  <button
                    type="button"
                    onClick={addSubActivityRow}
                    className="w-full py-2 rounded-xl border border-dashed border-emerald-400 bg-emerald-50/60 hover:bg-emerald-100/70 text-emerald-800 font-bold text-xs flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Ajouter une autre sous-activité
                  </button>
                </div>
              )}
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Description & Objectifs
            </label>
            <textarea
              rows={3}

              value={description}
              onChange={(e) => setDescription(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
            />
          </div>

          {/* Type & Priorité */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Type de mission <span className="text-rose-500">*</span>
              </label>
              <select
                value={activityType}
                onChange={(e) => {
                  const val = e.target.value as ActivityType;
                  setActivityType(val);
                  if (val !== 'Autre') setCustomActivityType('');
                }}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-900"
              >
                {activityTypes.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
              {activityType === 'Autre' && (
                <input
                  type="text"
                  required
                  value={customActivityType}
                  onChange={(e) => setCustomActivityType(e.target.value)}
                  placeholder="Précisez le type de mission..."
                  className="mt-2 w-full px-3 py-2 bg-amber-50 border border-amber-300 rounded-lg text-slate-900 font-medium focus:bg-white focus:ring-2 focus:ring-amber-500 focus:outline-none"
                />
              )}
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Priorité
              </label>
              <select
                value={priority}
                onChange={(e) => setPriority(e.target.value as PriorityLevel)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-900"
              >
                <option value="basse">Basse</option>
                <option value="moyenne">Moyenne</option>
                <option value="haute">Haute</option>
                <option value="urgente">Urgente</option>
              </select>
            </div>
          </div>

          {/* Département & Responsable */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Service concerné <span className="text-rose-500">*</span>
              </label>
              <select
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-900"
              >
                {departments.map((d) => (
                  <option key={d} value={d}>{d}</option>
                ))}
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between gap-2 mb-1">
                <label className="block text-xs font-semibold text-slate-700">
                  Responsable pilote <span className="text-rose-500">*</span>
                </label>
                <div className="inline-flex bg-slate-100 rounded-md p-0.5 border border-slate-200">
                  <button
                    type="button"
                    onClick={() => setManagerId(currentUser.id)}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                      managerId === currentUser.id ? 'bg-emerald-600 text-white' : 'text-slate-600 hover:bg-white'
                    }`}
                  >
                    Moi-même
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (managerId === currentUser.id) {
                        const other = visibleUsers.find(u => u.id !== currentUser.id);
                        if (other) setManagerId(other.id);
                      }
                    }}
                    className={`px-2 py-0.5 rounded text-[10px] font-bold transition-colors cursor-pointer ${
                      managerId !== currentUser.id ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-white'
                    }`}
                  >
                    Autre agent
                  </button>
                </div>
              </div>
              <select
                value={managerId}
                onChange={(e) => setManagerId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-900"
              >
                {visibleUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} {u.id === currentUser.id ? '(Moi-même)' : ''} — {u.role_label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* Agents impliqués (Collaborateurs) — Liste déroulante avec cases à cocher */}
          <div className="relative">
            <label className="block text-xs font-semibold text-slate-700 mb-1 flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-blue-600" />
              Agents impliqués (Collaborateurs — optionnel)
            </label>
            <button
              type="button"
              onClick={() => setShowCollabDropdown(!showCollabDropdown)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 hover:border-blue-400 rounded-lg text-left flex items-center justify-between gap-2 transition-colors cursor-pointer"
            >
              <span className="text-slate-700 font-medium truncate">
                {collaboratorIds.length === 0
                  ? 'Cocher les agents impliqués dans cette activité...'
                  : `${collaboratorIds.length} agent(s) impliqué(s) sélectionné(s)`}
              </span>
              <ChevronDown className={`w-4 h-4 text-slate-500 transition-transform ${showCollabDropdown ? 'rotate-180' : ''}`} />
            </button>

            {showCollabDropdown && (
              <div className="mt-1.5 max-h-48 overflow-y-auto bg-white border border-slate-300 rounded-xl shadow-lg p-2 space-y-1">
                {visibleUsers
                  .filter(u => u.id !== managerId)
                  .map(u => {
                    const checked = collaboratorIds.includes(u.id);
                    return (
                      <label
                        key={u.id}
                        className={`flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg cursor-pointer transition-colors ${
                          checked ? 'bg-blue-50 text-blue-900' : 'hover:bg-slate-50 text-slate-700'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleCollaborator(u.id)}
                          className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                        />
                        <div className="min-w-0 flex-1">
                          <span className="font-bold text-xs block truncate">{u.full_name}</span>
                          <span className="text-[10px] text-slate-500 block truncate">{u.department}</span>
                        </div>
                      </label>
                    );
                  })}
              </div>
            )}

            {collaboratorIds.length > 0 && (
              <div className="flex flex-wrap gap-1.5 mt-2">
                {collaboratorIds
                  .filter(id => id !== managerId)
                  .map(id => {
                    const u = visibleUsers.find(user => user.id === id);
                    if (!u) return null;
                    return (
                      <span
                        key={id}
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-semibold"
                      >
                        {u.full_name}
                        <button
                          type="button"
                          onClick={() => toggleCollaborator(id)}
                          className="hover:text-rose-600 cursor-pointer"
                          title="Retirer"
                        >
                          <X className="w-3 h-3" />
                        </button>
                      </span>
                    );
                  })}
              </div>
            )}
          </div>

          {/* Statut & Avancement */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Statut
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as ActivityStatus)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-900"
              >
                <option value="a_faire">À faire</option>
                <option value="en_cours">En cours</option>
                <option value="en_attente">En attente</option>
                <option value="en_suspens">En suspens</option>
                <option value="termine">Terminé</option>
                <option value="en_retard">En retard</option>
                <option value="annule">Annulé</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Pourcentage d’avancement : {progress}%
              </label>
              <input
                type="range"
                min="0"
                max="100"
                step="5"
                value={progress}
                onChange={(e) => setProgress(Number(e.target.value))}
                className="w-full h-2 bg-slate-200 rounded-lg cursor-pointer accent-blue-600 mt-2"
              />
            </div>
          </div>

          {/* Date réelle de réalisation (modifiable même si l'activité est déjà passée en retard) */}
          {activityToEdit && (
            <div className="p-3.5 rounded-xl bg-emerald-50/70 border border-emerald-200 space-y-2">
              <label className="block text-xs font-bold text-emerald-900">
                Date effective de réalisation (optionnel — bascule automatiquement le statut en « Terminé »)
              </label>
              <div className="flex flex-wrap items-center gap-2">
                <input
                  type="date"
                  max={getTodayIsoDate()}
                  value={completedAt}
                  onChange={(e) => {
                    const val = e.target.value;
                    const todayIso = getTodayIsoDate();
                    if (val && val > todayIso) {
                      showToast('error', `Impossible de choisir une date future (maximum : ${todayIso}).`);
                      setCompletedAt(todayIso);
                      setStatus('termine');
                      setProgress(100);
                      return;
                    }
                    setCompletedAt(val);
                    if (val) {
                      setStatus('termine');
                      setProgress(100);
                    }
                  }}
                  className="px-3 py-1.5 bg-white border border-emerald-300 rounded-lg text-slate-900 font-semibold"
                />
                {completedAt && (
                  <button
                    type="button"
                    onClick={() => setCompletedAt('')}
                    className="px-2.5 py-1.5 text-[11px] font-semibold text-slate-600 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
                  >
                    Effacer la date
                  </button>
                )}
              </div>
              {completedAt && dueDate && (
                <p className="text-[11px] font-semibold">
                  {diffDaysIso(dueDate, completedAt) <= 0 ? (
                    <span className="text-emerald-700">
                      Statut recalculé : Réalisée dans les délais (échéance : {dueDate}). La date du jour sera enregistrée comme date de mise à jour.
                    </span>
                  ) : (
                    <span className="text-amber-700">
                      Statut recalculé : Réalisée hors délai (+{diffDaysIso(dueDate, completedAt)}j). La date du jour sera enregistrée comme date de mise à jour.
                    </span>
                  )}
                </p>
              )}
            </div>
          )}

          {/* Délai d'exécution : Date limite OU Nombre de jours */}
          <div className="p-4 rounded-xl bg-blue-50/60 border border-blue-200/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                Délai d’exécution de l’activité <span className="text-rose-500">*</span>
              </span>
              <div className="inline-flex bg-white rounded-lg p-0.5 border border-blue-200">
                <button
                  type="button"
                  onClick={() => setDelayMode('days')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    delayMode === 'days' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Nombre de jours
                </button>
                <button
                  type="button"
                  onClick={() => setDelayMode('date')}
                  className={`px-2.5 py-1 rounded-md text-[11px] font-bold transition-colors cursor-pointer ${
                    delayMode === 'date' ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  Date de réalisation
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Date de début
                </label>
                <input
                  type="date"
                  required
                  value={startDate}
                  onChange={(e) => {
                    const nextStart = e.target.value;
                    setStartDate(nextStart);
                    if (delayMode === 'days') {
                      setDueDate(addDaysToIsoDate(nextStart, durationDays));
                    } else if (dueDate) {
                      setDurationDays(Math.max(0, diffDaysIso(nextStart, dueDate)));
                    }
                  }}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                />
              </div>

              {delayMode === 'days' ? (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Durée allouée (en jours) <span className="text-rose-500">*</span>
                  </label>
                  <div className="flex items-center gap-1.5">
                    <input
                      type="number"
                      min={0}
                      max={365}
                      required
                      value={durationDays}
                      onChange={(e) => {
                        const d = Math.max(0, parseInt(e.target.value || '0', 10) || 0);
                        setDurationDays(d);
                        setDueDate(addDaysToIsoDate(startDate, d));
                      }}
                      className="w-full px-3 py-2 bg-white border border-blue-300 rounded-lg text-slate-900 font-bold focus:ring-2 focus:ring-blue-600 focus:outline-none"
                    />
                    <span className="text-[11px] font-bold text-slate-500 shrink-0">jour(s)</span>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Date limite de réalisation <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => {
                      const nextDue = e.target.value;
                      setDueDate(nextDue);
                      setDurationDays(Math.max(0, diffDaysIso(startDate, nextDue)));
                    }}
                    className="w-full px-3 py-2 bg-white border border-blue-300 rounded-lg text-slate-900 font-bold focus:ring-2 focus:ring-blue-600 focus:outline-none"
                  />
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Dossier associé (Réf.)
                </label>
                <input
                  type="text"
                  value={associatedFolder}
                  onChange={(e) => setAssociatedFolder(e.target.value)}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                />
              </div>
            </div>

            {/* Raccourcis de durée + Résumé calculé */}
            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-blue-200/70">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold text-slate-500">Raccourcis :</span>
                {[1, 3, 5, 7, 15, 30].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setDelayMode('days');
                      setDurationDays(preset);
                      setDueDate(addDaysToIsoDate(startDate, preset));
                    }}
                    className={`px-2 py-0.5 rounded-md text-[10px] font-bold border transition-colors cursor-pointer ${
                      durationDays === preset
                        ? 'bg-blue-600 text-white border-blue-600'
                        : 'bg-white text-slate-600 border-slate-200 hover:border-blue-400'
                    }`}
                  >
                    {preset}j
                  </button>
                ))}
              </div>
              <div className="text-[11px] font-bold text-blue-800 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                <span>
                  Échéance fixée au <strong>{dueDate || '—'}</strong> ({durationDays} jour{durationDays > 1 ? 's' : ''})
                </span>
              </div>
            </div>
          </div>

          {/* Modal Footer */}
          <div className="pt-4 border-t border-slate-200 flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-medium rounded-xl transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-semibold rounded-xl flex items-center gap-2 shadow-xs transition-colors"
            >
              <Save className="w-4 h-4" />
              {activityToEdit ? 'Enregistrer les modifications' : 'Créer l’activité'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};


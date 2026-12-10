'use client';

import React, { useState, useEffect } from 'react';
import { Activity, ActivityStatus, ActivityType, PriorityLevel } from '@/types';
import { useApp } from '@/context/AppContext';
import { addDaysToIsoDate, diffDaysIso } from '@/lib/activityPerformanceUtils';
import {
  ACTIVITY_CATALOG,
  OTHER_ACTIVITY_VALUE,
  findCatalogActivity,
} from '@/lib/activityCatalog';
import { X, Save, Calendar, Clock } from 'lucide-react';

interface ActivityModalProps {
  isOpen: boolean;
  onClose: () => void;
  activityToEdit?: Activity | null;
}

export const ActivityModal: React.FC<ActivityModalProps> = ({
  isOpen,
  onClose,
  activityToEdit,
}) => {
  const { allUsers, currentUser, addActivity, updateActivity } = useApp();

  const [selectedCatalogTitle, setSelectedCatalogTitle] = useState('');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [activityType, setActivityType] = useState<ActivityType>('Réglementaire');
  const [priority, setPriority] = useState<PriorityLevel>('moyenne');
  const [status, setStatus] = useState<ActivityStatus>('a_faire');
  const [progress, setProgress] = useState(0);
  const [department, setDepartment] = useState('');
  const [managerId, setManagerId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [delayMode, setDelayMode] = useState<'date' | 'days'>('days');
  const [durationDays, setDurationDays] = useState<number>(7);
  const [associatedFolder, setAssociatedFolder] = useState('');

  const departments = [
    'Direction (DLVS)',
    'Service des Licences (SL)',
    'Service de la Surveillance du Marché (SSMUR)',
    'Service de la Vigilance des Produits de Santé (SVPS)',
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
    if (activityToEdit) {
      const match = findCatalogActivity(activityToEdit.title);
      setSelectedCatalogTitle(match ? match.title : OTHER_ACTIVITY_VALUE);
      setTitle(activityToEdit.title);
      setDescription(activityToEdit.description);
      setActivityType(activityToEdit.activity_type);
      setPriority(activityToEdit.priority);
      setStatus(activityToEdit.status);
      setProgress(activityToEdit.progress_percentage);
      setDepartment(activityToEdit.department);
      setManagerId(activityToEdit.manager_id);
      setStartDate(activityToEdit.start_date);
      setDueDate(activityToEdit.due_date);
      setDurationDays(Math.max(1, diffDaysIso(activityToEdit.start_date, activityToEdit.due_date)));
      setDelayMode('date');
      setAssociatedFolder(activityToEdit.associated_folder || '');
    } else {
      const today = new Date().toISOString().split('T')[0];
      setSelectedCatalogTitle('');
      setTitle('');
      setDescription('');
      setActivityType('Réglementaire');
      setPriority('moyenne');
      setStatus('a_faire');
      setProgress(0);
      setDepartment(currentUser.department || 'Direction (DLVS)');
      setManagerId(currentUser.id);
      setStartDate(today);
      setDurationDays(7);
      setDueDate(addDaysToIsoDate(today, 7));
      setDelayMode('days');
      setAssociatedFolder('');
    }
  }, [activityToEdit, currentUser, isOpen]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;

    const manager = allUsers.find(u => u.id === managerId) || currentUser;

    if (activityToEdit) {
      updateActivity(activityToEdit.id, {
        title,
        description,
        activity_type: activityType,
        priority,
        status,
        progress_percentage: progress,
        department,
        manager_id: manager.id,
        manager_name: manager.full_name,
        start_date: startDate,
        due_date: dueDate,
        associated_folder: associatedFolder,
      });
    } else {
      addActivity({
        title,
        description,
        activity_type: activityType,
        priority,
        status,
        progress_percentage: progress,
        department,
        manager_id: manager.id,
        manager_name: manager.full_name,
        start_date: startDate,
        due_date: dueDate,
        associated_folder: associatedFolder,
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
                onChange={(e) => setActivityType(e.target.value as ActivityType)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-900"
              >
                {activityTypes.map((t) => (
                  <option key={t} value={t}>{t}</option>
                ))}
              </select>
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
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Responsable pilote <span className="text-rose-500">*</span>
              </label>
              <select
                value={managerId}
                onChange={(e) => setManagerId(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-900"
              >
                {allUsers.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.full_name} ({u.role_label})
                  </option>
                ))}
              </select>
            </div>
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


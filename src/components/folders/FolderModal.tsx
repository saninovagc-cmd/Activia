'use client';

import React, { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { FolderType, PriorityLevel } from '@/types';
import { addDaysToIsoDate, diffDaysIso } from '@/lib/activityPerformanceUtils';
import { X, Save, FolderPlus, Paperclip, Clock, Calendar } from 'lucide-react';
import { FileUploadZone } from '@/components/common/FileUploadZone';
import { CompressedFileResult } from '@/lib/fileCompressor';

interface FolderModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const FolderModal: React.FC<FolderModalProps> = ({ isOpen, onClose }) => {
  const { allUsers, currentUser, addFolder, addDocumentToFolder } = useApp();

  const [folderType, setFolderType] = useState<FolderType>('Agrément CNAECP (Clientèle Privée)');
  const [applicant, setApplicant] = useState('');
  const [structure, setStructure] = useState('');
  const [managerId, setManagerId] = useState(currentUser.id);
  const [priority, setPriority] = useState<PriorityLevel>('moyenne');
  const [receiptDate, setReceiptDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 20 * 86400000).toISOString().split('T')[0]);
  const [delayMode, setDelayMode] = useState<'days' | 'date'>('days');
  const [durationDays, setDurationDays] = useState<number>(20);
  const [observations, setObservations] = useState('');
  const [folderInitialFile, setFolderInitialFile] = useState<CompressedFileResult | null>(null);

  const folderTypes: FolderType[] = [
    'Agrément CNAECP (Clientèle Privée)',
    'Autorisation Installation CNAIAPS-EM',
    'Quitus d’Ouverture d’Officine',
    'Quitus de Transfert d’Officine',
    'Carte Visiteur Médical',
    'Notification d’absence',
    'Résiliation Pharmacien / Gérant',
    'Autorisation d’achat',
    'Autorisation de transit',
    'Publicité',
    'Revue PSUR / PBRER / DSUR',
    'Essais Cliniques & EIG',
    'Destruction',
    'Autorisation Matériel Médical & PCRL',
    'Autre Dossier Réglementaire'
  ];

  const getDefaultEvaluatorForType = (type: FolderType): string => {
    if (type.includes("Absence") || type.includes("absence")) {
      const vigan = allUsers.find(u => u.full_name?.toLowerCase().includes('vigan'));
      if (vigan) return vigan.id;
    }
    if (type.includes("Carte") || type.includes("Visiteur")) {
      const vigan = allUsers.find(u => u.full_name?.toLowerCase().includes('vigan'));
      if (vigan) return vigan.id;
    }
    if (type.includes("Publicité") || type.includes("publicite")) {
      const lokoun = allUsers.find(u => u.full_name?.toLowerCase().includes('lokoun'));
      if (lokoun) return lokoun.id;
    }
    if (type.includes("Achat") || type.includes("achat")) {
      const dossou = allUsers.find(u => u.full_name?.toLowerCase().includes('dossou'));
      if (dossou) return dossou.id;
    }
    if (type.includes("Transit") || type.includes("transit")) {
      const dossou = allUsers.find(u => u.full_name?.toLowerCase().includes('dossou'));
      if (dossou) return dossou.id;
    }
    if (type.includes("Destruction") || type.includes("déchet") || type.includes("dechet")) {
      const tonoukouin = allUsers.find(u => u.full_name?.toLowerCase().includes('tonoukouin'));
      if (tonoukouin) return tonoukouin.id;
    }
    if (type.includes("PSUR") || type.includes("PBRER")) {
      const arouna = allUsers.find(u => u.full_name?.toLowerCase().includes('arouna'));
      if (arouna) return arouna.id;
    }
    if (type.includes("Essai") || type.includes("Clinique")) {
      const houngue = allUsers.find(u => u.full_name?.toLowerCase().includes('houngue'));
      if (houngue) return houngue.id;
    }
    return currentUser.id;
  };

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!applicant.trim() || !structure.trim()) return;

    const newFolder = addFolder({
      folder_type: folderType,
      applicant,
      structure,
      manager_id: managerId,
      priority,
      receipt_date: receiptDate,
      due_date: dueDate,
      observations,
      status: 'depot',
    });

    if (folderInitialFile) {
      addDocumentToFolder(newFolder.id, {
        name: folderInitialFile.fileName,
        size_kb: folderInitialFile.compressedSizeKb,
        original_size_kb: folderInitialFile.originalSizeKb,
        file_type: folderInitialFile.fileType as any,
        data_url: folderInitialFile.dataUrl,
      });
    }

    onClose();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 text-blue-700 rounded-xl">
              <FolderPlus className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">Enregistrer un Nouveau Dossier / Demande</h3>
              <p className="text-xs text-slate-500">Ouverture d’une procédure d’instruction réglementaire</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Type de dossier ou demande <span className="text-rose-500">*</span>
            </label>
            <select
              value={folderType}
              onChange={(e) => {
                const newType = e.target.value as FolderType;
                setFolderType(newType);
                const defEval = getDefaultEvaluatorForType(newType);
                setManagerId(defEval);
              }}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-900"
            >
              {folderTypes.map((t) => (
                <option key={t} value={t}>{t}</option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Structure / Établissement pétitionnaire <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required

                value={structure}
                onChange={(e) => setStructure(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Nom du demandeur / Responsable légal <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                required

                value={applicant}
                onChange={(e) => setApplicant(e.target.value)}
                className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Évaluateur pilote désigné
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
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1">
                Niveau d'urgence (Priorité)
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

          {/* Délai de traitement : Nombre de jours OU Date limite */}
          <div className="p-3.5 rounded-xl bg-blue-50/60 border border-blue-200/80 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                <Clock className="w-3.5 h-3.5 text-blue-600" />
                Délai de traitement (SLA) <span className="text-rose-500">*</span>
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
                  Date limite
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  Date de dépôt officiel
                </label>
                <input
                  type="date"
                  required
                  value={receiptDate}
                  onChange={(e) => {
                    const nextRec = e.target.value;
                    setReceiptDate(nextRec);
                    if (delayMode === 'days') {
                      setDueDate(addDaysToIsoDate(nextRec, durationDays));
                    } else if (dueDate) {
                      setDurationDays(Math.max(0, diffDaysIso(nextRec, dueDate)));
                    }
                  }}
                  className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-slate-900"
                />
              </div>

              {delayMode === 'days' ? (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Délai accordé (en jours) <span className="text-rose-500">*</span>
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
                        setDueDate(addDaysToIsoDate(receiptDate, d));
                      }}
                      className="w-full px-3 py-2 bg-white border border-blue-300 rounded-lg text-slate-900 font-bold"
                    />
                    <span className="text-[11px] font-bold text-slate-500 shrink-0">jour(s)</span>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    Date limite réglementaire (SLA) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="date"
                    required
                    value={dueDate}
                    onChange={(e) => {
                      const nextDue = e.target.value;
                      setDueDate(nextDue);
                      setDurationDays(Math.max(0, diffDaysIso(receiptDate, nextDue)));
                    }}
                    className="w-full px-3 py-2 bg-white border border-blue-300 rounded-lg text-slate-900 font-bold"
                  />
                </div>
              )}
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-blue-200/70">
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="text-[10px] font-bold text-slate-500">Raccourcis :</span>
                {[3, 5, 7, 15, 20, 30].map(preset => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setDelayMode('days');
                      setDurationDays(preset);
                      setDueDate(addDaysToIsoDate(receiptDate, preset));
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
              <span className="text-[11px] font-bold text-blue-800 inline-flex items-center gap-1">
                <Calendar className="w-3.5 h-3.5 text-blue-600" />
                Échéance : <strong>{dueDate}</strong> ({durationDays}j)
              </span>
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Observations & Consignes
            </label>
            <textarea
              rows={2}

              value={observations}
              onChange={(e) => setObservations(e.target.value)}
              className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Pièce justificative / Dossier scanné initial (compression automatique)
            </label>
            <FileUploadZone
              label="Sélectionner la pièce du dossier dans vos dossiers"
              helperText="PDF, formulaires scannés ou photos. Taille allégée automatiquement."
              selectedResult={folderInitialFile}
              onFileReady={(res) => setFolderInitialFile(res)}
              onClear={() => setFolderInitialFile(null)}
            />
          </div>

          {/* Footer */}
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
              Ouvrir le dossier
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};


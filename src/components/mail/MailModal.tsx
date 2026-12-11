'use client';

import React, { useState } from 'react';
import { useApp } from '@/context/AppContext';
import { MailType, PriorityLevel } from '@/types';
import { addDaysToIsoDate, diffDaysIso } from '@/lib/activityPerformanceUtils';
import { X, Save, Mail, Send, Paperclip, Clock, Calendar } from 'lucide-react';
import { FileUploadZone } from '@/components/common/FileUploadZone';
import { CompressedFileResult } from '@/lib/fileCompressor';

interface MailModalProps {
  isOpen: boolean;
  onClose: () => void;
  defaultMode?: 'incoming' | 'outgoing';
}

export const MailModal: React.FC<MailModalProps> = ({
  isOpen,
  onClose,
  defaultMode = 'incoming',
}) => {
  const { allUsers, currentUser, addIncomingMail, addOutgoingMail, addDocument, showToast } = useApp();

  const [mode, setMode] = useState<'incoming' | 'outgoing'>(defaultMode);

  // Incoming state
  const [sender, setSender] = useState('');
  const [senderType, setSenderType] = useState('Usager');
  const [reference, setReference] = useState('');
  const [subject, setSubject] = useState('');
  const [mailType, setMailType] = useState<MailType>('Officiel');
  const [transmissionChannel, setTransmissionChannel] = useState<'GEC' | 'Mail' | 'Physique / Porteur'>('GEC');
  const [department, setDepartment] = useState('Direction (DLVS)');
  const [managerId, setManagerId] = useState('');
  const [receiptDate, setReceiptDate] = useState(new Date().toISOString().split('T')[0]);
  const [dueDate, setDueDate] = useState(new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0]);
  const [delayMode, setDelayMode] = useState<'days' | 'date'>('days');
  const [durationDays, setDurationDays] = useState<number>(10);
  const [priority, setPriority] = useState<PriorityLevel>('moyenne');
  const [observations, setObservations] = useState('');
  const [scannedDocName, setScannedDocName] = useState('');
  const [scannedFileResult, setScannedFileResult] = useState<CompressedFileResult | null>(null);

  // Outgoing state
  const [recipient, setRecipient] = useState('');
  const [sendDate, setSendDate] = useState(new Date().toISOString().split('T')[0]);

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!subject.trim()) return;

    if (mode === 'incoming') {
      const manager = allUsers.find(u => u.id === managerId);
      const finalDocName = scannedDocName.trim() || scannedFileResult?.fileName || 'Courrier_Scanne.pdf';
      const newMail = addIncomingMail({
        sender,
        sender_type: senderType,
        reference: reference || `REF-${Date.now().toString().slice(-4)}`,
        subject,
        mail_type: mailType,
        transmission_channel: transmissionChannel,
        department,
        manager_id: manager?.id,
        manager_name: manager?.full_name,
        receipt_date: receiptDate,
        due_date: dueDate,
        priority,
        observations,
        scanned_doc_name: finalDocName,
        status: manager ? 'affectation' : 'enregistrement',
      });

      if (scannedFileResult) {
        addDocument({
          name: finalDocName,
          file_type: (scannedFileResult.fileType as any) || 'PDF',
          size_kb: scannedFileResult.compressedSizeKb,
          original_size_kb: scannedFileResult.originalSizeKb,
          data_url: scannedFileResult.dataUrl,
          entity_type: 'courrier',
          entity_id: newMail.id,
          entity_ref: newMail.register_number,
        });
      }
    } else {
      const manager = allUsers.find(u => u.id === managerId) || currentUser;
      const finalDocName = scannedDocName.trim() || scannedFileResult?.fileName || 'Courrier_Officiel_Signe.pdf';
      const newOutMail = addOutgoingMail({
        recipient,
        reference: reference || `DEP-${Date.now().toString().slice(-4)}`,
        subject,
        mail_type: mailType,
        transmission_channel: transmissionChannel,
        manager_id: manager.id,
        manager_name: manager.full_name,
        send_date: sendDate,
        document_name: finalDocName,
        status: 'envoye',
      });

      if (scannedFileResult) {
        addDocument({
          name: finalDocName,
          file_type: (scannedFileResult.fileType as any) || 'PDF',
          size_kb: scannedFileResult.compressedSizeKb,
          original_size_kb: scannedFileResult.originalSizeKb,
          data_url: scannedFileResult.dataUrl,
          entity_type: 'courrier',
          entity_id: newOutMail.id,
          entity_ref: newOutMail.mail_number,
        });
      }
    }

    onClose();
  };

  const departments = [
    'Direction (DLVS)',
    'Service des Licences (SL)',
    'Service de la Vigilance des Produits de Santé (SVPS)',
    'Service de la Surveillance du Marché (SSMUR)',
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs animate-in fade-in">
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92vh] flex flex-col overflow-hidden">
        {/* Header */}
        <div className="p-5 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-100 text-blue-700 rounded-xl">
              {mode === 'incoming' ? <Mail className="w-5 h-5" /> : <Send className="w-5 h-5" />}
            </div>
            <div>
              <h3 className="text-base font-bold text-slate-900">
                {mode === 'incoming' ? 'Enregistrement Courrier Entrant' : 'Émission Courrier Sortant'}
              </h3>
              <p className="text-xs text-slate-500">
                Indexation officielle au registre institutionnel du service
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-200 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Selector */}
        <div className="px-6 py-2.5 bg-slate-100/70 border-b border-slate-200 flex items-center gap-2 text-xs">
          <span className="font-semibold text-slate-600 mr-2">Type d’opération :</span>
          <button
            type="button"
            onClick={() => setMode('incoming')}
            className={`px-3 py-1 rounded-lg font-bold transition-all ${
              mode === 'incoming' ? 'bg-blue-600 text-white shadow-xs' : 'bg-white text-slate-700 border border-slate-300'
            }`}
          >
            Courrier Entrant (Arrivée)
          </button>
          <button
            type="button"
            onClick={() => setMode('outgoing')}
            className={`px-3 py-1 rounded-lg font-bold transition-all ${
              mode === 'outgoing' ? 'bg-indigo-600 text-white shadow-xs' : 'bg-white text-slate-700 border border-slate-300'
            }`}
          >
            Courrier Sortant (Départ)
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-6 overflow-y-auto space-y-4 text-xs">
          {mode === 'incoming' ? (
            <>
              {/* Expéditeur & Réf */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Expéditeur (Structure / Titulaire) <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required

                    value={sender}
                    onChange={(e) => setSender(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Référence de l’expéditeur
                  </label>
                  <input
                    type="text"

                    value={reference}
                    onChange={(e) => setReference(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
              </div>

              {/* Objet */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Objet du courrier entrant <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required

                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              {/* Typologie, Canal & Service */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Nature / Type de courrier
                  </label>
                  <select
                    value={mailType}
                    onChange={(e) => setMailType(e.target.value as MailType)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-900"
                  >
                    <option value="Officiel">Officiel</option>
                    <option value="Demande Usager">Demande Usager</option>
                    <option value="Notification Réglementaire">Notification Réglementaire</option>
                    <option value="Rapport / PV">Rapport / PV</option>
                    <option value="Circulaire Ministérielle">Circulaire Ministérielle</option>
                    <option value="Plaintes">Plaintes (Remplacement Contentieux)</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Canal de transmission
                  </label>
                  <select
                    value={transmissionChannel}
                    onChange={(e) => setTransmissionChannel(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-bold text-blue-800"
                  >
                    <option value="GEC">GEC (Gestion Électronique Courriers)</option>
                    <option value="Mail">Mail / Courriel électronique</option>
                    <option value="Physique / Porteur">Physique / Porteur officiel</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Service destinataire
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
              </div>

              {/* Affectation & Priorité */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Affecter à un responsable (optionnel)
                  </label>
                  <select
                    value={managerId}
                    onChange={(e) => setManagerId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                  >
                    <option value="">-- En attente d'affectation --</option>
                    {allUsers.map((u) => (
                      <option key={u.id} value={u.id}>
                        {u.full_name} ({u.role_label})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Priorité de traitement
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

              {/* Dates & Pièce jointe */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-3 p-3 rounded-xl bg-blue-50/60 border border-blue-200/80 space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                      <Clock className="w-3.5 h-3.5 text-blue-600" />
                      Délai de traitement du courrier (SLA)
                    </span>
                    <div className="inline-flex bg-white rounded-lg p-0.5 border border-blue-200">
                      <button
                        type="button"
                        onClick={() => setDelayMode('days')}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                          delayMode === 'days' ? 'bg-blue-600 text-white' : 'text-slate-600'
                        }`}
                      >
                        Nombre de jours
                      </button>
                      <button
                        type="button"
                        onClick={() => setDelayMode('date')}
                        className={`px-2 py-0.5 rounded-md text-[10px] font-bold cursor-pointer ${
                          delayMode === 'date' ? 'bg-blue-600 text-white' : 'text-slate-600'
                        }`}
                      >
                        Date limite
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                        Date de réception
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
                          Délai de traitement (jours)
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
                          <span className="text-[11px] font-bold text-slate-500 shrink-0">j</span>
                        </div>
                      </div>
                    ) : (
                      <div>
                        <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                          Date limite (SLA)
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
                          className="w-full px-3 py-2 bg-white border border-blue-300 rounded-lg text-slate-900 font-semibold"
                        />
                      </div>
                    )}
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1 border-t border-blue-200/70">
                    <div className="flex flex-wrap items-center gap-1">
                      <span className="text-[10px] font-bold text-slate-500">Raccourcis :</span>
                      {[2, 5, 7, 10, 15, 30].map(preset => (
                        <button
                          key={preset}
                          type="button"
                          onClick={() => {
                            setDelayMode('days');
                            setDurationDays(preset);
                            setDueDate(addDaysToIsoDate(receiptDate, preset));
                          }}
                          className={`px-2 py-0.5 rounded text-[10px] font-bold border cursor-pointer ${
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
                <div className="sm:col-span-3 pt-1">
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Pièce numérisée / Courrier scanné (compression et allègement automatiques)
                  </label>
                  <FileUploadZone
                    label="Sélectionner le scan du courrier dans vos dossiers"
                    helperText="PDF ou images scannées (JPG, PNG). Les images volumineuses sont drastiquement allégées."
                    selectedResult={scannedFileResult}
                    onFileReady={(res) => {
                      setScannedFileResult(res);
                      setScannedDocName(res.fileName);
                    }}
                    onClear={() => {
                      setScannedFileResult(null);
                      setScannedDocName('');
                    }}
                  />
                  {scannedDocName && (
                    <div className="mt-2">
                      <label className="block text-[11px] font-semibold text-slate-600 mb-0.5">Intitulé d&apos;indexation :</label>
                      <input
                        type="text"

                        value={scannedDocName}
                        onChange={(e) => setScannedDocName(e.target.value)}
                        className="w-full px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-900"
                      />
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Observations & Consignes particulières
                </label>
                <textarea
                  rows={2}

                  value={observations}
                  onChange={(e) => setObservations(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                />
              </div>
            </>
          ) : (
            <>
              {/* Mode Outgoing */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Destinataire officiel <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    required

                    value={recipient}
                    onChange={(e) => setRecipient(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-900 focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Date d’envoi
                  </label>
                  <input
                    type="date"
                    required
                    value={sendDate}
                    onChange={(e) => setSendDate(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Objet du courrier sortant <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows={2}
                  required

                  value={subject}
                  onChange={(e) => setSubject(e.target.value)}
                  className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-medium focus:ring-2 focus:ring-blue-600 focus:bg-white focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Signataire / Rédacteur
                  </label>
                  <select
                    value={managerId || currentUser.id}
                    onChange={(e) => setManagerId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-slate-900 font-medium"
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
                    Type de correspondance
                  </label>
                  <select
                    value={mailType}
                    onChange={(e) => setMailType(e.target.value as MailType)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-medium text-slate-900"
                  >
                    <option value="Officiel">Courrier Officiel</option>
                    <option value="Rapport / PV">Arrêté / Décision</option>
                    <option value="Notification Réglementaire">Notification</option>
                    <option value="Note de service">Note de service</option>
                    <option value="Lettre circulaire">Lettre circulaire</option>
                    <option value="Alerte">Alerte Sanitaire</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    Canal de transmission
                  </label>
                  <select
                    value={transmissionChannel}
                    onChange={(e) => setTransmissionChannel(e.target.value as any)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg font-bold text-indigo-800"
                  >
                    <option value="GEC">GEC (Gestion Électronique Courriers)</option>
                    <option value="Mail">Mail / Courriel électronique</option>
                    <option value="Physique / Porteur">Physique / Porteur officiel</option>
                  </select>
                </div>
              </div>

              <div className="pt-2">
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Ampliation ou copie scannée signée (facultatif - compression automatique)
                </label>
                <FileUploadZone
                  label="Sélectionner l'ampliation signée dans vos dossiers"
                  helperText="PDF ou image de la décision signée. Fichier compressé automatiquement."
                  selectedResult={scannedFileResult}
                  onFileReady={(res) => {
                    setScannedFileResult(res);
                    setScannedDocName(res.fileName);
                  }}
                  onClear={() => {
                    setScannedFileResult(null);
                    setScannedDocName('');
                  }}
                />
              </div>
            </>
          )}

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
              {mode === 'incoming' ? 'Enregistrer le courrier entrant' : 'Enregistrer et émettre'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};


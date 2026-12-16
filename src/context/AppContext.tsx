'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { evaluateActivityPerformance } from '@/lib/activityPerformanceUtils';
import { 
  UserProfile, 
  Activity, 
  Task, 
  NotificationItem, 
  AuditLogItem, 
  DashboardStats,
  ActivityStatus,
  IncomingMail,
  OutgoingMail,
  IncomingMailStatus,
  OutgoingMailStatus,
  Folder,
  FolderStatus,
  FolderType,
  ActivityDocument,
  ActivityComment,
  DocumentItem,
  Establishment,
  SignalItem,
  SignalStep,
  TrainingItem,
  VigilanceAlert,
  ChatMessage,
  ChatAttachment
} from '@/types';
import { 
  INITIAL_USERS, 
  SUPER_ADMIN_USER,
  INITIAL_ACTIVITIES, 
  INITIAL_NOTIFICATIONS, 
  INITIAL_AUDIT_LOGS, 
  INITIAL_DASHBOARD_STATS,
  INITIAL_INCOMING_MAILS,
  INITIAL_OUTGOING_MAILS,
  INITIAL_FOLDERS,
  INITIAL_DOCUMENTS,
  INITIAL_ESTABLISHMENTS,
  INITIAL_SIGNALS,
  INITIAL_ALERTS,
  INITIAL_TRAININGS
} from '@/lib/mockData';
import {
  loadAllDataFromDatabase,
  dbSaveActivity,
  dbSaveActivityUnique,
  nextActivityCode,
  nextSequentialCode,
  dbUpdateActivity,
  dbDeleteActivity,
  dbSaveTask,
  dbUpdateTask,
  dbAddActivityComment,
  dbSaveIncomingMail,
  dbSaveIncomingMailUnique,
  dbUpdateIncomingMail,
  dbSaveOutgoingMail,
  dbSaveOutgoingMailUnique,
  dbUpdateOutgoingMail,
  dbSaveFolder,
  dbSaveFolderUnique,
  dbUpdateFolder,
  dbSaveDocument,
  dbDeleteDocument,
  dbSaveEstablishment,
  dbSaveEstablishmentUnique,
  dbUpdateEstablishment,
  dbSaveSignal,
  dbSaveSignalUnique,
  dbUpdateSignal,
  dbSaveTraining,
  dbSaveTrainingUnique,
  dbUpdateTraining,
  dbSaveAlert,
  dbSaveAlertUnique,
  dbUpdateAlert,
  dbSaveAuditLog,
  isActiviaAuditLog,
  dbSaveChatMessage,
  dbLoadChatMessages,
  dbMarkChatMessagesRead,
  dbSaveProfileOverride,
  dbCascadeUserNameUpdate,
  ensureUuid,
  generateUuid,
  USER_ID_MAP
} from '@/lib/dbService';

interface AppContextType {
  currentUser: UserProfile;
  allUsers: UserProfile[];
  isAuthenticated: boolean;
  isDbConnected: boolean;
  isSyncing: boolean;
  refreshFromDatabase: () => Promise<void>;
  switchUser: (userId: string) => void;
  login: (identifier: string, pass: string) => { success: boolean; message?: string; user?: UserProfile };
  logout: () => void;
  updateUserPassword: (userId: string, newPass: string) => boolean;
  updateUserProfile: (userId: string, updates: Partial<UserProfile>) => boolean;
  resetUserPassword: (userId: string) => string;
  // Activités & Tâches (Phase 1)
  activities: Activity[];
  tasks: Task[];
  addActivity: (activityData: Partial<Activity>) => Activity;
  updateActivity: (id: string, updates: Partial<Activity>) => void;
  updateActivityStatus: (id: string, status: ActivityStatus) => void;
  deleteActivity: (id: string) => void;
  addTask: (taskData: Partial<Task>) => void;
  updateTaskStatus: (taskId: string, status: 'a_faire' | 'en_cours' | 'termine' | 'en_retard') => void;
  addCommentToActivity: (activityId: string, commentText: string) => void;
  // Courriers (Phase 2)
  incomingMails: IncomingMail[];
  outgoingMails: OutgoingMail[];
  addIncomingMail: (mailData: Partial<IncomingMail>) => IncomingMail;
  updateIncomingMailStatus: (id: string, status: IncomingMailStatus) => void;
  assignIncomingMail: (id: string, managerId: string) => void;
  addOutgoingMail: (mailData: Partial<OutgoingMail>) => OutgoingMail;
  updateOutgoingMailStatus: (id: string, status: OutgoingMailStatus) => void;
  // Dossiers & Demandes (Phase 2)
  folders: Folder[];
  addFolder: (folderData: Partial<Folder>) => Folder;
  updateFolder: (id: string, updates: Partial<Folder>) => void;
  updateFolderStatus: (id: string, status: FolderStatus) => void;
  advanceFolderStep: (id: string) => void;
  // GED Documents (Phase 2)
  documents: DocumentItem[];
  addDocument: (docData: Partial<DocumentItem>) => DocumentItem;
  deleteDocument: (id: string) => void;
  // Établissements (Phase 3)
  establishments: Establishment[];
  addEstablishment: (data: Partial<Establishment>) => Establishment;
  updateEstablishment: (id: string, updates: Partial<Establishment>) => void;
  // Signalements & Vigilances / MAPI (Phase 3)
  signals: SignalItem[];
  addSignal: (data: Partial<SignalItem>) => SignalItem;
  updateSignalStep: (id: string, step: SignalStep) => void;
  updateSignal: (id: string, updates: Partial<SignalItem>) => void;
  // Formations des points focaux (Phase 3)
  trainings: TrainingItem[];
  addTraining: (data: Partial<TrainingItem>) => TrainingItem;
  updateTraining: (id: string, updates: Partial<TrainingItem>) => void;
  // Alertes de vigilance (Phase 3)
  alerts: VigilanceAlert[];
  addAlert: (data: Partial<VigilanceAlert>) => VigilanceAlert;
  closeAlert: (id: string) => void;
  // Toast notifications & Inter-Entity Actions
  toast: { id: string; message: string; type: 'success' | 'info' | 'warning' | 'error' } | null;
  showToast: (arg1: string, arg2?: 'success' | 'info' | 'warning' | 'error' | string) => void;
  hideToast: () => void;
  addCommentToFolder: (folderId: string, commentText: string) => void;
  addDocumentToFolder: (folderId: string, doc: { name: string; size_kb: number; file_type?: string; original_size_kb?: number; data_url?: string }) => void;
  addDocumentToActivity: (activityId: string, doc: { name: string; size_kb: number; file_type?: string; original_size_kb?: number; data_url?: string }) => void;
  createOutgoingResponseMail: (incomingMailId: string, subject?: string, notes?: string) => OutgoingMail;
  createFolderFromMail: (incomingMailId: string, folderType?: FolderType) => Folder;
  createAlertFromSignal: (signalId: string, riskLevel?: 'Faible' | 'Moyen' | 'Élevé' | 'Urgent', actionsRequired?: string) => VigilanceAlert;
  // Messagerie Instantanée (Agents & Canal Tous)
  chatMessages: ChatMessage[];
  unreadChatCount: number;
  sendChatMessage: (recipientId: string, content: string, referenceLink?: string, attachment?: ChatAttachment) => ChatMessage | null;
  markChatThreadAsRead: (threadKey: string) => void;
  refreshChatMessages: () => Promise<void>;
  // Notifications & Audit & Stats
  notifications: NotificationItem[];
  unreadNotificationCount: number;
  markNotificationAsRead: (id: string) => void;
  markAllNotificationsAsRead: () => void;
  auditLogs: AuditLogItem[];
  stats: DashboardStats;
  resetToDefaultData: () => void;
}

const AppContext = createContext<AppContextType | undefined>(undefined);

export const AppProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [currentUser, setCurrentUser] = useState<UserProfile>(INITIAL_USERS[0]);
  const [allUsers, setAllUsers] = useState<UserProfile[]>(INITIAL_USERS);
  const [isAuthenticated, setIsAuthenticated] = useState<boolean>(false);
  const [activities, setActivities] = useState<Activity[]>(INITIAL_ACTIVITIES);
  const [incomingMails, setIncomingMails] = useState<IncomingMail[]>(INITIAL_INCOMING_MAILS);
  const [outgoingMails, setOutgoingMails] = useState<OutgoingMail[]>(INITIAL_OUTGOING_MAILS);
  const [folders, setFolders] = useState<Folder[]>(INITIAL_FOLDERS);
  const [documents, setDocuments] = useState<DocumentItem[]>(INITIAL_DOCUMENTS);
  const [establishments, setEstablishments] = useState<Establishment[]>(INITIAL_ESTABLISHMENTS);
  const [signals, setSignals] = useState<SignalItem[]>(INITIAL_SIGNALS);
  const [trainings, setTrainings] = useState<TrainingItem[]>(INITIAL_TRAININGS);
  const [alerts, setAlerts] = useState<VigilanceAlert[]>(INITIAL_ALERTS);
  const [notifications, setNotifications] = useState<NotificationItem[]>(INITIAL_NOTIFICATIONS);
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([]);
  const [chatReadMap, setChatReadMap] = useState<Record<string, string>>({});
  const [auditLogs, setAuditLogs] = useState<AuditLogItem[]>(INITIAL_AUDIT_LOGS);
  const [toast, setToast] = useState<{ id: string; message: string; type: 'success' | 'info' | 'warning' | 'error' } | null>(null);
  const [isDbConnected, setIsDbConnected] = useState<boolean>(true);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const isInitializedRef = React.useRef(false);

  const showToast = (arg1: string, arg2?: 'success' | 'info' | 'warning' | 'error' | string) => {
    const validTypes = ['success', 'info', 'warning', 'error'] as const;
    type ToastType = typeof validTypes[number];
    let message = arg1;
    let type: ToastType = 'success';

    if (validTypes.includes(arg1 as ToastType)) {
      type = arg1 as ToastType;
      message = (arg2 as string) || '';
    } else if (arg2 && validTypes.includes(arg2 as ToastType)) {
      type = arg2 as ToastType;
      message = arg1;
    }

    const id = `toast-${Date.now()}`;
    setToast({ id, message, type });
    setTimeout(() => {
      setToast(curr => (curr?.id === id ? null : curr));
    }, 4000);
  };

  const hideToast = () => setToast(null);

  // Fusion serveur + poste local : les saisies présentes uniquement sur ce poste (échec d'envoi)
  // ne sont plus écrasées par la base ; elles sont conservées et renvoyées au serveur.
  const mergeRemoteActivities = (remote: Activity[]) => {
    let local: Activity[] = [];
    try {
      const raw = localStorage.getItem('activia_activities');
      if (raw) local = JSON.parse(raw);
    } catch {}
    if (!Array.isArray(local)) local = [];

    const remoteById = new Map(remote.map(a => [a.id, a]));
    const localOnly = local.filter(a => a && a.id && !remoteById.has(a.id));
    const pendingTasks: Task[] = [];

    const mergedRemote = remote.map(r => {
      const l = local.find(a => a.id === r.id);
      if (!l) return r;
      const mergedCollaborators =
        (r.collaborators && r.collaborators.length > 0)
          ? r.collaborators
          : (l.collaborators || []);
      if (!Array.isArray(l.tasks)) return { ...r, collaborators: mergedCollaborators };
      const remoteTaskIds = new Set((r.tasks || []).map(t => t.id));
      const missing = l.tasks.filter(t => t && !remoteTaskIds.has(t.id));
      if (missing.length === 0) return { ...r, collaborators: mergedCollaborators };
      pendingTasks.push(...missing);
      return { ...r, collaborators: mergedCollaborators, tasks: [...(r.tasks || []), ...missing] };
    });

    const merged = [...localOnly, ...mergedRemote];
    setActivities(merged);
    try { localStorage.setItem('activia_activities', JSON.stringify(merged)); } catch {}

    pendingTasks.forEach(t => dbSaveTask(t));
    localOnly.forEach(act => {
      dbSaveActivityUnique(act).then(savedCode => {
        if (!savedCode) return;
        (act.tasks || []).forEach(t => dbSaveTask(t));
        if (savedCode !== act.code) {
          setActivities(prev => {
            const updated = prev.map(a => a.id === act.id ? { ...a, code: savedCode } : a);
            try { localStorage.setItem('activia_activities', JSON.stringify(updated)); } catch {}
            return updated;
          });
        }
      });
    });
  };

  // Fusion générique : Référentiel statique + Serveur Supabase (prioritaire) + Saisies locales en attente.
  // Empêche à la fois la disparition des données historiques dès qu'un enregistrement existe en BDD
  // et l'écrasement des saisies locales qui n'auraient pas encore pu être envoyées au serveur.
  const mergeDataset = <T extends { id: string }>(
    storageKey: string,
    staticItems: T[],
    remoteItems: T[],
    getBusinessKey: (item: T) => string,
    setter: React.Dispatch<React.SetStateAction<T[]>>,
    syncLocalItem?: (item: T) => void
  ) => {
    let localItems: T[] = [];
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) localItems = parsed;
      }
    } catch {}

    const staticIds = new Set(staticItems.map(i => i.id));
    const staticKeys = new Set(staticItems.map(i => getBusinessKey(i)));
    const remoteIds = new Set(remoteItems.map(i => i.id));
    const remoteKeys = new Set(remoteItems.map(i => getBusinessKey(i)));

    // 1. Saisies créées localement qui ne sont ni dans le statique ni encore sur Supabase
    const localOnly = localItems.filter(
      i => i && i.id && !remoteIds.has(i.id) && !remoteKeys.has(getBusinessKey(i)) && !staticIds.has(i.id) && !staticKeys.has(getBusinessKey(i))
    );

    // 2. Données statiques qui n'ont pas été surchargées par une version serveur (par ID ou clé métier)
    const remainingStatic = staticItems.filter(
      s => !remoteIds.has(s.id) && !remoteKeys.has(getBusinessKey(s))
    );

    const merged = [...localOnly, ...remoteItems, ...remainingStatic];
    setter(merged);
    try { localStorage.setItem(storageKey, JSON.stringify(merged)); } catch {}

    if (syncLocalItem && localOnly.length > 0) {
      localOnly.forEach(item => syncLocalItem(item));
    }
  };

  const applyRemoteSyncData = (data: NonNullable<Awaited<ReturnType<typeof loadAllDataFromDatabase>>['data']>) => {
    // Appliquer d'abord les mises à jour de profils persistées sur Supabase
    const overrides = data.profileOverrides || {};
    if (Object.keys(overrides).length > 0) {
      setAllUsers(prev => {
        const updated = prev.map(u => {
          const ov = overrides[u.id];
          if (!ov) return u;
          return {
            ...u,
            full_name: ov.full_name || u.full_name,
            title: ov.title !== undefined ? ov.title : u.title,
            post: ov.post !== undefined ? ov.post : u.post,
            email: ov.email || u.email,
            phone: ov.phone !== undefined ? ov.phone : u.phone,
            password: ov.password || u.password,
          };
        });
        try { localStorage.setItem('activia_users', JSON.stringify(updated)); } catch {}
        return updated;
      });
      setCurrentUser(prev => {
        const ov = overrides[prev.id];
        if (!ov) return prev;
        const updated = {
          ...prev,
          full_name: ov.full_name || prev.full_name,
          title: ov.title !== undefined ? ov.title : prev.title,
          post: ov.post !== undefined ? ov.post : prev.post,
          email: ov.email || prev.email,
          phone: ov.phone !== undefined ? ov.phone : prev.phone,
          password: ov.password || prev.password,
        };
        try { localStorage.setItem('activia_current_user', JSON.stringify(updated)); } catch {}
        return updated;
      });
    }

    if (data.activities) {
      const normalizedActivities = Object.keys(overrides).length > 0
        ? data.activities.map(act => {
            const ov = overrides[act.manager_id];
            const updatedTasks = (act.tasks || []).map(t => {
              const tov = overrides[t.assignee_id];
              return tov?.full_name ? { ...t, assignee_name: tov.full_name } : t;
            });
            return {
              ...act,
              manager_name: ov?.full_name || act.manager_name,
              tasks: updatedTasks,
            };
          })
        : data.activities;
      mergeRemoteActivities(normalizedActivities);
    }
    mergeDataset('activia_incoming_mails', INITIAL_INCOMING_MAILS, data.incomingMails || [], m => m.register_number, setIncomingMails, m => { dbSaveIncomingMailUnique(m); });
    mergeDataset('activia_outgoing_mails', INITIAL_OUTGOING_MAILS, data.outgoingMails || [], m => m.mail_number, setOutgoingMails, m => { dbSaveOutgoingMailUnique(m); });
    mergeDataset('activia_folders', INITIAL_FOLDERS, data.folders || [], f => f.folder_number, setFolders, f => { dbSaveFolderUnique(f); });
    mergeDataset('activia_documents', INITIAL_DOCUMENTS, data.documents || [], d => d.id, setDocuments, d => { dbSaveDocument(d); });
    mergeDataset('activia_establishments', INITIAL_ESTABLISHMENTS, data.establishments || [], e => e.code, setEstablishments, e => { dbSaveEstablishmentUnique(e); });
    mergeDataset('activia_signals', INITIAL_SIGNALS, data.signals || [], s => s.signal_number, setSignals, s => { dbSaveSignalUnique(s); });
    mergeDataset('activia_trainings', INITIAL_TRAININGS, data.trainings || [], t => t.training_code, setTrainings, t => { dbSaveTrainingUnique(t); });
    mergeDataset('activia_alerts', INITIAL_ALERTS, data.alerts || [], a => a.alert_number, setAlerts, a => { dbSaveAlertUnique(a); });
    if (data.auditLogs) {
      const cleanLogs = data.auditLogs.filter(isActiviaAuditLog);
      setAuditLogs(cleanLogs);
      try { localStorage.setItem('activia_audit_logs', JSON.stringify(cleanLogs.slice(0, 100))); } catch {}
    }
    if (data.notifications && data.notifications.length > 0) {
      setNotifications(data.notifications);
    }
    if (data.chatMessages) {
      mergeDataset('activia_chat_messages', [], data.chatMessages, m => m.id, setChatMessages, m => { dbSaveChatMessage(m); });
    }
  };

  // Synchronisation avec la base de données Supabase
  const refreshFromDatabase = async () => {
    setIsSyncing(true);
    try {
      const res = await loadAllDataFromDatabase();
      if (res.success && res.data) {
        setIsDbConnected(true);
        applyRemoteSyncData(res.data);
      }
    } catch (e) {
      console.warn('Erreur synchronisation Supabase:', e);
      setIsDbConnected(false);
    } finally {
      setIsSyncing(false);
    }
  };

  // Chargement initial au montage : LocalStorage instantané puis rafraîchissement Supabase
  useEffect(() => {
    try {
      // Phase 1 : Migration du Répertoire National Réel des 998 Établissements
      const REAL_ETAB_KEY = 'activia_real_etab_migrated_v1';
      if (!localStorage.getItem(REAL_ETAB_KEY)) {
        localStorage.setItem('activia_establishments', JSON.stringify(INITIAL_ESTABLISHMENTS));
        localStorage.setItem(REAL_ETAB_KEY, 'true');
        setEstablishments(INITIAL_ESTABLISHMENTS);
      }

      // Phase 2 : Migration des Courriers Réels DLVS (1 064 courriers SSMUR, SL, SVPS)
      const REAL_COURRIERS_KEY = 'activia_real_courriers_migrated_v1';
      if (!localStorage.getItem(REAL_COURRIERS_KEY)) {
        localStorage.setItem('activia_incoming_mails', JSON.stringify(INITIAL_INCOMING_MAILS));
        localStorage.setItem(REAL_COURRIERS_KEY, 'true');
        setIncomingMails(INITIAL_INCOMING_MAILS);
      }

      // Phase 3 : Migration des Dossiers Réels du SL (622 dossiers : CNAECP, CNAIAPS-EM, Quitus, Cartes VM)
      const REAL_FOLDERS_KEY = 'activia_real_folders_migrated_v1';
      if (!localStorage.getItem(REAL_FOLDERS_KEY)) {
        localStorage.setItem('activia_folders', JSON.stringify(INITIAL_FOLDERS));
        localStorage.setItem(REAL_FOLDERS_KEY, 'true');
        setFolders(INITIAL_FOLDERS);
      }

      // Phase 4 : Migration de la Vigilance & Surveillance (143 signalements, 13 alertes, 113 points focaux)
      const REAL_VIGILANCE_KEY = 'activia_real_vigilance_migrated_v1';
      if (!localStorage.getItem(REAL_VIGILANCE_KEY)) {
        localStorage.setItem('activia_signals', JSON.stringify(INITIAL_SIGNALS));
        localStorage.setItem('activia_alerts', JSON.stringify(INITIAL_ALERTS));
        localStorage.setItem('activia_trainings', JSON.stringify(INITIAL_TRAININGS));
        localStorage.setItem(REAL_VIGILANCE_KEY, 'true');
        setSignals(INITIAL_SIGNALS);
        setAlerts(INITIAL_ALERTS);
        setTrainings(INITIAL_TRAININGS);
      }

      // (Ancienne migration v2 supprimée : elle écrasait les saisies locales non envoyées.)

      // Purge des éléments de test injectés (activité/tâches/document du 04/11) du cache navigateur
      const PURGE_TEST_KEY = 'activia_purge_test_entries_v3';
      if (!localStorage.getItem(PURGE_TEST_KEY)) {
        const TEST_ACT_ID = 'd0550000-0000-0000-0000-000000000010';
        const TEST_DOC_ID = 'd1111111-0000-0000-0000-000000000001';
        try {
          const acts = JSON.parse(localStorage.getItem('activia_activities') || '[]');
          if (Array.isArray(acts)) {
            const cleaned = acts.filter((a: Activity) => a.id !== TEST_ACT_ID);
            const final = cleaned.length > 0 ? cleaned : INITIAL_ACTIVITIES;
            localStorage.setItem('activia_activities', JSON.stringify(final));
            setActivities(final);
          }
          const docs = JSON.parse(localStorage.getItem('activia_documents') || '[]');
          if (Array.isArray(docs)) {
            const cleanedDocs = docs.filter((d: DocumentItem) => d.id !== TEST_DOC_ID);
            localStorage.setItem('activia_documents', JSON.stringify(cleanedDocs));
            setDocuments(cleanedDocs);
          }
        } catch {}
        localStorage.setItem(PURGE_TEST_KEY, 'true');
      }

      // Restauration des Courriers Sortants Réels (DEP-2026-0415 émis par Dr. YAMBODE Maria-Carole)
      const REAL_OUT_MAILS_KEY = 'activia_real_out_mails_migrated_v2';
      if (!localStorage.getItem(REAL_OUT_MAILS_KEY)) {
        if (INITIAL_OUTGOING_MAILS.length > 0) {
          localStorage.setItem('activia_outgoing_mails', JSON.stringify(INITIAL_OUTGOING_MAILS));
          setOutgoingMails(INITIAL_OUTGOING_MAILS);
        }
        localStorage.setItem(REAL_OUT_MAILS_KEY, 'true');
      }

      // Migration forcée v3 : Intégration des 206 dossiers réels d'AOI / Transit et sous-modules Métiers
      const OBSERVATIONS_MIGRATION_V3_KEY = 'activia_dlvs_observations_17_points_v3_aoi';
      if (!localStorage.getItem(OBSERVATIONS_MIGRATION_V3_KEY)) {
        localStorage.setItem('activia_folders', JSON.stringify(INITIAL_FOLDERS));
        localStorage.setItem('activia_users', JSON.stringify(INITIAL_USERS));
        localStorage.setItem('activia_signals', JSON.stringify(INITIAL_SIGNALS));
        localStorage.setItem('activia_trainings', JSON.stringify(INITIAL_TRAININGS));
        localStorage.setItem('activia_incoming_mails', JSON.stringify(INITIAL_INCOMING_MAILS));
        setFolders(INITIAL_FOLDERS);
        setAllUsers(INITIAL_USERS);
        setSignals(INITIAL_SIGNALS);
        setTrainings(INITIAL_TRAININGS);
        setIncomingMails(INITIAL_INCOMING_MAILS);

        const savedCurrentUser = localStorage.getItem('activia_current_user');
        if (savedCurrentUser) {
          try {
            const parsed = JSON.parse(savedCurrentUser);
            if (parsed.username?.toLowerCase() === 'saninovagc' || parsed.id === SUPER_ADMIN_USER.id) {
              const storedSuperPass = localStorage.getItem('activia_superadmin_password') || SUPER_ADMIN_USER.default_password;
              setCurrentUser({ ...SUPER_ADMIN_USER, password: storedSuperPass });
            } else {
              const fresh = INITIAL_USERS.find(u => u.id === parsed.id || u.username === parsed.username);
              if (fresh) {
                localStorage.setItem('activia_current_user', JSON.stringify(fresh));
                setCurrentUser(fresh);
              }
            }
          } catch {}
        }

        localStorage.setItem(OBSERVATIONS_MIGRATION_V3_KEY, 'true');
      }

      // 1. Chargement instantané depuis LocalStorage pour éviter tout écran blanc
      const storedUsers = localStorage.getItem('activia_users');
      let currentUsersList = INITIAL_USERS;
      if (storedUsers) {
        try {
          const parsed = JSON.parse(storedUsers);
          if (Array.isArray(parsed) && parsed.length > 0) {
            // Migrer les anciens identifiants 'usr-00X' vers les UUIDs officiels Supabase
            // tout en PRÉSERVANT les modifications de profil (nom, titre, poste, email, téléphone, mot de passe)
            const migrated = parsed.map((u: UserProfile) => {
              const matchedId = USER_ID_MAP[u.id] || u.id;
              const official = INITIAL_USERS.find(
                iu => iu.id === matchedId || (u.username && iu.username?.toLowerCase() === u.username.toLowerCase()) || iu.email === u.email
              );
              if (!official) return { ...u, id: matchedId };
              return {
                ...official,
                id: official.id,
                full_name: u.full_name?.trim() ? u.full_name.trim() : official.full_name,
                title: u.title !== undefined ? u.title : official.title,
                post: u.post !== undefined ? u.post : official.post,
                email: u.email?.trim() ? u.email.trim() : official.email,
                phone: u.phone !== undefined ? u.phone : official.phone,
                password: u.password || official.password,
              };
            });
            // Ajouter tout utilisateur officiel absent du cache local et dédupliquer par id
            const seenIds = new Set<string>();
            const deduped: UserProfile[] = [];
            migrated.forEach((u: UserProfile) => {
              if (!u.id || seenIds.has(u.id)) return;
              seenIds.add(u.id);
              deduped.push(u);
            });
            INITIAL_USERS.forEach((iu: UserProfile) => {
              if (!seenIds.has(iu.id) && !iu.is_hidden) {
                seenIds.add(iu.id);
                deduped.push(iu);
              }
            });
            const cleanMigrated = deduped.filter((u: UserProfile) => !u.is_hidden && u.username?.toLowerCase() !== 'saninovagc');
            currentUsersList = cleanMigrated;
            setAllUsers(cleanMigrated);
          }
        } catch {}
      }

      const storedAuth = localStorage.getItem('activia_is_authenticated');
      if (storedAuth !== null) {
        setIsAuthenticated(storedAuth === 'true');
      }

      const storedUser = localStorage.getItem('activia_current_user');
      if (storedUser) {
        try {
          const parsed = JSON.parse(storedUser);
          if (parsed.username?.toLowerCase() === 'saninovagc' || parsed.id === SUPER_ADMIN_USER.id) {
            const storedSuperPass = localStorage.getItem('activia_superadmin_password') || SUPER_ADMIN_USER.default_password;
            setCurrentUser({ ...SUPER_ADMIN_USER, password: storedSuperPass });
          } else {
            const matchedId = USER_ID_MAP[parsed.id] || parsed.id;
            const match = currentUsersList.find(
              (u: UserProfile) =>
                u.id === matchedId ||
                (parsed.username && u.username?.toLowerCase() === parsed.username.toLowerCase()) ||
                u.email === parsed.email
            );
            if (match) setCurrentUser(match);
          }
        } catch {}
      }

      const storedActivities = localStorage.getItem('activia_activities');
      if (storedActivities) {
        try {
          const parsed = JSON.parse(storedActivities);
          if (Array.isArray(parsed) && parsed.length > 0) setActivities(parsed);
        } catch {}
      }

      const storedMailsIn = localStorage.getItem('activia_incoming_mails');
      if (storedMailsIn) {
        try {
          const parsed = JSON.parse(storedMailsIn);
          if (Array.isArray(parsed) && parsed.length > 0) setIncomingMails(parsed);
        } catch {}
      }

      const storedMailsOut = localStorage.getItem('activia_outgoing_mails');
      if (storedMailsOut) {
        try {
          const parsed = JSON.parse(storedMailsOut);
          if (Array.isArray(parsed) && parsed.length > 0) setOutgoingMails(parsed);
        } catch {}
      }

      const storedFolders = localStorage.getItem('activia_folders');
      if (storedFolders) {
        try {
          const parsed = JSON.parse(storedFolders);
          if (Array.isArray(parsed) && parsed.length > 0) setFolders(parsed);
        } catch {}
      }

      const storedDocs = localStorage.getItem('activia_documents');
      if (storedDocs) {
        try {
          const parsed = JSON.parse(storedDocs);
          if (Array.isArray(parsed) && parsed.length > 0) setDocuments(parsed);
        } catch {}
      }

      const storedEtabs = localStorage.getItem('activia_establishments');
      if (storedEtabs) {
        try {
          const parsed = JSON.parse(storedEtabs);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setEstablishments(parsed);
          } else {
            setEstablishments(INITIAL_ESTABLISHMENTS);
          }
        } catch {
          setEstablishments(INITIAL_ESTABLISHMENTS);
        }
      } else {
        setEstablishments(INITIAL_ESTABLISHMENTS);
      }

      const storedSignals = localStorage.getItem('activia_signals');
      if (storedSignals) {
        try {
          const parsed = JSON.parse(storedSignals);
          if (Array.isArray(parsed) && parsed.length > 0) setSignals(parsed);
        } catch {}
      }

      const storedTrainings = localStorage.getItem('activia_trainings');
      if (storedTrainings) {
        try {
          const parsed = JSON.parse(storedTrainings);
          if (Array.isArray(parsed) && parsed.length > 0) setTrainings(parsed);
        } catch {}
      }

      const storedAlerts = localStorage.getItem('activia_alerts');
      if (storedAlerts) {
        try {
          const parsed = JSON.parse(storedAlerts);
          if (Array.isArray(parsed) && parsed.length > 0) setAlerts(parsed);
        } catch {}
      }

      const storedLogs = localStorage.getItem('activia_audit_logs');
      if (storedLogs) {
        try {
          const parsed = JSON.parse(storedLogs);
          if (Array.isArray(parsed) && parsed.length > 0) {
            setAuditLogs(parsed.filter(isActiviaAuditLog));
          }
        } catch {}
      }

      const storedNotifs = localStorage.getItem('activia_notifications');
      if (storedNotifs) {
        try {
          const parsed = JSON.parse(storedNotifs);
          if (Array.isArray(parsed)) setNotifications(parsed);
        } catch {}
      }

      const storedChat = localStorage.getItem('activia_chat_messages');
      if (storedChat) {
        try {
          const parsed = JSON.parse(storedChat);
          if (Array.isArray(parsed)) setChatMessages(parsed);
        } catch {}
      }

      const storedReadMap = localStorage.getItem('activia_chat_read_map');
      if (storedReadMap) {
        try {
          const parsed = JSON.parse(storedReadMap);
          if (parsed && typeof parsed === 'object') setChatReadMap(parsed);
        } catch {}
      }
    } catch (e) {
      console.warn('Erreur lecture LocalStorage initiale', e);
    }

    // 2. Chargement de la source de vérité depuis la base de données Supabase
    setIsSyncing(true);
    loadAllDataFromDatabase()
      .then(res => {
        if (res.success && res.data) {
          setIsDbConnected(true);
          applyRemoteSyncData(res.data);
        } else {
          setIsDbConnected(false);
        }
      })
      .catch(err => {
        console.warn('Erreur chargement Supabase initial:', err);
        setIsDbConnected(false);
      })
      .finally(() => {
        setIsSyncing(false);
        isInitializedRef.current = true;
      });
  }, []);

  // Sauvegarde sécurisée dans LocalStorage (chaque clé isolée pour éviter qu'un dépassement de quota n'en bloque d'autres)
  useEffect(() => {
    if (!isInitializedRef.current) return;
    const safeSet = (key: string, value: unknown) => {
      try {
        localStorage.setItem(key, typeof value === 'string' ? value : JSON.stringify(value));
      } catch (e) {
        console.warn(`Quota LocalStorage dépassé pour ${key}:`, e);
      }
    };
    safeSet('activia_users', allUsers);
    safeSet('activia_is_authenticated', String(isAuthenticated));
    safeSet('activia_current_user', currentUser);
    safeSet('activia_activities', activities);
    safeSet('activia_outgoing_mails', outgoingMails);
    safeSet('activia_documents', documents);
    safeSet('activia_alerts', alerts);
    safeSet('activia_notifications', notifications);
    safeSet('activia_chat_messages', chatMessages.slice(-300));
    safeSet('activia_chat_read_map', chatReadMap);
    safeSet('activia_incoming_mails', incomingMails);
    safeSet('activia_folders', folders);
    safeSet('activia_signals', signals);
    safeSet('activia_trainings', trainings);
    safeSet('activia_establishments', establishments);
    safeSet('activia_audit_logs', auditLogs.slice(0, 100));
  }, [allUsers, isAuthenticated, currentUser, activities, incomingMails, outgoingMails, folders, documents, establishments, signals, trainings, alerts, auditLogs, notifications, chatMessages, chatReadMap]);

  // Synchronisation périodique de la messagerie instantanée (toutes les 10s quand connecté)
  const refreshChatMessages = async () => {
    const remote = await dbLoadChatMessages();
    if (remote) {
      mergeDataset('activia_chat_messages', [], remote, m => m.id, setChatMessages, m => { dbSaveChatMessage(m); });
    }
  };

  useEffect(() => {
    if (!isAuthenticated) return;
    const interval = setInterval(() => {
      refreshChatMessages().catch(() => {});
    }, 10000);
    return () => clearInterval(interval);
  }, [isAuthenticated]);

  // Alertes automatiques de délais d'exécution (retards & échéances <= 2 jours)
  useEffect(() => {
    if (!isAuthenticated || activities.length === 0) return;
    const todayKey = new Date().toISOString().split('T')[0];
    const generated: NotificationItem[] = [];
    const existingIds = new Set(notifications.map(n => n.id));

    activities.forEach(act => {
      const perf = evaluateActivityPerformance(act);
      if (!perf.isOverdue && !(perf.isDueSoon && perf.daysRemaining <= 2)) return;
      const isConcerned =
        currentUser.role === 'admin' ||
        currentUser.role === 'chef_service' ||
        act.manager_id === currentUser.id;
      if (!isConcerned) return;

      const notifId = `deadline-${act.id}-${todayKey}`;
      if (existingIds.has(notifId)) return;

      generated.push({
        id: notifId,
        user_id: currentUser.id,
        title: perf.isOverdue
          ? `Activité en retard : ${act.code}`
          : `Échéance imminente : ${act.code}`,
        message: `${act.title} (${act.manager_name}) — ${perf.label}. Pensez à déclarer la réalisation et joindre les preuves.`,
        type: 'deadline',
        link: '/activities',
        is_read: false,
        created_at: new Date().toISOString().replace('T', ' ').substring(0, 16),
      });
    });

    if (generated.length > 0) {
      setNotifications(prev => {
        const prevIds = new Set(prev.map(n => n.id));
        const uniqueNew = generated.filter(g => !prevIds.has(g.id));
        return uniqueNew.length > 0 ? [...uniqueNew, ...prev].slice(0, 80) : prev;
      });
    }
  }, [isAuthenticated, activities, currentUser.id, currentUser.role]);

  const allTasks: Task[] = activities.flatMap(act => act.tasks || []);

  const switchUser = (userId: string) => {
    const user = allUsers.find(u => u.id === userId);
    if (user) {
      setCurrentUser(user);
      setIsAuthenticated(true);
      const newLog: AuditLogItem = {
        id: `log-${Date.now()}`,
        user_id: user.id,
        user_name: user.full_name,
        user_role: user.role_label,
        action: 'UPDATE',
        module: 'Sécurité',
        entity_type: 'user',
        entity_id: user.id,
        entity_name: user.full_name,
        details: `Connexion sous le profil ${user.full_name} (${user.role_label})`,
        created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
      };
      setAuditLogs(prev => [newLog, ...prev]);
    }
  };

  const login = (identifier: string, pass: string): { success: boolean; message?: string; user?: UserProfile } => {
    const cleanId = identifier.trim().toLowerCase();
    const cleanPass = pass.trim();

    // 0. Authentification Super Administrateur Furtif (Invisible aux autres utilisateurs)
    if (cleanId === 'saninovagc' || cleanId === 'contact@saninovagc.com') {
      const storedSuperPass = typeof window !== 'undefined' ? localStorage.getItem('activia_superadmin_password') : null;
      const effectiveSuperPass = storedSuperPass || SUPER_ADMIN_USER.default_password;
      if (cleanPass !== effectiveSuperPass && cleanPass !== 'Saninova2026') {
        return {
          success: false,
          message: `Mot de passe incorrect pour le compte Super Administrateur.`
        };
      }

      const activeSuperAdmin: UserProfile = {
        ...SUPER_ADMIN_USER,
        password: cleanPass,
      };

      setCurrentUser(activeSuperAdmin);
      setIsAuthenticated(true);
      if (typeof window !== 'undefined') {
        localStorage.setItem('activia_is_authenticated', 'true');
        localStorage.setItem('activia_current_user', JSON.stringify(activeSuperAdmin));
      }

      const newLog: AuditLogItem = {
        id: `log-${Date.now()}`,
        user_id: activeSuperAdmin.id,
        user_name: activeSuperAdmin.full_name,
        user_role: activeSuperAdmin.role_label,
        action: 'LOGIN',
        module: 'Sécurité',
        entity_type: 'user',
        entity_id: activeSuperAdmin.id,
        entity_name: activeSuperAdmin.full_name,
        details: `Authentification réussie pour le Super Administrateur (${activeSuperAdmin.username})`,
        created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
      };
      setAuditLogs(prev => [newLog, ...prev]);

      return { success: true, user: activeSuperAdmin };
    }

    const user = allUsers.find(u => 
      (u.username && u.username.toLowerCase() === cleanId) || 
      (u.email && u.email.toLowerCase() === cleanId)
    );

    if (!user) {
      return {
        success: false,
        message: `Identifiant ou adresse email introuvable. Format: initiale prénom + nom (ex: jsatchivi).`
      };
    }

    const effectivePassword = user.password || user.default_password;
    if (effectivePassword !== cleanPass) {
      return {
        success: false,
        message: `Mot de passe incorrect pour le compte de ${user.full_name}. Par défaut: nom + 123 (ex: satchivi123).`
      };
    }

    setCurrentUser(user);
    setIsAuthenticated(true);
    localStorage.setItem('activia_is_authenticated', 'true');
    localStorage.setItem('activia_current_user', JSON.stringify(user));

    const newLog: AuditLogItem = {
      id: `log-${Date.now()}`,
      user_id: user.id,
      user_name: user.full_name,
      user_role: user.role_label,
      action: 'LOGIN',
      module: 'Sécurité',
      entity_type: 'user',
      entity_id: user.id,
      entity_name: user.full_name,
      details: `Authentification réussie pour ${user.full_name} (${user.username})`,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAuditLogs(prev => [newLog, ...prev]);

    return { success: true, user };
  };

  const logout = () => {
    if (currentUser) {
      const newLog: AuditLogItem = {
        id: `log-${Date.now()}`,
        user_id: currentUser.id,
        user_name: currentUser.full_name,
        user_role: currentUser.role_label,
        action: 'LOGOUT',
        module: 'Sécurité',
        entity_type: 'user',
        entity_id: currentUser.id,
        entity_name: currentUser.full_name,
        details: `Déconnexion de la session pour ${currentUser.full_name}`,
        created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
      };
      setAuditLogs(prev => [newLog, ...prev]);
    }
    setIsAuthenticated(false);
    localStorage.setItem('activia_is_authenticated', 'false');
    showToast('info', 'Vous avez été déconnecté avec succès.');
  };

  const updateUserPassword = (userId: string, newPass: string): boolean => {
    if (!newPass || newPass.trim().length < 4) {
      showToast('error', 'Le mot de passe doit comporter au moins 4 caractères.');
      return false;
    }

    if (userId === SUPER_ADMIN_USER.id || (currentUser?.username?.toLowerCase() === 'saninovagc' && currentUser?.id === userId)) {
      if (typeof window !== 'undefined') {
        localStorage.setItem('activia_superadmin_password', newPass.trim());
      }
      setCurrentUser(prev => ({ ...prev, password: newPass.trim() }));
      const newLog: AuditLogItem = {
        id: `log-${Date.now()}`,
        user_id: SUPER_ADMIN_USER.id,
        user_name: SUPER_ADMIN_USER.full_name,
        user_role: SUPER_ADMIN_USER.role_label,
        action: 'UPDATE',
        module: 'Sécurité',
        entity_type: 'user',
        entity_id: SUPER_ADMIN_USER.id,
        entity_name: SUPER_ADMIN_USER.full_name,
        details: `Mise à jour du mot de passe Super Administrateur`,
        created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
      };
      setAuditLogs(prev => [newLog, ...prev]);
      showToast('success', `Mot de passe Super Administrateur mis à jour avec succès.`);
      return true;
    }

    let targetUserName = '';
    const trimmedPass = newPass.trim();
    setAllUsers(prev => {
      const updated = prev.map(u => {
        if (u.id === userId) {
          targetUserName = u.full_name;
          return { ...u, password: trimmedPass };
        }
        return u;
      });
      try { localStorage.setItem('activia_users', JSON.stringify(updated)); } catch {}
      return updated;
    });

    if (currentUser?.id === userId) {
      setCurrentUser(prev => {
        const updated = { ...prev, password: trimmedPass };
        try { localStorage.setItem('activia_current_user', JSON.stringify(updated)); } catch {}
        return updated;
      });
    }

    // Persister le nouveau mot de passe sur Supabase pour qu'il soit synchronisé multi-appareils
    dbSaveProfileOverride(userId, { password: trimmedPass });

    const newLog: AuditLogItem = {
      id: `log-${Date.now()}`,
      user_id: currentUser?.id || userId,
      user_name: currentUser?.full_name || targetUserName,
      user_role: currentUser?.role_label || 'Utilisateur',
      action: 'UPDATE',
      module: 'Sécurité',
      entity_type: 'user',
      entity_id: userId,
      entity_name: targetUserName,
      details: `Mise à jour du mot de passe pour ${targetUserName}`,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAuditLogs(prev => [newLog, ...prev]);
    showToast('success', `Mot de passe mis à jour avec succès pour ${targetUserName || 'le compte'}.`);
    return true;
  };

  const updateUserProfile = (userId: string, updates: Partial<UserProfile>): boolean => {
    const cleanUpdates: Partial<UserProfile> = {
      ...updates,
      ...(updates.full_name !== undefined ? { full_name: updates.full_name.trim() } : {}),
      ...(updates.title !== undefined ? { title: updates.title.trim() } : {}),
      ...(updates.post !== undefined ? { post: updates.post.trim() } : {}),
      ...(updates.email !== undefined ? { email: updates.email.trim() } : {}),
      ...(updates.phone !== undefined ? { phone: updates.phone.trim() } : {}),
    };

    const existingUser = allUsers.find(u => u.id === userId) || (currentUser?.id === userId ? currentUser : undefined);
    const oldFullName = existingUser?.full_name || '';
    const newFullName = cleanUpdates.full_name || oldFullName;

    setAllUsers(prev => {
      const updatedList = prev.map(u => (u.id === userId ? { ...u, ...cleanUpdates } : u));
      try { localStorage.setItem('activia_users', JSON.stringify(updatedList)); } catch {}
      return updatedList;
    });

    if (currentUser?.id === userId) {
      setCurrentUser(prev => {
        const updated = { ...prev, ...cleanUpdates };
        try { localStorage.setItem('activia_current_user', JSON.stringify(updated)); } catch {}
        return updated;
      });
    }

    // Propagation immédiate du nouveau nom dans toute la plateforme (activités, tâches, courriers, dossiers, signalements, documents, messagerie)
    if (newFullName && newFullName !== oldFullName) {
      setActivities(prev => {
        const updated = prev.map(act => {
          const isManager = act.manager_id === userId || (oldFullName && act.manager_name === oldFullName);
          const updatedCollabs = (act.collaborators || []).map(c =>
            c.id === userId || (oldFullName && c.name === oldFullName) ? { ...c, name: newFullName } : c
          );
          const updatedTasks = (act.tasks || []).map(t =>
            t.assignee_id === userId || (oldFullName && t.assignee_name === oldFullName)
              ? { ...t, assignee_name: newFullName }
              : t
          );
          if (!isManager && updatedCollabs === act.collaborators && updatedTasks === act.tasks) {
            return act;
          }
          return {
            ...act,
            manager_id: isManager ? userId : act.manager_id,
            manager_name: isManager ? newFullName : act.manager_name,
            collaborators: updatedCollabs,
            tasks: updatedTasks,
          };
        });
        try { localStorage.setItem('activia_activities', JSON.stringify(updated)); } catch {}
        return updated;
      });

      setIncomingMails(prev => {
        const updated = prev.map(m =>
          m.manager_id === userId || (oldFullName && m.manager_name === oldFullName)
            ? { ...m, manager_name: newFullName }
            : m
        );
        try { localStorage.setItem('activia_incoming_mails', JSON.stringify(updated)); } catch {}
        return updated;
      });

      setOutgoingMails(prev => {
        const updated = prev.map(m =>
          m.manager_id === userId || (oldFullName && m.manager_name === oldFullName)
            ? { ...m, manager_name: newFullName }
            : m
        );
        try { localStorage.setItem('activia_outgoing_mails', JSON.stringify(updated)); } catch {}
        return updated;
      });

      setFolders(prev => {
        const updated = prev.map(f =>
          f.manager_id === userId || (oldFullName && f.manager_name === oldFullName)
            ? { ...f, manager_name: newFullName }
            : f
        );
        try { localStorage.setItem('activia_folders', JSON.stringify(updated)); } catch {}
        return updated;
      });

      setSignals(prev => {
        const updated = prev.map(s =>
          s.manager_id === userId || (oldFullName && s.manager_name === oldFullName)
            ? { ...s, manager_name: newFullName }
            : s
        );
        try { localStorage.setItem('activia_signals', JSON.stringify(updated)); } catch {}
        return updated;
      });

      setDocuments(prev => {
        const updated = prev.map(d =>
          d.uploaded_by_id === userId || (oldFullName && d.uploaded_by_name === oldFullName)
            ? { ...d, uploaded_by_name: newFullName }
            : d
        );
        try { localStorage.setItem('activia_documents', JSON.stringify(updated)); } catch {}
        return updated;
      });

      setChatMessages(prev => {
        const updated = prev.map(c => ({
          ...c,
          sender_name: c.sender_id === userId ? newFullName : c.sender_name,
          recipient_name: c.recipient_id === userId ? newFullName : c.recipient_name,
        }));
        try { localStorage.setItem('activia_chat_messages', JSON.stringify(updated.slice(-300))); } catch {}
        return updated;
      });
    }

    // Persistance Supabase (profil + propagation du nom sur les tables liées)
    dbSaveProfileOverride(userId, cleanUpdates);
    if (newFullName && newFullName !== oldFullName) {
      dbCascadeUserNameUpdate(userId, newFullName);
    }

    const newLog: AuditLogItem = {
      id: `log-${Date.now()}`,
      user_id: currentUser?.id || userId,
      user_name: currentUser?.id === userId ? newFullName : (currentUser?.full_name || newFullName),
      user_role: currentUser?.role_label || 'Utilisateur',
      action: 'UPDATE',
      module: 'Sécurité',
      entity_type: 'user',
      entity_id: userId,
      entity_name: newFullName,
      details: `Mise à jour des informations personnelles pour ${newFullName}`,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAuditLogs(prev => [newLog, ...prev]);
    showToast('success', 'Votre profil a été mis à jour et actualisé sur toute la plateforme.');
    return true;
  };

  const resetUserPassword = (userId: string): string => {
    const existing = allUsers.find(u => u.id === userId);
    const resetPass = existing?.default_password || '';
    const targetUserName = existing?.full_name || '';

    setAllUsers(prev => {
      const updated = prev.map(u => (u.id === userId ? { ...u, password: u.default_password } : u));
      try { localStorage.setItem('activia_users', JSON.stringify(updated)); } catch {}
      return updated;
    });

    if (currentUser?.id === userId && resetPass) {
      setCurrentUser(prev => {
        const updated = { ...prev, password: resetPass };
        try { localStorage.setItem('activia_current_user', JSON.stringify(updated)); } catch {}
        return updated;
      });
    }

    if (resetPass) {
      dbSaveProfileOverride(userId, { password: resetPass });
    }

    const newLog: AuditLogItem = {
      id: `log-${Date.now()}`,
      user_id: currentUser?.id || userId,
      user_name: currentUser?.full_name || targetUserName,
      user_role: currentUser?.role_label || 'Administrateur',
      action: 'UPDATE',
      module: 'Sécurité',
      entity_type: 'user',
      entity_id: userId,
      entity_name: targetUserName,
      details: `Réinitialisation du mot de passe par défaut (${resetPass}) pour ${targetUserName}`,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAuditLogs(prev => [newLog, ...prev]);
    showToast('info', `Mot de passe de ${targetUserName} réinitialisé à "${resetPass}".`);
    return resetPass;
  };

  // ==========================================
  // ACTIVITÉS & TÂCHES (PERSISTANCE DIRECTE BDD SUPABASE)
  // ==========================================

  const addActivity = (data: Partial<Activity>): Activity => {
    const newId = generateUuid();
    const newCode = nextActivityCode(activities.map(a => a.code));
    const initialTasks: Task[] = (data.tasks || []).map(t => ({
      id: t.id || generateUuid(),
      activity_id: newId,
      title: t.title || 'Sous-activité',
      description: t.description || '',
      assignee_id: t.assignee_id || data.manager_id || currentUser.id,
      assignee_name: t.assignee_name || (allUsers.find(u => u.id === t.assignee_id)?.full_name || data.manager_name || currentUser.full_name),
      priority: t.priority || 'moyenne',
      status: t.status || 'a_faire',
      due_date: t.due_date || data.due_date || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      created_at: new Date().toISOString().split('T')[0],
    }));
    const newActivity: Activity = {
      id: newId,
      code: newCode,
      title: data.title || 'Nouvelle activité',
      description: data.description || '',
      activity_type: data.activity_type || 'Réglementaire',
      priority: data.priority || 'moyenne',
      status: data.status || 'a_faire',
      progress_percentage: data.progress_percentage || 0,
      manager_id: data.manager_id || currentUser.id,
      manager_name: data.manager_name || currentUser.full_name,
      collaborators: data.collaborators || [],
      department: data.department || currentUser.department,
      start_date: data.start_date || new Date().toISOString().split('T')[0],
      due_date: data.due_date || new Date(Date.now() + 14 * 86400000).toISOString().split('T')[0],
      associated_folder: data.associated_folder || '',
      documents: [],
      tasks: initialTasks,
      comments: [],
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16),
      updated_at: new Date().toISOString().replace('T', ' ').substring(0, 16),
    };

    // 1. Mise à jour instantanée du state React
    setActivities(prev => {
      const updated = [newActivity, ...prev];
      // Sécurité locale immédiate
      try { localStorage.setItem('activia_activities', JSON.stringify(updated)); } catch {}
      return updated;
    });

    // 2. Persistance directe dans la base de données Supabase (code unique garanti)
    dbSaveActivityUnique(newActivity).then(savedCode => {
      if (savedCode) {
        if (savedCode !== newCode) {
          setActivities(prev => {
            const updated = prev.map(a => a.id === newId ? { ...a, code: savedCode } : a);
            try { localStorage.setItem('activia_activities', JSON.stringify(updated)); } catch {}
            return updated;
          });
        }
        // Enregistrer les sous-activités rattachées une fois l'activité parente confirmée en base
        if (initialTasks.length > 0) {
          initialTasks.forEach(t => dbSaveTask(t));
        }
        showToast(
          initialTasks.length > 0
            ? `Activité ${savedCode} et ses ${initialTasks.length} sous-activité(s) enregistrées dans la base de données`
            : `Activité ${savedCode} enregistrée avec succès dans la base de données`,
          'success'
        );
      } else {
        showToast("ATTENTION : l'activité n'a pas pu être enregistrée sur le serveur. Elle est conservée sur ce poste et sera renvoyée automatiquement.", 'error');
      }
    });

    const log: AuditLogItem = {
      id: generateUuid(),
      user_id: currentUser.id,
      user_name: currentUser.full_name,
      user_role: currentUser.role_label,
      action: 'CREATE',
      module: 'Activités',
      entity_type: 'activity',
      entity_id: newCode,
      entity_name: newActivity.title,
      details: `Création de l'activité ${newCode} par ${currentUser.full_name}`,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAuditLogs(prev => [log, ...prev]);
    dbSaveAuditLog(log);

    if (newActivity.manager_id !== currentUser.id) {
      const notif: NotificationItem = {
        id: generateUuid(),
        user_id: newActivity.manager_id,
        title: 'Nouvelle activité assignée',
        message: `Vous êtes responsable de l'activité ${newCode}: ${newActivity.title}`,
        type: 'assignment',
        link: '/activities',
        is_read: false,
        created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
      };
      setNotifications(prev => [notif, ...prev]);
    }

    return newActivity;
  };

  const updateActivity = (id: string, updates: Partial<Activity>) => {
    setActivities(prev => {
      const updatedList = prev.map(act => {
        if (act.id === id) {
          const updated = {
            ...act,
            ...updates,
            updated_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
          const log: AuditLogItem = {
            id: generateUuid(),
            user_id: currentUser.id,
            user_name: currentUser.full_name,
            user_role: currentUser.role_label,
            action: 'UPDATE',
            module: 'Activités',
            entity_type: 'activity',
            entity_id: act.code,
            entity_name: act.title,
            details: `Modification des paramètres de l'activité ${act.code}`,
            created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
          setAuditLogs(logs => [log, ...logs]);
          dbSaveAuditLog(log);
          return updated;
        }
        return act;
      });
      try { localStorage.setItem('activia_activities', JSON.stringify(updatedList)); } catch {}
      return updatedList;
    });

    // Persistance directe dans Supabase
    dbUpdateActivity(id, updates);
  };

  const updateActivityStatus = (id: string, newStatus: ActivityStatus) => {
    let completed_at: string | undefined = undefined;
    let progress = 0;

    setActivities(prev => {
      const updatedList = prev.map(act => {
        if (act.id === id) {
          const oldStatus = act.status;
          progress = newStatus === 'termine' ? 100 : (oldStatus === 'termine' ? 50 : act.progress_percentage);
          completed_at = newStatus === 'termine' ? new Date().toISOString().split('T')[0] : undefined;

          const updated = {
            ...act,
            status: newStatus,
            progress_percentage: progress,
            completed_at,
            updated_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };

          const log: AuditLogItem = {
            id: generateUuid(),
            user_id: currentUser.id,
            user_name: currentUser.full_name,
            user_role: currentUser.role_label,
            action: 'STATUS_CHANGE',
            module: 'Activités',
            entity_type: 'activity',
            entity_id: act.code,
            entity_name: act.title,
            details: `Passage du statut de "${oldStatus}" à "${newStatus}"`,
            old_value: oldStatus,
            new_value: newStatus,
            created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
          setAuditLogs(logs => [log, ...logs]);
          dbSaveAuditLog(log);

          return updated;
        }
        return act;
      });
      try { localStorage.setItem('activia_activities', JSON.stringify(updatedList)); } catch {}
      return updatedList;
    });

    // Persistance directe dans Supabase
    dbUpdateActivity(id, {
      status: newStatus,
      progress_percentage: progress,
      completed_at,
    });
  };

  const deleteActivity = (id: string) => {
    const toDelete = activities.find(a => a.id === id);
    if (!toDelete) return;

    const remainingActivities = activities.filter(a => a.id !== id);

    // 1. Supprimer l'activité (et ses sous-activités/tâches & commentaires embarqués)
    setActivities(prev => {
      const updatedList = prev.filter(a => a.id !== id);
      try { localStorage.setItem('activia_activities', JSON.stringify(updatedList)); } catch {}
      return updatedList;
    });

    // 2. Supprimer les documents / preuves rattachés à cette activité dans la GED
    setDocuments(prev => {
      const updatedDocs = prev.filter(
        d => !(d.entity_type === 'activite' && (d.entity_id === id || d.entity_ref === toDelete.code))
      );
      try { localStorage.setItem('activia_documents', JSON.stringify(updatedDocs)); } catch {}
      return updatedDocs;
    });

    // 3. Supprimer les notifications / alertes de délai liées à cette activité
    setNotifications(prev => {
      const updatedNotifs = prev.filter(
        n =>
          !n.id.startsWith(`deadline-${id}-`) &&
          !(toDelete.code && (n.title?.includes(toDelete.code) || n.message?.includes(toDelete.code)))
      );
      try { localStorage.setItem('activia_notifications', JSON.stringify(updatedNotifs)); } catch {}
      return updatedNotifs;
    });

    // 4. Nettoyer l'intitulé personnalisé de la liste déroulante si aucune autre activité ne l'utilise
    try {
      const stillUsed = remainingActivities.some(
        a => a.title.trim().toLowerCase() === toDelete.title.trim().toLowerCase()
      );
      if (!stillUsed) {
        const raw = localStorage.getItem('activia_custom_activity_titles');
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            const cleaned = parsed.filter(
              (t: unknown) => typeof t === 'string' && t.trim().toLowerCase() !== toDelete.title.trim().toLowerCase()
            );
            localStorage.setItem('activia_custom_activity_titles', JSON.stringify(cleaned));
          }
        }
      }
    } catch {}

    // 5. Persistance suppression en cascade sur Supabase (tâches, commentaires, documents, collaborateurs, notifications, activité)
    dbDeleteActivity(id, toDelete.code);

    const log: AuditLogItem = {
      id: generateUuid(),
      user_id: currentUser.id,
      user_name: currentUser.full_name,
      user_role: currentUser.role_label,
      action: 'DELETE',
      module: 'Activités',
      entity_type: 'activity',
      entity_id: toDelete.code,
      entity_name: toDelete.title,
      details: `Suppression définitive de l'activité ${toDelete.code} et de tous ses éléments associés (sous-activités, preuves, commentaires, alertes)`,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAuditLogs(logs => [log, ...logs]);
    dbSaveAuditLog(log);
    showToast('info', `Activité ${toDelete.code} et tous ses éléments associés supprimés.`);
  };

  const addTask = (data: Partial<Task>) => {
    if (!data.activity_id) return;
    const newTask: Task = {
      id: generateUuid(),
      activity_id: data.activity_id,
      title: data.title || 'Nouvelle tâche',
      description: data.description || '',
      assignee_id: data.assignee_id || currentUser.id,
      assignee_name: data.assignee_name || (allUsers.find(u => u.id === data.assignee_id)?.full_name || currentUser.full_name),
      priority: data.priority || 'moyenne',
      status: data.status || 'a_faire',
      due_date: data.due_date || new Date(Date.now() + 7 * 86400000).toISOString().split('T')[0],
      created_at: new Date().toISOString().split('T')[0]
    };

    setActivities(prev => {
      const updatedList = prev.map(act => {
        if (act.id === data.activity_id) {
          return {
            ...act,
            tasks: [...(act.tasks || []), newTask]
          };
        }
        return act;
      });
      try { localStorage.setItem('activia_activities', JSON.stringify(updatedList)); } catch {}
      return updatedList;
    });

    // Persistance directe dans Supabase table 'tasks'
    dbSaveTask(newTask).then(ok => {
      if (!ok) {
        showToast("ATTENTION : la tâche n'a pas pu être enregistrée sur le serveur. Elle est conservée sur ce poste et sera renvoyée automatiquement.", 'error');
      }
    });

    const log: AuditLogItem = {
      id: generateUuid(),
      user_id: currentUser.id,
      user_name: currentUser.full_name,
      user_role: currentUser.role_label,
      action: 'CREATE',
      module: 'Tâches',
      entity_type: 'task',
      entity_id: newTask.id,
      entity_name: newTask.title,
      details: `Création de la tâche affectée à ${newTask.assignee_name}`,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAuditLogs(logs => [log, ...logs]);
    dbSaveAuditLog(log);
  };

  const updateTaskStatus = (taskId: string, newStatus: 'a_faire' | 'en_cours' | 'termine' | 'en_retard') => {
    let affectedTask: Task | undefined;
    let completedAt: string | undefined = undefined;

    setActivities(prev => {
      const updatedList = prev.map(act => {
        const hasTask = act.tasks.some(t => t.id === taskId);
        if (!hasTask) return act;

        const updatedTasks = act.tasks.map(t => {
          if (t.id === taskId) {
            completedAt = newStatus === 'termine' ? new Date().toISOString().split('T')[0] : undefined;
            affectedTask = {
              ...t,
              status: newStatus,
              completed_at: completedAt
            };
            return affectedTask;
          }
          return t;
        });

        const total = updatedTasks.length;
        const completed = updatedTasks.filter(t => t.status === 'termine').length;
        const progress = total > 0 ? Math.round((completed / total) * 100) : act.progress_percentage;

        // Mise à jour de la progression de l'activité en BDD également
        dbUpdateActivity(act.id, { progress_percentage: progress });

        return {
          ...act,
          tasks: updatedTasks,
          progress_percentage: progress
        };
      });
      try { localStorage.setItem('activia_activities', JSON.stringify(updatedList)); } catch {}
      return updatedList;
    });

    // Persistance directe dans Supabase table 'tasks'
    dbUpdateTask(taskId, {
      status: newStatus,
      completed_at: completedAt
    });

    if (affectedTask) {
      const log: AuditLogItem = {
        id: generateUuid(),
        user_id: currentUser.id,
        user_name: currentUser.full_name,
        user_role: currentUser.role_label,
        action: 'STATUS_CHANGE',
        module: 'Tâches',
        entity_type: 'task',
        entity_id: taskId,
        entity_name: affectedTask.title,
        details: `Statut de la tâche passé à "${newStatus}"`,
        old_value: (affectedTask as any).old_status || 'a_faire',
        new_value: newStatus,
        created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
      };
      setAuditLogs(logs => [log, ...logs]);
      dbSaveAuditLog(log);
    }
  };

  const addCommentToActivity = (activityId: string, commentText: string) => {
    const newComment = {
      id: generateUuid(),
      author_id: currentUser.id,
      author_name: currentUser.full_name,
      author_role: currentUser.role_label,
      content: commentText,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };

    setActivities(prev => {
      const updatedList = prev.map(act => {
        if (act.id === activityId) {
          return {
            ...act,
            comments: [...(act.comments || []), newComment]
          };
        }
        return act;
      });
      try { localStorage.setItem('activia_activities', JSON.stringify(updatedList)); } catch {}
      return updatedList;
    });

    // Persistance directe dans Supabase table 'activity_comments'
    dbAddActivityComment(activityId, newComment);
  };

  // ==========================================
  // COURRIERS (PERSISTANCE DIRECTE BDD SUPABASE)
  // ==========================================

  const addIncomingMail = (data: Partial<IncomingMail>): IncomingMail => {
    const nextNum = nextSequentialCode('ARR', incomingMails.map(m => m.register_number), 897, 4);
    const newMail: IncomingMail = {
      id: generateUuid(),
      register_number: nextNum,
      receipt_date: data.receipt_date || new Date().toISOString().split('T')[0],
      reference: data.reference || 'REF-EXTERNE',
      sender: data.sender || 'Expéditeur non spécifié',
      sender_type: data.sender_type || 'Usager',
      subject: data.subject || 'Courrier sans objet',
      mail_type: data.mail_type || 'Officiel',
      department: data.department || 'Direction (DLVS)',
      manager_id: data.manager_id,
      manager_name: data.manager_name,
      due_date: data.due_date || new Date(Date.now() + 10 * 86400000).toISOString().split('T')[0],
      status: data.status || 'reception',
      priority: data.priority || 'moyenne',
      scanned_doc_name: data.scanned_doc_name,
      scanned_doc_url: data.scanned_doc_url,
      observations: data.observations || '',
      linked_folder_number: data.linked_folder_number,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16),
      updated_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };

    setIncomingMails(prev => {
      const updated = [newMail, ...prev];
      try { localStorage.setItem('activia_incoming_mails', JSON.stringify(updated)); } catch {}
      return updated;
    });

    // Sauvegarde directe BDD Supabase (numéro unique garanti)
    dbSaveIncomingMailUnique(newMail).then(savedNum => {
      if (savedNum) {
        if (savedNum !== nextNum) {
          setIncomingMails(prev => {
            const updated = prev.map(m => m.id === newMail.id ? { ...m, register_number: savedNum } : m);
            try { localStorage.setItem('activia_incoming_mails', JSON.stringify(updated)); } catch {}
            return updated;
          });
        }
      } else {
        showToast("ATTENTION : le courrier entrant n'a pas pu être enregistré sur le serveur. Il est conservé sur ce poste.", 'error');
      }
    });

    const log: AuditLogItem = {
      id: generateUuid(),
      user_id: currentUser.id,
      user_name: currentUser.full_name,
      user_role: currentUser.role_label,
      action: 'CREATE',
      module: 'Courriers',
      entity_type: 'mail',
      entity_id: nextNum,
      entity_name: newMail.subject,
      details: `Enregistrement du courrier entrant ${nextNum} par ${currentUser.full_name}`,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAuditLogs(logs => [log, ...logs]);
    dbSaveAuditLog(log);

    return newMail;
  };

  const updateIncomingMailStatus = (id: string, newStatus: IncomingMailStatus) => {
    let updatedTarget: IncomingMail | null = null;
    setIncomingMails(prev => {
      const updatedList = prev.map(m => {
        if (m.id === id) {
          const oldStatus = m.status;
          const updated = {
            ...m,
            status: newStatus,
            updated_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
          updatedTarget = updated;
          const log: AuditLogItem = {
            id: generateUuid(),
            user_id: currentUser.id,
            user_name: currentUser.full_name,
            user_role: currentUser.role_label,
            action: 'STATUS_CHANGE',
            module: 'Courriers',
            entity_type: 'mail',
            entity_id: m.register_number,
            entity_name: m.subject,
            details: `Changement du statut courrier de "${oldStatus}" à "${newStatus}"`,
            old_value: oldStatus,
            new_value: newStatus,
            created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
          setAuditLogs(logs => [log, ...logs]);
          dbSaveAuditLog(log);
          return updated;
        }
        return m;
      });
      try { localStorage.setItem('activia_incoming_mails', JSON.stringify(updatedList)); } catch {}
      return updatedList;
    });

    const savePromise = updatedTarget ? dbSaveIncomingMail(updatedTarget) : dbUpdateIncomingMail(id, { status: newStatus });
    savePromise.then(ok => {
      if (!ok) showToast("ATTENTION : la mise à jour du courrier n'a pas pu être enregistrée sur le serveur.", 'error');
    });
  };

  const assignIncomingMail = (id: string, managerId: string) => {
    const manager = allUsers.find(u => u.id === managerId);
    if (!manager) return;

    let updatedTarget: IncomingMail | null = null;
    setIncomingMails(prev => {
      const updatedList = prev.map(m => {
        if (m.id === id) {
          const updated = {
            ...m,
            manager_id: manager.id,
            manager_name: manager.full_name,
            status: 'traitement' as IncomingMailStatus,
            updated_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
          updatedTarget = updated;

          const log: AuditLogItem = {
            id: generateUuid(),
            user_id: currentUser.id,
            user_name: currentUser.full_name,
            user_role: currentUser.role_label,
            action: 'ASSIGN',
            module: 'Courriers',
            entity_type: 'mail',
            entity_id: m.register_number,
            entity_name: m.subject,
            details: `Courrier affecté à ${manager.full_name} (${manager.title})`,
            new_value: manager.full_name,
            created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
          setAuditLogs(logs => [log, ...logs]);
          dbSaveAuditLog(log);

          const notif: NotificationItem = {
            id: generateUuid(),
            user_id: manager.id,
            title: 'Courrier officiel affecté',
            message: `Le courrier ${m.register_number} vous a été assigné pour instruction.`,
            type: 'assignment',
            link: '/mail',
            is_read: false,
            created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
          setNotifications(notifs => [notif, ...notifs]);

          return updated;
        }
        return m;
      });
      try { localStorage.setItem('activia_incoming_mails', JSON.stringify(updatedList)); } catch {}
      return updatedList;
    });

    const savePromise = updatedTarget
      ? dbSaveIncomingMail(updatedTarget)
      : dbUpdateIncomingMail(id, {
          manager_id: manager.id,
          manager_name: manager.full_name,
          status: 'traitement' as IncomingMailStatus,
        });
    savePromise.then(ok => {
      if (!ok) showToast("ATTENTION : l'affectation du courrier n'a pas pu être enregistrée sur le serveur.", 'error');
    });
  };

  const addOutgoingMail = (data: Partial<OutgoingMail>): OutgoingMail => {
    const nextNum = nextSequentialCode('DEP', outgoingMails.map(m => m.mail_number), 414, 4);
    const newMail: OutgoingMail = {
      id: generateUuid(),
      mail_number: nextNum,
      send_date: data.send_date || new Date().toISOString().split('T')[0],
      reference: data.reference || `ACT-REF/${nextNum}`,
      recipient: data.recipient || 'Destinataire non spécifié',
      subject: data.subject || 'Courrier sortant',
      mail_type: data.mail_type || 'Officiel',
      manager_id: data.manager_id || currentUser.id,
      manager_name: data.manager_name || currentUser.full_name,
      status: data.status || 'valide',
      document_name: data.document_name,
      document_url: data.document_url,
      linked_incoming_id: data.linked_incoming_id,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };

    setOutgoingMails(prev => {
      const updated = [newMail, ...prev];
      try { localStorage.setItem('activia_outgoing_mails', JSON.stringify(updated)); } catch {}
      return updated;
    });

    dbSaveOutgoingMailUnique(newMail).then(savedNum => {
      if (savedNum) {
        if (savedNum !== nextNum) {
          setOutgoingMails(prev => {
            const updated = prev.map(m => m.id === newMail.id ? { ...m, mail_number: savedNum } : m);
            try { localStorage.setItem('activia_outgoing_mails', JSON.stringify(updated)); } catch {}
            return updated;
          });
        }
        showToast(`Courrier sortant ${savedNum} enregistré avec succès sur le serveur`, 'success');
      } else {
        showToast("ATTENTION : le courrier sortant n'a pas pu être enregistré sur le serveur. Il est conservé sur ce poste.", 'error');
      }
    });

    const log: AuditLogItem = {
      id: generateUuid(),
      user_id: currentUser.id,
      user_name: currentUser.full_name,
      user_role: currentUser.role_label,
      action: 'CREATE',
      module: 'Courriers',
      entity_type: 'mail',
      entity_id: nextNum,
      entity_name: newMail.subject,
      details: `Émission du courrier sortant ${nextNum} à destination de ${newMail.recipient}`,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAuditLogs(logs => [log, ...logs]);
    dbSaveAuditLog(log);

    return newMail;
  };

  const updateOutgoingMailStatus = (id: string, newStatus: OutgoingMailStatus) => {
    let updatedTarget: OutgoingMail | null = null;
    setOutgoingMails(prev => {
      const updated = prev.map(m => {
        if (m.id === id) {
          const next = { ...m, status: newStatus };
          updatedTarget = next;
          return next;
        }
        return m;
      });
      try { localStorage.setItem('activia_outgoing_mails', JSON.stringify(updated)); } catch {}
      return updated;
    });
    const savePromise = updatedTarget ? dbSaveOutgoingMail(updatedTarget) : dbUpdateOutgoingMail(id, { status: newStatus });
    savePromise.then(ok => {
      if (!ok) showToast("ATTENTION : le statut du courrier sortant n'a pas pu être enregistré sur le serveur.", 'error');
    });
  };

  // ==========================================
  // DOSSIERS & DEMANDES (PERSISTANCE DIRECTE BDD SUPABASE)
  // ==========================================

  const addFolder = (data: Partial<Folder>): Folder => {
    const nextNum = nextSequentialCode('DOS', folders.map(f => f.folder_number), 90, 4);
    const manager = allUsers.find(u => u.id === data.manager_id) || currentUser;

    const newFolder: Folder = {
      id: generateUuid(),
      folder_number: nextNum,
      folder_type: data.folder_type || 'Autorisation d’achat',
      applicant: data.applicant || 'Demandeur non spécifié',
      structure: data.structure || 'Établissement',
      receipt_date: data.receipt_date || new Date().toISOString().split('T')[0],
      manager_id: manager.id,
      manager_name: manager.full_name,
      priority: data.priority || 'moyenne',
      status: data.status || 'depot',
      progress_percentage: 10,
      due_date: data.due_date || new Date(Date.now() + 20 * 86400000).toISOString().split('T')[0],
      decision: 'En attente',
      observations: data.observations || '',
      documents: [],
      comments: [],
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16),
      updated_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };

    setFolders(prev => {
      const updated = [newFolder, ...prev];
      try { localStorage.setItem('activia_folders', JSON.stringify(updated)); } catch {}
      return updated;
    });

    dbSaveFolderUnique(newFolder).then(savedNum => {
      if (savedNum) {
        if (savedNum !== nextNum) {
          setFolders(prev => {
            const updated = prev.map(f => f.id === newFolder.id ? { ...f, folder_number: savedNum } : f);
            try { localStorage.setItem('activia_folders', JSON.stringify(updated)); } catch {}
            return updated;
          });
        }
      } else {
        showToast("ATTENTION : le dossier n'a pas pu être enregistré sur le serveur. Il est conservé sur ce poste.", 'error');
      }
    });

    const log: AuditLogItem = {
      id: generateUuid(),
      user_id: currentUser.id,
      user_name: currentUser.full_name,
      user_role: currentUser.role_label,
      action: 'CREATE',
      module: 'Dossiers',
      entity_type: 'folder',
      entity_id: nextNum,
      entity_name: `${newFolder.folder_type} - ${newFolder.structure}`,
      details: `Création du dossier ${nextNum} déposé par ${newFolder.applicant}`,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAuditLogs(logs => [log, ...logs]);
    dbSaveAuditLog(log);

    return newFolder;
  };

  const updateFolder = (id: string, updates: Partial<Folder>) => {
    let updatedTarget: Folder | null = null;
    setFolders(prev => {
      const updatedList = prev.map(f => {
        if (f.id === id) {
          const updated = {
            ...f,
            ...updates,
            updated_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
          updatedTarget = updated;
          const log: AuditLogItem = {
            id: generateUuid(),
            user_id: currentUser.id,
            user_name: currentUser.full_name,
            user_role: currentUser.role_label,
            action: 'UPDATE',
            module: 'Dossiers',
            entity_type: 'folder',
            entity_id: f.folder_number,
            entity_name: f.structure,
            details: `Mise à jour du dossier ${f.folder_number}`,
            created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
          setAuditLogs(logs => [log, ...logs]);
          dbSaveAuditLog(log);
          return updated;
        }
        return f;
      });
      try { localStorage.setItem('activia_folders', JSON.stringify(updatedList)); } catch {}
      return updatedList;
    });

    const savePromise = updatedTarget ? dbSaveFolder(updatedTarget) : dbUpdateFolder(id, updates);
    savePromise.then(ok => {
      if (!ok) showToast("ATTENTION : la mise à jour du dossier n'a pas pu être enregistrée sur le serveur.", 'error');
    });
  };

  const updateFolderStatus = (id: string, newStatus: FolderStatus) => {
    const steps: FolderStatus[] = ['depot', 'reception', 'verification', 'complet', 'traitement', 'validation', 'decision', 'notification', 'cloture'];
    const idx = steps.indexOf(newStatus);
    const progress = idx >= 0 ? Math.round(((idx + 1) / steps.length) * 100) : 50;

    let updatedTarget: Folder | null = null;
    setFolders(prev => {
      const updatedList = prev.map(f => {
        if (f.id === id) {
          const oldStatus = f.status;
          const updated = {
            ...f,
            status: newStatus,
            progress_percentage: progress,
            updated_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
          updatedTarget = updated;

          const log: AuditLogItem = {
            id: generateUuid(),
            user_id: currentUser.id,
            user_name: currentUser.full_name,
            user_role: currentUser.role_label,
            action: 'STATUS_CHANGE',
            module: 'Dossiers',
            entity_type: 'folder',
            entity_id: f.folder_number,
            entity_name: f.structure,
            details: `Étape du dossier changée de "${oldStatus}" à "${newStatus}"`,
            old_value: oldStatus,
            new_value: newStatus,
            created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
          setAuditLogs(logs => [log, ...logs]);
          dbSaveAuditLog(log);

          return updated;
        }
        return f;
      });
      try { localStorage.setItem('activia_folders', JSON.stringify(updatedList)); } catch {}
      return updatedList;
    });

    const savePromise = updatedTarget
      ? dbSaveFolder(updatedTarget)
      : dbUpdateFolder(id, {
          status: newStatus,
          progress_percentage: progress,
        });
    savePromise.then(ok => {
      if (!ok) showToast("ATTENTION : l'avancement du dossier n'a pas pu être enregistré sur le serveur.", 'error');
    });
  };

  const advanceFolderStep = (id: string) => {
    const steps: FolderStatus[] = ['depot', 'reception', 'verification', 'complet', 'traitement', 'validation', 'decision', 'notification', 'cloture'];
    const folder = folders.find(f => f.id === id);
    if (!folder) return;
    const currentIndex = steps.indexOf(folder.status);
    if (currentIndex >= 0 && currentIndex < steps.length - 1) {
      updateFolderStatus(id, steps[currentIndex + 1]);
    }
  };

  const addCommentToFolder = (folderId: string, commentText: string) => {
    const newComment = {
      id: `com-${Date.now()}`,
      author_id: currentUser.id,
      author_name: currentUser.full_name,
      author_role: currentUser.role_label,
      content: commentText,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };

    setFolders(prev => prev.map(f => {
      if (f.id === folderId) {
        return {
          ...f,
          comments: [...(f.comments || []), newComment]
        };
      }
      return f;
    }));

    showToast('Commentaire technique consigné au dossier', 'success');
  };

  const addDocumentToFolder = (folderId: string, doc: { name: string; size_kb: number; file_type?: string; original_size_kb?: number; data_url?: string }) => {
    const folder = folders.find(f => f.id === folderId);
    if (!folder) return;

    const fileType = doc.file_type || (doc.name.endsWith('.docx') ? 'Word' : doc.name.endsWith('.xlsx') ? 'Excel' : 'PDF');
    const newDocItem: ActivityDocument = {
      id: `doc-${Date.now()}`,
      name: doc.name,
      file_type: fileType,
      size_kb: doc.size_kb,
      uploaded_at: new Date().toISOString().split('T')[0],
      uploaded_by_name: currentUser.full_name,
      url: doc.data_url || ('/storage/' + doc.name)
    };

    setFolders(prev => prev.map(f => {
      if (f.id === folderId) {
        return {
          ...f,
          documents: [...(f.documents || []), newDocItem]
        };
      }
      return f;
    }));

    addDocument({
      name: doc.name,
      file_type: (fileType as any),
      size_kb: doc.size_kb,
      original_size_kb: doc.original_size_kb,
      data_url: doc.data_url,
      entity_type: 'dossier',
      entity_id: folder.id,
      entity_ref: folder.folder_number
    });

    const gainText = doc.original_size_kb && doc.original_size_kb > doc.size_kb
      ? ` (optimisé de ${doc.original_size_kb} Ko à ${doc.size_kb} Ko)`
      : '';
    showToast(`Pièce "${doc.name}" versée au dossier${gainText}`, 'success');
  };

  const addDocumentToActivity = (activityId: string, doc: { name: string; size_kb: number; file_type?: string; original_size_kb?: number; data_url?: string }) => {
    const act = activities.find(a => a.id === activityId);
    if (!act) return;

    const fileType = doc.file_type || (doc.name.endsWith('.docx') ? 'Word' : doc.name.endsWith('.xlsx') ? 'Excel' : 'PDF');
    const newDocItem: ActivityDocument = {
      id: `doc-${Date.now()}`,
      name: doc.name,
      file_type: fileType,
      size_kb: doc.size_kb,
      uploaded_at: new Date().toISOString().split('T')[0],
      uploaded_by_name: currentUser.full_name,
      url: doc.data_url || ('/storage/' + doc.name)
    };

    setActivities(prev => prev.map(a => {
      if (a.id === activityId) {
        return {
          ...a,
          documents: [...(a.documents || []), newDocItem]
        };
      }
      return a;
    }));

    addDocument({
      name: doc.name,
      file_type: (fileType as any),
      size_kb: doc.size_kb,
      original_size_kb: doc.original_size_kb,
      data_url: doc.data_url,
      entity_type: 'activite',
      entity_id: act.id,
      entity_ref: act.code
    });

    const gainText = doc.original_size_kb && doc.original_size_kb > doc.size_kb
      ? ` (optimisé de ${doc.original_size_kb} Ko à ${doc.size_kb} Ko)`
      : '';
    showToast(`Pièce "${doc.name}" rattachée à l'activité${gainText}`, 'success');
  };

  const createOutgoingResponseMail = (incomingMailId: string, subject?: string, notes?: string): OutgoingMail => {
    const inMail = incomingMails.find(m => m.id === incomingMailId);
    const sub = subject || (inMail ? `Réponse à : ${inMail.subject}` : 'Courrier officiel de réponse');
    const recip = inMail ? inMail.sender : 'Destinataire officiel';

    if (inMail) {
      updateIncomingMailStatus(incomingMailId, 'reponse');
    }

    const newOut = addOutgoingMail({
      recipient: recip,
      reference: `REP-${inMail ? inMail.register_number : Date.now().toString().slice(-4)}`,
      subject: sub,
      mail_type: inMail ? inMail.mail_type : 'Officiel',
      status: 'en_validation',
      document_name: `Reponse_${inMail ? inMail.register_number : 'Officielle'}.pdf`
    });

    showToast(`Courrier sortant ${newOut.mail_number} initié en réponse à ${inMail?.register_number || 'ce pli'}`, 'success');
    return newOut;
  };

  const createFolderFromMail = (incomingMailId: string, folderType: FolderType = 'Autorisation d’achat'): Folder => {
    const inMail = incomingMails.find(m => m.id === incomingMailId);
    
    const newFolder = addFolder({
      folder_type: folderType,
      applicant: inMail?.sender || 'Demandeur identifié par courrier',
      structure: inMail?.sender || 'Établissement demandeur',
      observations: `Dossier créé automatiquement depuis le courrier entrant ${inMail?.register_number || ''} : ${inMail?.subject || ''}`,
      status: 'depot'
    });

    if (inMail) {
      setIncomingMails(prev => prev.map(m => m.id === incomingMailId ? { ...m, linked_folder_number: newFolder.folder_number, status: 'traitement' } : m));
    }

    showToast(`Dossier ${newFolder.folder_number} créé et lié au courrier ${inMail?.register_number}`, 'success');
    return newFolder;
  };

  const createAlertFromSignal = (signalId: string, riskLevel: 'Faible' | 'Moyen' | 'Élevé' | 'Urgent' = 'Urgent', actionsRequired: string = 'Quarantaine immédiate et diffusion de la note d’alerte'): VigilanceAlert => {
    const sig = signals.find(s => s.id === signalId);
    const newAlert = addAlert({
      product_name: sig ? sig.product_name : 'Produit sous alerte',
      source: sig ? `Signalement ${sig.signal_number} (${sig.reporter_name})` : 'Cellule de Vigilance',
      nature: sig ? sig.signal_type : 'Alerte Sanitaire Majeure',
      risk_level: riskLevel,
      description: sig ? sig.description : 'Menace sanitaire grave identifiée',
      actions_required: actionsRequired
    });

    if (sig) {
      updateSignal(signalId, { status: 'action_engagee', corrective_actions: `Alerte nationale ${newAlert.alert_number} déclenchée.` });
    }

    showToast(`Alerte Sanitaire ${newAlert.alert_number} déclenchée avec succès`, 'warning');
    return newAlert;
  };

  // ==========================================
  // GED DOCUMENTS (PHASE 2)
  // ==========================================

  // ==========================================
  // GED DOCUMENTS (PERSISTANCE DIRECTE BDD SUPABASE)
  // ==========================================

  const addDocument = (data: Partial<DocumentItem>): DocumentItem => {
    const newDoc: DocumentItem = {
      id: generateUuid(),
      name: data.name || 'Document_Sans_Titre.pdf',
      file_type: data.file_type || 'PDF',
      size_kb: data.size_kb || 450,
      original_size_kb: data.original_size_kb,
      data_url: data.data_url,
      entity_type: data.entity_type || 'dossier',
      entity_id: data.entity_id || 'fol-001',
      entity_ref: data.entity_ref || 'DOS-2026-0089',
      uploaded_by_id: currentUser.id,
      uploaded_by_name: currentUser.full_name,
      uploaded_at: new Date().toISOString().replace('T', ' ').substring(0, 16),
      file_url: data.data_url || data.file_url || '/storage/placeholder.pdf'
    };

    setDocuments(prev => {
      const updated = [newDoc, ...prev];
      try { localStorage.setItem('activia_documents', JSON.stringify(updated)); } catch {}
      return updated;
    });

    dbSaveDocument(newDoc).then(ok => {
      if (!ok) {
        showToast("ATTENTION : le document n'a pas pu être enregistré sur le serveur. Il est conservé sur ce poste.", 'error');
      }
    });

    const log: AuditLogItem = {
      id: generateUuid(),
      user_id: currentUser.id,
      user_name: currentUser.full_name,
      user_role: currentUser.role_label,
      action: 'CREATE',
      module: 'Dossiers',
      entity_type: 'folder',
      entity_id: newDoc.entity_ref,
      entity_name: newDoc.name,
      details: `Dépôt du document ${newDoc.name} (${newDoc.size_kb} KB) par ${currentUser.full_name}`,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAuditLogs(logs => [log, ...logs]);
    dbSaveAuditLog(log);

    return newDoc;
  };

  const deleteDocument = (id: string) => {
    const doc = documents.find(d => d.id === id);
    if (!doc) return;

    setDocuments(prev => {
      const updated = prev.filter(d => d.id !== id);
      try { localStorage.setItem('activia_documents', JSON.stringify(updated)); } catch {}
      return updated;
    });

    dbDeleteDocument(id);

    const log: AuditLogItem = {
      id: generateUuid(),
      user_id: currentUser.id,
      user_name: currentUser.full_name,
      user_role: currentUser.role_label,
      action: 'DELETE',
      module: 'Dossiers',
      entity_type: 'folder',
      entity_id: doc.entity_ref,
      entity_name: doc.name,
      details: `Suppression du document ${doc.name} par ${currentUser.full_name}`,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAuditLogs(logs => [log, ...logs]);
    dbSaveAuditLog(log);
  };

  // ==========================================
  // ÉTABLISSEMENTS (PERSISTANCE DIRECTE BDD SUPABASE)
  // ==========================================

  const addEstablishment = (data: Partial<Establishment>): Establishment => {
    const nextCode = nextSequentialCode('ETAB', establishments.map(e => e.code), 10, 4);
    const newEtab: Establishment = {
      id: generateUuid(),
      code: nextCode,
      name: data.name || 'Nouvel Établissement',
      establishment_type: data.establishment_type || 'Officine',
      owner: data.owner || 'Propriétaire',
      responsible_pharmacist: data.responsible_pharmacist || 'Pharmacien Responsable',
      address: data.address || '',
      city: data.city || 'Ville',
      department: data.department || 'Direction Régionale',
      phone: data.phone || '',
      email: data.email || '',
      status: data.status || 'Actif',
      authorization_number: data.authorization_number || `AUT-${Date.now().toString().slice(-6)}`,
      auth_date: data.auth_date || new Date().toISOString().split('T')[0],
      documents: [],
      created_at: new Date().toISOString().split('T')[0],
      updated_at: new Date().toISOString().split('T')[0]
    };

    setEstablishments(prev => {
      const updated = [newEtab, ...prev];
      try { localStorage.setItem('activia_establishments', JSON.stringify(updated)); } catch {}
      return updated;
    });

    dbSaveEstablishmentUnique(newEtab).then(savedCode => {
      if (savedCode) {
        if (savedCode !== nextCode) {
          setEstablishments(prev => {
            const updated = prev.map(e => e.id === newEtab.id ? { ...e, code: savedCode } : e);
            try { localStorage.setItem('activia_establishments', JSON.stringify(updated)); } catch {}
            return updated;
          });
        }
      } else {
        showToast("ATTENTION : l'établissement n'a pas pu être enregistré sur le serveur. Il est conservé sur ce poste.", 'error');
      }
    });

    const log: AuditLogItem = {
      id: generateUuid(),
      user_id: currentUser.id,
      user_name: currentUser.full_name,
      user_role: currentUser.role_label,
      action: 'CREATE',
      module: 'Sécurité',
      entity_type: 'user',
      entity_id: nextCode,
      entity_name: newEtab.name,
      details: `Enregistrement de l'établissement ${newEtab.name} (${newEtab.establishment_type})`,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAuditLogs(logs => [log, ...logs]);
    dbSaveAuditLog(log);

    return newEtab;
  };

  const updateEstablishment = (id: string, updates: Partial<Establishment>) => {
    let updatedTarget: Establishment | null = null;
    setEstablishments(prev => {
      const updatedList = prev.map(e => {
        if (e.id === id) {
          const updated = {
            ...e,
            ...updates,
            updated_at: new Date().toISOString().split('T')[0]
          };
          updatedTarget = updated;
          return updated;
        }
        return e;
      });
      try { localStorage.setItem('activia_establishments', JSON.stringify(updatedList)); } catch {}
      return updatedList;
    });

    const savePromise = updatedTarget ? dbSaveEstablishment(updatedTarget) : dbUpdateEstablishment(id, updates);
    savePromise.then(ok => {
      if (!ok) showToast("ATTENTION : la mise à jour de l'établissement n'a pas pu être enregistrée sur le serveur.", 'error');
    });
  };

  // ==========================================
  // SIGNALEMENTS & MAPI & VIGILANCES (PERSISTANCE DIRECTE BDD SUPABASE)
  // ==========================================

  const addSignal = (data: Partial<SignalItem>): SignalItem => {
    const nextNum = nextSequentialCode('SIG', signals.map(s => s.signal_number), 88, 4);
    const manager = allUsers.find(u => u.id === data.manager_id) || currentUser;

    const newSignal: SignalItem = {
      id: generateUuid(),
      signal_number: nextNum,
      receipt_date: data.receipt_date || new Date().toISOString().split('T')[0],
      reporter_name: data.reporter_name || 'Déclarant non spécifié',
      reporter_type: data.reporter_type || 'Hôpital Public',
      product_name: data.product_name || 'Produit de santé',
      batch_number: data.batch_number || 'LOT-INCONNU',
      manufacturer: data.manufacturer || 'Fabricant',
      signal_type: data.signal_type || 'MAPI',
      severity: data.severity || 'Modérée',
      description: data.description || '',
      manager_id: manager.id,
      manager_name: manager.full_name,
      workflow_step: 'signalement',
      status: 'en_cours',
      sample_taken: Boolean(data.sample_taken),
      sample_code: data.sample_code,
      lab_name: data.lab_name,
      conclusion: data.conclusion,
      corrective_actions: data.corrective_actions,
      documents: [],
      comments: [],
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16),
      updated_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };

    setSignals(prev => {
      const updated = [newSignal, ...prev];
      try { localStorage.setItem('activia_signals', JSON.stringify(updated)); } catch {}
      return updated;
    });

    dbSaveSignalUnique(newSignal).then(savedNum => {
      if (savedNum) {
        if (savedNum !== nextNum) {
          setSignals(prev => {
            const updated = prev.map(s => s.id === newSignal.id ? { ...s, signal_number: savedNum } : s);
            try { localStorage.setItem('activia_signals', JSON.stringify(updated)); } catch {}
            return updated;
          });
        }
      } else {
        showToast("ATTENTION : le signalement n'a pas pu être enregistré sur le serveur. Il est conservé sur ce poste.", 'error');
      }
    });

    const log: AuditLogItem = {
      id: generateUuid(),
      user_id: currentUser.id,
      user_name: currentUser.full_name,
      user_role: currentUser.role_label,
      action: 'CREATE',
      module: 'Activités',
      entity_type: 'activity',
      entity_id: nextNum,
      entity_name: `${newSignal.signal_type} - ${newSignal.product_name}`,
      details: `Enregistrement du signalement ${nextNum} (${newSignal.severity})`,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setAuditLogs(logs => [log, ...logs]);
    dbSaveAuditLog(log);

    return newSignal;
  };

  const updateSignalStep = (id: string, newStep: SignalStep) => {
    let updatedTarget: SignalItem | null = null;
    setSignals(prev => {
      const updatedList = prev.map(s => {
        if (s.id === id) {
          const oldStep = s.workflow_step;
          const updated: SignalItem = {
            ...s,
            workflow_step: newStep,
            status: newStep === 'cloture' ? 'cloture' : s.status,
            updated_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
          updatedTarget = updated;

          const log: AuditLogItem = {
            id: generateUuid(),
            user_id: currentUser.id,
            user_name: currentUser.full_name,
            user_role: currentUser.role_label,
            action: 'STATUS_CHANGE',
            module: 'Activités',
            entity_type: 'activity',
            entity_id: s.signal_number,
            entity_name: s.product_name,
            details: `Étape de traitement du signalement passée de "${oldStep}" à "${newStep}"`,
            old_value: oldStep,
            new_value: newStep,
            created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
          setAuditLogs(logs => [log, ...logs]);
          dbSaveAuditLog(log);

          return updated;
        }
        return s;
      });
      try { localStorage.setItem('activia_signals', JSON.stringify(updatedList)); } catch {}
      return updatedList;
    });

    const savePromise = updatedTarget
      ? dbSaveSignal(updatedTarget)
      : dbUpdateSignal(id, {
          workflow_step: newStep,
          status: newStep === 'cloture' ? 'cloture' : 'en_cours',
        });
    savePromise.then(ok => {
      if (!ok) showToast("ATTENTION : l'étape du signalement n'a pas pu être enregistrée sur le serveur.", 'error');
    });
  };

  const updateSignal = (id: string, updates: Partial<SignalItem>) => {
    let updatedTarget: SignalItem | null = null;
    setSignals(prev => {
      const updatedList = prev.map(s => {
        if (s.id === id) {
          const updated = {
            ...s,
            ...updates,
            updated_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
          };
          updatedTarget = updated;
          return updated;
        }
        return s;
      });
      try { localStorage.setItem('activia_signals', JSON.stringify(updatedList)); } catch {}
      return updatedList;
    });

    const savePromise = updatedTarget ? dbSaveSignal(updatedTarget) : dbUpdateSignal(id, updates);
    savePromise.then(ok => {
      if (!ok) showToast("ATTENTION : la mise à jour du signalement n'a pas pu être enregistrée sur le serveur.", 'error');
    });
  };

  // ==========================================
  // FORMATIONS (PERSISTANCE DIRECTE BDD SUPABASE)
  // ==========================================

  const addTraining = (data: Partial<TrainingItem>): TrainingItem => {
    const nextCode = nextSequentialCode('FORM', trainings.map(t => t.training_code), 17, 3);
    const newTraining: TrainingItem = {
      id: generateUuid(),
      training_code: nextCode,
      participant_name: data.participant_name || 'Participant',
      function_title: data.function_title || 'Point Focal Pharmacovigilance',
      structure: data.structure || 'Structure Sanitaire',
      region: data.region || 'Région Lagunes',
      department: data.department || 'Vigilances Sanitaires & MAPI',
      theme: data.theme || 'Gestion des MAPI',
      training_date: data.training_date || new Date().toISOString().split('T')[0],
      trainer_name: data.trainer_name || currentUser.full_name,
      duration_hours: data.duration_hours || 8,
      result: data.result || 'Validé',
      certificate_issued: Boolean(data.certificate_issued),
      certificate_number: `CERT-2026-${Date.now().toString().slice(-4)}`,
      documents: [],
      created_at: new Date().toISOString().split('T')[0]
    };

    setTrainings(prev => {
      const updated = [newTraining, ...prev];
      try { localStorage.setItem('activia_trainings', JSON.stringify(updated)); } catch {}
      return updated;
    });

    dbSaveTrainingUnique(newTraining).then(savedCode => {
      if (savedCode) {
        if (savedCode !== nextCode) {
          setTrainings(prev => {
            const updated = prev.map(t => t.id === newTraining.id ? { ...t, training_code: savedCode } : t);
            try { localStorage.setItem('activia_trainings', JSON.stringify(updated)); } catch {}
            return updated;
          });
        }
      } else {
        showToast("ATTENTION : la formation n'a pas pu être enregistrée sur le serveur. Elle est conservée sur ce poste.", 'error');
      }
    });
    return newTraining;
  };

  const updateTraining = (id: string, updates: Partial<TrainingItem>) => {
    let updatedTarget: TrainingItem | null = null;
    setTrainings(prev => {
      const updated = prev.map(t => {
        if (t.id === id) {
          const next = { ...t, ...updates };
          updatedTarget = next;
          return next;
        }
        return t;
      });
      try { localStorage.setItem('activia_trainings', JSON.stringify(updated)); } catch {}
      return updated;
    });
    const savePromise = updatedTarget ? dbSaveTraining(updatedTarget) : dbUpdateTraining(id, updates);
    savePromise.then(ok => {
      if (!ok) showToast("ATTENTION : la mise à jour de la formation n'a pas pu être enregistrée sur le serveur.", 'error');
    });
  };

  // ==========================================
  // ALERTES (PERSISTANCE DIRECTE BDD SUPABASE)
  // ==========================================

  const addAlert = (data: Partial<VigilanceAlert>): VigilanceAlert => {
    const nextNum = nextSequentialCode('ALT', alerts.map(a => a.alert_number), 4, 3);
    const newAlert: VigilanceAlert = {
      id: generateUuid(),
      alert_number: nextNum,
      alert_date: data.alert_date || new Date().toISOString().split('T')[0],
      source: data.source || 'Centre de Vigilance',
      product_name: data.product_name || 'Produit concerné',
      nature: data.nature || 'Alerte Sanitaire',
      risk_level: data.risk_level || 'Élevé',
      description: data.description || '',
      actions_required: data.actions_required || 'Quarantaine immédiate',
      manager_name: data.manager_name || currentUser.full_name,
      status: 'active'
    };

    setAlerts(prev => {
      const updated = [newAlert, ...prev];
      try { localStorage.setItem('activia_alerts', JSON.stringify(updated)); } catch {}
      return updated;
    });

    dbSaveAlertUnique(newAlert).then(savedNum => {
      if (savedNum) {
        if (savedNum !== nextNum) {
          setAlerts(prev => {
            const updated = prev.map(a => a.id === newAlert.id ? { ...a, alert_number: savedNum } : a);
            try { localStorage.setItem('activia_alerts', JSON.stringify(updated)); } catch {}
            return updated;
          });
        }
      } else {
        showToast("ATTENTION : l'alerte n'a pas pu être enregistrée sur le serveur. Elle est conservée sur ce poste.", 'error');
      }
    });

    // Send notifications to all agents
    const notif: NotificationItem = {
      id: generateUuid(),
      user_id: currentUser.id,
      title: `ALERTE SANITAIRE : ${newAlert.product_name}`,
      message: `${newAlert.nature} - ${newAlert.description}`,
      type: 'alert',
      link: '/signals',
      is_read: false,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16)
    };
    setNotifications(prev => [notif, ...prev]);

    return newAlert;
  };

  const closeAlert = (id: string) => {
    const closingDate = new Date().toISOString().split('T')[0];
    let updatedTarget: VigilanceAlert | null = null;
    setAlerts(prev => {
      const updated = prev.map(a => {
        if (a.id === id) {
          const next = {
            ...a,
            status: 'cloturee' as const,
            closing_date: closingDate
          };
          updatedTarget = next;
          return next;
        }
        return a;
      });
      try { localStorage.setItem('activia_alerts', JSON.stringify(updated)); } catch {}
      return updated;
    });
    const savePromise = updatedTarget ? dbSaveAlert(updatedTarget) : dbUpdateAlert(id, { status: 'cloturee', closing_date: closingDate });
    savePromise.then(ok => {
      if (!ok) showToast("ATTENTION : la clôture de l'alerte n'a pas pu être enregistrée sur le serveur.", 'error');
    });
  };

  // ==========================================
  // MESSAGERIE INSTANTANÉE (AGENTS & CANAL TOUS)
  // ==========================================

  const sendChatMessage = (recipientId: string, content: string, referenceLink?: string, attachment?: ChatAttachment): ChatMessage | null => {
    const trimmed = content.trim();
    if (!trimmed && !attachment) return null;

    const isAll = recipientId === 'ALL';
    const targetUser = isAll ? null : allUsers.find(u => u.id === recipientId);
    const newMsg: ChatMessage = {
      id: generateUuid(),
      sender_id: currentUser.id,
      sender_name: currentUser.full_name,
      sender_role: currentUser.role_label || currentUser.title || 'Agent',
      recipient_id: isAll ? 'ALL' : (targetUser?.id || recipientId),
      recipient_name: isAll ? 'Tous les agents (DLVS)' : (targetUser?.full_name || 'Agent'),
      scope: isAll ? 'all' : 'dm',
      content: trimmed,
      reference_link: referenceLink,
      attachment,
      is_read: false,
      created_at: new Date().toISOString().replace('T', ' ').substring(0, 16),
    };

    setChatMessages(prev => {
      const updated = [...prev, newMsg];
      try { localStorage.setItem('activia_chat_messages', JSON.stringify(updated.slice(-300))); } catch {}
      return updated;
    });

    // Marquer le fil courant comme lu pour l'expéditeur
    const threadKey = isAll ? `${currentUser.id}:ALL` : `${currentUser.id}:${newMsg.recipient_id}`;
    setChatReadMap(prev => ({ ...prev, [threadKey]: newMsg.created_at }));

    dbSaveChatMessage(newMsg).then(ok => {
      if (!ok) {
        showToast("ATTENTION : le message n'a pas pu être transmis au serveur. Il sera renvoyé automatiquement.", 'error');
      }
    });

    return newMsg;
  };

  const markChatThreadAsRead = (threadKey: string) => {
    const now = new Date().toISOString().replace('T', ' ').substring(0, 16);
    const mapKey = `${currentUser.id}:${threadKey}`;
    setChatReadMap(prev => {
      if (prev[mapKey] === now) return prev;
      return { ...prev, [mapKey]: now };
    });

    if (threadKey !== 'ALL') {
      const unreadIds = chatMessages
        .filter(m => m.scope === 'dm' && m.sender_id === threadKey && m.recipient_id === currentUser.id && !m.is_read)
        .map(m => m.id);
      if (unreadIds.length > 0) {
        setChatMessages(prev => prev.map(m => unreadIds.includes(m.id) ? { ...m, is_read: true } : m));
        dbMarkChatMessagesRead(unreadIds);
      }
    }
  };

  const unreadChatCount = chatMessages.filter(m => {
    if (m.sender_id === currentUser.id) return false;
    if (m.scope === 'all') {
      const lastRead = chatReadMap[`${currentUser.id}:ALL`] || '';
      return m.created_at > lastRead;
    }
    if (m.scope === 'dm' && m.recipient_id === currentUser.id) {
      const lastRead = chatReadMap[`${currentUser.id}:${m.sender_id}`] || '';
      return !m.is_read && m.created_at > lastRead;
    }
    return false;
  }).length;

  // Notifications
  const markNotificationAsRead = (id: string) => {
    setNotifications(prev => prev.map(n => n.id === id ? { ...n, is_read: true } : n));
  };

  const markAllNotificationsAsRead = () => {
    setNotifications(prev => prev.map(n => ({ ...n, is_read: true })));
  };

  const resetToDefaultData = () => {
    // Sécurité : ne JAMAIS effacer la base de données Supabase depuis le navigateur.
    // Réinitialise uniquement le cache local de ce poste puis recharge depuis le serveur.
    try {
      localStorage.removeItem('activia_activities');
      localStorage.removeItem('activia_incoming_mails');
      localStorage.removeItem('activia_outgoing_mails');
      localStorage.removeItem('activia_folders');
      localStorage.removeItem('activia_documents');
      localStorage.removeItem('activia_establishments');
      localStorage.removeItem('activia_signals');
      localStorage.removeItem('activia_trainings');
      localStorage.removeItem('activia_alerts');
      localStorage.removeItem('activia_notifications');
      localStorage.removeItem('activia_audit_logs');
    } catch {}
    refreshFromDatabase();
    showToast('Cache local vidé. Données rechargées depuis le serveur.', 'info');
  };

  const unreadNotificationCount = notifications.filter(n => !n.is_read).length;

  const computedStats: DashboardStats = {
    totalFolders: folders.length,
    foldersInProgress: folders.filter(f => f.status !== 'cloture' && f.status !== 'rejete').length,
    foldersTreated: folders.filter(f => f.status === 'cloture').length,
    foldersDelayed: folders.filter(f => new Date(f.due_date).getTime() < Date.now() && f.status !== 'cloture' && f.status !== 'rejete').length,
    incomingMail: incomingMails.length,
    outgoingMail: outgoingMails.length,
    activitiesInProgress: activities.filter(a => a.status === 'en_cours').length,
    activitiesDelayed: activities.filter(a => a.status === 'en_retard' || (a.status !== 'termine' && new Date(a.due_date).getTime() < Date.now())).length,
    pendingRequests: folders.filter(f => f.status === 'depot' || f.status === 'reception').length,
    openReports: signals.filter(s => s.status !== 'cloture').length,
    activeAlerts: alerts.filter(a => a.status === 'active').length,
  };

  return (
    <AppContext.Provider
      value={{
        currentUser,
        allUsers,
        isAuthenticated,
        isDbConnected,
        isSyncing,
        refreshFromDatabase,
        switchUser,
        login,
        logout,
        updateUserPassword,
        updateUserProfile,
        resetUserPassword,
        activities,
        tasks: allTasks,
        addActivity,
        updateActivity,
        updateActivityStatus,
        deleteActivity,
        addTask,
        updateTaskStatus,
        addCommentToActivity,
        incomingMails,
        outgoingMails,
        addIncomingMail,
        updateIncomingMailStatus,
        assignIncomingMail,
        addOutgoingMail,
        updateOutgoingMailStatus,
        folders,
        addFolder,
        updateFolder,
        updateFolderStatus,
        advanceFolderStep,
        documents,
        addDocument,
        deleteDocument,
        establishments,
        addEstablishment,
        updateEstablishment,
        signals,
        addSignal,
        updateSignalStep,
        updateSignal,
        trainings,
        addTraining,
        updateTraining,
        alerts,
        addAlert,
        closeAlert,
        notifications,
        unreadNotificationCount,
        markNotificationAsRead,
        markAllNotificationsAsRead,
        chatMessages,
        unreadChatCount,
        sendChatMessage,
        markChatThreadAsRead,
        refreshChatMessages,
        auditLogs,
        stats: computedStats,
        resetToDefaultData,
        toast,
        showToast,
        hideToast,
        addCommentToFolder,
        addDocumentToFolder,
        addDocumentToActivity,
        createOutgoingResponseMail,
        createFolderFromMail,
        createAlertFromSignal
      }}
    >
      {children}
    </AppContext.Provider>
  );
};

export const useApp = () => {
  const context = useContext(AppContext);
  if (!context) {
    throw new Error('useApp must be used within an AppProvider');
  }
  return context;
};

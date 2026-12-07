import {
  Activity,
  Task,
  IncomingMail,
  OutgoingMail,
  Folder,
  SignalItem,
  VigilanceAlert,
  UserProfile,
} from '@/types';

export interface AssistantContextData {
  currentUser: UserProfile;
  allUsers: UserProfile[];
  activities: Activity[];
  allTasks: Task[];
  incomingMails: IncomingMail[];
  outgoingMails: OutgoingMail[];
  folders: Folder[];
  signals: SignalItem[];
  alerts: VigilanceAlert[];
}

export interface InstanceReminder {
  id: string;
  category: 'Activité' | 'Tâche' | 'Courrier' | 'Dossier' | 'Alerte' | 'Signalement';
  severity: 'critique' | 'urgent' | 'info';
  code: string;
  title: string;
  ownerName: string;
  ownerId?: string;
  dueDate?: string;
  daysDiff?: number; // négatif = en retard de X jours, positif = dans X jours
  link: string;
  department?: string;
}

export interface AssistantReply {
  text: string;
  highlights?: InstanceReminder[];
  actions?: { label: string; href: string }[];
}

const getTodayIso = () => new Date().toISOString().split('T')[0];

const diffDaysFromToday = (dateStr?: string): number | null => {
  if (!dateStr) return null;
  const parsed = new Date(dateStr.substring(0, 10) + 'T00:00:00');
  if (isNaN(parsed.getTime())) return null;
  const today = new Date(getTodayIso() + 'T00:00:00');
  return Math.round((parsed.getTime() - today.getTime()) / 86400000);
};

const isMine = (ownerId?: string, ownerName?: string, user?: UserProfile): boolean => {
  if (!user) return false;
  if (ownerId && ownerId === user.id) return true;
  if (ownerName && user.last_name && ownerName.toLowerCase().includes(user.last_name.toLowerCase())) return true;
  return false;
};

export const computeInstanceReminders = (
  ctx: AssistantContextData,
  scope: 'mine' | 'all' = 'mine'
): InstanceReminder[] => {
  const reminders: InstanceReminder[] = [];
  const { currentUser, activities, allTasks, incomingMails, folders, alerts, signals } = ctx;

  // 1. Activités non terminées (en retard ou échéance <= 7 jours)
  activities.forEach(a => {
    if (a.status === 'termine' || a.status === 'annule') return;
    if (scope === 'mine' && !isMine(a.manager_id, a.manager_name, currentUser)) return;
    const d = diffDaysFromToday(a.due_date);
    if (d !== null && d < 0) {
      reminders.push({
        id: `act-${a.id}`,
        category: 'Activité',
        severity: 'critique',
        code: a.code,
        title: a.title,
        ownerName: a.manager_name,
        ownerId: a.manager_id,
        dueDate: a.due_date,
        daysDiff: d,
        link: '/activities',
        department: a.department,
      });
    } else if (d !== null && d <= 7) {
      reminders.push({
        id: `act-${a.id}`,
        category: 'Activité',
        severity: d <= 2 ? 'urgent' : 'info',
        code: a.code,
        title: a.title,
        ownerName: a.manager_name,
        ownerId: a.manager_id,
        dueDate: a.due_date,
        daysDiff: d,
        link: '/activities',
        department: a.department,
      });
    }
  });

  // 2. Tâches non terminées
  allTasks.forEach(t => {
    if (t.status === 'termine') return;
    if (scope === 'mine' && !isMine(t.assignee_id, t.assignee_name, currentUser)) return;
    const d = diffDaysFromToday(t.due_date);
    if (d !== null && d <= 7) {
      reminders.push({
        id: `tsk-${t.id}`,
        category: 'Tâche',
        severity: d < 0 ? 'critique' : d <= 2 ? 'urgent' : 'info',
        code: 'TÂCHE',
        title: t.title,
        ownerName: t.assignee_name || 'Non assigné',
        ownerId: t.assignee_id,
        dueDate: t.due_date,
        daysDiff: d,
        link: '/tasks',
      });
    }
  });

  // 3. Courriers entrants en instance (non clôturés avec échéance dépassée ou <= 7j)
  incomingMails.forEach(m => {
    if (m.status === 'cloture') return;
    if (scope === 'mine' && !isMine(m.manager_id, m.manager_name, currentUser)) return;
    const d = diffDaysFromToday(m.due_date);
    if (d !== null && d <= 7) {
      reminders.push({
        id: `mail-${m.id}`,
        category: 'Courrier',
        severity: d < 0 ? 'critique' : 'urgent',
        code: m.register_number,
        title: m.subject,
        ownerName: m.manager_name || 'Non affecté',
        ownerId: m.manager_id,
        dueDate: m.due_date,
        daysDiff: d,
        link: '/mail',
        department: m.department,
      });
    }
  });

  // 4. Dossiers réglementaires non clôturés (échéance SLA dépassée ou <= 7j)
  folders.forEach(f => {
    if (f.status === 'cloture' || f.status === 'rejete') return;
    if (scope === 'mine' && !isMine(f.manager_id, f.manager_name, currentUser)) return;
    const d = diffDaysFromToday(f.due_date);
    if (d !== null && d <= 7) {
      reminders.push({
        id: `fld-${f.id}`,
        category: 'Dossier',
        severity: d < 0 ? 'critique' : 'urgent',
        code: f.folder_number,
        title: `${f.folder_type} — ${f.structure}`,
        ownerName: f.manager_name,
        ownerId: f.manager_id,
        dueDate: f.due_date,
        daysDiff: d,
        link: '/folders',
      });
    }
  });

  // 5. Alertes sanitaires actives
  alerts.forEach(al => {
    if (al.status !== 'active') return;
    if (scope === 'mine' && !isMine(undefined, al.manager_name, currentUser) && currentUser.role === 'agent') return;
    reminders.push({
      id: `alt-${al.id}`,
      category: 'Alerte',
      severity: al.risk_level === 'Urgent' || al.risk_level === 'Élevé' ? 'critique' : 'urgent',
      code: al.alert_number,
      title: `${al.product_name} (${al.nature})`,
      ownerName: al.manager_name,
      dueDate: al.alert_date,
      link: '/signals',
    });
  });

  // 6. Signalements critiques en cours
  signals.forEach(s => {
    if (s.status === 'cloture' || s.severity !== 'Critique') return;
    if (scope === 'mine' && !isMine(s.manager_id, s.manager_name, currentUser)) return;
    reminders.push({
      id: `sig-${s.id}`,
      category: 'Signalement',
      severity: 'critique',
      code: s.signal_number,
      title: `${s.product_name} — ${s.signal_type}`,
      ownerName: s.manager_name,
      ownerId: s.manager_id,
      dueDate: s.receipt_date,
      link: '/signals',
    });
  });

  // Tri : critiques d'abord, puis par retard le plus ancien
  const sevRank = { critique: 0, urgent: 1, info: 2 };
  return reminders.sort((a, b) => {
    if (sevRank[a.severity] !== sevRank[b.severity]) return sevRank[a.severity] - sevRank[b.severity];
    return (a.daysDiff ?? 999) - (b.daysDiff ?? 999);
  });
};

export const answerAssistantQuestion = (
  rawQuestion: string,
  ctx: AssistantContextData
): AssistantReply => {
  const q = rawQuestion.toLowerCase().trim();
  const { currentUser, allUsers, activities, allTasks, incomingMails, outgoingMails, folders, signals, alerts } = ctx;

  // 1. Recherche par code précis (ACT-, ARR-, DEP-, DOS-, SIG-, ALT-, EC/)
  const codeMatch = rawQuestion.match(/\b(ACT-\d{4}-\d+|ARR-\d{4}-\d+|DEP-\d{4}-\d+|DOS-\d{4}-\d+|SIG-\d{4}-\d+|ALT-\d{4}-\d+|EC\/\d{4}\/\d+)\b/i);
  if (codeMatch) {
    const code = codeMatch[1].toUpperCase();
    const act = activities.find(a => a.code.toUpperCase() === code);
    if (act) {
      return {
        text: `Activité **${act.code}** — *${act.title}*\n• Service : ${act.department}\n• Responsable : ${act.manager_name}\n• Statut : ${act.status} (${act.progress_percentage}%)\n• Échéance : ${act.due_date} • Tâches : ${act.tasks?.length || 0}`,
        actions: [{ label: 'Ouvrir les Activités', href: '/activities' }],
      };
    }
    const mailIn = incomingMails.find(m => m.register_number.toUpperCase() === code);
    if (mailIn) {
      return {
        text: `Courrier entrant **${mailIn.register_number}**\n• Objet : ${mailIn.subject}\n• Expéditeur : ${mailIn.sender}\n• Statut : ${mailIn.status} • Échéance : ${mailIn.due_date}\n• Affecté à : ${mailIn.manager_name || 'Non affecté'}`,
        actions: [{ label: 'Ouvrir les Courriers', href: '/mail' }],
      };
    }
    const mailOut = outgoingMails.find(m => m.mail_number.toUpperCase() === code);
    if (mailOut) {
      return {
        text: `Courrier sortant **${mailOut.mail_number}**\n• Objet : ${mailOut.subject}\n• Destinataire : ${mailOut.recipient}\n• Émis par : ${mailOut.manager_name} (${mailOut.send_date}) • Statut : ${mailOut.status}`,
        actions: [{ label: 'Ouvrir les Courriers', href: '/mail' }],
      };
    }
    const fld = folders.find(f => f.folder_number.toUpperCase() === code);
    if (fld) {
      return {
        text: `Dossier **${fld.folder_number}** (${fld.folder_type})\n• Structure : ${fld.structure} (${fld.applicant})\n• Responsable : ${fld.manager_name}\n• Étape : ${fld.status} (${fld.progress_percentage}%) • Échéance : ${fld.due_date}`,
        actions: [{ label: 'Ouvrir les Dossiers', href: '/folders' }],
      };
    }
    return { text: `Aucune instance trouvée avec la référence **${code}** dans le registre actuel.` };
  }

  // 2. Question sur un agent précis (ex: "bilan de Dr. YAMBODE", "instances de TONOUEWA")
  const matchedUser = allUsers.find(u => {
    if (u.is_hidden) return false;
    const last = (u.last_name || '').toLowerCase();
    const first = (u.first_name || '').toLowerCase();
    return (last.length >= 4 && q.includes(last)) || (first.length >= 4 && q.includes(first));
  });
  if (matchedUser && !q.includes('mes ') && !q.includes('mon ')) {
    const uActs = activities.filter(a => isMine(a.manager_id, a.manager_name, matchedUser));
    const uOpenActs = uActs.filter(a => a.status !== 'termine' && a.status !== 'annule');
    const uTasks = allTasks.filter(t => isMine(t.assignee_id, t.assignee_name, matchedUser) && t.status !== 'termine');
    const uMails = incomingMails.filter(m => isMine(m.manager_id, m.manager_name, matchedUser) && m.status !== 'cloture');
    const uFolders = folders.filter(f => isMine(f.manager_id, f.manager_name, matchedUser) && f.status !== 'cloture' && f.status !== 'rejete');
    const highlights: InstanceReminder[] = uOpenActs.slice(0, 4).map(a => ({
      id: `u-act-${a.id}`,
      category: 'Activité',
      severity: (diffDaysFromToday(a.due_date) ?? 1) < 0 ? 'critique' : 'info',
      code: a.code,
      title: a.title,
      ownerName: a.manager_name,
      ownerId: a.manager_id,
      dueDate: a.due_date,
      daysDiff: diffDaysFromToday(a.due_date) ?? undefined,
      link: '/activities',
    }));
    return {
      text: `Bilan en temps réel pour **${matchedUser.full_name}** (${matchedUser.department}) :\n• Activités : **${uOpenActs.length}** en cours / ${uActs.length} au total\n• Tâches ouvertes : **${uTasks.length}**\n• Courriers entrants en instance : **${uMails.length}**\n• Dossiers en instruction : **${uFolders.length}**`,
      highlights,
      actions: [
        { label: `Écrire à ${matchedUser.last_name}`, href: '/messages' },
        { label: 'Voir les Activités', href: '/activities' },
      ],
    };
  }

  // 3. Mes instances / rappels urgents / retards
  if (q.includes('retard') || q.includes('instance') || q.includes('rappel') || q.includes('urgent') || q.includes('échéance') || q.includes('echeance') || q.includes('semaine') || q.includes('aujourd')) {
    const isGlobal = q.includes('dlvs') || q.includes('direction') || q.includes('tous') || q.includes('toutes') || q.includes('global');
    const reminders = computeInstanceReminders(ctx, isGlobal ? 'all' : 'mine');
    const overdue = reminders.filter(r => r.severity === 'critique');
    const soon = reminders.filter(r => r.severity !== 'critique');

    if (reminders.length === 0) {
      return {
        text: isGlobal
          ? `Aucune instance en retard ni à échéance de moins de 7 jours détectée au niveau de la DLVS. Tout est à jour !`
          : `Bonne nouvelle **${currentUser.first_name}** : vous n'avez aucune instance en retard ni échéance critique dans les 7 prochains jours.`,
        actions: [{ label: 'Consulter le Calendrier', href: '/calendar' }],
      };
    }

    return {
      text: `Voici le point des instances (${isGlobal ? 'Direction DLVS' : currentUser.full_name}) :\n• **${overdue.length}** instance(s) critique(s) / en retard\n• **${soon.length}** échéance(s) à venir sous 7 jours\n\nVoici les priorités immédiates :`,
      highlights: reminders.slice(0, 6),
      actions: [
        { label: 'Voir les Activités', href: '/activities' },
        { label: 'Voir les Tâches', href: '/tasks' },
        { label: 'Relancer via Messagerie', href: '/messages' },
      ],
    };
  }

  // 4. Synthèse par service (SL / SSMUR / SVPS)
  if (q.includes('service') || q.includes('sl') || q.includes('ssmur') || q.includes('svps') || q.includes('synthèse') || q.includes('synthese') || q.includes('bilan') || q.includes('résumé') || q.includes('resume')) {
    const byService = (tag: string) =>
      activities.filter(a => (a.department || '').toUpperCase().includes(tag));
    const sl = byService('SL');
    const ssmur = byService('SSMUR');
    const svps = byService('SVPS');
    const openMails = incomingMails.filter(m => m.status !== 'cloture').length;
    const openFolders = folders.filter(f => f.status !== 'cloture' && f.status !== 'rejete').length;
    const activeAlerts = alerts.filter(a => a.status === 'active').length;

    return {
      text: `**Synthèse opérationnelle DLVS (temps réel)** :\n• **Activités enregistrées** : ${activities.length} au total (SVPS : ${svps.length}, SSMUR : ${ssmur.length}, SL : ${sl.length})\n• **Tâches actives** : ${allTasks.filter(t => t.status !== 'termine').length} ouvertes / ${allTasks.length} totales\n• **Courriers** : ${openMails} entrants en attente • ${outgoingMails.length} sortants émis\n• **Dossiers réglementaires** : ${openFolders} en cours / ${folders.length} au registre\n• **Vigilance** : ${activeAlerts} alerte(s) sanitaire(s) active(s) • ${signals.length} signalements`,
      actions: [
        { label: 'Tableau de Bord', href: '/dashboard' },
        { label: 'Rapports & Export', href: '/reporting' },
      ],
    };
  }

  // 5. Courriers
  if (q.includes('courrier') || q.includes('mail') || q.includes('gec')) {
    const pendingIn = incomingMails.filter(m => m.status !== 'cloture');
    return {
      text: `**État des Courriers DLVS** :\n• Courriers entrants en instance : **${pendingIn.length}** sur ${incomingMails.length}\n• Courriers sortants enregistrés : **${outgoingMails.length}**`,
      highlights: pendingIn.slice(0, 4).map(m => ({
        id: `m-${m.id}`,
        category: 'Courrier',
        severity: (diffDaysFromToday(m.due_date) ?? 1) < 0 ? 'critique' : 'urgent',
        code: m.register_number,
        title: m.subject,
        ownerName: m.manager_name || 'Non affecté',
        dueDate: m.due_date,
        daysDiff: diffDaysFromToday(m.due_date) ?? undefined,
        link: '/mail',
      })),
      actions: [{ label: 'Ouvrir les Courriers', href: '/mail' }],
    };
  }

  // 6. Alertes sanitaires / Vigilance / Signalements
  if (q.includes('alerte') || q.includes('vigilance') || q.includes('mapi') || q.includes('signalement')) {
    const activeAlerts = alerts.filter(a => a.status === 'active');
    const critSignals = signals.filter(s => s.severity === 'Critique' && s.status !== 'cloture');
    return {
      text: `**Veille & Alertes Sanitaires** :\n• **${activeAlerts.length}** alerte(s) sanitaire(s) active(s)\n• **${critSignals.length}** signalement(s) de gravité Critique en cours (sur ${signals.length} au total)`,
      highlights: activeAlerts.slice(0, 4).map(al => ({
        id: `al-${al.id}`,
        category: 'Alerte',
        severity: 'critique',
        code: al.alert_number,
        title: `${al.product_name} — ${al.nature}`,
        ownerName: al.manager_name,
        dueDate: al.alert_date,
        link: '/signals',
      })),
      actions: [{ label: 'Ouvrir Signalements & Alertes', href: '/signals' }],
    };
  }

  // 7. Réponse d'aide générale avec aperçu instantané
  const myReminders = computeInstanceReminders(ctx, 'mine');
  const allReminders = computeInstanceReminders(ctx, 'all');
  return {
    text: `Bonjour **${currentUser.first_name}** ! Je suis l'Assistant IA d'ACTIVIA.\n\nEn ce moment, je détecte **${myReminders.length} rappel(s)** sur votre périmètre et **${allReminders.length} instance(s)** au niveau de la DLVS.\n\nVous pouvez me demander par exemple :\n• *"Quelles sont mes instances urgentes ?"*\n• *"Activités en retard de la DLVS"*\n• *"Bilan de Dr. YAMBODE"* (ou tout autre agent)\n• *"Synthèse par service"* ou une référence précise (*ACT-2026-0101*).`,
    actions: [
      { label: 'Voir mes Activités', href: '/activities' },
      { label: 'Ouvrir la Messagerie', href: '/messages' },
    ],
  };
};

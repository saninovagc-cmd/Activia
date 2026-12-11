import {
  Activity,
  IncomingMail,
  OutgoingMail,
  Folder,
  SignalItem,
  UserProfile,
} from '@/types';
import { evaluateActivityPerformance, getTodayIsoDate } from './activityPerformanceUtils';

export type ReportPeriodPreset =
  | 'this_week'
  | 'last_week'
  | 'this_month'
  | 'last_month'
  | 'this_quarter'
  | 'this_year'
  | 'custom';

export interface DateRange {
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  label: string;
}

export interface AgentReportSummary {
  userId: string;
  fullName: string;
  roleLabel: string;
  department: string;
  order: number;
  totalActivities: number;
  completedActivities: number;
  inProgressActivities: number;
  overdueActivities: number;
  suspendedActivities: number;
  onTimeCompleted: number;
  proofsCount: number;
  completedTasks: number;
  totalTasks: number;
  mailsHandled: number;
  foldersHandled: number;
  completionRate: number;
  onTimeRate: number;
  aiNarrative: string;
  activities: Activity[];
}

export interface ServiceReportSummary {
  serviceName: string;
  shortCode: 'DLVS' | 'SL' | 'SVPS' | 'SSMUR';
  totalActivities: number;
  completedActivities: number;
  inProgressActivities: number;
  overdueActivities: number;
  suspendedActivities: number;
  onTimeCompleted: number;
  proofsCount: number;
  completionRate: number;
  onTimeRate: number;
  aiNarrative: string;
  topHighlights: string[];
  agentCount: number;
}

export interface DirectionAiReport {
  range: DateRange;
  generatedAt: string;
  totals: {
    totalActivities: number;
    completedActivities: number;
    inProgressActivities: number;
    overdueActivities: number;
    suspendedActivities: number;
    onTimeCompleted: number;
    proofsCount: number;
    completedTasks: number;
    totalTasks: number;
    incomingMails: number;
    outgoingMails: number;
    folders: number;
    signals: number;
    completionRate: number;
    onTimeRate: number;
  };
  executiveNarrative: string;
  keyFindings: string[];
  recommendations: string[];
  services: ServiceReportSummary[];
  agents: AgentReportSummary[];
}

const toIso = (d: Date): string => {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
};

export const formatFrDate = (iso: string): string => {
  if (!iso || iso.length < 10) return iso || '';
  const [y, m, d] = iso.substring(0, 10).split('-');
  return `${d}/${m}/${y}`;
};

export const computeDateRangeForPreset = (
  preset: ReportPeriodPreset,
  customStart?: string,
  customEnd?: string
): DateRange => {
  const now = new Date();
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  if (preset === 'this_week') {
    const day = today.getDay() || 7; // Lundi = 1 .. Dimanche = 7
    const monday = new Date(today);
    monday.setDate(today.getDate() - (day - 1));
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const s = toIso(monday);
    const e = toIso(sunday);
    return { startDate: s, endDate: e, label: `Semaine en cours (${formatFrDate(s)} au ${formatFrDate(e)})` };
  }

  if (preset === 'last_week') {
    const day = today.getDay() || 7;
    const monday = new Date(today);
    monday.setDate(today.getDate() - (day - 1) - 7);
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);
    const s = toIso(monday);
    const e = toIso(sunday);
    return { startDate: s, endDate: e, label: `Semaine dernière (${formatFrDate(s)} au ${formatFrDate(e)})` };
  }

  if (preset === 'this_month') {
    const first = new Date(today.getFullYear(), today.getMonth(), 1);
    const last = new Date(today.getFullYear(), today.getMonth() + 1, 0);
    const s = toIso(first);
    const e = toIso(last);
    const monthName = first.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    return { startDate: s, endDate: e, label: `Mois en cours — ${monthName}` };
  }

  if (preset === 'last_month') {
    const first = new Date(today.getFullYear(), today.getMonth() - 1, 1);
    const last = new Date(today.getFullYear(), today.getMonth(), 0);
    const s = toIso(first);
    const e = toIso(last);
    const monthName = first.toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    return { startDate: s, endDate: e, label: `Mois dernier — ${monthName}` };
  }

  if (preset === 'this_quarter') {
    const qStartMonth = Math.floor(today.getMonth() / 3) * 3;
    const first = new Date(today.getFullYear(), qStartMonth, 1);
    const last = new Date(today.getFullYear(), qStartMonth + 3, 0);
    const s = toIso(first);
    const e = toIso(last);
    const qNum = Math.floor(today.getMonth() / 3) + 1;
    return { startDate: s, endDate: e, label: `Trimestre T${qNum} ${today.getFullYear()} (${formatFrDate(s)} au ${formatFrDate(e)})` };
  }

  if (preset === 'this_year') {
    const s = `${today.getFullYear()}-01-01`;
    const e = `${today.getFullYear()}-12-31`;
    return { startDate: s, endDate: e, label: `Année ${today.getFullYear()}` };
  }

  const s = customStart || toIso(new Date(today.getFullYear(), today.getMonth(), 1));
  const e = customEnd || getTodayIsoDate();
  return { startDate: s, endDate: e, label: `Période du ${formatFrDate(s)} au ${formatFrDate(e)}` };
};

const isDateInRange = (dateStr: string | undefined, start: string, end: string): boolean => {
  if (!dateStr) return false;
  const iso = dateStr.substring(0, 10);
  return iso >= start && iso <= end;
};

const activityOverlapsRange = (a: Activity, start: string, end: string): boolean => {
  const s = (a.start_date || a.created_at || '').substring(0, 10);
  const e = (a.due_date || s).substring(0, 10);
  const done = (a.completed_at || '').substring(0, 10);
  if (done && done >= start && done <= end) return true;
  if (s && e) return s <= end && e >= start;
  return isDateInRange(s || e, start, end);
};

const normalizeServiceCode = (dept?: string): 'DLVS' | 'SL' | 'SVPS' | 'SSMUR' => {
  const d = (dept || '').toLowerCase();
  if (d.includes('licences') || d.includes('(sl)')) return 'SL';
  if (d.includes('vigilance') || d.includes('svps')) return 'SVPS';
  if (d.includes('surveillance') || d.includes('marché') || d.includes('ssmur')) return 'SSMUR';
  return 'DLVS';
};

const OFFICIAL_SERVICES: { code: 'DLVS' | 'SL' | 'SVPS' | 'SSMUR'; label: string }[] = [
  { code: 'DLVS', label: 'Direction (DLVS)' },
  { code: 'SL', label: 'Service des Licences (SL)' },
  { code: 'SVPS', label: 'Service de la Vigilance des Produits de Santé (SVPS)' },
  { code: 'SSMUR', label: 'Service de la Surveillance du Marché (SSMUR)' },
];

export interface ReportSourceData {
  allUsers: UserProfile[];
  activities: Activity[];
  incomingMails: IncomingMail[];
  outgoingMails: OutgoingMail[];
  folders: Folder[];
  signals: SignalItem[];
}

export const generateDirectionAiReport = (
  data: ReportSourceData,
  range: DateRange
): DirectionAiReport => {
  const { startDate, endDate } = range;
  const visibleUsers = data.allUsers
    .filter(u => !u.is_hidden)
    .sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

  const periodActivities = data.activities.filter(a => activityOverlapsRange(a, startDate, endDate));
  const periodIncoming = data.incomingMails.filter(m => isDateInRange(m.receipt_date || m.created_at, startDate, endDate));
  const periodOutgoing = data.outgoingMails.filter(m => isDateInRange(m.send_date || m.created_at, startDate, endDate));
  const periodFolders = data.folders.filter(f => isDateInRange(f.receipt_date || f.created_at, startDate, endDate));
  const periodSignals = data.signals.filter(s => isDateInRange(s.receipt_date || s.created_at, startDate, endDate));

  // Calculs globaux
  let completedActivities = 0;
  let inProgressActivities = 0;
  let overdueActivities = 0;
  let suspendedActivities = 0;
  let onTimeCompleted = 0;
  let proofsCount = 0;
  let totalTasks = 0;
  let completedTasks = 0;

  periodActivities.forEach(a => {
    const p = evaluateActivityPerformance(a);
    proofsCount += p.proofCount;
    const tList = a.tasks || [];
    totalTasks += tList.length;
    completedTasks += tList.filter(t => t.status === 'termine').length;
    if (a.status === 'termine') {
      completedActivities++;
      if (p.completedOnTime) onTimeCompleted++;
    } else if (a.status === 'en_suspens') {
      suspendedActivities++;
    } else if (p.isOverdue) {
      overdueActivities++;
    } else {
      inProgressActivities++;
    }
  });

  const totalActivities = periodActivities.length;
  const completionRate = totalActivities > 0 ? Math.round((completedActivities / totalActivities) * 100) : 0;
  const onTimeRate = completedActivities > 0 ? Math.round((onTimeCompleted / completedActivities) * 100) : 100;

  // 1. Synthèse par Service (ordre officiel : DLVS, SL, SVPS, SSMUR)
  const services: ServiceReportSummary[] = OFFICIAL_SERVICES.map(({ code, label }) => {
    const sActs = periodActivities.filter(a => normalizeServiceCode(a.department) === code);
    const sDone = sActs.filter(a => a.status === 'termine');
    const sOnTime = sDone.filter(a => evaluateActivityPerformance(a).completedOnTime === true).length;
    const sOverdue = sActs.filter(a => evaluateActivityPerformance(a).isOverdue).length;
    const sSuspended = sActs.filter(a => a.status === 'en_suspens').length;
    const sInProgress = sActs.length - sDone.length - sOverdue - sSuspended;
    const sProofs = sActs.reduce((acc, a) => acc + (a.documents?.length || 0), 0);
    const sCompRate = sActs.length > 0 ? Math.round((sDone.length / sActs.length) * 100) : 0;
    const sOnTimeRate = sDone.length > 0 ? Math.round((sOnTime / sDone.length) * 100) : 100;
    const agentCount = visibleUsers.filter(u => normalizeServiceCode(u.department) === code).length;

    let aiNarrative = '';
    if (sActs.length === 0) {
      aiNarrative = `Aucune activité planifiée ou exécutée enregistrée pour ${label} sur la période sélectionnée.`;
    } else {
      aiNarrative = `${label} a enregistré ${sActs.length} activité(s) sur la période : ${sDone.length} réalisée(s) (${sCompRate}%), ${sInProgress} en cours/planifiée(s)${sOverdue > 0 ? `, et ${sOverdue} en retard` : ''}${sSuspended > 0 ? ` (${sSuspended} en suspens)` : ''}. `;
      if (sDone.length > 0) {
        aiNarrative += `Le taux de respect des délais sur les activités clôturées s'établit à ${sOnTimeRate}%, avec ${sProofs} preuve(s) de réalisation archivée(s).`;
      } else if (sOverdue > 0) {
        aiNarrative += `Une attention immédiate est requise pour résorber les ${sOverdue} retard(s) détecté(s).`;
      } else {
        aiNarrative += `L'ensemble des missions programmées respecte actuellement le calendrier fixé.`;
      }
    }

    const topHighlights = sActs.slice(0, 3).map(a => `${a.code} — ${a.title} (${a.manager_name})`);

    return {
      serviceName: label,
      shortCode: code,
      totalActivities: sActs.length,
      completedActivities: sDone.length,
      inProgressActivities: Math.max(0, sInProgress),
      overdueActivities: sOverdue,
      suspendedActivities: sSuspended,
      onTimeCompleted: sOnTime,
      proofsCount: sProofs,
      completionRate: sCompRate,
      onTimeRate: sOnTimeRate,
      aiNarrative,
      topHighlights,
      agentCount,
    };
  });

  // 2. Synthèse individuelle par Agent
  const agents: AgentReportSummary[] = visibleUsers.map(u => {
    const uActs = periodActivities.filter(
      a => a.manager_id === u.id || (a.collaborators || []).some(c => c.id === u.id)
    );
    const uDone = uActs.filter(a => a.status === 'termine');
    const uOnTime = uDone.filter(a => evaluateActivityPerformance(a).completedOnTime === true).length;
    const uOverdue = uActs.filter(a => evaluateActivityPerformance(a).isOverdue).length;
    const uSuspended = uActs.filter(a => a.status === 'en_suspens').length;
    const uInProgress = Math.max(0, uActs.length - uDone.length - uOverdue - uSuspended);
    const uProofs = uActs.reduce((acc, a) => acc + (a.documents?.length || 0), 0);
    const uAllTasks = uActs.flatMap(a => a.tasks || []).filter(t => t.assignee_id === u.id || !t.assignee_id);
    const uDoneTasks = uAllTasks.filter(t => t.status === 'termine').length;
    const uMails =
      periodIncoming.filter(m => m.manager_id === u.id).length +
      periodOutgoing.filter(m => m.manager_id === u.id).length;
    const uFolders = periodFolders.filter(f => f.manager_id === u.id).length;
    const uCompRate = uActs.length > 0 ? Math.round((uDone.length / uActs.length) * 100) : 0;
    const uOnTimeRate = uDone.length > 0 ? Math.round((uOnTime / uDone.length) * 100) : 100;

    let aiNarrative = '';
    if (uActs.length === 0 && uMails === 0 && uFolders === 0) {
      aiNarrative = `Aucune activité, courrier ou dossier enregistré pour ${u.full_name} durant cette période.`;
    } else {
      const parts: string[] = [];
      if (uActs.length > 0) {
        parts.push(
          `${uActs.length} activité(s) suivie(s) (${uDone.length} réalisée(s), ${uInProgress} en cours${uOverdue > 0 ? `, ${uOverdue} en retard` : ''})`
        );
      }
      if (uAllTasks.length > 0) {
        parts.push(`${uDoneTasks}/${uAllTasks.length} sous-activité(s) achevée(s)`);
      }
      if (uMails > 0) parts.push(`${uMails} courrier(s) traité(s)/émis`);
      if (uFolders > 0) parts.push(`${uFolders} dossier(s) réglementaire(s)`);
      aiNarrative = `Sur la période, ${u.full_name} cumule : ${parts.join(' • ')}. `;
      if (uDone.length > 0) {
        aiNarrative += `Taux d'exécution : ${uCompRate}% (respect des délais : ${uOnTimeRate}%, ${uProofs} preuve(s) jointe(s)).`;
      } else if (uOverdue > 0) {
        aiNarrative += `Point d'attention : ${uOverdue} activité(s) en dépassement de délai nécessitent une mise à jour ou le dépôt de preuves.`;
      }
    }

    return {
      userId: u.id,
      fullName: u.full_name,
      roleLabel: u.role_label,
      department: u.department,
      order: u.order ?? 99,
      totalActivities: uActs.length,
      completedActivities: uDone.length,
      inProgressActivities: uInProgress,
      overdueActivities: uOverdue,
      suspendedActivities: uSuspended,
      onTimeCompleted: uOnTime,
      proofsCount: uProofs,
      completedTasks: uDoneTasks,
      totalTasks: uAllTasks.length,
      mailsHandled: uMails,
      foldersHandled: uFolders,
      completionRate: uCompRate,
      onTimeRate: uOnTimeRate,
      aiNarrative,
      activities: uActs,
    };
  });

  // 3. Synthèse exécutive IA de toute la Direction (DLVS)
  const activeServices = services.filter(s => s.totalActivities > 0);
  const topService = [...activeServices].sort((a, b) => b.totalActivities - a.totalActivities)[0];
  const topAgent = [...agents].filter(a => a.totalActivities > 0).sort((a, b) => b.totalActivities - a.totalActivities)[0];

  const executiveNarrative =
    totalActivities === 0
      ? `Pour la période « ${range.label} », aucune activité n'est encore enregistrée dans le registre DLVS. Parallèlement, ${periodIncoming.length} courrier(s) entrant(s), ${periodOutgoing.length} courrier(s) sortant(s) et ${periodFolders.length} dossier(s) réglementaire(s) ont été recensés.`
      : `Durant la période « ${range.label} », la Direction des Licences, de la Vigilance et de la Surveillance du Marché (DLVS — ABMed) a piloté ${totalActivities} activité(s) répartie(s) sur ${activeServices.length} service(s), pour un taux global de réalisation de ${completionRate}% (${completedActivities} réalisée(s), ${inProgressActivities} en cours/à faire, ${overdueActivities} en retard${suspendedActivities > 0 ? `, ${suspendedActivities} en suspens` : ''}). Sur les activités clôturées, ${onTimeRate}% ont respecté le délai d'exécution imparti et ${proofsCount} preuve(s) de réalisation ont été archivées. En complément, la Direction a enregistré ${periodIncoming.length} courrier(s) entrant(s), ${periodOutgoing.length} courrier(s) sortant(s), ${periodFolders.length} dossier(s) réglementaire(s) et ${periodSignals.length} signalement(s).`;

  const keyFindings: string[] = [];
  if (topService) {
    keyFindings.push(`Service le plus sollicité : ${topService.serviceName} (${topService.totalActivities} activité(s), ${topService.completionRate}% de réalisation).`);
  }
  if (topAgent) {
    keyFindings.push(`Charge principale : ${topAgent.fullName} (${topAgent.totalActivities} activité(s) suivie(s), ${topAgent.completedActivities} réalisée(s)).`);
  }
  if (totalTasks > 0) {
    keyFindings.push(`Sous-activités / tâches : ${completedTasks} achevée(s) sur ${totalTasks} (${Math.round((completedTasks / totalTasks) * 100)}%).`);
  }
  if (overdueActivities > 0) {
    keyFindings.push(`Point de vigilance : ${overdueActivities} activité(s) dépassent actuellement leur échéance contractuelle.`);
  } else if (totalActivities > 0) {
    keyFindings.push(`Discipline des délais : aucune activité active n'est en situation de retard sur la période.`);
  }

  const recommendations: string[] = [];
  if (overdueActivities > 0) {
    recommendations.push(`Relancer prioritairement les responsables des ${overdueActivities} activité(s) en retard afin d'actualiser leur statut ou de clôturer avec preuves.`);
  }
  if (completedActivities > 0 && proofsCount < completedActivities) {
    recommendations.push(`Compléter l'archivage des pièces justificatives : ${completedActivities - Math.min(completedActivities, proofsCount)} activité(s) réalisée(s) ne disposent pas encore de preuve jointe.`);
  }
  const silentAgents = agents.filter(a => a.totalActivities === 0).length;
  if (silentAgents > 0 && totalActivities > 0) {
    recommendations.push(`Inviter les ${silentAgents} agent(s) sans activité saisie sur cette période à renseigner leur plan opérationnel dans ACTIVIA.`);
  }
  if (recommendations.length === 0) {
    recommendations.push(`Maintenir le rythme actuel de renseignement des activités, des délais et des preuves de réalisation.`);
  }

  return {
    range,
    generatedAt: new Date().toLocaleString('fr-FR'),
    totals: {
      totalActivities,
      completedActivities,
      inProgressActivities,
      overdueActivities,
      suspendedActivities,
      onTimeCompleted,
      proofsCount,
      completedTasks,
      totalTasks,
      incomingMails: periodIncoming.length,
      outgoingMails: periodOutgoing.length,
      folders: periodFolders.length,
      signals: periodSignals.length,
      completionRate,
      onTimeRate,
    },
    executiveNarrative,
    keyFindings,
    recommendations,
    services,
    agents,
  };
};

import { Activity, UserProfile } from '@/types';

/** Compare deux libellés de services DLVS de façon souple (SL, SVPS, SSMUR, Direction). */
export const isSameService = (deptA?: string, deptB?: string): boolean => {
  const a = (deptA || '').toLowerCase().trim();
  const b = (deptB || '').toLowerCase().trim();
  if (!a || !b) return false;
  if (a === b) return true;
  if ((a.includes('svps') || a.includes('vigilance')) && (b.includes('svps') || b.includes('vigilance'))) return true;
  if ((a.includes('ssmur') || a.includes('surveillance') || a.includes('marché')) && (b.includes('ssmur') || b.includes('surveillance') || b.includes('marché'))) return true;
  if ((a.includes('licences') || a.includes('(sl)')) && (b.includes('licences') || b.includes('(sl)'))) return true;
  if ((a.includes('dlvs') || a.includes('direction')) && (b.includes('dlvs') || b.includes('direction'))) return true;
  return false;
};

/**
 * Règle 1 : Peuvent modifier une activité :
 * - le responsable qui a saisi l'activité,
 * - le Chef de service pour les activités des collaborateurs de son propre service,
 * - la Directrice (admin) et le Super Admin.
 * Les autres agents peuvent uniquement la consulter.
 */
export const canEditActivity = (user: UserProfile | null | undefined, act: Activity): boolean => {
  if (!user) return false;
  if (user.is_hidden || user.username?.toLowerCase() === 'saninovagc') return true;
  if (user.role === 'admin') return true;
  if (act.manager_id === user.id) return true;
  if (user.role === 'chef_service' && isSameService(user.department, act.department)) {
    return true;
  }
  return false;
};

/**
 * Règle 6 : Seules Dr. SATCHIVI Jocelyne KANLE et Dr. DOSSOU YOVO H. O. Mael
 * (ainsi que le compte Super Admin furtif) ont accès au module Paramètres & Configuration.
 */
export const canAccessSettingsModule = (user: UserProfile | null | undefined): boolean => {
  if (!user) return false;
  if (user.is_hidden || user.username?.toLowerCase() === 'saninovagc') return true;
  const uname = (user.username || '').toLowerCase();
  const full = (user.full_name || '').toLowerCase();
  return (
    uname === 'jsatchivi' ||
    uname === 'mdossouyovo' ||
    user.id === 'a0000000-0000-0000-0000-000000000001' ||
    user.id === 'a0000000-0000-0000-0000-000000000010' ||
    full.includes('satchivi') ||
    full.includes('dossou yovo')
  );
};

/** Évaluation générique de délai pour Dossiers, Demandes et Courriers */
export const evaluateGenericDeadline = (
  startDate?: string,
  dueDate?: string,
  isClosed?: boolean
): { plannedDays: number; daysRemaining: number; isOverdue: boolean; isDueSoon: boolean; label: string; tone: 'emerald' | 'amber' | 'rose' | 'blue' } => {
  const today = getTodayIsoDate();
  const plannedDays = Math.max(0, diffDaysIso(startDate, dueDate));
  const daysRemaining = diffDaysIso(today, dueDate);
  if (isClosed) {
    return { plannedDays, daysRemaining, isOverdue: false, isDueSoon: false, label: 'Traité / Clôturé', tone: 'emerald' };
  }
  if (!dueDate) {
    return { plannedDays: 0, daysRemaining: 0, isOverdue: false, isDueSoon: false, label: 'Sans échéance', tone: 'blue' };
  }
  if (daysRemaining < 0) {
    const late = Math.abs(daysRemaining);
    return { plannedDays, daysRemaining, isOverdue: true, isDueSoon: false, label: `En retard de ${late}j`, tone: 'rose' };
  }
  if (daysRemaining <= 3) {
    return {
      plannedDays,
      daysRemaining,
      isOverdue: false,
      isDueSoon: true,
      label: daysRemaining === 0 ? "Échéance aujourd'hui" : `Échéance dans ${daysRemaining}j`,
      tone: 'amber',
    };
  }
  return { plannedDays, daysRemaining, isOverdue: false, isDueSoon: false, label: `${daysRemaining}j restants`, tone: 'blue' };
};

export const getTodayIsoDate = (): string => new Date().toISOString().split('T')[0];

/**
 * Retourne la date/heure à laquelle l'agent est venu renseigner ou mettre à jour
 * la date de réalisation sur la plateforme (distincte de la date réelle de réalisation).
 */
export const getCompletionDeclaredAt = (act: Activity): string | null => {
  if (act.completion_declared_at) return act.completion_declared_at;
  // Chercher dans les commentaires de traçabilité si rechargé depuis Supabase
  const traceComment = (act.comments || [])
    .slice()
    .reverse()
    .find(c => typeof c.content === 'string' && c.content.includes('Date de mise à jour sur la plateforme :'));
  if (traceComment) {
    const m = traceComment.content.match(/Date de mise à jour sur la plateforme\s*:\s*([0-9]{4}-[0-9]{2}-[0-9]{2}(?:\s+[0-9]{2}:[0-9]{2})?)/);
    if (m && m[1]) return m[1];
  }
  if (act.status === 'termine' && act.updated_at) {
    return act.updated_at.substring(0, 16);
  }
  return null;
};

export const addDaysToIsoDate = (startIso: string, days: number): string => {
  const base = startIso ? new Date(startIso.substring(0, 10) + 'T00:00:00') : new Date();
  if (isNaN(base.getTime())) return getTodayIsoDate();
  const next = new Date(base.getTime() + Math.max(0, Math.round(days)) * 86400000);
  return next.toISOString().split('T')[0];
};

export const diffDaysIso = (fromIso?: string, toIso?: string): number => {
  if (!fromIso || !toIso) return 0;
  const d1 = new Date(fromIso.substring(0, 10) + 'T00:00:00');
  const d2 = new Date(toIso.substring(0, 10) + 'T00:00:00');
  if (isNaN(d1.getTime()) || isNaN(d2.getTime())) return 0;
  return Math.round((d2.getTime() - d1.getTime()) / 86400000);
};

export interface ActivityPerformanceStatus {
  plannedDays: number;
  daysRemaining: number; // négatif si en retard
  isOverdue: boolean;
  isDueSoon: boolean; // échéance dans 0 à 3 jours
  isCompleted: boolean;
  completedOnTime: boolean | null; // null si non terminée
  completionDelayDays: number; // > 0 si terminée en retard, <= 0 si dans les délais
  proofCount: number;
  label: string;
  tone: 'emerald' | 'amber' | 'rose' | 'blue' | 'slate';
}

export const evaluateActivityPerformance = (act: Activity): ActivityPerformanceStatus => {
  const today = getTodayIsoDate();
  const plannedDays = Math.max(0, diffDaysIso(act.start_date, act.due_date));
  const daysRemaining = diffDaysIso(today, act.due_date);
  const proofCount = act.documents?.length || 0;

  if (act.status === 'termine') {
    const doneDate = (act.completed_at || act.updated_at || today).substring(0, 10);
    const completionDelayDays = diffDaysIso(act.due_date, doneDate);
    const completedOnTime = completionDelayDays <= 0;
    return {
      plannedDays,
      daysRemaining,
      isOverdue: false,
      isDueSoon: false,
      isCompleted: true,
      completedOnTime,
      completionDelayDays,
      proofCount,
      label: completedOnTime
        ? 'Réalisée dans les délais'
        : `Réalisée hors délai (+${completionDelayDays}j)`,
      tone: completedOnTime ? 'emerald' : 'amber',
    };
  }

  if (act.status === 'annule' || act.status === 'en_suspens') {
    return {
      plannedDays,
      daysRemaining,
      isOverdue: false,
      isDueSoon: false,
      isCompleted: false,
      completedOnTime: null,
      completionDelayDays: 0,
      proofCount,
      label: act.status === 'en_suspens' ? 'En suspens' : 'Annulée',
      tone: 'slate',
    };
  }

  const isOverdue = act.status === 'en_retard' || daysRemaining < 0;
  const isDueSoon = !isOverdue && daysRemaining >= 0 && daysRemaining <= 3;

  if (isOverdue) {
    const lateDays = Math.max(1, Math.abs(daysRemaining));
    return {
      plannedDays,
      daysRemaining,
      isOverdue: true,
      isDueSoon: false,
      isCompleted: false,
      completedOnTime: null,
      completionDelayDays: lateDays,
      proofCount,
      label: `En retard (${lateDays}j — Date de réalisation non mise à jour)`,
      tone: 'rose',
    };
  }

  if (isDueSoon) {
    return {
      plannedDays,
      daysRemaining,
      isOverdue: false,
      isDueSoon: true,
      isCompleted: false,
      completedOnTime: null,
      completionDelayDays: 0,
      proofCount,
      label: daysRemaining === 0 ? "Échéance aujourd'hui" : `Échéance dans ${daysRemaining}j`,
      tone: 'amber',
    };
  }

  return {
    plannedDays,
    daysRemaining,
    isOverdue: false,
    isDueSoon: false,
    isCompleted: false,
    completedOnTime: null,
    completionDelayDays: 0,
    proofCount,
    label: `Dans les délais (${daysRemaining}j restants)`,
    tone: 'blue',
  };
};

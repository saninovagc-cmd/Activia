import { Activity } from '@/types';

export const getTodayIsoDate = (): string => new Date().toISOString().split('T')[0];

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

  if (act.status === 'annule') {
    return {
      plannedDays,
      daysRemaining,
      isOverdue: false,
      isDueSoon: false,
      isCompleted: false,
      completedOnTime: null,
      completionDelayDays: 0,
      proofCount,
      label: 'Annulée',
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
      label: `En retard de ${lateDays}j`,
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

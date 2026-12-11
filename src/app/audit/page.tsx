'use client';

import React from 'react';
import Link from 'next/link';
import { AppLayout } from '@/components/layout/AppLayout';
import { AuditLogTable } from '@/components/audit/AuditLogTable';
import { useApp } from '@/context/AppContext';
import { canAccessSettingsModule } from '@/lib/activityPerformanceUtils';
import { History, ShieldCheck } from 'lucide-react';

export default function AuditPage() {
  const { currentUser } = useApp();

  if (!canAccessSettingsModule(currentUser)) {
    return (
      <AppLayout>
        <div className="max-w-lg mx-auto mt-16 bg-white rounded-2xl border border-slate-200 p-8 text-center shadow-sm space-y-4">
          <div className="w-12 h-12 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center mx-auto">
            <ShieldCheck className="w-6 h-6" />
          </div>
          <h2 className="text-lg font-black text-slate-900">Accès restreint</h2>
          <p className="text-xs text-slate-600 leading-relaxed">
            Le Journal d&apos;Audit &amp; Configuration est réservé à <strong>Dr. SATCHIVI Jocelyne KANLE</strong> et à <strong>Dr. DOSSOU YOVO H. O. Mael</strong>.
          </p>
          <Link
            href="/dashboard"
            className="inline-flex items-center px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors"
          >
            Retour au Tableau de Bord
          </Link>
        </div>
      </AppLayout>
    );
  }

  return (
    <AppLayout>
      <div className="space-y-5">
        <div>
          <h1 className="text-xl sm:text-2xl font-black text-slate-900 tracking-tight flex items-center gap-2">
            <History className="w-6 h-6 text-blue-600" />
            Journal d’Audit & Traçabilité Réglementaire
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 mt-0.5">
            Historique infalsifiable des créations, modifications, changements de statut et affectations
          </p>
        </div>

        <AuditLogTable />
      </div>
    </AppLayout>
  );
}

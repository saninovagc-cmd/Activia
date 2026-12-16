'use client';

import React, { useEffect, useState } from 'react';

// Bandeau actif dès aujourd'hui et masqué automatiquement après le 15 janvier 2027
const BANNER_EXPIRATION_ISO = '2027-01-15';

const GREETING_TEXT =
  "La Directrice des Licences, de la Vigilance et de la Surveillance du Marché (DLVS), Dr. SATCHIVI Jocelyne KANLE, présente ses vœux les plus chaleureux de Bonne et Heureuse Année 2027 à l'ensemble du personnel : santé, épanouissement, cohésion d'équipe et plein succès dans l'accomplissement de nos missions de santé publique au service de l'ABMed.";

export const NewYearBanner: React.FC = () => {
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    const todayIso = new Date().toISOString().split('T')[0];
    setIsVisible(todayIso <= BANNER_EXPIRATION_ISO);
  }, []);

  if (!isVisible) return null;

  return (
    <div
      role="status"
      aria-label="Vœux de Nouvel An 2027 de la Direction DLVS"
      className="w-full bg-gradient-to-r from-slate-900 via-emerald-950 to-slate-900 text-white border-b border-amber-400/35 overflow-hidden select-none print:hidden"
    >
      <div className="flex items-center h-8 sm:h-9">
        {/* Badge fixe institutionnel à gauche */}
        <div className="shrink-0 z-10 h-full px-3 sm:px-4 bg-gradient-to-r from-amber-500 to-amber-400 text-slate-950 font-black text-[10px] sm:text-[11px] uppercase tracking-widest flex items-center shadow-sm">
          Vœux 2027
        </div>

        {/* Bande circulante fluide */}
        <div className="flex-1 overflow-hidden relative">
          <div className="activia-marquee-track flex items-center whitespace-nowrap w-max">
            <span className="inline-flex items-center gap-6 px-6 text-xs font-medium tracking-wide text-slate-100">
              <span>{GREETING_TEXT}</span>
              <span className="text-amber-300 font-black">•</span>
              <span className="text-amber-200 font-bold uppercase tracking-wider text-[11px]">
                Bonne et Heureuse Année 2027 — ABMed / DLVS
              </span>
              <span className="text-amber-300 font-black">•</span>
            </span>
            <span
              aria-hidden="true"
              className="inline-flex items-center gap-6 px-6 text-xs font-medium tracking-wide text-slate-100"
            >
              <span>{GREETING_TEXT}</span>
              <span className="text-amber-300 font-black">•</span>
              <span className="text-amber-200 font-bold uppercase tracking-wider text-[11px]">
                Bonne et Heureuse Année 2027 — ABMed / DLVS
              </span>
              <span className="text-amber-300 font-black">•</span>
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

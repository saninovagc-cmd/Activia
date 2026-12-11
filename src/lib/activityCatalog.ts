import { ActivityType } from '@/types';

export interface CatalogActivityItem {
  title: string;
  department: string;
  defaultType: ActivityType;
}

export interface CatalogActivityGroup {
  serviceKey: 'SL' | 'SSMUR' | 'SVPS' | 'DLVS';
  serviceLabel: string;
  items: CatalogActivityItem[];
}

export const OTHER_ACTIVITY_VALUE = '__AUTRE__';

/**
 * Référentiel officiel des grandes activités de la DLVS (ABMed),
 * extrait des bases réelles des 3 services (SL, SSMUR, SVPS) et de la Direction.
 */
export const ACTIVITY_CATALOG: CatalogActivityGroup[] = [
  {
    serviceKey: 'SL',
    serviceLabel: 'Service des Licences (SL)',
    items: [
      { title: 'Préparation de la commission des licences', department: 'Service des Licences (SL)', defaultType: 'Réglementaire' },
      { title: 'Organisation de la commission des licences', department: 'Service des Licences (SL)', defaultType: 'Réunion Technique' },
      { title: 'Notification des avis de la commission aux requérants', department: 'Service des Licences (SL)', defaultType: 'Réglementaire' },
      { title: "Élaboration des projets d'arrêté (dossiers à avis favorable)", department: 'Service des Licences (SL)', defaultType: 'Réglementaire' },
      { title: "Instruction des demandes d'agrément CNAECP (Clientèle privée)", department: 'Service des Licences (SL)', defaultType: 'Évaluation Dossier' },
      { title: "Instruction des autorisations CNAIAPS-EM (Autres produits de santé)", department: 'Service des Licences (SL)', defaultType: 'Évaluation Dossier' },
      { title: "Délivrance de Quitus d'ouverture d'officine", department: 'Service des Licences (SL)', defaultType: 'Réglementaire' },
      { title: 'Délivrance de Cartes de Visiteurs Médicaux (VM)', department: 'Service des Licences (SL)', defaultType: 'Réglementaire' },
      { title: "Traitement des Notifications d'absence de pharmaciens", department: 'Service des Licences (SL)', defaultType: 'Réglementaire' },
      { title: "Délivrance d'Attestations (AF / Promotion / Gérance)", department: 'Service des Licences (SL)', defaultType: 'Réglementaire' },
      { title: 'Traitement des dossiers de Résiliation, Rachat, Déménagement ou Réaménagement', department: 'Service des Licences (SL)', defaultType: 'Évaluation Dossier' },
      { title: 'Mise à jour du répertoire des Établissements Pharmaceutiques (Officines, Grossistes, Industries, ERP, PCRL)', department: 'Service des Licences (SL)', defaultType: 'Réglementaire' },
    ],
  },
  {
    serviceKey: 'SVPS',
    serviceLabel: 'Service de la Vigilance des Produits de Santé (SVPS)',
    items: [
      { title: 'Enregistrement et évaluation des rapports PSUR / PBRER / DSUR', department: 'Service de la Vigilance des Produits de Santé (SVPS)', defaultType: 'Évaluation Dossier' },
      { title: "Enregistrement et évaluation des effets indésirables des Essais Cliniques (EIG / SUSAR)", department: 'Service de la Vigilance des Produits de Santé (SVPS)', defaultType: 'Notifications des EI / MAPI' },
      { title: "Suivi d'imputabilité des cas MAPI / EI (Campagnes CPS, HPV, nVPO2, RR, Cas OMS)", department: 'Service de la Vigilance des Produits de Santé (SVPS)', defaultType: 'Notifications des EI / MAPI' },
      { title: 'Soumission des données sur VigiFlow et VigiLyse', department: 'Service de la Vigilance des Produits de Santé (SVPS)', defaultType: 'Notifications des EI / MAPI' },
      { title: 'Validation des données de vigilance des Programmes (PNLP, ANSSP, ANTS, ABMS)', department: 'Service de la Vigilance des Produits de Santé (SVPS)', defaultType: 'Notifications des EI / MAPI' },
      { title: 'Organisation du Comité Technique de Vigilance des Produits de Santé', department: 'Service de la Vigilance des Produits de Santé (SVPS)', defaultType: 'Réunion Technique' },
      { title: 'Formation des Points Focaux de Vigilance (PFV)', department: 'Service de la Vigilance des Produits de Santé (SVPS)', defaultType: 'Formation' },
      { title: 'Réunion avec les Points Focaux de Vigilance (Hôpitaux / Grossistes & Pharmaciens / Programmes)', department: 'Service de la Vigilance des Produits de Santé (SVPS)', defaultType: 'Réunion Technique' },
    ],
  },
  {
    serviceKey: 'SSMUR',
    serviceLabel: 'Service de la Surveillance du Marché (SSMUR)',
    items: [
      { title: "Traitement des demandes d'Autorisation d'achat", department: 'Service de la Surveillance du Marché (SSMUR)', defaultType: 'Réglementaire' },
      { title: "Traitement des demandes d'Autorisation de transit et AOI", department: 'Service de la Surveillance du Marché (SSMUR)', defaultType: 'Réglementaire' },
      { title: "Instruction des demandes d'Autorisation de publicité et de promotion", department: 'Service de la Surveillance du Marché (SSMUR)', defaultType: 'Évaluation Dossier' },
      { title: "Campagne nationale d'échantillonnage et de contrôle qualité (LNCM)", department: 'Service de la Surveillance du Marché (SSMUR)', defaultType: 'Échantillonnage' },
      { title: 'Suivi et investigation des Signalements (défaut qualité, falsifiés, ruptures)', department: 'Service de la Surveillance du Marché (SSMUR)', defaultType: 'Signalements' },
      { title: 'Suivi et gestion des ruptures de stock de produits de santé', department: 'Service de la Surveillance du Marché (SSMUR)', defaultType: 'Ruptures de stock' },
      { title: 'Réception et collecte de déchets pharmaceutiques', department: 'Service de la Surveillance du Marché (SSMUR)', defaultType: 'Inspection' },
      { title: 'Destruction des déchets pharmaceutiques collectés', department: 'Service de la Surveillance du Marché (SSMUR)', defaultType: 'Inspection' },
      { title: "Campagne de sensibilisation et usage rationnel des produits de santé", department: 'Service de la Surveillance du Marché (SSMUR)', defaultType: 'Autre' },
      { title: 'Séance de travail avec les Grossistes-Répartiteurs / ONPB / GTT-PMS', department: 'Service de la Surveillance du Marché (SSMUR)', defaultType: 'Réunion Technique' },
    ],
  },
  {
    serviceKey: 'DLVS',
    serviceLabel: 'Direction (DLVS) & Activités Transversales',
    items: [
      { title: 'Réunion de coordination / Revue de direction DLVS', department: 'Direction (DLVS)', defaultType: 'Réunion Technique' },
      { title: 'Traitement et suivi des courriers officiels (GEC / Mail)', department: 'Direction (DLVS)', defaultType: 'Réglementaire' },
      { title: "Élaboration du rapport périodique d'activités (Mensuel / Trimestriel / Annuel)", department: 'Direction (DLVS)', defaultType: 'Réglementaire' },
      { title: 'Mission de supervision / Inspection de terrain', department: 'Direction (DLVS)', defaultType: 'Inspection' },
      { title: 'Atelier technique / Renforcement de capacités', department: 'Direction (DLVS)', defaultType: 'Formation' },
    ],
  },
];

export const ALL_CATALOG_ACTIVITIES: CatalogActivityItem[] = ACTIVITY_CATALOG.flatMap(g => g.items);

export const findCatalogActivity = (title: string): CatalogActivityItem | undefined => {
  const norm = title.trim().toLowerCase();
  return ALL_CATALOG_ACTIVITIES.find(item => item.title.toLowerCase() === norm);
};

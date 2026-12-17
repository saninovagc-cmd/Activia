'use client';

import React from 'react';

export const getUserInitials = (name?: string): string => {
  if (!name) return 'AG';
  const cleaned = name.replace(/^(Dr\.|M\.|Mme\.?|Mlle\.?)\s*/i, '').trim();
  const parts = cleaned.split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'AG';
  if (parts.length === 1) return parts[0].substring(0, 2).toUpperCase();
  return ((parts[0][0] || '') + (parts[1][0] || '')).toUpperCase();
};

/**
 * Redimensionne et recadre au carré (160x160 JPEG) une photo de profil
 * afin qu'elle soit légère (~10 Ko), rapide à charger et synchronisable sur Supabase.
 */
export const compressAvatarImage = (file: File): Promise<string> => {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('Veuillez sélectionner un fichier image (JPG, PNG, WEBP).'));
      return;
    }
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Impossible de lire le fichier image.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Format d’image non pris en charge.'));
      img.onload = () => {
        const targetSize = 160;
        const canvas = document.createElement('canvas');
        canvas.width = targetSize;
        canvas.height = targetSize;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Contexte graphique indisponible.'));
          return;
        }
        // Recadrage centré au carré
        const side = Math.min(img.width, img.height);
        const sx = (img.width - side) / 2;
        const sy = (img.height - side) / 2;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, targetSize, targetSize);
        ctx.drawImage(img, sx, sy, side, side, 0, 0, targetSize, targetSize);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result || '');
    };
    reader.readAsDataURL(file);
  });
};

interface UserAvatarProps {
  name?: string;
  avatarUrl?: string;
  fallbackText?: string;
  sizeClass?: string;
  textClass?: string;
  bgClass?: string;
  ringClass?: string;
}

export const UserAvatar: React.FC<UserAvatarProps> = ({
  name,
  avatarUrl,
  fallbackText,
  sizeClass = 'w-7 h-7',
  textClass = 'text-[11px]',
  bgClass = 'bg-emerald-600 text-white',
  ringClass = '',
}) => {
  if (avatarUrl) {
    return (
      <img
        src={avatarUrl}
        alt={name || 'Photo de profil'}
        className={`${sizeClass} rounded-full object-cover shrink-0 ${ringClass}`}
      />
    );
  }

  return (
    <span
      className={`${sizeClass} rounded-full ${bgClass} ${textClass} font-black flex items-center justify-center shrink-0 ${ringClass}`}
    >
      {fallbackText || getUserInitials(name)}
    </span>
  );
};

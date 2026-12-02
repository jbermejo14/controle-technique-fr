import React from 'react';
import type { VilleCt } from '@/lib/villes';

const NON_COMMUNIQUE = 'non communiqué';

interface VilleResumeProps {
  ville: VilleCt;
  /** Prix moyen du département, pour la comparaison. */
  prixMoyenDepartement: number;
}

function formatEuros(value: number | null): string {
  return value === null ? NON_COMMUNIQUE : `${value} €`;
}

function compareToDepartement(prixMoyen: number | null, prixMoyenDepartement: number): string {
  if (prixMoyen === null) return 'Comparaison impossible : prix non communiqués';
  const gap = prixMoyen - prixMoyenDepartement;
  if (gap === 0) return `Identique à la moyenne du département (${prixMoyenDepartement} €)`;
  const direction = gap < 0 ? 'moins cher' : 'plus cher';
  return `${Math.abs(gap)} € ${direction} que la moyenne du département (${prixMoyenDepartement} €)`;
}

/** Chiffres clés d'une ville : prix le plus bas, prix moyen, contre-visite moyenne et écart au département. */
export function VilleResume({ ville, prixMoyenDepartement }: VilleResumeProps) {
  const cards = [
    { label: 'Prix le plus bas', value: formatEuros(ville.prixMin), note: 'Prix essence déclaré', tone: 'text-positive' },
    {
      label: 'Prix moyen',
      value: formatEuros(ville.prixMoyen),
      note: compareToDepartement(ville.prixMoyen, prixMoyenDepartement),
      tone: 'text-accent'
    },
    { label: 'Contre-visite moy.', value: formatEuros(ville.contreVisiteMoyen), note: 'Après défaillance majeure', tone: 'text-fg' }
  ];

  return (
    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
      {cards.map((card) => (
        <div key={card.label} className="card p-4 border-line bg-surface text-center">
          <span className="text-xs text-secondary block font-medium">{card.label}</span>
          <strong className={`text-2xl sm:text-3xl font-extrabold block mt-1 ${card.tone}`}>{card.value}</strong>
          <span className="text-[11px] text-muted mt-1 block">{card.note}</span>
        </div>
      ))}
    </div>
  );
}

import React from 'react';
import { Phone } from 'lucide-react';
import type { CentreCt } from '@/lib/centres';
import { formatDateFr, TEL_SEPARATEURS } from '@/lib/villes';

const NON_COMMUNIQUE = 'non communiqué';
const COLUMN_TITLES = ['Adresse', 'Téléphone', 'Essence', 'Diesel', 'Électrique', 'Contre-visite', 'Mise à jour'];

interface VilleCentresTableProps {
  centres: CentreCt[];
  villeNom: string;
}

function Price({ value }: { value: number | null }) {
  if (value === null) return <span className="text-muted">{NON_COMMUNIQUE}</span>;
  return <strong className="text-fg">{value} €</strong>;
}

function Telephone({ tel }: { tel: string | null }) {
  if (tel === null) return <span className="text-muted">{NON_COMMUNIQUE}</span>;
  return (
    <a href={`tel:${tel.replace(TEL_SEPARATEURS, '')}`} className="inline-flex items-center gap-1 text-accent hover:underline">
      <Phone className="w-3 h-3" />
      {tel}
    </a>
  );
}

function CentreRow({ centre }: { centre: CentreCt }) {
  return (
    <tr className="border-t border-line align-top">
      <th scope="row" className="p-3 font-semibold text-fg text-left">{centre.nom}</th>
      <td className="p-3 text-secondary">{centre.adresse}, {centre.cp} {centre.ville}</td>
      <td className="p-3 whitespace-nowrap"><Telephone tel={centre.tel} /></td>
      <td className="p-3"><Price value={centre.prices.essence} /></td>
      <td className="p-3"><Price value={centre.prices.diesel} /></td>
      <td className="p-3"><Price value={centre.prices.electrique} /></td>
      <td className="p-3"><Price value={centre.prices.contreVisite} /></td>
      <td className="p-3 text-secondary">
        {centre.updated === null ? NON_COMMUNIQUE : `prix déclaré le ${formatDateFr(centre.updated)}`}
      </td>
    </tr>
  );
}

/** Tableau statique des centres d'une ville (déjà triés par l'appelant). */
export function VilleCentresTable({ centres, villeNom }: VilleCentresTableProps) {
  return (
    <div className="overflow-x-auto card border-line bg-surface">
      <table className="w-full text-xs text-left">
        <caption className="sr-only">Centres de contrôle technique à {villeNom}</caption>
        <thead className="bg-elevated text-secondary">
          <tr>
            <th scope="col" className="p-3 font-semibold">Centre</th>
            {COLUMN_TITLES.map((title) => (
              <th key={title} scope="col" className="p-3 font-semibold">{title}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {centres.map((centre) => (
            <CentreRow key={centre.id} centre={centre} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

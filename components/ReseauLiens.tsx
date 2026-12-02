import React from 'react';
import { getLiensReseau } from '@/lib/reseau';

const RESEAU_LIENS_TITRE = 'Autres outils pour ce département';
const RESEAU_LIENS_TITRE_ID = 'reseau-liens-titre';

interface ReseauLiensProps {
  /** Clave de la página en el fichero de red (ruta desde la raíz del dominio, sin barra final). */
  cle: string;
}

/**
 * Enlaces a las páginas del mismo departamento en otras secciones de Ododex. No pinta nada si no hay enlaces.
 * Los href son de otra sección: se usan tal cual, sin <Link> ni basePath.
 */
export function ReseauLiens({ cle }: ReseauLiensProps) {
  const liens = getLiensReseau(cle);
  if (liens.length === 0) return null;

  return (
    <section aria-labelledby={RESEAU_LIENS_TITRE_ID} className="space-y-3 pt-6 border-t border-line">
      <h2 id={RESEAU_LIENS_TITRE_ID} className="text-lg font-bold text-fg">{RESEAU_LIENS_TITRE}</h2>
      <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2">
        {liens.map((lien) => (
          <li key={lien.href}>
            <a
              href={lien.href}
              className="block p-2.5 rounded-lg border border-line bg-surface hover:border-accent text-xs font-medium text-secondary hover:text-fg transition-all"
            >
              {lien.texto}
            </a>
          </li>
        ))}
      </ul>
    </section>
  );
}

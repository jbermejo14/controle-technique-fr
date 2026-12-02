import React from 'react';
import { getSectionsReseau } from '@/lib/reseau';

/** Lista de las demás herramientas de la red Ododex; no pinta nada sin fichero de red (desarrollo local). */
export function FooterReseau() {
  const sections = getSectionsReseau();
  if (sections.length === 0) return null;

  return (
    <div className="pt-2 border-t border-line/60">
      <p className="font-semibold text-fg mb-2">Les autres outils Ododex</p>
      <ul className="space-y-1">
        {sections.map((section) => (
          <li key={section.ruta}>
            <a href={section.ruta} className="font-medium text-fg hover:underline">
              {section.nombre}
            </a>
            {' : '}
            {section.descripcion}
          </li>
        ))}
      </ul>
    </div>
  );
}

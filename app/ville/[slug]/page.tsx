import type { Metadata } from 'next';
import React from 'react';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ArrowRight, MapPin } from 'lucide-react';
import { getDepartementByCode } from '@/lib/centres';
import { seoVilleMetadata } from '@/lib/seo';
import { departementReseauKey } from '@/lib/reseau';
import { formatDateFr, toutesLesVilles, villeParSlug, villesVoisines } from '@/lib/villes';
import { Breadcrumbs } from '@/components/Breadcrumbs';
import { AdSlot } from '@/components/AdSlot';
import { ReseauLiens } from '@/components/ReseauLiens';
import { VilleResume } from '@/components/VilleResume';
import { VilleCentresTable } from '@/components/VilleCentresTable';

const VILLES_VOISINES_MAX = 6;
const PRIX_DECLARES_AVERTISSEMENT = 'Les prix sont ceux déclarés par les centres eux-mêmes ; ils peuvent avoir changé depuis.';
const PRIX_CONFIRMER = 'Confirmez le tarif auprès du centre avant de réserver.';

interface Props {
  params: Promise<{ slug: string }>;
}

export const dynamic = 'force-static';
export const dynamicParams = false;

export async function generateStaticParams() {
  return toutesLesVilles().map((ville) => ({ slug: ville.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const ville = villeParSlug(slug);
  return ville ? seoVilleMetadata(ville) : {};
}

function declaredPricesNote(derniereMiseAJour: string | null): string {
  if (derniereMiseAJour === null) return `${PRIX_DECLARES_AVERTISSEMENT} ${PRIX_CONFIRMER}`;
  return `${PRIX_DECLARES_AVERTISSEMENT} Mise à jour la plus récente : ${formatDateFr(derniereMiseAJour)}. ${PRIX_CONFIRMER}`;
}

export default async function VillePage({ params }: Props) {
  const { slug } = await params;
  const ville = villeParSlug(slug);
  if (!ville) notFound();
  const dept = getDepartementByCode(ville.dep);
  if (!dept) {
    throw new Error(`Département ${ville.dep} introuvable pour la ville ${ville.nom} : vérifiez data/departements.json.`);
  }
  const voisines = villesVoisines(ville, VILLES_VOISINES_MAX);

  return (
    <div className="space-y-10">
      <Breadcrumbs
        items={[
          { name: 'Accueil', url: '/' },
          { name: `${dept.name} (${dept.code})`, url: `/departement/${dept.code}` },
          { name: ville.nom, url: `/ville/${ville.slug}` }
        ]}
      />

      <div className="space-y-3">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-accent/10 border border-accent/20 text-accent text-xs font-semibold">
          <MapPin className="w-4 h-4" />
          {dept.name} ({dept.code}) · Région {dept.region}
        </div>
        <h1 className="text-3xl font-extrabold text-fg tracking-tight">
          Contrôle technique à {ville.nom} ({ville.dep}) : {ville.centres.length} centres et leurs prix
        </h1>
      </div>

      <VilleResume ville={ville} prixMoyenDepartement={dept.prixMoyen} />

      <AdSlot />

      <section className="space-y-3">
        <h2 className="text-xl font-bold text-fg">Centres de contrôle technique à {ville.nom}</h2>
        <VilleCentresTable centres={ville.centres} villeNom={ville.nom} />
        <p className="text-xs text-secondary leading-relaxed">{declaredPricesNote(ville.derniereMiseAJour)}</p>
      </section>

      <p>
        <Link href={`/departement/${dept.code}`} className="text-sm text-accent hover:underline">
          Tous les centres de contrôle technique : {dept.name} ({dept.code})
        </Link>
      </p>

      {voisines.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-lg font-bold text-fg">Contrôle technique dans les villes voisines</h2>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {voisines.map((voisine) => (
              <Link
                key={voisine.slug}
                href={`/ville/${voisine.slug}`}
                className="card p-3 border-line bg-surface hover:border-accent/60 transition-colors flex items-center justify-between text-xs"
              >
                <span className="font-bold text-fg">{voisine.nom}</span>
                <ArrowRight className="w-3.5 h-3.5 text-secondary" />
              </Link>
            ))}
          </div>
        </section>
      )}

      <AdSlot />

      <ReseauLiens cle={departementReseauKey(dept.code)} />
    </div>
  );
}

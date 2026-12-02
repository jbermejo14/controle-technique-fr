# Architecture — `/fr/controle-technique`

Ce document décrit les évolutions conçues à partir du 2 décembre 2026. Le reste du site (calculateur de date, pages départementales, guides) est décrit dans `README.md`.

## 1. Pages par ville (2/12/2026)

### 1.1 Objectif et périmètre

Search Console montre des recherches locales (« contrôle technique pas cher autour de moi », « contrôle technique {ville} ») que les pages départementales captent mal. On ajoute une page par ville **qui a au moins 3 centres** (538 villes avec les données actuelles, après regroupement des variantes d’écriture), construite uniquement à partir des données déjà présentes dans `data/centres/<dep>.json`.

Hors périmètre : une page par centre, la géolocalisation, de nouvelles données, l’affiliation.

### 1.2 Routes

- `/fr/controle-technique/ville/<slug>` avec `slug` = `<ville normalisée>-<dep>` (ex. `la-roche-sur-yon-85`, `ajaccio-2a`). Normalisation : minuscules, sans accents, apostrophes et espaces → `-`, tirets multiples réduits. Statique, `dynamicParams = false`.
- Une ville est identifiée par le couple (`dep`, `slug` de son nom) : les variantes d’écriture du même nom dans les données (« Aix-en-Provence » / « AIX-EN-PROVENCE », apostrophe droite ou typographique) sont regroupées (décision du 2/12/2026). Nom affiché : la variante la plus fréquente ; à égalité, celle qui n’est pas en capitales. Deux villes de départements différents ne peuvent pas collisionner grâce au suffixe ; un doublon de slug est une erreur de compilation (test).

### 1.3 Module `lib/villes.ts` (fonctions pures, testées)

```ts
export const CENTRES_MIN_PAR_VILLE = 3;
export interface VilleCt {
  slug: string; nom: string; dep: string;
  centres: CentreCt[];               // triés par prix essence croissant (null en dernier), puis nom
  prixMin: number | null; prixMoyen: number | null;          // prix essence (voiture)
  contreVisiteMoyen: number | null;
  derniereMiseAJour: string | null;  // max des `updated`
}
export function slugVille(nom: string, dep: string): string;
export function villesDuDepartement(dep: string): VilleCt[];      // ≥ CENTRES_MIN_PAR_VILLE, triées par nombre de centres décroissant
export function toutesLesVilles(): VilleCt[];                      // tous départements
export function villeParSlug(slug: string): VilleCt | undefined;
export function villesVoisines(ville: VilleCt, max: number): VilleCt[]; // autres villes du même département, les plus proches (centroïde des centres ayant lat/lng ; à défaut, par nombre de centres)
```

Moyennes arrondies à l’euro ; un prix `null` est ignoré ; si aucun prix, `null` (la page l’affiche comme « non communiqué »).

### 1.4 Page de ville

- Fil d’Ariane : Accueil › {Département} › {Ville}.
- h1 « Contrôle technique à {Ville} ({dep}) : {n} centres et leurs prix ».
- Résumé : prix le plus bas, prix moyen, contre-visite moyenne, comparaison au prix moyen du département (`DepartementInfo.prixMoyen`).
- Tableau des centres : nom, adresse, téléphone (lien `tel:` si présent), prix essence, diesel, électrique, contre-visite, et « prix déclaré le {date} » (format français) ; « non communiqué » si `null`. Les prix sont ceux déclarés par les centres : le dire en une phrase sous le tableau, avec la date de mise à jour la plus récente.
- Liens : page du département, villes voisines (jusqu’à 6), bloc réseau existant `ReseauLiens` avec `departementReseauKey(dep)`.
- 1 ou 2 `AdSlot` au plus, comme les pages départementales.
- JSON-LD `BreadcrumbList` ; pas de prix présentés comme officiels.

### 1.5 Liens entrants

- Page départementale : section « Contrôle technique par ville » listant ses villes (nom + nombre de centres + prix minimum), si le département en a.
- `app/sitemap.ts` : toutes les pages de ville.

### 1.6 SEO (`lib/seo.ts`)

- Titre ≤ 65 caractères : « Contrôle technique à {Ville} ({dep}) : dès {prixMin} € | Ododex », avec variantes plus courtes pour les noms longs, et sans prix si `prixMin` est `null`.
- Description 120–160, unique : nombre de centres, fourchette de prix, contre-visite.
- Canonical et Open Graph comme les pages départementales.

### 1.7 Critères d’acceptation

- Tests de `lib/villes.ts` sur les vraies données : environ 538 villes (le nombre exact est imprimé, pas figé), slugs uniques, aucune ville avec moins de 3 centres, `la-roche-sur-yon-85` existe avec 6 centres, tri des centres, moyennes ignorant les `null`, `villesVoisines` sans la ville elle-même et du même département.
- Tests SEO : titres ≤ 65 et descriptions 120–160 uniques pour toutes les villes.
- `npm test` et `npx tsc --noEmit -p .` verts.

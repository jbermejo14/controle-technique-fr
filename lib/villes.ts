import { getAllDepartements, getCentresByDepartement, type CentreCt } from './centres';

/** Nombre minimal de centres pour qu'une ville ait sa propre page. */
export const CENTRES_MIN_PAR_VILLE = 3;

const SLUG_SEPARATOR = '-';
const SLUG_DIACRITICS = /[̀-ͯ]/g;
const SLUG_LIGATURES: ReadonlyArray<readonly [RegExp, string]> = [
  [/œ/g, 'oe'],
  [/æ/g, 'ae']
];
const SLUG_NON_ALPHANUMERIC = /[^a-z0-9]+/g;
const SLUG_EDGE_SEPARATORS = /^-+|-+$/g;
const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const LOCALE_FR = 'fr-FR';
const MONTH_INDEX_OFFSET = 1;
/** Espaces et points des numéros de téléphone, à retirer pour un lien `tel:`. */
export const TEL_SEPARATEURS = /[\s.]/g;

export interface VilleCt {
  slug: string;
  nom: string;
  dep: string;
  /** Triés par prix essence croissant (null en dernier), puis par nom. */
  centres: CentreCt[];
  prixMin: number | null;
  prixMoyen: number | null;
  contreVisiteMoyen: number | null;
  /** Date ISO (AAAA-MM-JJ) la plus récente parmi les `updated` des centres. */
  derniereMiseAJour: string | null;
}

/** Slug d'une ville : `<nom normalisé>-<dep en minuscules>` (ex. `la-roche-sur-yon-85`). */
export function slugVille(nom: string, dep: string): string {
  let normalized = nom.toLowerCase().normalize('NFD').replace(SLUG_DIACRITICS, '');
  for (const [pattern, replacement] of SLUG_LIGATURES) {
    normalized = normalized.replace(pattern, replacement);
  }
  const base = normalized.replace(SLUG_NON_ALPHANUMERIC, SLUG_SEPARATOR).replace(SLUG_EDGE_SEPARATORS, '');
  return `${base}${SLUG_SEPARATOR}${dep.toLowerCase()}`;
}

function villesPresent(values: Array<number | null>): number[] {
  return values.filter((value): value is number => value !== null);
}

/** Moyenne arrondie à l'euro des valeurs non nulles ; null s'il n'y en a aucune. */
function villesAverage(values: Array<number | null>): number | null {
  const present = villesPresent(values);
  if (present.length === 0) return null;
  return Math.round(present.reduce((sum, value) => sum + value, 0) / present.length);
}

function villesMinimum(values: Array<number | null>): number | null {
  const present = villesPresent(values);
  return present.length === 0 ? null : Math.min(...present);
}

function villesCompareCentres(a: CentreCt, b: CentreCt): number {
  const priceA = a.prices.essence;
  const priceB = b.prices.essence;
  if (priceA !== priceB) {
    if (priceA === null) return 1;
    if (priceB === null) return -1;
    return priceA - priceB;
  }
  return a.nom.localeCompare(b.nom, LOCALE_FR);
}

function villesLatestUpdate(centres: CentreCt[]): string | null {
  const dates = centres.map((centre) => centre.updated).filter((date): date is string => date !== null);
  return dates.length === 0 ? null : dates.reduce((latest, date) => (date > latest ? date : latest));
}

/** Variante d'écriture la plus fréquente ; à égalité, celle qui n'est pas en capitales, puis l'ordre alphabétique. */
function villesDisplayName(centres: CentreCt[]): string {
  const counts = new Map<string, number>();
  for (const centre of centres) counts.set(centre.ville, (counts.get(centre.ville) ?? 0) + 1);
  const isAllCaps = (name: string) => name === name.toUpperCase();
  const ranked = [...counts.entries()].sort(
    ([nameA, countA], [nameB, countB]) =>
      countB - countA ||
      Number(isAllCaps(nameA)) - Number(isAllCaps(nameB)) ||
      nameA.localeCompare(nameB, LOCALE_FR)
  );
  return ranked[0][0];
}

function villesBuild(dep: string, slug: string, centres: CentreCt[]): VilleCt {
  const sorted = [...centres].sort(villesCompareCentres);
  const essence = sorted.map((centre) => centre.prices.essence);
  return {
    slug,
    nom: villesDisplayName(sorted),
    dep,
    centres: sorted,
    prixMin: villesMinimum(essence),
    prixMoyen: villesAverage(essence),
    contreVisiteMoyen: villesAverage(sorted.map((centre) => centre.prices.contreVisite)),
    derniereMiseAJour: villesLatestUpdate(sorted)
  };
}

/**
 * Construit les villes d'un département à partir de ses centres : regroupement par slug
 * (les variantes d'écriture d'une même ville fusionnent), seuil CENTRES_MIN_PAR_VILLE,
 * tri par nombre de centres décroissant puis par nom.
 */
export function construireVilles(centres: CentreCt[], dep: string): VilleCt[] {
  const groups = new Map<string, CentreCt[]>();
  for (const centre of centres) {
    const slug = slugVille(centre.ville, dep);
    const group = groups.get(slug);
    if (group) group.push(centre);
    else groups.set(slug, [centre]);
  }
  return [...groups.entries()]
    .filter(([, group]) => group.length >= CENTRES_MIN_PAR_VILLE)
    .map(([slug, group]) => villesBuild(dep, slug, group))
    .sort((a, b) => b.centres.length - a.centres.length || a.nom.localeCompare(b.nom, LOCALE_FR));
}

const villesCacheParDepartement = new Map<string, VilleCt[]>();

/** Villes d'un département ayant au moins CENTRES_MIN_PAR_VILLE centres, par nombre de centres décroissant. */
export function villesDuDepartement(dep: string): VilleCt[] {
  const cached = villesCacheParDepartement.get(dep);
  if (cached) return cached;
  const villes = construireVilles(getCentresByDepartement(dep), dep);
  villesCacheParDepartement.set(dep, villes);
  return villes;
}

/** Indexe les villes par slug. Lance une erreur si deux villes ont le même slug. */
export function indexerParSlug(villes: VilleCt[]): Map<string, VilleCt> {
  const index = new Map<string, VilleCt>();
  for (const ville of villes) {
    const existing = index.get(ville.slug);
    if (existing) {
      throw new Error(
        `Slug de ville en double « ${ville.slug} » : « ${existing.nom} » (${existing.dep}) et « ${ville.nom} » (${ville.dep}). Corrigez slugVille dans lib/villes.ts.`
      );
    }
    index.set(ville.slug, ville);
  }
  return index;
}

let villesCacheParSlug: Map<string, VilleCt> | null = null;

function villesIndexBySlug(): Map<string, VilleCt> {
  if (villesCacheParSlug === null) {
    villesCacheParSlug = indexerParSlug(getAllDepartements().flatMap((dept) => villesDuDepartement(dept.code)));
  }
  return villesCacheParSlug;
}

/** Toutes les villes de tous les départements. */
export function toutesLesVilles(): VilleCt[] {
  return [...villesIndexBySlug().values()];
}

export function villeParSlug(slug: string): VilleCt | undefined {
  return villesIndexBySlug().get(slug);
}

interface VillesPoint {
  lat: number;
  lng: number;
}

function villesCentroid(ville: VilleCt): VillesPoint | null {
  const located = ville.centres.filter((centre) => centre.lat !== null && centre.lng !== null);
  if (located.length === 0) return null;
  const lat = located.reduce((sum, centre) => sum + (centre.lat as number), 0) / located.length;
  const lng = located.reduce((sum, centre) => sum + (centre.lng as number), 0) / located.length;
  return { lat, lng };
}

/** Distance approchée (équirectangulaire, en degrés) : suffisante pour classer des villes d'un même département. */
function villesDistance(a: VillesPoint, b: VillesPoint): number {
  const longitudeScale = Math.cos(((a.lat + b.lat) / 2) * (Math.PI / 180));
  return Math.hypot(a.lat - b.lat, (a.lng - b.lng) * longitudeScale);
}

/**
 * Classe `candidates` (déjà dans l'ordre de repli : nombre de centres décroissant) par proximité
 * avec `ville`, en excluant `ville`. Sans coordonnées pour `ville`, l'ordre de repli est conservé.
 */
export function classerVoisines(ville: VilleCt, candidates: VilleCt[], max: number): VilleCt[] {
  const others = candidates.filter((other) => other.slug !== ville.slug);
  const origin = villesCentroid(ville);
  if (origin === null) return others.slice(0, max);
  const withDistance = others.map((other, rank) => {
    const centroid = villesCentroid(other);
    return { other, rank, distance: centroid === null ? Infinity : villesDistance(origin, centroid) };
  });
  withDistance.sort((a, b) => a.distance - b.distance || a.rank - b.rank);
  return withDistance.slice(0, max).map((entry) => entry.other);
}

/** Autres villes du même département, les plus proches d'abord (à défaut de coordonnées : par nombre de centres). */
export function villesVoisines(ville: VilleCt, max: number): VilleCt[] {
  return classerVoisines(ville, villesDuDepartement(ville.dep), max);
}

/** « 17 septembre 2020 » à partir d'une date ISO ; renvoie le texte d'origine s'il n'est pas au format AAAA-MM-JJ. */
export function formatDateFr(iso: string): string {
  const match = ISO_DATE.exec(iso);
  if (match === null) return iso;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - MONTH_INDEX_OFFSET, Number(match[3])));
  return new Intl.DateTimeFormat(LOCALE_FR, { dateStyle: 'long', timeZone: 'UTC' }).format(date);
}

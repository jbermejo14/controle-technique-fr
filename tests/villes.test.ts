import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { getCentresByDepartement, type CentreCt } from '../lib/centres';
import {
  CENTRES_MIN_PAR_VILLE,
  classerVoisines,
  construireVilles,
  formatDateFr,
  indexerParSlug,
  slugVille,
  toutesLesVilles,
  villeParSlug,
  villesDuDepartement,
  villesVoisines
} from '../lib/villes';
import {
  SEO_DESCRIPTION_MAX_LENGTH,
  SEO_DESCRIPTION_MIN_LENGTH,
  SEO_TITLE_MAX_LENGTH,
  seoBrandedTitle,
  seoVilleDescription,
  seoVilleMetadata,
  seoVilleTitle
} from '../lib/seo';

const LA_ROCHE_SLUG = 'la-roche-sur-yon-85';
const LA_ROCHE_CENTRES = 6;
const VOISINES_MAX = 6;

describe('villes : slug', () => {
  it('normalise accents, apostrophes, espaces et tirets multiples', () => {
    assert.equal(slugVille('La Roche-sur-Yon', '85'), LA_ROCHE_SLUG);
    assert.equal(slugVille('Ajaccio', '2A'), 'ajaccio-2a');
    assert.equal(slugVille("L'Haÿ-les-Roses", '94'), 'l-hay-les-roses-94');
    assert.equal(slugVille('Saint  Étienne -- du Rouvray', '76'), 'saint-etienne-du-rouvray-76');
    assert.equal(slugVille('Cœur', '01'), 'coeur-01');
  });
});

describe('villes : données réelles', () => {
  const villes = toutesLesVilles();

  it('imprime le nombre de villes et en trouve environ 531', () => {
    console.log(`Nombre de villes : ${villes.length}`);
    assert.ok(villes.length > 400 && villes.length < 700, String(villes.length));
  });

  it('les slugs sont uniques et aucune ville n’a moins de 3 centres', () => {
    assert.equal(new Set(villes.map((ville) => ville.slug)).size, villes.length);
    for (const ville of villes) {
      assert.ok(ville.centres.length >= CENTRES_MIN_PAR_VILLE, ville.slug);
      assert.equal(ville.slug, slugVille(ville.nom, ville.dep));
      assert.ok(ville.centres.every((centre) => slugVille(centre.ville, ville.dep) === ville.slug && centre.dep === ville.dep), ville.slug);
    }
  });

  it('la Roche-sur-Yon existe avec 6 centres', () => {
    const ville = villeParSlug(LA_ROCHE_SLUG);
    assert.ok(ville);
    assert.equal(ville.nom, 'La Roche-sur-Yon');
    assert.equal(ville.centres.length, LA_ROCHE_CENTRES);
  });

  it('villeParSlug renvoie undefined pour un slug inconnu', () => {
    assert.equal(villeParSlug('nulle-part-00'), undefined);
  });

  it('les centres sont triés par prix essence croissant (null en dernier), puis par nom', () => {
    for (const ville of villes) {
      for (let i = 1; i < ville.centres.length; i += 1) {
        const previous = ville.centres[i - 1].prices.essence;
        const current = ville.centres[i].prices.essence;
        if (previous === null) assert.equal(current, null, ville.slug);
        else if (current !== null) assert.ok(previous <= current, ville.slug);
      }
    }
  });

  it('les moyennes ignorent les prix null et sont arrondies à l’euro', () => {
    for (const ville of villes) {
      const prices = ville.centres.map((c) => c.prices.essence).filter((p): p is number => p !== null);
      if (prices.length === 0) {
        assert.equal(ville.prixMin, null, ville.slug);
        assert.equal(ville.prixMoyen, null, ville.slug);
        continue;
      }
      assert.equal(ville.prixMin, Math.min(...prices), ville.slug);
      assert.equal(ville.prixMoyen, Math.round(prices.reduce((a, b) => a + b, 0) / prices.length), ville.slug);
    }
  });

  it('derniereMiseAJour est la date `updated` maximale', () => {
    for (const ville of villes) {
      const dates = ville.centres.map((c) => c.updated).filter((d): d is string => d !== null).sort();
      assert.equal(ville.derniereMiseAJour, dates.length === 0 ? null : dates[dates.length - 1], ville.slug);
    }
  });

  it('villesDuDepartement trie par nombre de centres décroissant', () => {
    const list = villesDuDepartement('85');
    assert.ok(list.length > 0);
    for (let i = 1; i < list.length; i += 1) {
      assert.ok(list[i - 1].centres.length >= list[i].centres.length);
    }
    assert.ok(list.every((ville) => getCentresByDepartement('85').some((c) => c.ville === ville.nom)));
  });

  it('villesVoisines exclut la ville, reste dans le département et respecte le maximum', () => {
    for (const ville of villes) {
      const voisines = villesVoisines(ville, VOISINES_MAX);
      assert.ok(voisines.length <= VOISINES_MAX, ville.slug);
      assert.ok(voisines.every((v) => v.slug !== ville.slug && v.dep === ville.dep), ville.slug);
    }
    const laRoche = villeParSlug(LA_ROCHE_SLUG);
    assert.ok(laRoche);
    assert.ok(villesVoisines(laRoche, VOISINES_MAX).length > 0);
  });
});

describe('villes : dates', () => {
  it('formate une date ISO en français et laisse passer un format inconnu', () => {
    assert.equal(formatDateFr('2020-09-17'), '17 septembre 2020');
    assert.equal(formatDateFr('hier'), 'hier');
  });
});

describe('villes : SEO', () => {
  const villes = toutesLesVilles();

  it('titres ≤ 65 caractères avec marque, descriptions entre 120 et 160, uniques', () => {
    const titles = new Set<string>();
    const descriptions = new Set<string>();
    for (const ville of villes) {
      const title = seoVilleTitle(ville);
      const description = seoVilleDescription(ville);
      assert.ok(title.length <= SEO_TITLE_MAX_LENGTH && title.endsWith(' | Ododex'), `${ville.slug} : ${title}`);
      assert.ok(
        description.length >= SEO_DESCRIPTION_MIN_LENGTH && description.length <= SEO_DESCRIPTION_MAX_LENGTH,
        `${ville.slug} : ${description.length}`
      );
      titles.add(title);
      descriptions.add(description);
    }
    assert.equal(titles.size, villes.length);
    assert.equal(descriptions.size, villes.length);
  });

  it('les métadonnées ont canonical, Open Graph et aucun mot « officiel »', () => {
    const ville = villes[0];
    const metadata = seoVilleMetadata(ville);
    assert.match(String(metadata.alternates?.canonical), new RegExp(`/ville/${ville.slug}$`));
    assert.ok(metadata.openGraph);
    assert.doesNotMatch(`${metadata.title} ${metadata.description}`, /officiel/i);
  });
});

describe('villes : valeurs connues sur les données réelles', () => {
  it('la-roche-sur-yon-85', () => {
    const ville = villeParSlug(LA_ROCHE_SLUG);
    assert.ok(ville);
    assert.equal(ville.prixMin, 81);
    assert.equal(ville.prixMoyen, 87);
    assert.equal(ville.contreVisiteMoyen, 20);
    assert.equal(ville.centres[0].nom, 'AUTO BILAN 85');
    assert.match(seoVilleTitle(ville), /dès 81 €/);
  });

  it('ajaccio-2a', () => {
    const ville = villeParSlug('ajaccio-2a');
    assert.ok(ville);
    assert.equal(ville.centres.length, 4);
    assert.equal(ville.prixMin, 96);
    assert.equal(ville.prixMoyen, 97);
    assert.equal(ville.contreVisiteMoyen, 28);
  });

  it('aix-en-provence-13 regroupe les variantes de casse et garde le nom hors capitales', () => {
    const ville = villeParSlug('aix-en-provence-13');
    assert.ok(ville);
    assert.equal(ville.centres.length, 9);
    assert.equal(ville.nom, 'Aix-en-Provence');
  });

  it('le titre contient le prix dès que la variante avec prix tient en 65 caractères', () => {
    for (const ville of toutesLesVilles()) {
      if (ville.prixMin === null) continue;
      const withPrice = seoBrandedTitle(`Contrôle technique à ${ville.nom} (${ville.dep}) : dès ${ville.prixMin} €`);
      if (withPrice.length <= SEO_TITLE_MAX_LENGTH) assert.ok(seoVilleTitle(ville).includes('dès'), ville.slug);
    }
  });
});

interface SyntheticCentre {
  ville: string;
  nom?: string;
  essence?: number | null;
  contreVisite?: number | null;
  lat?: number | null;
  lng?: number | null;
}

let syntheticCounter = 0;

function syntheticCentre({ ville, nom = 'CENTRE', essence = null, contreVisite = null, lat = null, lng = null }: SyntheticCentre): CentreCt {
  syntheticCounter += 1;
  return {
    id: String(syntheticCounter), nom, adresse: '1 rue test', cp: '00000', ville, dep: '99', tel: null, url: null,
    lat, lng, updated: null, prixBase: 0,
    prices: { essence, diesel: null, electrique: null, hybride: null, gaz: null, moto: null, contreVisite }
  };
}

function syntheticVille(nom: string, points: Array<[number, number] | null>) {
  const centres = points.map((point) =>
    syntheticCentre({ ville: nom, lat: point ? point[0] : null, lng: point ? point[1] : null })
  );
  return construireVilles(centres, '99')[0];
}

describe('villes : construction synthétique', () => {
  it('tri secondaire par nom à prix égal, null en dernier', () => {
    const [ville] = construireVilles(
      [
        syntheticCentre({ ville: 'Test', nom: 'ZED', essence: 50 }),
        syntheticCentre({ ville: 'Test', nom: 'SANS PRIX' }),
        syntheticCentre({ ville: 'Test', nom: 'ALPHA', essence: 50 })
      ],
      '99'
    );
    assert.deepEqual(ville.centres.map((c) => c.nom), ['ALPHA', 'ZED', 'SANS PRIX']);
    assert.equal(ville.prixMoyen, 50);
  });

  it('une ville sans aucun prix a des agrégats null', () => {
    const [ville] = construireVilles([1, 2, 3].map(() => syntheticCentre({ ville: 'Vide' })), '99');
    assert.equal(ville.prixMin, null);
    assert.equal(ville.prixMoyen, null);
    assert.equal(ville.contreVisiteMoyen, null);
    assert.equal(ville.derniereMiseAJour, null);
  });

  it('une variante en capitales à égalité perd contre la variante normale', () => {
    const [grouped] = construireVilles(
      [1, 2, 3, 4].map((i) => syntheticCentre({ ville: i % 2 === 0 ? 'AIX' : 'Aix' })),
      '99'
    );
    assert.equal(grouped.nom, 'Aix');
  });

  it('un doublon de slug lève une erreur explicite', () => {
    const first = syntheticVille('Test', [null, null, null]);
    assert.ok(first);
    assert.throws(() => indexerParSlug([first, first]), /Slug de ville en double « test-99 »/);
  });
});

describe('villes : voisines synthétiques', () => {
  const origin = syntheticVille('Origine', [[46, 0], [46, 0], [46, 0]]);
  const near = syntheticVille('Proche', [[46.1, 0], [46.1, 0], [46.1, 0], [46.1, 0]]);
  const far = syntheticVille('Loin', [[47, 0], [47, 0], [47, 0]]);
  const noCoords = syntheticVille('Sans coordonnées', [null, null, null, null, null]);

  it('classe par proximité, sans la ville elle-même, coordonnées absentes en dernier', () => {
    assert.ok(origin && near && far && noCoords);
    const result = classerVoisines(origin, [noCoords, far, origin, near], 10);
    assert.deepEqual(result.map((v) => v.nom), ['Proche', 'Loin', 'Sans coordonnées']);
  });

  it('respecte le maximum, y compris 0', () => {
    assert.ok(origin && near && far);
    assert.equal(classerVoisines(origin, [near, far], 1).length, 1);
    assert.deepEqual(classerVoisines(origin, [near, far], 0), []);
  });

  it('sans coordonnées pour la ville, conserve l’ordre de repli', () => {
    assert.ok(origin && near && far && noCoords);
    const result = classerVoisines(noCoords, [far, near, origin], 2);
    assert.deepEqual(result.map((v) => v.nom), ['Loin', 'Proche']);
  });
});

import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, afterEach, beforeEach, describe, it } from 'node:test';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { FooterReseau } from '../components/FooterReseau';
import { ReseauLiens } from '../components/ReseauLiens';
import { departementReseauKey, getLiensReseau, getSectionsReseau, RESEAU_ENV } from '../lib/reseau';
import { BASE_PATH } from '../lib/site';

const OTHER_PATH = '/fr/autre-outil';
const DEPARTEMENT_CODE = '69';
const DEPARTEMENT_KEY = `${BASE_PATH}/departement/${DEPARTEMENT_CODE}`;
const LIEN_HREF = '/fr/prix-carburants/departement/rhone';
const LIEN_TEXTE = 'Prix des carburants : Rhône (69)';

const exampleFile = {
  version: 1,
  generado: '2026-12-02',
  secciones: [
    { ruta: BASE_PATH, nombre: 'Section propre', descripcion: 'Description propre' },
    { ruta: OTHER_PATH, nombre: 'Autre outil', descripcion: 'Description autre' },
  ],
  enlaces: {
    [DEPARTEMENT_KEY]: [{ seccion: '/fr/prix-carburants', texto: LIEN_TEXTE, href: LIEN_HREF }],
  },
};

const tempDir = mkdtempSync(join(tmpdir(), 'reseau-test-'));
let counter = 0;
let previousEnv: string | undefined;

/** Cada caso usa un fichero distinto: el módulo cachea por ruta. */
function writeReseau(content: string): string {
  counter += 1;
  const filePath = join(tempDir, `reseau-${counter}.json`);
  writeFileSync(filePath, content);
  return filePath;
}

after(() => rmSync(tempDir, { recursive: true, force: true }));

describe('reseau', () => {
  beforeEach(() => {
    previousEnv = process.env[RESEAU_ENV];
  });

  afterEach(() => {
    if (previousEnv === undefined) delete process.env[RESEAU_ENV];
    else process.env[RESEAU_ENV] = previousEnv;
  });

  it('sans variable : aucune liste, aucune erreur', () => {
    delete process.env[RESEAU_ENV];
    assert.deepEqual(getLiensReseau(DEPARTEMENT_KEY), []);
    assert.deepEqual(getSectionsReseau(), []);
  });

  it('fichier absent : aucune liste, aucune erreur', () => {
    process.env[RESEAU_ENV] = join(tempDir, 'inexistant.json');
    assert.deepEqual(getLiensReseau(DEPARTEMENT_KEY), []);
  });

  it('JSON invalide : erreur en français', () => {
    process.env[RESEAU_ENV] = writeReseau('{ pas du json');
    assert.throws(() => getLiensReseau(DEPARTEMENT_KEY), /n'est pas un JSON valide/);
  });

  it('version différente : erreur en français', () => {
    process.env[RESEAU_ENV] = writeReseau(JSON.stringify({ ...exampleFile, version: 2 }));
    assert.throws(() => getSectionsReseau(), /version 2 ; version attendue : 1/);
  });

  it('clé avec et sans barre finale', () => {
    process.env[RESEAU_ENV] = writeReseau(JSON.stringify(exampleFile));
    assert.equal(getLiensReseau(DEPARTEMENT_KEY).length, 1);
    assert.equal(getLiensReseau(`${DEPARTEMENT_KEY}/`).length, 1);
    assert.deepEqual(getLiensReseau(`${BASE_PATH}/departement/00`), []);
  });

  it('departementReseauKey suit le format des clés du fichier', () => {
    assert.equal(departementReseauKey(DEPARTEMENT_CODE), DEPARTEMENT_KEY);
  });

  it('la section propre est exclue', () => {
    process.env[RESEAU_ENV] = writeReseau(JSON.stringify(exampleFile));
    assert.deepEqual(getSectionsReseau().map((section) => section.ruta), [OTHER_PATH]);
  });

  it('le bloc affiche le h2 et des liens <a> normaux', () => {
    process.env[RESEAU_ENV] = writeReseau(JSON.stringify(exampleFile));
    const html = renderToStaticMarkup(React.createElement(ReseauLiens, { cle: DEPARTEMENT_KEY }));
    assert.match(html, /<h2[^>]*>Autres outils pour ce département<\/h2>/);
    assert.ok(html.includes(`<a href="${LIEN_HREF}"`));
    assert.ok(html.includes(`>${LIEN_TEXTE}</a>`));
  });

  it('le bloc ne s\'affiche pas sans liens', () => {
    process.env[RESEAU_ENV] = writeReseau(JSON.stringify(exampleFile));
    assert.equal(renderToStaticMarkup(React.createElement(ReseauLiens, { cle: `${BASE_PATH}/departement/00` })), '');
  });

  it('le pied liste les autres outils, sans la section propre', () => {
    process.env[RESEAU_ENV] = writeReseau(JSON.stringify(exampleFile));
    const html = renderToStaticMarkup(React.createElement(FooterReseau));
    assert.match(html, /Les autres outils Ododex/);
    assert.match(html, new RegExp(`<a href="${OTHER_PATH}"[^>]*>Autre outil</a>`));
    assert.match(html, /Description autre/);
    assert.doesNotMatch(html, /Section propre/);
  });

  it('le pied ne s\'affiche pas sans réseau', () => {
    delete process.env[RESEAU_ENV];
    assert.equal(renderToStaticMarkup(React.createElement(FooterReseau)), '');
  });
});

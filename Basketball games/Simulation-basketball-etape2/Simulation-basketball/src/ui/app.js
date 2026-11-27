// Interface : affichage et saisie seulement. Aucune logique de jeu ici, et la validation
// de référence est faite par le serveur (l'interface affiche ses messages).
// Tout texte provenant du fichier de données est inséré via textContent (pas d'injection HTML).

const ROADMAP = [
  ['Modèles de données joueurs et équipes, validation, fichier local', true],
  ['Gestion des joueurs (création, modification, import/export)', true],
  ["Création et sélection des équipes, génération de l'adversaire", false],
  ['Moteur de match possession par possession', false],
  ['Événements, statistiques et box score', false],
  ['Fautes, lancers francs, rebonds, chronomètre, prolongations', false],
  ['Fatigue et rotations', false],
  ['Intelligence artificielle et tactiques', false],
  ['Interface de match, journal, historique', false],
  ['Calibration statistique', false],
];

const DEFAULT_ATTRIBUTE_VALUE = 50;

const state = { schema: null, players: [], teams: [], editingId: null };

function el(tag, props = {}, text) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  if (text !== undefined) node.textContent = text;
  return node;
}

async function api(path, options) {
  const res = await fetch(path, options);
  return res.json();
}

async function sendJson(path, method, body) {
  return api(path, { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
}

// --- Affichage ---------------------------------------------------------------

function renderStatus(data) {
  const text = document.getElementById('status-text');
  const details = document.getElementById('status-details');
  text.replaceChildren();

  if (!data.ok) {
    text.append(el('span', { className: 'err' }, 'Données non chargées. '), data.fatal ?? 'Erreur inconnue.');
  } else {
    text.append(el('span', { className: 'ok' }, data.created ? 'Fichier créé automatiquement (vide mais valide).' : 'Fichier chargé et validé.'));
  }

  details.replaceChildren();
  const rows = [['Emplacement', data.filePath]];
  if (data.counts) {
    rows.push(['Joueurs valides', String(data.counts.players)], ['Équipes valides', String(data.counts.teams)]);
    rows.push(['Éléments rejetés', `${data.rejected.players} joueur(s), ${data.rejected.teams} équipe(s)`]);
  }
  for (const [k, v] of rows) details.append(el('dt', {}, k), el('dd', {}, v));
  details.hidden = false;

  renderProblems(document.getElementById('issues-list'), data.issues);
  document.getElementById('issues').hidden = data.issues.length === 0;
}

function renderProblems(list, problems) {
  list.replaceChildren();
  for (const p of problems) list.append(el('li', { className: p.severity }, `${p.path} — ${p.message}`));
}

function renderPlayers() {
  const box = document.getElementById('players');
  box.replaceChildren();
  if (state.players.length === 0) {
    box.append(el('p', { className: 'empty' }, 'Aucun joueur. Utilisez le formulaire ci-dessous ou importez un fichier.'));
    return;
  }
  const table = el('table');
  const head = el('tr');
  for (const h of ['Nom', 'Poste', 'Équipe', 'Statut', '']) head.append(el('th', {}, h));
  table.append(head);
  for (const p of state.players) {
    const row = el('tr');
    const nameCell = el('td', {}, p.name);
    if (p.isFictional) nameCell.append(' ', el('span', { className: 'tag-fiction' }, 'fictif'));
    const edit = el('button', { type: 'button', className: 'btn small' }, 'Modifier');
    edit.addEventListener('click', () => startEditing(p.id));
    const actions = el('td');
    actions.append(edit);
    row.append(
      nameCell,
      el('td', {}, p.primaryPosition),
      el('td', {}, p.teamId ?? '—'),
      el('td', {}, p.available && p.status === 'active' ? 'Disponible' : 'Indisponible'),
      actions,
    );
    table.append(row);
  }
  box.append(table);
}

function renderTeams() {
  const box = document.getElementById('teams');
  box.replaceChildren();
  if (state.teams.length === 0) {
    box.append(el('p', { className: 'empty' }, "Aucune équipe. La gestion des équipes sera disponible à l'étape 3."));
    return;
  }
  const table = el('table');
  const head = el('tr');
  for (const h of ['Équipe', 'Effectif', 'Titulaires', 'Remplaçants']) head.append(el('th', {}, h));
  table.append(head);
  for (const t of state.teams) {
    const row = el('tr');
    row.append(el('td', {}, t.name), el('td', {}, String(t.playerIds.length)), el('td', {}, String(t.starters.length)), el('td', {}, String(t.bench.length)));
    table.append(row);
  }
  box.append(table);
}

function renderRoadmap() {
  const ul = document.getElementById('roadmap');
  for (const [label, done] of ROADMAP) {
    const li = el('li');
    li.append(el('span', {}, label), el('span', { className: done ? 'badge done' : 'badge' }, done ? 'Disponible' : 'Non disponible'));
    ul.append(li);
  }
}

// --- Formulaire joueur ---------------------------------------------------------

function labelled(text, control) {
  const label = el('label');
  label.append(el('span', { className: 'lbl' }, text), control);
  return label;
}

function select(name, options) {
  const s = el('select', { name });
  for (const [value, text] of options) s.append(el('option', { value }, text));
  return s;
}

function buildForm() {
  const form = document.getElementById('player-form');
  form.replaceChildren();
  const { schema } = state;

  const grid = el('div', { className: 'grid' });
  grid.append(
    labelled('Identifiant', el('input', { name: 'id', type: 'text', required: true })),
    labelled('Nom', el('input', { name: 'name', type: 'text', required: true })),
    labelled('Équipe', select('teamId', [['', '— aucune —']])),
    labelled('Numéro de maillot', el('input', { name: 'jerseyNumber', type: 'number', min: 0, max: 99, step: 1 })),
    labelled('Poste principal', select('primaryPosition', schema.positions.map((p) => [p, p]))),
    labelled('Taille (cm)', el('input', { name: 'heightCm', type: 'number', min: 150, max: 250, step: 'any' })),
    labelled('Poids (kg)', el('input', { name: 'weightKg', type: 'number', min: 50, max: 200, step: 'any' })),
    labelled('Main dominante', select('dominantHand', [['', '—'], ...schema.dominantHands.map((h) => [h, h])])),
    labelled('Statut', select('status', schema.statuses.map((s) => [s, s]))),
  );
  form.append(grid);

  const secondary = el('fieldset');
  secondary.append(el('legend', {}, 'Postes secondaires'));
  for (const pos of schema.positions) {
    const cb = el('input', { type: 'checkbox', name: 'secondary', value: pos });
    const lab = el('label', { className: 'inline' });
    lab.append(cb, ` ${pos}`);
    secondary.append(lab);
  }
  form.append(secondary);

  const flags = el('div', { className: 'flags' });
  const available = el('input', { type: 'checkbox', name: 'available', checked: true });
  const fictional = el('input', { type: 'checkbox', name: 'isFictional', checked: true });
  const l1 = el('label', { className: 'inline' });
  l1.append(available, ' Disponible pour le match');
  const l2 = el('label', { className: 'inline' });
  l2.append(fictional, ' Joueur fictif (décocher uniquement pour une donnée authentique)');
  flags.append(l1, l2);
  form.append(flags);

  for (const group of Object.values(schema.attributeGroups)) {
    const fs = el('fieldset');
    fs.append(el('legend', {}, `${group.label} (0 à 100)`));
    const g = el('div', { className: 'grid attrs' });
    for (const [key, label] of Object.entries(group.attributes)) {
      g.append(labelled(label, el('input', { name: `attr.${key}`, type: 'number', min: 0, max: 100, step: 'any', value: String(DEFAULT_ATTRIBUTE_VALUE) })));
    }
    fs.append(g);
    form.append(fs);
  }

  const actions = el('div', { className: 'row' });
  actions.append(
    el('button', { type: 'submit', className: 'btn primary', id: 'save-button' }, 'Enregistrer'),
    el('button', { type: 'button', className: 'btn', id: 'cancel-button' }, 'Nouveau joueur / annuler'),
  );
  form.append(actions);
  form.addEventListener('submit', onSubmit);
  document.getElementById('cancel-button').addEventListener('click', () => startEditing(null));
}

function refreshTeamOptions() {
  const sel = document.querySelector('#player-form [name=teamId]');
  const current = sel.value;
  sel.replaceChildren(el('option', { value: '' }, '— aucune —'));
  for (const t of state.teams) sel.append(el('option', { value: t.id }, t.name));
  sel.value = current;
}

function numberOrNull(value) {
  if (value.trim() === '') return null;
  const n = Number(value);
  return Number.isNaN(n) ? value : n; // un texte illisible est envoyé tel quel : le serveur le refusera
}

function readForm() {
  const f = document.getElementById('player-form');
  const v = (name) => f.elements[name].value;
  const attributes = {};
  for (const group of Object.values(state.schema.attributeGroups)) {
    for (const key of Object.keys(group.attributes)) attributes[key] = numberOrNull(v(`attr.${key}`));
  }
  return {
    id: v('id').trim(),
    name: v('name'),
    teamId: v('teamId') || null,
    jerseyNumber: numberOrNull(v('jerseyNumber')),
    primaryPosition: v('primaryPosition'),
    secondaryPositions: [...f.querySelectorAll('[name=secondary]:checked')].map((c) => c.value),
    heightCm: numberOrNull(v('heightCm')),
    weightKg: numberOrNull(v('weightKg')),
    dominantHand: v('dominantHand') || null,
    status: v('status'),
    available: f.elements.available.checked,
    isFictional: f.elements.isFictional.checked,
    attributes,
  };
}

function fillForm(player) {
  const f = document.getElementById('player-form');
  const set = (name, value) => { f.elements[name].value = value ?? ''; };
  set('id', player?.id);
  set('name', player?.name);
  set('teamId', player?.teamId);
  set('jerseyNumber', player?.jerseyNumber);
  set('primaryPosition', player?.primaryPosition ?? state.schema.positions[0]);
  set('heightCm', player?.heightCm);
  set('weightKg', player?.weightKg);
  set('dominantHand', player?.dominantHand);
  set('status', player?.status ?? 'active');
  f.elements.available.checked = player ? player.available : true;
  f.elements.isFictional.checked = player ? player.isFictional : true;
  for (const cb of f.querySelectorAll('[name=secondary]')) cb.checked = player ? player.secondaryPositions.includes(cb.value) : false;
  for (const group of Object.values(state.schema.attributeGroups)) {
    for (const key of Object.keys(group.attributes)) set(`attr.${key}`, player ? player.attributes[key] : DEFAULT_ATTRIBUTE_VALUE);
  }
}

function startEditing(id) {
  state.editingId = id;
  const player = id ? state.players.find((p) => p.id === id) : null;
  fillForm(player);
  document.querySelector('#player-form [name=id]').disabled = Boolean(id);
  document.getElementById('form-title').textContent = id ? `Modifier le joueur « ${player.name} »` : 'Nouveau joueur';
  document.getElementById('form-feedback').replaceChildren();
  if (id) document.getElementById('player-form').scrollIntoView({ behavior: 'smooth' });
}

function showFeedback(containerId, ok, message, problems = []) {
  const box = document.getElementById(containerId);
  box.replaceChildren(el('p', { className: ok ? 'ok' : 'err' }, message));
  if (problems.length > 0) {
    const ul = el('ul', { className: 'problems' });
    renderProblems(ul, problems);
    box.append(ul);
  }
}

async function onSubmit(event) {
  event.preventDefault();
  const player = readForm();
  const editing = state.editingId;
  try {
    const result = editing
      ? await sendJson(`/api/players/${encodeURIComponent(editing)}`, 'PUT', player)
      : await sendJson('/api/players', 'POST', player);
    if (result.ok) {
      await loadAll();
      startEditing(null);
      showFeedback('form-feedback', true, `Joueur « ${result.player.name} » enregistré.`, result.problems);
    } else {
      showFeedback('form-feedback', false, result.message ?? 'Échec.', result.problems ?? []);
    }
  } catch (err) {
    showFeedback('form-feedback', false, `Serveur injoignable (${err.message}).`);
  }
}

// --- Import --------------------------------------------------------------------

async function onImport() {
  const input = document.getElementById('import-file');
  const file = input.files[0];
  if (!file) return showFeedback('import-feedback', false, 'Choisissez d\'abord un fichier JSON.');

  let payload;
  try {
    payload = JSON.parse(await file.text());
  } catch (err) {
    return showFeedback('import-feedback', false, `Ce fichier n'est pas un JSON valide (${err.message}).`);
  }

  const mode = document.getElementById('import-conflict').value;
  try {
    const result = await sendJson(`/api/import?onConflict=${encodeURIComponent(mode)}`, 'POST', payload);
    if (result.ok) {
      await loadAll();
      showFeedback(
        'import-feedback', true,
        `Import terminé : ${result.added} ajouté(s), ${result.replaced} remplacé(s), ${result.skipped} ignoré(s), ${result.rejected} rejeté(s).`,
        result.problems,
      );
    } else {
      showFeedback('import-feedback', false, result.message ?? 'Échec de l\'import.', result.problems ?? []);
    }
  } catch (err) {
    showFeedback('import-feedback', false, `Serveur injoignable (${err.message}).`);
  }
}

// --- Démarrage -------------------------------------------------------------------

async function loadAll() {
  const data = await api('/api/league');
  state.players = data.players;
  state.teams = data.teams;
  renderStatus(data);
  renderPlayers();
  renderTeams();
  if (state.schema) refreshTeamOptions();
}

async function main() {
  renderRoadmap();
  try {
    state.schema = await api('/api/schema');
    buildForm();
    document.getElementById('import-button').addEventListener('click', onImport);
    await loadAll();
    startEditing(null);
  } catch (err) {
    document.getElementById('status-text').replaceChildren(
      el('span', { className: 'err' }, 'Serveur injoignable. '),
      `Lancez l'application avec « npm start » (${err.message}).`,
    );
  }
}

main();

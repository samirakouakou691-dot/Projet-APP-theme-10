/* =====================================================================
   Le Grin · Administration · Finances (trésorerie)
   Onglets :
   - Vue d'ensemble : recettes, dépenses, solde, taux de recouvrement
   - Cotisations : montants, échéances, suivi de l'encaissement
   - Paiements : enregistrement (avec reçu), historique, annulation
   - Impayés : liste, relances (site, WhatsApp)
   - Caisse : recettes et dépenses hors cotisations
   - Bilan : année par mois et par catégorie, export Excel, impression
   ===================================================================== */
window.LG = window.LG || {};
LG.pages = LG.pages || {};
LG.pages.admin = LG.pages.admin || {};

(function () {
  'use strict';
  var u = LG.u, ui = LG.ui, esc = LG.u.esc, ic = function (n, c) { return LG.icone(n, c); };
  var C = LG.constantes;
  var cache = { cotisations: [], paiements: [], impayes: [], operations: [], bilan: null, filtreCot: '', recherche: '' };
  var ONGLETS = [
    { id: 'apercu', libelle: 'Vue d’ensemble' }, { id: 'cotisations', libelle: 'Cotisations' }, { id: 'paiements', libelle: 'Paiements' },
    { id: 'impayes', libelle: 'Impayés' }, { id: 'caisse', libelle: 'Recettes et dépenses' }, { id: 'bilan', libelle: 'Bilan' }
  ];
  function trouver(liste, id) { return liste.filter(function (x) { return String(x.id) === String(id); })[0]; }

  /* =================================================================
     FENÊTRES
     ================================================================= */
  // Enregistrer un paiement : on ne propose que les sommes réellement dues (liste des impayés)
  async function ouvrirPaiement(ctx, preselection) {
    var impayes = await LG.api.impayes();
    if (!impayes.length) { ui.toast('Aucune somme due : tous les membres sont à jour.', 'info'); return; }
    var membres = {};
    impayes.forEach(function (i) { membres[i.membre_id] = i.membre_nom; });
    var ids = Object.keys(membres).sort(function (a, b) { return membres[a].localeCompare(membres[b]); });
    var choixMembre = preselection && membres[preselection.membre_id] ? String(preselection.membre_id) : ids[0];
    function optionsCotisations(membreId, selection) {
      return impayes.filter(function (i) { return String(i.membre_id) === String(membreId); }).map(function (i) {
        return '<option value="' + i.cotisation_id + '" data-reste="' + i.reste + '"' + (String(i.cotisation_id) === String(selection) ? ' selected' : '') + '>' + esc(i.libelle + ' · reste ' + u.formatMontant(i.reste)) + '</option>';
      }).join('');
    }
    ui.modal({
      titre: 'Enregistrer un paiement', taille: 'l',
      contenu: '<form class="form" novalidate><div class="form-grid">' +
        '<div class="field"><label for="p-membre">Membre <span class="req">*</span></label><select class="select" id="p-membre" name="membre_id">' + ids.map(function (id) { return '<option value="' + id + '"' + (id === choixMembre ? ' selected' : '') + '>' + esc(membres[id]) + '</option>'; }).join('') + '</select><span class="field-error"></span></div>' +
        '<div class="field"><label for="p-cot">Cotisation <span class="req">*</span></label><select class="select" id="p-cot" name="cotisation_id">' + optionsCotisations(choixMembre, preselection && preselection.cotisation_id) + '</select><span class="field-error"></span></div>' +
        ui.champ({ nom: 'montant', type: 'number', label: 'Montant reçu (' + ((LG.parametres || {}).devise || 'FCFA') + ')', requis: true, attrs: 'min="1" step="50" inputmode="numeric"', aide: 'Paiement partiel accepté.' }) +
        ui.champ({ type: 'select', nom: 'mode', label: 'Mode de paiement', options: C.MODES_PAIEMENT, requis: true }) +
        ui.champ({ nom: 'date', type: 'date', label: 'Date du paiement', valeur: u.aujourdhui(), requis: true, attrs: 'max="' + u.aujourdhui() + '"' }) +
        ui.champ({ nom: 'reference', label: 'Référence (transaction, chèque…)', placeholder: 'Facultatif' }) +
      '</div></form>' + ui.alerte('Un reçu numéroté est créé automatiquement et le membre est notifié.', 'info', '', 'recu'),
      pied: '<button type="button" class="btn btn-outline" data-modal-close>Annuler</button><button class="btn btn-accent" data-submit>' + ic('valider') + 'Enregistrer et voir le reçu</button>',
      surOuverture: function (m) {
        var selMembre = m.element.querySelector('[name="membre_id"]'), selCot = m.element.querySelector('[name="cotisation_id"]'), montant = m.element.querySelector('[name="montant"]');
        function majMontant() { var o = selCot.selectedOptions[0]; if (o) { montant.value = o.dataset.reste; montant.max = o.dataset.reste; } }
        selMembre.addEventListener('change', function () { selCot.innerHTML = optionsCotisations(selMembre.value); majMontant(); });
        selCot.addEventListener('change', majMontant);
        majMontant();
      },
      surValidation: async function (d, form) {
        var reste = Number(form.querySelector('[name="cotisation_id"]').selectedOptions[0].dataset.reste);
        var erreurs = {};
        if (!(d.montant > 0)) erreurs.montant = 'Montant invalide.';
        else if (d.montant > reste) erreurs.montant = 'Maximum : ' + u.formatMontant(reste) + '.';
        if (!d.date) erreurs.date = 'La date est obligatoire.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return false; }
        var p = await LG.api.paiements.enregistrer({ membre_id: Number(d.membre_id), cotisation_id: Number(d.cotisation_id), montant: d.montant, mode: d.mode, date: d.date, reference: d.reference });
        ui.toast('Paiement enregistré : ' + p.numero_recu + '.');
        setTimeout(function () { LG.commun.ouvrirRecu(p); }, 150);
        ctx.naviguer('finances', { onglet: 'paiements' });
      }
    });
  }

  function ouvrirCotisation(ctx, c, activites) {
    c = c || {};
    ui.modal({
      titre: c.id ? 'Modifier la cotisation' : 'Nouvelle cotisation',
      contenu: '<form class="form" novalidate><div class="form-grid">' +
        ui.champ({ nom: 'libelle', label: 'Libellé', valeur: c.libelle, requis: true, placeholder: 'Ex. Cotisation annuelle 2026-2027', plein: true }) +
        ui.champ({ nom: 'montant', type: 'number', label: 'Montant par membre', valeur: c.montant, requis: true, attrs: 'min="1" step="50" inputmode="numeric"' }) +
        ui.champ({ nom: 'echeance', type: 'date', label: 'Date limite', valeur: c.echeance, requis: true }) +
        ui.champ({ nom: 'periode', label: 'Période ou événement', valeur: c.periode, placeholder: 'Ex. Année 2026-2027' }) +
        (c.id ? '' : ui.champ({ type: 'select', nom: 'activite_id', label: 'Qui doit payer ?', options: activites.map(function (a) { return { valeur: a.id, libelle: 'Inscrits à : ' + a.titre }; }), videTexte: 'Tous les membres actifs' })) +
      '</div></form>' + (c.id ? '' : ui.alerte('Liée à une activité, la cotisation ne concerne que les inscrits (corrige le problème de la maquette).', 'info')),
      pied: '<button type="button" class="btn btn-outline" data-modal-close>Annuler</button><button class="btn btn-primary" data-submit>' + (c.id ? 'Enregistrer' : 'Créer') + '</button>',
      surValidation: async function (d, form) {
        var erreurs = {};
        if (!d.libelle) erreurs.libelle = 'Le libellé est obligatoire.';
        if (!(d.montant > 0)) erreurs.montant = 'Le montant doit être supérieur à 0.';
        if (!d.echeance) erreurs.echeance = 'La date limite est obligatoire.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return false; }
        if (c.id) await LG.api.cotisations.modifier(c.id, d); else await LG.api.cotisations.creer(d);
        ui.toast(c.id ? 'Cotisation modifiée.' : 'Cotisation créée : les membres concernés sont notifiés.');
        ctx.rafraichir();
      }
    });
  }

  function ouvrirOperation(ctx, o) {
    o = o || { type: 'depense', date: u.aujourdhui() };
    function cats(type) { return type === 'recette' ? C.CATEGORIES_RECETTE : C.CATEGORIES_DEPENSE; }
    ui.modal({
      titre: o.id ? 'Modifier l’opération' : 'Nouvelle recette ou dépense',
      contenu: '<form class="form" novalidate><div class="field"><span class="field-label">Type</span><div class="choice-grid">' +
          '<label class="choice"><input type="radio" name="type" value="depense"' + (o.type === 'depense' ? ' checked' : '') + '><span>' + ic('sortie') + 'Dépense</span></label>' +
          '<label class="choice"><input type="radio" name="type" value="recette"' + (o.type === 'recette' ? ' checked' : '') + '><span>' + ic('piece') + 'Recette</span></label></div></div>' +
        '<div class="form-grid">' +
          ui.champ({ nom: 'libelle', label: 'Libellé', valeur: o.libelle, requis: true, plein: true, placeholder: 'Ex. Achat de ballons' }) +
          ui.champ({ nom: 'montant', type: 'number', label: 'Montant', valeur: o.montant, requis: true, attrs: 'min="1" step="50" inputmode="numeric"' }) +
          ui.champ({ nom: 'date', type: 'date', label: 'Date', valeur: o.date, requis: true, attrs: 'max="' + u.aujourdhui() + '"' }) +
          ui.champ({ type: 'select', nom: 'categorie', label: 'Catégorie', valeur: o.categorie, options: cats(o.type) }) +
          ui.champ({ nom: 'reference', label: 'Pièce justificative (n° facture, reçu)', valeur: o.reference, placeholder: 'Facultatif' }) +
        '</div></form>',
      pied: '<button type="button" class="btn btn-outline" data-modal-close>Annuler</button><button class="btn btn-primary" data-submit>Enregistrer</button>',
      surOuverture: function (m) {
        u.$$('[name="type"]', m.element).forEach(function (r) {
          r.addEventListener('change', function () { m.element.querySelector('[name="categorie"]').innerHTML = ui.options(cats(r.value)); });
        });
      },
      surValidation: async function (d, form) {
        var erreurs = {};
        if (!d.libelle) erreurs.libelle = 'Le libellé est obligatoire.';
        if (!(d.montant > 0)) erreurs.montant = 'Le montant doit être supérieur à 0.';
        if (!d.date) erreurs.date = 'La date est obligatoire.';
        if (Object.keys(erreurs).length) { u.afficherErreurs(form, erreurs); return false; }
        if (o.id) await LG.api.operations.modifier(o.id, d); else await LG.api.operations.creer(d);
        ui.toast((d.type === 'recette' ? 'Recette' : 'Dépense') + ' enregistrée.');
        ctx.rafraichir();
      }
    });
  }

  /* =================================================================
     ONGLETS
     ================================================================= */
  async function apercu() {
    var r = await Promise.all([LG.api.admin.tableauDeBord(), LG.api.cotisations.liste()]);
    var d = r[0], cots = r[1];
    return '<div class="stats">' +
        ui.stat({ libelle: 'Recettes totales', valeur: u.formatMontant(d.finances.recettes), icone: 'piece', ton: 'success', texte: true }) +
        ui.stat({ libelle: 'Dépenses totales', valeur: u.formatMontant(d.finances.depenses), icone: 'sortie', ton: 'danger', texte: true }) +
        ui.stat({ libelle: 'Solde de la caisse', valeur: u.formatMontant(d.finances.solde), icone: 'portefeuille', ton: d.finances.solde >= 0 ? 'primary' : 'danger', texte: true }) +
        ui.stat({ libelle: 'Taux de recouvrement', valeur: d.finances.taux + ' %', icone: 'cible', ton: 'accent', sous: u.formatMontant(d.impayes.montant) + ' restent dus' }) +
      '</div><div class="row"><button type="button" class="btn btn-accent" data-action="nouveau-paiement">' + ic('plus') + 'Enregistrer un paiement</button>' +
      '<button type="button" class="btn btn-outline" data-action="nouvelle-operation">' + ic('plus') + 'Ajouter une dépense ou une recette</button></div>' +
      '<div class="grid-2">' + ui.carte('Recettes et dépenses', ui.graphBarres({
          titre: 'Recettes et dépenses des 6 derniers mois', categories: d.par_mois.map(function (m) { return u.libelleMois(m.mois).split(' ')[0]; }),
          series: [{ nom: 'Recettes', valeurs: d.par_mois.map(function (m) { return m.recettes; }) }, { nom: 'Dépenses', valeurs: d.par_mois.map(function (m) { return m.depenses; }) }]
        }), { icone: 'graphique', sous: '6 derniers mois' }) +
        ui.carte('Encaissement par cotisation', cots.length ? ui.barList(cots.map(function (c) {
          return { libelle: c.libelle, valeur: c.encaisse, total: c.attendu, ton: c.taux >= 100 ? 'success' : 'accent', texte: c.taux + ' %' };
        })) : ui.vide('Aucune cotisation.', 'portefeuille'), { icone: 'cible', sous: 'Montant encaissé sur montant attendu' }) +
      '</div>';
  }

  async function cotisations() {
    cache.cotisations = await LG.api.cotisations.liste();
    return '<div class="row-between"><p class="text-muted text-small">Chaque cotisation concerne soit tous les membres actifs, soit les inscrits d’une activité.</p>' +
      '<button type="button" class="btn btn-primary" data-action="nouvelle-cotisation">' + ic('plus') + 'Nouvelle cotisation</button></div>' +
      (cache.cotisations.length ? '<div class="grid-2">' + cache.cotisations.map(function (c) {
        return '<article class="card stack-s"><div class="row-between"><h3>' + esc(c.libelle) + '</h3>' + (u.estPassee(c.echeance) ? ui.badge('Échue', 'neutral') : ui.badge('En cours', 'info')) + '</div>' +
          '<p class="text-small text-muted">' + (c.activite_titre ? 'Inscrits à « ' + esc(c.activite_titre) + ' »' : 'Tous les membres actifs') + ' · ' + u.pluriel(c.nb_concernes, 'membre concerné', 'membres concernés') + '</p>' +
          '<div class="row-between"><span class="big-number">' + esc(u.formatMontant(c.montant)) + '</span><span class="text-small">Date limite : <b>' + esc(u.formatDate(c.echeance)) + '</b></span></div>' +
          ui.progression(c.taux, c.taux >= 100 ? 'success' : 'accent', 'Encaissement') +
          '<div class="row-between text-small"><span>' + c.nb_payes + '/' + c.nb_concernes + ' à jour</span><span><b>' + esc(u.formatMontant(c.encaisse)) + '</b> sur ' + esc(u.formatMontant(c.attendu)) + '</span></div>' +
          '<div class="row"><a class="btn btn-outline btn-sm" href="#/finances?onglet=paiements&cotisation=' + c.id + '">' + ic('liste', 'ico-sm') + 'Paiements</a>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-action="modifier-cotisation" data-id="' + c.id + '">' + ic('modifier', 'ico-sm') + 'Modifier</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-action="supprimer-cotisation" data-id="' + c.id + '">' + ic('supprimer', 'ico-sm') + 'Supprimer</button></div></article>';
      }).join('') + '</div>' : ui.carte('', ui.vide('Aucune cotisation définie.', 'portefeuille')));
  }

  function tablePaiements(liste) {
    return ui.tableau([
      { titre: 'Date', rendu: function (p) { return esc(u.formatDate(p.date)); } },
      { titre: 'Membre', principal: true, rendu: function (p) { return '<b>' + esc(p.membre_nom) + '</b><div class="text-xs text-muted">' + esc(p.numero_recu) + '</div>'; } },
      { titre: 'Objet', rendu: function (p) { return esc(p.cotisation_libelle); } },
      { titre: 'Mode', rendu: function (p) { return esc(p.mode); } },
      { titre: 'Montant', classe: 'num', rendu: function (p) { return '<b>' + esc(u.formatMontant(p.montant)) + '</b>'; } },
      { titre: 'Actions', actions: true, rendu: function (p) {
        return '<button type="button" class="btn btn-outline btn-sm" data-action="recu" data-id="' + p.id + '">' + ic('recu', 'ico-sm') + 'Reçu</button>' +
          '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="annuler-paiement" data-id="' + p.id + '" aria-label="Annuler le paiement ' + esc(p.numero_recu) + '">' + ic('supprimer', 'ico-sm') + '</button>';
      } }
    ], liste, 'Aucun paiement.');
  }
  function paiementsFiltres() {
    var q = cache.recherche.toLowerCase();
    return cache.paiements.filter(function (p) { return !q || (p.membre_nom + ' ' + p.numero_recu + ' ' + p.reference).toLowerCase().indexOf(q) !== -1; });
  }
  async function paiements(ctx) {
    cache.filtreCot = ctx.params.cotisation || '';
    var r = await Promise.all([LG.api.paiements.liste({ cotisation_id: cache.filtreCot }), LG.api.cotisations.liste()]);
    cache.paiements = r[0]; cache.cotisations = r[1];
    var liste = paiementsFiltres();
    var total = liste.reduce(function (t, p) { return t + p.montant; }, 0);
    return '<div class="card stack"><div class="toolbar"><div class="search-wrap">' + ic('recherche') + '<input class="input input-search" type="search" value="' + esc(cache.recherche) + '" placeholder="Membre, n° de reçu, référence…" aria-label="Rechercher un paiement" data-input="recherche"></div>' +
        '<select class="select" data-change="filtre-cotisation" aria-label="Filtrer par cotisation">' + ui.options(cache.cotisations.map(function (c) { return { valeur: c.id, libelle: c.libelle }; }), cache.filtreCot, 'Toutes les cotisations') + '</select></div>' +
      '<div class="row-between"><span class="text-small text-muted" id="total-paiements">' + u.pluriel(liste.length, 'paiement') + ' · ' + esc(u.formatMontant(total)) + '</span><div class="row">' +
        '<button type="button" class="btn btn-outline btn-sm" data-action="exporter-paiements">' + ic('telecharger', 'ico-sm') + 'Excel (CSV)</button>' +
        '<button type="button" class="btn btn-accent btn-sm" data-action="nouveau-paiement">' + ic('plus', 'ico-sm') + 'Enregistrer un paiement</button></div></div>' +
      '<div id="liste-paiements">' + tablePaiements(liste) + '</div></div>';
  }

  async function impayes() {
    cache.impayes = await LG.api.impayes();
    var retards = cache.impayes.filter(function (i) { return i.en_retard; });
    var total = cache.impayes.reduce(function (t, i) { return t + i.reste; }, 0);
    var devise = (LG.parametres || {}).devise || 'FCFA';
    return '<div class="stats">' +
        ui.stat({ libelle: 'Sommes dues', valeur: u.formatMontant(total), icone: 'piece', ton: 'accent', texte: true }) +
        ui.stat({ libelle: 'En retard', valeur: retards.length, icone: 'alerte', ton: retards.length ? 'danger' : 'success' }) +
        ui.stat({ libelle: 'À venir', valeur: cache.impayes.length - retards.length, icone: 'horloge', ton: 'primary' }) +
      '</div>' +
      ui.carte('Impayés et relances', cache.impayes.length ? '<div class="row mb-2"><button type="button" class="btn btn-primary btn-sm" data-action="relancer-selection">' + ic('cloche', 'ico-sm') + 'Relancer la sélection</button>' +
        (retards.length ? '<button type="button" class="btn btn-danger btn-sm" data-action="relancer-retards">' + ic('alerte', 'ico-sm') + 'Relancer tous les retards (' + retards.length + ')</button>' : '') + '</div>' +
        ui.tableau([
          { titre: '', rendu: function (i) { return '<input type="checkbox" class="check-impaye" value="' + i.membre_id + '-' + i.cotisation_id + '" aria-label="Sélectionner ' + esc(i.membre_nom) + '">'; } },
          { titre: 'Membre', principal: true, rendu: function (i) { return '<b>' + esc(i.membre_nom) + '</b><div class="text-xs text-muted">' + esc(i.telephone) + '</div>'; } },
          { titre: 'Cotisation', rendu: function (i) { return esc(i.libelle); } },
          { titre: 'Reste', classe: 'num', rendu: function (i) { return '<b>' + esc(u.formatMontant(i.reste)) + '</b>'; } },
          { titre: 'Date limite', rendu: function (i) { return esc(u.formatDate(i.echeance)) + ' ' + (i.en_retard ? ui.badge('En retard', 'danger') : ui.badge(LG.commun.texteEcheance(i.echeance), 'warning')); } },
          { titre: 'Actions', actions: true, rendu: function (i) {
            var msg = 'Bonjour ' + i.membre_nom.split(' ')[0] + ', petit rappel : il reste ' + u.formatMontant(i.reste, devise) + ' à régler pour « ' + i.libelle + ' » (date limite : ' + u.formatDate(i.echeance) + '). Vous pouvez payer par Mobile Money depuis votre espace membre. Merci !';
            return '<button type="button" class="btn btn-outline btn-sm" data-action="relancer" data-m="' + i.membre_id + '" data-c="' + i.cotisation_id + '">' + ic('cloche', 'ico-sm') + 'Relancer</button>' +
              '<a class="btn btn-success btn-icon btn-sm" href="' + esc(ui.lienWhatsApp(msg, '225' + String(i.telephone).replace(/\D/g, ''))) + '" target="_blank" rel="noopener" aria-label="Relancer ' + esc(i.membre_nom) + ' sur WhatsApp">' + ic('message', 'ico-sm') + '</a>' +
              '<button type="button" class="btn btn-ghost btn-sm" data-action="encaisser" data-m="' + i.membre_id + '" data-c="' + i.cotisation_id + '">' + ic('piece', 'ico-sm') + 'Encaisser</button>';
          } }
        ], cache.impayes) : ui.vide('Aucun impayé : tous les membres sont à jour 🎉', 'valideRond'), { icone: 'alerte', sous: 'La relance envoie une notification au membre. Le bouton vert prépare un message WhatsApp.' });
  }

  async function caisse() {
    cache.operations = await LG.api.operations.liste();
    var rec = cache.operations.filter(function (o) { return o.type === 'recette'; }).reduce(function (t, o) { return t + o.montant; }, 0);
    var dep = cache.operations.filter(function (o) { return o.type === 'depense'; }).reduce(function (t, o) { return t + o.montant; }, 0);
    return '<div class="stats">' +
        ui.stat({ libelle: 'Autres recettes', valeur: u.formatMontant(rec), icone: 'piece', ton: 'success', texte: true, sous: 'Dons, subventions, ventes' }) +
        ui.stat({ libelle: 'Dépenses', valeur: u.formatMontant(dep), icone: 'sortie', ton: 'danger', texte: true }) +
      '</div>' + ui.carte('Recettes et dépenses (hors cotisations)', ui.tableau([
        { titre: 'Date', rendu: function (o) { return esc(u.formatDate(o.date)); } },
        { titre: 'Libellé', principal: true, rendu: function (o) { return '<b>' + esc(o.libelle) + '</b>' + (o.reference ? '<div class="text-xs text-muted">' + esc(o.reference) + '</div>' : ''); } },
        { titre: 'Catégorie', rendu: function (o) { return esc(o.categorie); } },
        { titre: 'Montant', classe: 'num', rendu: function (o) { return o.type === 'recette' ? '<b class="text-success">+ ' + esc(u.formatMontant(o.montant)) + '</b>' : '<b class="text-danger">− ' + esc(u.formatMontant(o.montant)) + '</b>'; } },
        { titre: 'Actions', actions: true, rendu: function (o) {
          return '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="modifier-operation" data-id="' + o.id + '" aria-label="Modifier">' + ic('modifier', 'ico-sm') + '</button>' +
            '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="supprimer-operation" data-id="' + o.id + '" aria-label="Supprimer">' + ic('supprimer', 'ico-sm') + '</button>';
        } }
      ], cache.operations, 'Aucune opération.'), { icone: 'liste', actions: '<button type="button" class="btn btn-primary btn-sm" data-action="nouvelle-operation">' + ic('plus', 'ico-sm') + 'Ajouter</button>' });
  }

  async function bilan(ctx) {
    var b = cache.bilan = await LG.api.bilan(ctx.params.annee || new Date().getFullYear());
    var actifs = b.mois.filter(function (m) { return m.recettes || m.depenses; });
    var cat = function (liste, total, ton) { return liste.length ? ui.barList(liste.map(function (c) { return { libelle: c.categorie, valeur: c.montant, total: total, ton: ton, texte: u.formatMontant(c.montant) }; })) : ui.vide('Aucune donnée.', 'liste'); };
    return '<div class="toolbar"><label class="field-label" for="annee-bilan">Année</label><select class="select" id="annee-bilan" data-change="annee">' + ui.options(b.annees_disponibles, b.annee) + '</select>' +
        '<div class="row ml-auto"><button type="button" class="btn btn-outline btn-sm" data-action="exporter-bilan">' + ic('telecharger', 'ico-sm') + 'Excel (CSV)</button>' +
        '<button type="button" class="btn btn-outline btn-sm" data-action="imprimer-bilan">' + ic('imprimer', 'ico-sm') + 'Imprimer / PDF</button></div></div>' +
      '<div id="zone-bilan" class="stack"><h2 class="sr-only">Bilan financier ' + esc(b.annee) + '</h2><div class="stats">' +
        ui.stat({ libelle: 'Recettes ' + b.annee, valeur: u.formatMontant(b.total.recettes), icone: 'piece', ton: 'success', texte: true }) +
        ui.stat({ libelle: 'Dépenses ' + b.annee, valeur: u.formatMontant(b.total.depenses), icone: 'sortie', ton: 'danger', texte: true }) +
        ui.stat({ libelle: 'Résultat ' + b.annee, valeur: u.formatMontant(b.total.solde), icone: 'portefeuille', ton: b.total.solde >= 0 ? 'primary' : 'danger', texte: true }) +
      '</div>' +
      ui.carte('Recettes et dépenses par mois', actifs.length ? ui.graphBarres({
        titre: 'Bilan ' + b.annee, categories: b.mois.map(function (m) { return u.libelleMois(m.mois).split(' ')[0]; }),
        series: [{ nom: 'Recettes', valeurs: b.mois.map(function (m) { return m.recettes; }) }, { nom: 'Dépenses', valeurs: b.mois.map(function (m) { return m.depenses; }) }]
      }) : ui.vide('Aucune opération cette année.', 'graphique'), { icone: 'graphique' }) +
      '<div class="grid-2">' + ui.carte('Recettes par catégorie', cat(b.recettes_par_categorie, b.total.recettes, 'success'), { icone: 'piece' }) + ui.carte('Dépenses par catégorie', cat(b.depenses_par_categorie, b.total.depenses, 'danger'), { icone: 'sortie' }) + '</div>' +
      ui.carte('Détail mensuel', ui.tableau([
        { titre: 'Mois', principal: true, rendu: function (m) { return '<b>' + esc(u.libelleMois(m.mois)) + '</b>'; } },
        { titre: 'Recettes', classe: 'num', rendu: function (m) { return esc(u.formatMontant(m.recettes)); } },
        { titre: 'Dépenses', classe: 'num', rendu: function (m) { return esc(u.formatMontant(m.depenses)); } },
        { titre: 'Solde', classe: 'num', rendu: function (m) { return '<b class="' + (m.solde < 0 ? 'text-danger' : '') + '">' + esc(u.formatMontant(m.solde)) + '</b>'; } }
      ], actifs, 'Aucune opération cette année.'), { icone: 'liste' }) + '</div>';
  }

  /* =================================================================
     PAGE
     ================================================================= */
  LG.pages.admin.finances = {
    titre: 'Finances',
    autorise: function () { return LG.session.a('finances'); },
    rendu: async function (ctx) {
      var onglet = ctx.params.onglet || 'apercu';
      var corps = { apercu: apercu, cotisations: cotisations, paiements: paiements, impayes: impayes, caisse: caisse, bilan: bilan }[onglet] || apercu;
      return ui.onglets(ONGLETS, onglet, function (id) { return ctx.lien('finances', { onglet: id }); }) + await corps(ctx);
    },
    apres: function (racine, ctx) {
      if (ctx.params.nouveau) { history.replaceState(null, '', ctx.lien('finances', { onglet: ctx.params.onglet })); ouvrirPaiement(ctx); }
    },
    saisies: {
      recherche: function (champ) {
        cache.recherche = champ.value.trim();
        var liste = paiementsFiltres();
        u.$('#liste-paiements').innerHTML = tablePaiements(liste);
        u.$('#total-paiements').textContent = u.pluriel(liste.length, 'paiement') + ' · ' + u.formatMontant(liste.reduce(function (t, p) { return t + p.montant; }, 0));
      }
    },
    changements: {
      'filtre-cotisation': function (champ, ctx) { ctx.naviguer('finances', { onglet: 'paiements', cotisation: champ.value }); },
      annee: function (champ, ctx) { ctx.naviguer('finances', { onglet: 'bilan', annee: champ.value }); }
    },
    actions: {
      'nouveau-paiement': function (b, ctx) { return ouvrirPaiement(ctx); },
      encaisser: function (b, ctx) { return ouvrirPaiement(ctx, { membre_id: b.dataset.m, cotisation_id: b.dataset.c }); },
      recu: function (b) { var p = trouver(cache.paiements, b.dataset.id); if (p) LG.commun.ouvrirRecu(p); },
      'annuler-paiement': async function (b, ctx) {
        var p = trouver(cache.paiements, b.dataset.id);
        if (!(await ui.confirmer({ titre: 'Annuler ce paiement', message: 'Annuler le reçu ' + p.numero_recu + ' (' + p.membre_nom + ', ' + u.formatMontant(p.montant) + ') ?\nÀ utiliser seulement en cas d’erreur de saisie. L’annulation est inscrite au journal.', bouton: 'Annuler le paiement', danger: true }))) return;
        await LG.api.paiements.supprimer(p.id);
        ui.toast('Paiement annulé.');
        ctx.rafraichir();
      },
      'exporter-paiements': function () {
        u.telechargerTexte('paiements-' + u.aujourdhui() + '.csv', u.versCSV([
          { titre: 'Date', valeur: function (p) { return u.formatDate(p.date); } }, { titre: 'N° reçu', valeur: function (p) { return p.numero_recu; } },
          { titre: 'Membre', valeur: function (p) { return p.membre_nom; } }, { titre: 'Objet', valeur: function (p) { return p.cotisation_libelle; } },
          { titre: 'Mode', valeur: function (p) { return p.mode; } }, { titre: 'Référence', valeur: function (p) { return p.reference; } },
          { titre: 'Montant', valeur: function (p) { return p.montant; } }, { titre: 'Enregistré par', valeur: function (p) { return p.enregistre_par; } }
        ], paiementsFiltres()));
        ui.toast('Fichier exporté : ouvrez-le avec Excel.');
      },
      'nouvelle-cotisation': async function (b, ctx) {
        var acts = await LG.api.activites.liste({ periode: 'a_venir' });
        ouvrirCotisation(ctx, null, acts.filter(function (a) { return a.statut !== 'annulee' && !a.cotisation; }));
      },
      'modifier-cotisation': function (b, ctx) { ouvrirCotisation(ctx, trouver(cache.cotisations, b.dataset.id), []); },
      'supprimer-cotisation': async function (b, ctx) {
        var c = trouver(cache.cotisations, b.dataset.id);
        if (!(await ui.confirmer({ titre: 'Supprimer la cotisation', message: 'Supprimer « ' + c.libelle + ' » ? Impossible si des paiements existent déjà.', bouton: 'Supprimer', danger: true }))) return;
        await LG.api.cotisations.supprimer(c.id);
        ui.toast('Cotisation supprimée.');
        ctx.rafraichir();
      },
      relancer: async function (b, ctx) {
        var r = await LG.api.relances({ elements: [{ membre_id: Number(b.dataset.m), cotisation_id: Number(b.dataset.c) }], canal: 'notification' });
        ui.toast(r.envoyees ? 'Relance envoyée.' : 'Rien à relancer.');
      },
      'relancer-selection': async function (b, ctx) {
        var elements = u.$$('.check-impaye:checked').map(function (c) { var p = c.value.split('-'); return { membre_id: Number(p[0]), cotisation_id: Number(p[1]) }; });
        if (!elements.length) { ui.toast('Cochez au moins un membre.', 'warning'); return; }
        var r = await LG.api.relances({ elements: elements, canal: 'notification' });
        ui.toast(u.pluriel(r.envoyees, 'relance envoyée', 'relances envoyées') + '.');
        ctx.rafraichir();
      },
      'relancer-retards': async function (b, ctx) {
        var elements = cache.impayes.filter(function (i) { return i.en_retard; }).map(function (i) { return { membre_id: i.membre_id, cotisation_id: i.cotisation_id }; });
        if (!(await ui.confirmer({ titre: 'Relancer les retards', message: 'Envoyer une relance à ' + u.pluriel(elements.length, 'membre') + ' en retard ?', bouton: 'Relancer' }))) return;
        var r = await LG.api.relances({ elements: elements, canal: 'notification' });
        ui.toast(u.pluriel(r.envoyees, 'relance envoyée', 'relances envoyées') + '.');
      },
      'nouvelle-operation': function (b, ctx) { ouvrirOperation(ctx); },
      'modifier-operation': function (b, ctx) { ouvrirOperation(ctx, trouver(cache.operations, b.dataset.id)); },
      'supprimer-operation': async function (b, ctx) {
        var o = trouver(cache.operations, b.dataset.id);
        if (!(await ui.confirmer({ titre: 'Supprimer l’opération', message: 'Supprimer « ' + o.libelle + ' » (' + u.formatMontant(o.montant) + ') ?', bouton: 'Supprimer', danger: true }))) return;
        await LG.api.operations.supprimer(o.id);
        ui.toast('Opération supprimée.');
        ctx.rafraichir();
      },
      'exporter-bilan': function () {
        var b = cache.bilan;
        // Une ligne par mois, puis la ligne de total de l'année
        var lignes = b.mois.map(function (m) { return { mois: u.libelleMois(m.mois), recettes: m.recettes, depenses: m.depenses, solde: m.solde }; });
        lignes.push({ mois: 'TOTAL ' + b.annee, recettes: b.total.recettes, depenses: b.total.depenses, solde: b.total.solde });
        u.telechargerTexte('bilan-' + b.annee + '.csv', u.versCSV([
          { titre: 'Mois', valeur: function (m) { return m.mois; } }, { titre: 'Recettes', valeur: function (m) { return m.recettes; } },
          { titre: 'Dépenses', valeur: function (m) { return m.depenses; } }, { titre: 'Solde', valeur: function (m) { return m.solde; } }
        ], lignes));
        ui.toast('Bilan exporté : ouvrez-le avec Excel.');
      },
      'imprimer-bilan': function () { ui.imprimer(u.$('#zone-bilan')); }
    }
  };
})();

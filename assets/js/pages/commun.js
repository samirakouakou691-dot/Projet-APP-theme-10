/* =====================================================================
   Le Grin · pages/commun.js
   Rôle : morceaux d'interface utilisés à la fois par l'espace membre et
   par l'administration : reçu de paiement, carte de membre, lecture
   d'un compte rendu, téléchargement d'un document, échéances.
   ===================================================================== */
window.LG = window.LG || {};

LG.commun = (function () {
  'use strict';
  var u = LG.u, ui = LG.ui, esc = LG.u.esc, ic = function (n, c) { return LG.icone(n, c); };

  // Adresse de la page publique qui vérifie une carte (cible du QR code)
  function urlVerification(numero) {
    var base = location.href.split('#')[0].replace(/[^/]*$/, '');
    return base + 'index.html#/verifier?numero=' + encodeURIComponent(numero || '');
  }

  // Reçu de paiement (imprimable)
  function recu(p) {
    var nomAsso = (LG.parametres && LG.parametres.nom) || 'Le Grin';
    return '<div class="receipt" data-zone="recu">' +
      '<div class="receipt-head"><div><small>Reçu de paiement · ' + esc(nomAsso) + '</small><b>' + esc(p.numero_recu) + '</b></div>' + ui.badge('Payé', 'success', 'valider') + '</div>' +
      '<div class="receipt-body">' +
        '<div class="receipt-row"><span>Membre</span><b>' + esc(p.membre_nom) + '</b></div>' +
        '<div class="receipt-row"><span>Objet</span><b class="text-right">' + esc(p.cotisation_libelle) + '</b></div>' +
        '<div class="receipt-row"><span>Date</span><b>' + esc(u.formatDate(p.date, 'long')) + '</b></div>' +
        '<div class="receipt-row"><span>Mode de paiement</span><b>' + esc(p.mode) + '</b></div>' +
        (p.reference ? '<div class="receipt-row"><span>Référence</span><b>' + esc(p.reference) + '</b></div>' : '') +
        '<div class="receipt-row receipt-total"><span>Montant</span><b>' + esc(u.formatMontant(p.montant)) + '</b></div>' +
      '</div>' +
      '<div class="receipt-foot">Enregistré par : ' + esc(p.enregistre_par || 'Trésorerie') + '. Ce reçu fait foi de paiement auprès de l’association.</div>' +
    '</div>';
  }

  function ouvrirRecu(p) {
    ui.modal({
      titre: 'Reçu ' + p.numero_recu,
      contenu: recu(p),
      pied: '<button type="button" class="btn btn-outline" data-modal-close>Fermer</button>' +
            '<button type="button" class="btn btn-primary" data-modal-action="imprimer">' + ic('imprimer') + 'Imprimer / PDF</button>',
      actions: { imprimer: function (b, m) { ui.imprimer(m.element.querySelector('[data-zone="recu"]')); } }
    });
  }

  // Carte de membre avec QR code de vérification
  function carteMembre(x) {
    var p = LG.parametres || {};
    return '<div class="member-card" data-zone="carte">' +
      '<div class="member-card-top"><span>Carte de membre</span><span>' + esc(p.nom || 'Le Grin') + '</span></div>' +
      '<div class="member-card-body">' + ui.qr(urlVerification(x.numero)) +
        '<div class="list-main"><div class="member-card-name">' + esc(u.nomComplet(x)) + '</div><div class="member-card-num">N° ' + esc(x.numero || 'en attente') + '</div>' +
        '<div class="mt-1">' + ui.badgeStatut(x.statut) + '</div></div></div>' +
      '<div class="member-card-foot"><div>Membre depuis<b>' + esc(u.formatDate(x.date_adhesion)) + '</b></div><div>Poste<b>' + esc(x.poste || 'Membre') + '</b></div><div>Année<b>' + esc(p.annee || '') + '</b></div></div>' +
    '</div>';
  }

  // Texte de l'échéance : « dans 3 jours », « aujourd'hui », « en retard de 5 jours »
  function texteEcheance(iso) {
    var j = u.joursAvant(iso);
    if (j === 0) return 'aujourd’hui';
    if (j === 1) return 'demain';
    if (j > 0) return 'dans ' + j + ' jours';
    return 'dépassée de ' + u.pluriel(-j, 'jour');
  }

  // Lecture d'un texte long (compte rendu, annonce) dans une fenêtre imprimable
  function ouvrirLecture(titre, sousTitre, contenu) {
    ui.modal({
      titre: titre, taille: 'l',
      contenu: '<article data-zone="lecture" class="stack-s"><h2 class="sr-only">' + esc(titre) + '</h2><p class="text-muted text-small">' + esc(sousTitre || '') + '</p><div class="pre-line">' + esc(contenu) + '</div></article>',
      pied: '<button type="button" class="btn btn-outline" data-modal-close>Fermer</button><button type="button" class="btn btn-primary" data-modal-action="imprimer">' + ic('imprimer') + 'Imprimer / PDF</button>',
      actions: { imprimer: function (b, m) { ui.imprimer(m.element.querySelector('[data-zone="lecture"]')); } }
    });
  }

  // Téléchargement d'un document archivé
  function telechargerDocument(doc) {
    if (doc.url) {
      var a = document.createElement('a');
      a.href = doc.url; a.download = doc.nom + (doc.type ? '.' + doc.type.toLowerCase() : '');
      if (!/^data:/.test(doc.url)) { a.target = '_blank'; a.rel = 'noopener'; }
      document.body.appendChild(a); a.click(); a.remove();
    } else {
      ui.toast(doc.note_demo || 'Document de démonstration : le fichier sera disponible avec le vrai serveur.', 'info');
    }
  }

  // Liste de documents
  function listeDocuments(docs, avecSuppression) {
    if (!docs.length) return ui.vide('Aucun document archivé.', 'fichier');
    return '<div class="list">' + docs.map(function (d) {
      return '<div class="list-item"><span class="stat-icon tone-primary">' + ic('fichier') + '</span><div class="list-main"><div class="list-title">' + esc(d.nom) + '</div>' +
        '<div class="list-sub">' + esc(d.categorie) + ' · ' + esc(d.type || 'Fichier') + (d.taille ? ' · ' + esc(u.tailleFichier(d.taille)) : '') + ' · ' + esc(u.formatDate(d.date)) + '</div></div>' +
        '<div class="list-actions"><button type="button" class="btn btn-outline btn-sm" data-action="telecharger-doc" data-id="' + d.id + '">' + ic('telecharger', 'ico-sm') + 'Télécharger</button>' +
        (avecSuppression ? '<button type="button" class="btn btn-ghost btn-icon btn-sm" data-action="supprimer-doc" data-id="' + d.id + '" aria-label="Supprimer ' + esc(d.nom) + '">' + ic('supprimer', 'ico-sm') + '</button>' : '') + '</div></div>';
    }).join('') + '</div>';
  }

  // Montre UNE fois les identifiants d'un compte (mot de passe provisoire à transmettre)
  function montrerIdentifiants(email, motDePasse) {
    setTimeout(function () {                      // laisse la fenêtre précédente se fermer
      ui.modal({ titre: 'Identifiants à transmettre', taille: 's',
        contenu: '<p>Transmettez ces identifiants à la personne (WhatsApp, en main propre). Ce mot de passe ne sera plus jamais affiché.</p>' +
          '<div class="receipt mt-2"><div class="receipt-body">' +
            '<div class="receipt-row"><span>E-mail</span><b>' + esc(email) + '</b></div>' +
            '<div class="receipt-row"><span>Mot de passe provisoire</span><b>' + esc(motDePasse) + '</b></div>' +
          '</div></div>' +
          '<p class="text-small text-muted mt-2">À sa première connexion, le site lui demandera d’en choisir un nouveau, connu de cette personne seule.</p>',
        pied: '<button type="button" class="btn btn-primary" data-modal-close>J’ai noté</button>' });
    }, 200);
  }

  // Indique la page de démo (bandeau discret) quand le site tourne sans backend
  function bandeauDemo() {
    if (LG.config.apiMode !== 'mock') return '';
    return '<div class="alert alert-info text-small no-print">' + ic('info') + '<span class="alert-text">Mode démonstration : données fictives enregistrées dans ce navigateur uniquement.</span></div>';
  }

  return { urlVerification: urlVerification, recu: recu, ouvrirRecu: ouvrirRecu, carteMembre: carteMembre, texteEcheance: texteEcheance,
    ouvrirLecture: ouvrirLecture, telechargerDocument: telechargerDocument, listeDocuments: listeDocuments, bandeauDemo: bandeauDemo,
    montrerIdentifiants: montrerIdentifiants };
})();

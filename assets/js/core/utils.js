/* =====================================================================
   Le Grin · utils.js
   Rôle : petites fonctions utilitaires utilisées partout (LG.u).
   - sécurité : esc() échappe le texte avant de l'insérer dans le HTML
   - dates, montants, noms
   - formulaires : lecture des champs et affichage des erreurs
   - fichiers : export CSV (Excel), réduction des photos
   Convention des dates (identique au backend) :
   - date simple : 'AAAA-MM-JJ'            ex. '2026-12-15'
   - date + heure : 'AAAA-MM-JJTHH:MM:SS'   ex. '2026-12-15T14:30:00'
   ===================================================================== */
window.LG = window.LG || {};

LG.u = (function () {
  'use strict';

  /* ---------- Sécurité : échapper le texte (empêche l'injection de HTML) ---------- */
  function esc(valeur) {
    return String(valeur == null ? '' : valeur).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* ---------- Sélecteurs raccourcis ---------- */
  function $(selecteur, racine) { return (racine || document).querySelector(selecteur); }
  function $$(selecteur, racine) { return Array.prototype.slice.call((racine || document).querySelectorAll(selecteur)); }

  /* ---------- Dates ---------- */
  var MOIS_COURTS = ['JAN', 'FÉV', 'MAR', 'AVR', 'MAI', 'JUIN', 'JUIL', 'AOÛT', 'SEPT', 'OCT', 'NOV', 'DÉC'];
  function deuxChiffres(n) { return String(n).padStart(2, '0'); }

  // Date du jour au format 'AAAA-MM-JJ' (heure locale, pas UTC)
  function aujourdhui() { return versISO(new Date()); }

  // Date + heure actuelles au format 'AAAA-MM-JJTHH:MM:SS'
  function maintenant() {
    var d = new Date();
    return versISO(d) + 'T' + deuxChiffres(d.getHours()) + ':' + deuxChiffres(d.getMinutes()) + ':' + deuxChiffres(d.getSeconds());
  }

  // Objet Date -> 'AAAA-MM-JJ'
  function versISO(d) { return d.getFullYear() + '-' + deuxChiffres(d.getMonth() + 1) + '-' + deuxChiffres(d.getDate()); }

  // 'AAAA-MM-JJ' (ou avec l'heure) -> objet Date en heure locale
  function lireDate(iso) {
    if (!iso) return null;
    var p = String(iso).split(/[-T:]/).map(Number);
    return new Date(p[0], (p[1] || 1) - 1, p[2] || 1, p[3] || 0, p[4] || 0, p[5] || 0);
  }

  // Ajoute (ou retire) des jours à une date ISO
  function ajouterJours(iso, nbJours) { var d = lireDate(iso); d.setDate(d.getDate() + nbJours); return versISO(d); }

  // Nombre de jours entre aujourd'hui et la date (négatif si passée)
  function joursAvant(iso) { return Math.round((lireDate(String(iso).slice(0, 10)) - lireDate(aujourdhui())) / 864e5); }

  // Vrai si la date est strictement avant aujourd'hui
  function estPassee(iso) { return String(iso).slice(0, 10) < aujourdhui(); }

  // Affichage d'une date : 'long' = mardi 15 décembre 2026, 'court' = 15/12/2026, 'moyen' = 15 déc. 2026
  function formatDate(iso, style) {
    var d = lireDate(iso);
    if (!d || isNaN(d)) return '';
    if (style === 'long') return d.toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    if (style === 'moyen') return d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
    return d.toLocaleDateString('fr-FR');
  }

  // Date + heure : 15/12/2026 à 14:30
  function formatDateHeure(iso) {
    var d = lireDate(iso);
    if (!d || isNaN(d)) return '';
    return d.toLocaleDateString('fr-FR') + ' à ' + deuxChiffres(d.getHours()) + ':' + deuxChiffres(d.getMinutes());
  }

  // Temps écoulé lisible : « il y a 5 min », « hier », sinon la date
  function ilYa(iso) {
    var d = lireDate(iso);
    if (!d) return '';
    var sec = (Date.now() - d.getTime()) / 1000;
    if (sec < 60) return 'à l’instant';
    if (sec < 3600) return 'il y a ' + Math.floor(sec / 60) + ' min';
    if (sec < 86400 && d.getDate() === new Date().getDate()) return 'il y a ' + Math.floor(sec / 3600) + ' h';
    if (joursAvant(iso) === -1) return 'hier';
    return formatDate(iso, 'moyen');
  }

  // Jour et mois pour le bloc date (ex. { jour: '15', mois: 'DÉC' })
  function jourMois(iso) { var d = lireDate(iso); return { jour: String(d.getDate()), mois: MOIS_COURTS[d.getMonth()] }; }

  // Libellé d'un mois à partir de 'AAAA-MM' : « déc. 2026 »
  function libelleMois(cle) { var p = cle.split('-'); return new Date(+p[0], +p[1] - 1, 1).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' }); }

  // Heure courte '14:30:00' -> '14 h 30'
  function formatHeure(h) { if (!h) return ''; var p = String(h).split(':'); return p[0] + ' h ' + (p[1] || '00'); }

  /* ---------- Montants ---------- */
  function formatMontant(n, devise) {
    var valeur = Number(n || 0).toLocaleString('fr-FR', { maximumFractionDigits: 0 });
    return valeur + ' ' + (devise || (LG.parametres && LG.parametres.devise) || 'FCFA');
  }

  /* ---------- Personnes ---------- */
  // Accorde « à » ou « de » avec un nom qui commence par un article (nom de l'association) :
  // prepNom('à', 'Le Grin') -> ['au ', 'Grin'] · prepNom('de', 'Le Grin') -> ['du ', 'Grin']
  // prepNom('à', 'Akwaba') -> ['à ', 'Akwaba'] · prepNom('de', 'Akwaba') -> ['d’', 'Akwaba']
  function prepNom(prep, nom) {
    nom = String(nom || '').trim();
    var formes = { 'à': { le: 'au ', les: 'aux ', la: 'à la ', l: 'à l’' }, de: { le: 'du ', les: 'des ', la: 'de la ', l: 'de l’' } }[prep];
    var m = /^(les|le|la)\s+(.+)$/i.exec(nom) || /^(l)['’](.+)$/i.exec(nom);
    if (m) return [formes[m[1].toLowerCase()], m[2]];
    if (prep === 'de' && /^[aeiouyhàâäéèêëîïôöùûü]/i.test(nom)) return ['d’', nom];
    return [prep + ' ', nom];
  }
  function nomComplet(p) { return p ? ((p.prenoms || '') + ' ' + (p.nom || '')).trim() : ''; }
  function initiales(p) {
    var a = (p && p.prenoms ? p.prenoms.trim()[0] : '') || '';
    var b = (p && p.nom ? p.nom.trim()[0] : '') || '';
    return (a + b).toUpperCase() || '?';
  }
  // Couleur d'avatar stable : le même nom donne toujours la même couleur (classes .av-0 à .av-5)
  function couleurAvatar(texte) {
    var h = 0;
    String(texte || '').split('').forEach(function (c) { h = (h * 31 + c.charCodeAt(0)) % 997; });
    return 'av-' + (h % 6);
  }

  /* ---------- Textes ---------- */
  function pluriel(n, singulier, plurielTexte) { return n + ' ' + (n > 1 ? (plurielTexte || singulier + 's') : singulier); }
  function tailleFichier(octets) {
    if (!octets && octets !== 0) return '';
    if (octets < 1024) return octets + ' o';
    if (octets < 1048576) return Math.round(octets / 1024) + ' Ko';
    return (octets / 1048576).toFixed(1).replace('.', ',') + ' Mo';
  }
  function tronquer(texte, max) { texte = String(texte || ''); return texte.length > max ? texte.slice(0, max - 1) + '…' : texte; }

  /* ---------- Validation ---------- */
  function emailValide(email) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(String(email || '').trim()); }
  // Téléphone : 8 à 15 chiffres (espaces, points, tirets et + acceptés)
  function telephoneValide(tel) { var c = String(tel || '').replace(/[\s.\-()]/g, '').replace(/^\+/, ''); return /^\d{8,15}$/.test(c); }

  /* ---------- Formulaires ---------- */
  // Lit tous les champs nommés d'un formulaire et renvoie un objet
  // - case à cocher dont le nom finit par [] : tableau des valeurs cochées
  // - case à cocher simple : true / false
  // - champ fichier : l'objet File (ou null)
  function lireFormulaire(form) {
    var donnees = {};
    $$('[name]', form).forEach(function (el) {
      if (el.disabled) return;
      var nom = el.name;
      if (el.type === 'checkbox') {
        if (nom.slice(-2) === '[]') {
          var cle = nom.slice(0, -2);
          donnees[cle] = donnees[cle] || [];
          if (el.checked) donnees[cle].push(el.value);
        } else {
          donnees[nom] = el.checked;
        }
      } else if (el.type === 'radio') {
        if (el.checked) donnees[nom] = el.value;
        else if (!(nom in donnees)) donnees[nom] = '';
      } else if (el.type === 'file') {
        donnees[nom] = el.files && el.files[0] ? el.files[0] : null;
      } else if (el.type === 'number') {
        donnees[nom] = el.value === '' ? '' : Number(el.value);
      } else {
        donnees[nom] = String(el.value).trim();
      }
    });
    return donnees;
  }

  // Affiche les erreurs sous les champs concernés ({ email: 'message' })
  function afficherErreurs(form, erreurs) {
    effacerErreurs(form);
    var premier = null;
    Object.keys(erreurs || {}).forEach(function (nom) {
      var champ = form.querySelector('[name="' + nom + '"], [name="' + nom + '[]"]');
      var bloc = champ ? champ.closest('.field') : null;
      if (!bloc) return;
      bloc.classList.add('has-error');
      var zone = bloc.querySelector('.field-error');
      if (zone) zone.textContent = erreurs[nom];
      if (champ) champ.setAttribute('aria-invalid', 'true');
      if (!premier) premier = champ;
    });
    if (premier) premier.focus();
    return !premier;
  }
  function effacerErreurs(form) {
    $$('.field.has-error', form).forEach(function (b) { b.classList.remove('has-error'); });
    $$('.field-error', form).forEach(function (z) { z.textContent = ''; });
    $$('[aria-invalid]', form).forEach(function (c) { c.removeAttribute('aria-invalid'); });
  }

  /* ---------- Export CSV (s'ouvre directement dans Excel) ---------- */
  // colonnes : [{ titre: 'Nom', valeur: function (ligne) { return ligne.nom; } }]
  function versCSV(colonnes, lignes) {
    function cellule(v) { v = v == null ? '' : String(v); return /[";\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; }
    var entete = colonnes.map(function (c) { return cellule(c.titre); }).join(';');
    var corps = lignes.map(function (l) { return colonnes.map(function (c) { return cellule(c.valeur(l)); }).join(';'); });
    return '﻿' + [entete].concat(corps).join('\r\n');   // ﻿ : Excel reconnaît les accents
  }
  function telechargerTexte(nomFichier, texte, type) {
    var blob = new Blob([texte], { type: type || 'text/csv;charset=utf-8' });
    telechargerBlob(nomFichier, blob);
  }
  function telechargerBlob(nomFichier, blob) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url; a.download = nomFichier;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 2000);
  }

  /* ---------- Fichiers et images ---------- */
  function lireDataURL(blob) {
    return new Promise(function (ok, ko) {
      var r = new FileReader();
      r.onload = function () { ok(r.result); };
      r.onerror = function () { ko(new Error('Lecture du fichier impossible')); };
      r.readAsDataURL(blob);
    });
  }
  // Réduit une photo (côté max en pixels) avant l'envoi : plus léger pour le réseau mobile
  function reduireImage(fichier, coteMax, qualite) {
    coteMax = coteMax || 400; qualite = qualite || 0.85;
    return new Promise(function (ok, ko) {
      var img = new Image();
      var url = URL.createObjectURL(fichier);
      img.onload = function () {
        var ratio = Math.min(1, coteMax / Math.max(img.width, img.height));
        var canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * ratio);
        canvas.height = Math.round(img.height * ratio);
        canvas.getContext('2d').drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(url);
        canvas.toBlob(function (b) { b ? ok(b) : ko(new Error('Image illisible')); }, 'image/jpeg', qualite);
      };
      img.onerror = function () { URL.revokeObjectURL(url); ko(new Error('Ce fichier n’est pas une image valide.')); };
      img.src = url;
    });
  }

  /* ---------- Divers ---------- */
  function debounce(fn, delai) {
    var t;
    return function () { var args = arguments, ctx = this; clearTimeout(t); t = setTimeout(function () { fn.apply(ctx, args); }, delai || 250); };
  }
  function attendre(ms) { return new Promise(function (ok) { setTimeout(ok, ms); }); }
  function copie(objet) { return objet == null ? objet : JSON.parse(JSON.stringify(objet)); }
  // Vrai en démonstration : faux serveur (mock) OU vrai backend réglé avec MODE_DEMO=1 (champ mode_demo des paramètres)
  function modeDemo() { return LG.config.apiMode === 'mock' || !!(LG.parametres && LG.parametres.mode_demo); }

  return {
    esc: esc, $: $, $$: $$,
    aujourdhui: aujourdhui, maintenant: maintenant, versISO: versISO, lireDate: lireDate, ajouterJours: ajouterJours,
    joursAvant: joursAvant, estPassee: estPassee, formatDate: formatDate, formatDateHeure: formatDateHeure, ilYa: ilYa,
    jourMois: jourMois, libelleMois: libelleMois, formatHeure: formatHeure,
    formatMontant: formatMontant, prepNom: prepNom, nomComplet: nomComplet, initiales: initiales, couleurAvatar: couleurAvatar,
    pluriel: pluriel, tailleFichier: tailleFichier, tronquer: tronquer,
    emailValide: emailValide, telephoneValide: telephoneValide,
    lireFormulaire: lireFormulaire, afficherErreurs: afficherErreurs, effacerErreurs: effacerErreurs,
    versCSV: versCSV, telechargerTexte: telechargerTexte, telechargerBlob: telechargerBlob,
    lireDataURL: lireDataURL, reduireImage: reduireImage,
    debounce: debounce, attendre: attendre, copie: copie, modeDemo: modeDemo
  };
})();

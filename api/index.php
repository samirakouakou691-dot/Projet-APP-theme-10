<?php
/* =====================================================================
   Le Grin · api/index.php
   Rôle : PORTE D'ENTRÉE UNIQUE du backend. Toutes les adresses
   /api/... arrivent ici :
   - avec Apache (WampServer, hébergeur) grâce au fichier .htaccess ;
   - avec le serveur intégré de PHP grâce à serveur.php (lancer-site.bat).
   Ce fichier charge le backend puis traite la requête.
   ===================================================================== */
declare(strict_types=1);

require __DIR__ . '/../backend/demarrage.php';

traiter_requete();

@echo off
REM =====================================================================
REM  Le Grin : lance le site ET le backend PHP sur cet ordinateur,
REM  accessible aussi depuis un telephone connecte au meme Wi-Fi.
REM  Necessite WampServer DEMARRE (icone verte) pour la base MySQL.
REM  Pour arreter : fermer cette fenetre.
REM =====================================================================
chcp 65001 >nul
cd /d "%~dp0"

REM --- Trouver PHP ---
REM 1) celui du PATH, s'il existe (cas du PC de developpement)
REM 2) sinon la version de PHP choisie dans WampServer (menu PHP, Version),
REM    lue dans C:\wamp64\wampmanager.conf : c'est la version que WAMP a bien reglee
REM 3) sinon la version PHP 8 la plus recente trouvee dans WampServer
set "PHP=php"
where php >nul 2>nul
if not errorlevel 1 goto php_choisi
set "PHP="
set "VERSION_PHP="
for /f "tokens=2 delims==" %%v in ('findstr /b /c:"phpVersion" "C:\wamp64\wampmanager.conf" 2^>nul') do set "VERSION_PHP=%%~v"
if defined VERSION_PHP if "%VERSION_PHP:~0,2%"=="8." if exist "C:\wamp64\bin\php\php%VERSION_PHP%\php.exe" set "PHP=C:\wamp64\bin\php\php%VERSION_PHP%\php.exe"
if defined PHP goto php_choisi
for /d %%d in ("C:\wamp64\bin\php\php8*") do if exist "%%d\php.exe" set "PHP=%%d\php.exe"
if not defined PHP set "PHP=php"
:php_choisi
"%PHP%" -v >nul 2>nul
if errorlevel 1 (
  echo PHP est introuvable. Installez WampServer dans C:\wamp64 ^(dossier par defaut^) puis relancez.
  pause
  exit /b 1
)
REM Le backend utilise des nouveautes de PHP 8.1 : on refuse une version plus ancienne
"%PHP%" -r "exit(PHP_VERSION_ID >= 80100 ? 0 : 1);" >nul 2>nul
if errorlevel 1 (
  echo Ce site demande PHP 8.1 ou plus recent.
  echo Dans WampServer : clic gauche sur l'icone verte, PHP, Version, puis choisir 8.1 ou plus.
  pause
  exit /b 1
)

REM --- Verifier que MySQL tourne et que la base est installee ---
"%PHP%" backend\outils\installer.php --verifier
if errorlevel 3 goto base_absente
if errorlevel 1 (
  echo.
  pause
  exit /b 1
)
goto lancer

:base_absente
echo.
choice /c ON /m "   Installer la base maintenant (donnees de demonstration)"
if errorlevel 2 exit /b 1
"%PHP%" backend\outils\installer.php
if errorlevel 1 (
  pause
  exit /b 1
)

:lancer
echo.
echo  ============================================================
echo    Le Grin - site + backend PHP/MySQL
echo  ============================================================
echo.
echo    Sur cet ordinateur :  http://localhost:8080
echo.
echo    Sur le telephone (meme Wi-Fi que ce PC), tapez :
for /f "tokens=2 delims=:" %%a in ('ipconfig ^| findstr /c:"IPv4"') do for /f "tokens=*" %%b in ("%%a") do echo        http://%%b:8080
echo.
echo    Si Windows demande l'autorisation du pare-feu, acceptez
echo    "Reseaux prives" pour que le telephone puisse se connecter.
echo.
echo    Laissez cette fenetre ouverte pendant les tests.
echo  ============================================================
echo.
start "" "http://localhost:8080"
"%PHP%" -d upload_max_filesize=6M -d post_max_size=8M -S 0.0.0.0:8080 serveur.php

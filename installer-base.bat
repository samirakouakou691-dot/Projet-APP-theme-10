@echo off
REM =====================================================================
REM  Le Grin : cree (ou recree) la base MySQL "legrin" dans WampServer.
REM  Deux choix :
REM    1 = base de DEMONSTRATION (donnees fictives, comptes de demo)
REM    2 = VRAIE base (vide, un seul compte administrateur a votre e-mail)
REM  ATTENTION : toutes les donnees existantes de la base sont effacees.
REM  Avant de lancer : WampServer doit etre demarre (icone VERTE).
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

echo.
echo  ============================================================
echo    Le Grin - installation de la base de donnees
echo  ============================================================
echo.
echo    1 = base de DEMONSTRATION : donnees fictives, comptes de demo
echo        affiches sur la page de connexion (soutenance, essais)
echo    2 = VRAIE base : vide, un seul compte administrateur a VOTRE
echo        e-mail, aucun compte de demo (vraie association)
echo.
echo    ATTENTION : toutes les donnees actuelles de la base "legrin"
echo    seront EFFACEES.
echo.
choice /c 12A /m "   Votre choix (A = annuler)"
if errorlevel 3 exit /b 0
if errorlevel 2 goto vraie_base

echo.
"%PHP%" backend\outils\installer.php
goto fin

:vraie_base
echo.
"%PHP%" backend\outils\installer.php --vide

:fin
echo.
pause

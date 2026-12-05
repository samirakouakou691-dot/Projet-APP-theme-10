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

REM --- Trouver PHP (celui du PATH, sinon celui de WampServer) ---
set "PHP=php"
where php >nul 2>nul
if errorlevel 1 (
  for /d %%d in ("C:\wamp64\bin\php\php8*") do if exist "%%d\php.exe" set "PHP=%%d\php.exe"
)
"%PHP%" -v >nul 2>nul
if errorlevel 1 (
  echo PHP est introuvable. Installez WampServer puis relancez.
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

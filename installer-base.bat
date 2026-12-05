@echo off
REM =====================================================================
REM  Le Grin : cree (ou recree) la base MySQL "legrin" dans WampServer
REM  avec les donnees de demonstration.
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
echo    Toutes les donnees actuelles de la base "legrin" seront
echo    EFFACEES et remplacees par les donnees de demonstration.
echo.
choice /c ON /m "   Continuer"
if errorlevel 2 exit /b 0

echo.
"%PHP%" backend\outils\installer.php %*
echo.
pause

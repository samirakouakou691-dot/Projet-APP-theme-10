@echo off
REM =====================================================================
REM  Le Grin : lance le site ET le backend PHP sur cet ordinateur,
REM  accessible aussi depuis un telephone connecte au meme Wi-Fi.
REM  Necessite WampServer DEMARRE (icone verte) pour la base MySQL.
REM  Pour arreter : fermer cette fenetre.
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

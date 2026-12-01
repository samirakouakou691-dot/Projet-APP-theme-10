@echo off
REM =====================================================================
REM  ClubHub : lance un petit serveur web local pour tester le site,
REM  sur cet ordinateur ET sur un telephone connecte au meme Wi-Fi.
REM  Necessite Python (deja installe sur ce PC).
REM  Pour arreter : fermer cette fenetre.
REM =====================================================================
chcp 65001 >nul
cd /d "%~dp0"

where python >nul 2>nul
if errorlevel 1 (
  echo Python est introuvable. Installez-le depuis python.org puis relancez.
  pause
  exit /b 1
)

echo.
echo  ============================================================
echo    ClubHub - serveur de test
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
python -m http.server 8080 --bind 0.0.0.0

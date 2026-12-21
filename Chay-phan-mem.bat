@echo off
chcp 65001 >nul
title Phan mem quan ly phong marketing
cd /d "%~dp0"
echo ============================================================
echo   PHAN MEM QUAN LY PHONG MARKETING
echo   Lan dau chay se tu cai dat, vui long cho vai phut.
echo   Cac lan sau chi can nhap dup file nay la mo duoc phan mem.
echo ============================================================
echo.

if not exist package.json (
  echo [LOI] Khong tim thay file package.json.
  echo Hay giai nen toan bo thu muc phan mem, roi dat file nay
  echo trong cung thu muc voi package.json va chay lai.
  pause
  exit /b 1
)

rem ---------- Kiem tra Node.js ----------
where node >nul 2>nul
if not errorlevel 1 goto :co_node

echo May chua co Node.js. Dang tu dong cai dat Node.js 22 LTS...
echo Neu Windows hoi quyen quan tri, hay bam Yes de tiep tuc.
echo.
where winget >nul 2>nul
if errorlevel 1 goto :cai_bang_msi
winget install -e --id OpenJS.NodeJS.22 --silent --accept-source-agreements --accept-package-agreements
set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node >nul 2>nul
if not errorlevel 1 goto :co_node

:cai_bang_msi
echo Dang tai bo cai Node.js tu nodejs.org...
powershell -NoProfile -ExecutionPolicy Bypass -Command "Invoke-WebRequest -Uri 'https://nodejs.org/dist/v22.24.0/node-v22.24.0-x64.msi' -OutFile '$env:TEMP\node-v22.24.0-x64.msi'"
if not exist "%TEMP%\node-v22.24.0-x64.msi" goto :cai_that_bai
echo Dang cai Node.js, vui long cho...
msiexec /i "%TEMP%\node-v22.24.0-x64.msi" /qn /norestart
set "PATH=%ProgramFiles%\nodejs;%PATH%"
where node >nul 2>nul
if not errorlevel 1 goto :co_node

:cai_that_bai
echo.
echo [LOI] Khong tu cai duoc Node.js. Hay kiem tra ket noi mang,
echo hoac vao https://nodejs.org tai ban LTS va cai thu cong,
echo sau do chay lai file nay.
pause
exit /b 1

:co_node
for /f "tokens=*" %%v in ('node -v') do echo Da co Node.js %%v
echo.

rem ---------- Cai thu vien (chi lan dau) ----------
if exist node_modules goto :da_co_thu_vien
echo Dang tai va cai thu vien, lan dau mat khoang 1-3 phut...
call npm install
if errorlevel 1 (
  echo.
  echo [LOI] Cai thu vien that bai. Hay kiem tra ket noi mang roi chay lai.
  pause
  exit /b 1
)
echo.

:da_co_thu_vien
rem ---------- Dung phan mem (chi lan dau) ----------
if exist ".next\BUILD_ID" goto :da_dung
echo Dang dung phan mem, lan dau mat khoang 1 phut...
call npm run build
if errorlevel 1 (
  echo.
  echo [LOI] Dung phan mem that bai. Hay chay lai file nay mot lan nua.
  pause
  exit /b 1
)
echo.

:da_dung
rem ---------- Chon cong trong ----------
set PORT=3000
netstat -ano | findstr /r /c:":3000 .*LISTENING" >nul 2>nul
if not errorlevel 1 set PORT=3001

echo ============================================================
echo   Phan mem dang khoi dong tai http://localhost:%PORT%
echo   Trinh duyet se tu mo sau vai giay.
echo   Tai khoan truong phong: truongphong@phongmarketing.local
echo   Mat khau: Marketing@2026
echo.
echo   HAY GIU CUA SO NAY MO khi dang dung phan mem.
echo   Muon tat phan mem: dong cua so nay.
echo ============================================================
echo.

start "" /min cmd /c "timeout /t 4 /nobreak >nul && start http://localhost:%PORT%"
call npm start -- -p %PORT%

echo.
echo Phan mem da dung. Nhan phim bat ky de dong cua so.
pause >nul

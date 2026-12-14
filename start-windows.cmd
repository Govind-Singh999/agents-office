@echo off
setlocal
pushd "%~dp0" || exit /b 1
where node >nul 2>&1
if errorlevel 1 (
  echo Install Node.js 20 or later from https://nodejs.org first.
  goto fail
)
node doctor.mjs
if errorlevel 1 goto fail
if not exist "node_modules\esbuild\package.json" goto missing
if not exist "node_modules\d3-force\package.json" goto missing
if not exist "node_modules\three\package.json" goto missing
if not exist "dist\command-centre-v2.html" (
  call npm run build
  if errorlevel 1 goto fail
)
echo Starting Agents Office. Open the local URL printed by the server.
echo Live tasks may use your existing Claude account or API key.
call npm start
if errorlevel 1 goto fail
popd
exit /b 0
:missing
echo Dependencies missing. Run npm install manually, then reopen this launcher.
:fail
popd
pause
exit /b 1

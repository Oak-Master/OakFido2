@echo off
title Instalador Extensao OakFido2 (Brave)
setlocal
set "SRC=%~dp0EXT.ZIP"
set "DEST=%TEMP%\OakFido2-Ext"

echo Extraindo extensao OakFido2 (sem VAULT.ENC) para %DEST% ...
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "if (Test-Path '%DEST%') { Remove-Item '%DEST%' -Recurse -Force };" ^
  "Expand-Archive -Path '%SRC%' -DestinationPath '%DEST%' -Force;" ^
  "Set-Clipboard -Value '%DEST%';" ^
  "$b = @(\"$env:ProgramFiles\BraveSoftware\Brave-Browser\Application\brave.exe\", \"$env:LOCALAPPDATA\BraveSoftware\Brave-Browser\Application\brave.exe\") | Where-Object { Test-Path $_ } | Select-Object -First 1;" ^
  "if ($b) { Start-Process $b 'brave://extensions' } else { Start-Process 'brave://extensions' }"

echo.
echo Caminho copiado para a area de transferencia: %DEST%
echo No Brave: ative 'Modo do desenvolvedor' -> 'Carregar sem compactacao' -> cole (Ctrl+V) e selecione a pasta!
echo.
set /p "LIMPAR=Pressione [L] e Enter para limpar os arquivos temporarios depois de carregar (ou Enter para sair): "
if /I "%LIMPAR%"=="L" (
  rmdir /s /q "%DEST%" 2>nul
  echo Pasta temporaria removida!
)

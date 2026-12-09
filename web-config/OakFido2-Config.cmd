@echo off
title OakFido2 Config
setlocal
set "ROOT=%~dp0"
if "%ROOT:~-1%"=="\" set "ROOT=%ROOT:~0,-1%"
echo Iniciando OakFido2 Config em http://localhost:8765 ...
echo Mantenha esta janela aberta enquanto usa a configuracao.
powershell -NoProfile -ExecutionPolicy Bypass -Command ^
  "$root = '%ROOT%';" ^
  "$listener = New-Object System.Net.HttpListener;" ^
  "$listener.Prefixes.Add('http://localhost:8765/');" ^
  "$listener.Start();" ^
  "Start-Process 'http://localhost:8765/';" ^
  "$mime = @{ '.html'='text/html; charset=utf-8'; '.css'='text/css; charset=utf-8'; '.js'='application/javascript; charset=utf-8' };" ^
  "while ($listener.IsListening) {" ^
  "  $ctx = $listener.GetContext();" ^
  "  $rel = $ctx.Request.Url.AbsolutePath.TrimStart('/');" ^
  "  if ([string]::IsNullOrEmpty($rel)) { $rel = 'index.html' };" ^
  "  $file = Join-Path $root $rel;" ^
  "  if (-not (Test-Path $file -PathType Leaf) -and $rel -eq 'index.html') { $file = Join-Path $root 'INDEX.HTM' };" ^
  "  if (Test-Path $file -PathType Leaf) {" ^
  "    $ext = [System.IO.Path]::GetExtension($file).ToLower();" ^
  "    if ($ext -eq '.htm') { $ext = '.html' };" ^
  "    $ctx.Response.ContentType = if ($mime.ContainsKey($ext)) { $mime[$ext] } else { 'application/octet-stream' };" ^
  "    $bytes = [System.IO.File]::ReadAllBytes($file);" ^
  "    $ctx.Response.ContentLength64 = $bytes.Length;" ^
  "    $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length);" ^
  "  } else { $ctx.Response.StatusCode = 404 };" ^
  "  $ctx.Response.Close();" ^
  "}"

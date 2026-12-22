@echo off
title ScrollHub - switch to a new database
rem Moves ScrollHub to a new Upstash database and puts your backup into it. Double-click it and follow the questions.
rem Your keys are encrypted before they leave this computer, and nothing is saved on it.
set "SHBAT=%~f0"
powershell -NoProfile -ExecutionPolicy Bypass -Command "$t=[IO.File]::ReadAllText($env:SHBAT); $m='::PS'+'_BEGIN'; iex $t.Substring($t.IndexOf($m)+$m.Length)"
echo.
pause
exit /b
::PS_BEGIN
$ErrorActionPreference = 'Stop'
[Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
$Site = 'http://ec2-77-113-225-172.us-east-2.compute.amazonaws.com'

function Say($t, $c = 'Gray') { Write-Host $t -ForegroundColor $c }
function Secret($q) { while ($true) { $s = Read-Host $q -AsSecureString; $p = [Runtime.InteropServices.Marshal]::SecureStringToBSTR($s); try { $v = ([Runtime.InteropServices.Marshal]::PtrToStringBSTR($p)).Trim().Trim('"') } finally { [Runtime.InteropServices.Marshal]::ZeroFreeBSTR($p) }; if ($v) { return $v }; Write-Host '   Nothing was pasted. Right-click to paste, then Enter.' -ForegroundColor Yellow } }
function Key { $k = Invoke-RestMethod -Uri "$Site/api/setup/key" -TimeoutSec 20; $r = New-Object Security.Cryptography.RSACryptoServiceProvider; $p = New-Object Security.Cryptography.RSAParameters; $p.Modulus = [Convert]::FromBase64String($k.n); $p.Exponent = [Convert]::FromBase64String($k.e); $r.ImportParameters($p); @{ rsa = $r; db = $k.db } }
function Seal($rsa, [byte[]]$b) { [Convert]::ToBase64String($rsa.Encrypt($b, $true)) }
function Utf8($s) { ,[byte[]][Text.Encoding]::UTF8.GetBytes([string]$s) }
function Answer($e) { try { if ($e.ErrorDetails -and $e.ErrorDetails.Message) { return ($e.ErrorDetails.Message | ConvertFrom-Json).message } } catch {} ; try { $sr = New-Object IO.StreamReader($e.Exception.Response.GetResponseStream()); ($sr.ReadToEnd() | ConvertFrom-Json).message } catch { $e.Exception.Message } }
function WaitFor($host0) {
  Say "Waiting for the site to come back" ; Start-Sleep 4
  for ($i = 0; $i -lt 90; $i++) { try { $k = Invoke-RestMethod -Uri "$Site/api/setup/key" -TimeoutSec 5; if (-not $host0 -or $k.db -eq $host0) { Write-Host ''; return $true } } catch {} ; Write-Host -NoNewline '.'; Start-Sleep 2 }
  Write-Host ''; return $false
}

Say ''
Say '  ScrollHub: move to a new database' 'Yellow'
Say '  Paste with right-click (or Ctrl+V), then press Enter. Keys stay hidden while you paste.'
Say ''
$s = Read-Host "Site address [$Site]"; if ($s) { $Site = $s.Trim().TrimEnd('/') }
try { $k = Key } catch { Say "Can't reach the site at $Site. Is it running?" 'Red'; return }
Say ("The site now uses the database: " + $k.db)
Say ''
Say '1. NEW database: Upstash > new database > REST API.' 'Cyan'
do { $url = (Read-Host '   NEW URL (https://....upstash.io)').Trim().Trim('"').TrimEnd('/') } until ($url -match '^https://[A-Za-z0-9-]+\.upstash\.io$' -or $url -match '^http://127\.0\.0\.1')
$new = Secret '   NEW token (the normal one, not "read only")'
$newHost = ([Uri]$url).Host
try { $k = Key } catch {}
$switched = ($k.db -eq $newHost)
if ($switched) { Say '   The site is already on the new database, so it only needs the backup.' 'Green' }
else {
  Say '2. OLD database (the one that ran out): Upstash > old database > REST API > copy the TOKEN.' 'Cyan'
  Say '   (Deleted the old database? Close this, open the server terminal and paste:  sudo bash /opt/scrollhub/setup/settings.sh' 'DarkGray'
  Say '    then run this file again: it will skip this step.)' 'DarkGray'
  $old = Secret '   OLD token'
}
Say '3. The backup to put in it (the .rdb you downloaded from Upstash).' 'Cyan'
$file = $null
try { Add-Type -AssemblyName System.Windows.Forms; $d = New-Object Windows.Forms.OpenFileDialog; $d.Title = 'Pick the backup (.rdb or .json.gz)'; $d.Filter = 'Backups (*.rdb;*.gz;*.json)|*.rdb;*.gz;*.json|All files|*.*'; $d.InitialDirectory = [Environment]::GetFolderPath('UserProfile') + '\Downloads'; if ($d.ShowDialog() -eq 'OK') { $file = $d.FileName } } catch {}
if (-not $file) { $file = (Read-Host '   Drag the file into this window (or type its path), then Enter').Trim().Trim('"') }
if ($file -and -not (Test-Path $file)) { Say "   Can't find $file" 'Red'; return }
if (-not $file) { Say '   No backup picked: the site will start EMPTY on the new database.' 'Yellow'; if ((Read-Host '   Type YES to go on anyway') -ne 'YES') { return } }
else { Say ('   ' + $file + '  (' + [math]::Round((Get-Item $file).Length / 1MB, 1) + ' MB)') }

if (-not $switched) {
  Say ''
  Say 'Switching the site to the new database...' 'Yellow'
  try {
    $body = @{ old = (Seal $k.rsa (Utf8 $old)); tok = (Seal $k.rsa (Utf8 $new)); url = $url } | ConvertTo-Json
    $r = Invoke-RestMethod -Uri "$Site/api/setup/db" -Method Post -Body $body -ContentType 'application/json' -TimeoutSec 30
    Say ('  ' + $r.message) 'Green'
  } catch { Say ('  Stopped: ' + (Answer $_)) 'Red'; return }
  if (-not (WaitFor $newHost)) { Say "The site didn't come back yet. Open it in a few minutes; if it's still down, open the server terminal." 'Red'; return }
  Say ('  The site is running on ' + $newHost) 'Green'
}
if ($file) {
  Say ''
  Say 'Uploading and restoring the backup (a minute or two)...' 'Yellow'
  try {
    $k = Key
    $aes = [Security.Cryptography.Aes]::Create(); $aes.KeySize = 256; $aes.GenerateKey(); $aes.GenerateIV()
    $raw = [IO.File]::ReadAllBytes($file)
    $enc = $aes.CreateEncryptor().TransformFinalBlock($raw, 0, $raw.Length); $raw = $null
    $hdr = @{ 'X-Auth' = (Seal $k.rsa (Utf8 $new)); 'X-Key' = (Seal $k.rsa ([byte[]]($aes.Key + $aes.IV))) }
    $r = Invoke-RestMethod -Uri "$Site/api/setup/restore" -Method Post -Headers $hdr -Body $enc -ContentType 'application/octet-stream' -TimeoutSec 900
    if ($r.ok) { Say ('  Restored ' + $r.restored + ' items' + $(if ($r.failed) { ' (' + $r.failed + ' failed)' } else { '' }) + '.') 'Green' } else { Say ('  Restore stopped: ' + $r.message) 'Red'; return }
  } catch { Say ('  Restore stopped: ' + (Answer $_)) 'Red'; Say '  The site is on the new database. You can run this file again, or restore from Owner panel > Backups.' 'Yellow'; return }
  [void](WaitFor $newHost)
}
$old = $null; $new = $null
Say ''
Say 'Done. Everyone signs in with their usual name and password.' 'Green'
Say 'Tip: in Upstash, turn on "Daily Backup" for the new database (Backups tab).'

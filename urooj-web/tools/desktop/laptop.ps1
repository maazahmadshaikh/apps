# Tries the installed Urooj on an ordinary Windows computer, without administrator rights, and leaves the computer as it
# was: installs it for this person, waits for one prayer alert with the window closed and the sound off (about four
# minutes), uninstalls it, and removes the data it made. Does nothing if Urooj is already there.
# Writes what it finds to result.txt beside itself. Plain ASCII, for Windows PowerShell 5.1.
param([switch]$Check, [string]$Installer = "$env:USERPROFILE\Downloads\Urooj-0.1.0-test-setup.exe", [string]$Sha256 = '')
$ErrorActionPreference = 'Stop'
$id = 'com.maazahmadshaikh.urooj'
$app = "$env:LOCALAPPDATA\Urooj"
$data = "$env:LOCALAPPDATA\$id"
$run = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Run'
$result = Join-Path $PSScriptRoot 'result.txt'
$script:failed = 0
function Say($line) { Write-Output $line; Add-Content -Path $result -Value $line -Encoding UTF8 }
function Test([string]$name, [bool]$ok, [string]$more = '') {
  if (-not $ok) { $script:failed++ }
  Say ("{0} {1} {2}" -f $(if ($ok) { 'ok  ' } else { 'FAIL' }), $name, $more)
}
function Until([scriptblock]$good, [int]$seconds = 20) {
  $end = (Get-Date).AddSeconds($seconds)
  while ((Get-Date) -lt $end) { if (& $good) { return $true }; Start-Sleep -Milliseconds 400 }
  return [bool](& $good)
}

Set-Content -Path $result -Value "Urooj on this computer, $(Get-Date -Format s)" -Encoding UTF8
if ((Test-Path $app) -or (Test-Path $data) -or (Get-Process urooj -ErrorAction SilentlyContinue)) { Say 'STOP: Urooj is already here. Nothing was changed.'; exit 2 }
if (-not (Test-Path $Installer)) { Say "STOP: no installer at $Installer"; exit 2 }
$hash = (Get-FileHash $Installer -Algorithm SHA256).Hash.ToLower()
if ($Sha256 -and $hash -ne $Sha256) { Say "STOP: another file ($hash)"; exit 2 }
if ($Check) { Say 'ready'; exit 0 }

Add-Type -Namespace U -Name W -MemberDefinition '[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] public static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);'
function Window { [U.W]::FindWindow([NullString]::Value, 'Urooj') }
function Visible { [U.W]::IsWindowVisible((Window)) }
function Running { @(Get-Process urooj -ErrorAction SilentlyContinue).Count }
function Stop-Urooj { Get-Process urooj -ErrorAction SilentlyContinue | Stop-Process -Force; [void](Until { (Running) -eq 0 }); Start-Sleep 2 }
function Listed { (Get-ItemProperty $run -ErrorAction SilentlyContinue).Urooj }
[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
function Alerts { try { @([Windows.UI.Notifications.ToastNotificationManager]::History.GetHistory($id) | ForEach-Object { $_.Content.InnerText.Trim() }) } catch { @() } }

# Speaks to the page inside Urooj (Chrome DevTools protocol).
$port = 9222
$env:WEBVIEW2_ADDITIONAL_BROWSER_ARGUMENTS = "--remote-debugging-port=$port"
function Ask([string]$method, $params) {
  $page = (Invoke-RestMethod "http://127.0.0.1:$port/json" -TimeoutSec 5) | Where-Object { $_.type -eq 'page' } | Select-Object -First 1
  $socket = New-Object System.Net.WebSockets.ClientWebSocket
  $none = [Threading.CancellationToken]::None
  try {
    [void]$socket.ConnectAsync([Uri]$page.webSocketDebuggerUrl, $none).Wait(5000)
    $bytes = [Text.Encoding]::UTF8.GetBytes((@{ id = 1; method = $method; params = $params } | ConvertTo-Json -Depth 5 -Compress))
    [void]$socket.SendAsync([ArraySegment[byte]]::new($bytes), 'Text', $true, $none).Wait(5000)
    $buffer = New-Object byte[] 65536
    $stream = New-Object IO.MemoryStream
    do {
      $task = $socket.ReceiveAsync([ArraySegment[byte]]::new($buffer), $none)
      if (-not $task.Wait(15000)) { throw 'the page did not answer' }
      $stream.Write($buffer, 0, $task.Result.Count)
    } until ($task.Result.EndOfMessage)
    [Text.Encoding]::UTF8.GetString($stream.ToArray()) | ConvertFrom-Json
  } finally { $socket.Dispose() }
}
function Js([string]$code) { (Ask 'Runtime.evaluate' @{ expression = $code; awaitPromise = $true; returnByValue = $true }).result.result.value }
function PageReady { try { (Js 'location.origin + document.readyState') -eq 'https://tauri.localhostcomplete' } catch { $false } }

try {
  Start-Process $Installer '/S' -Wait
  Test 'installs without administrator rights' (Test-Path "$app\urooj.exe")
  try { [Windows.UI.Notifications.ToastNotificationManager]::History.Clear($id) } catch { } # of an earlier try
  Start-Process "$app\urooj.exe"
  Test 'the page opens' (Until { PageReady } 40)
  Test 'the window shows' (Until { Visible })

  # A place where the midday prayer is about two and a half minutes away (1 January; the sun is about 3.5 minutes late).
  $utc = (Get-Date).ToUniversalTime().AddSeconds(150)
  $longitude = [Math]::Round((720 + 3.5 - $utc.TimeOfDay.TotalMinutes) / 4, 2)
  $state = '{"place":{"name":"Test","latitude":20,"longitude":' + $longitude.ToString([Globalization.CultureInfo]::InvariantCulture) + ',"timeZoneID":"Etc/UTC","followsDevice":false},"onboarded":true,"language":"en","alertSound":false}'
  [void](Js "localStorage.setItem('urooj.web.v1', '$state'); location.hash = '#settings'; location.reload(); 1")
  Start-Sleep 2
  [void](Until { PageReady })
  Start-Sleep 2
  [void](Js "[...document.querySelectorAll('label.toggle')].find((l) => l.innerText.includes('Turn on prayer alerts')).querySelector('input').click()")
  Test 'alerts turn on starting with Windows' (Until { (Listed) -like '*--hidden' })
  Test 'the sound is off' ((Js "JSON.parse(localStorage.getItem('urooj.web.v1')).alertSound") -eq $false)
  $shot = Ask 'Page.captureScreenshot' @{ format = 'png' }
  [IO.File]::WriteAllBytes((Join-Path $PSScriptRoot 'settings.png'), [Convert]::FromBase64String($shot.result.data))
  Say ('     screen scale ' + (Js 'devicePixelRatio') + ', place watcher permission: ' + (Js "navigator.permissions.query({ name: 'geolocation' }).then((p) => p.state)"))

  [void][U.W]::PostMessage((Window), 0x10, [IntPtr]::Zero, [IntPtr]::Zero)  # the close button
  Test 'closing hides the window' (Until { -not (Visible) })
  Test 'and Urooj keeps running' ((Running) -eq 1)
  Test 'nothing rings early' ((Alerts).Count -eq 0)
  Test 'the alert comes with the window closed' (Until { (Alerts).Count -gt 0 } 240) ((Alerts) -join ' / ')
  Say "     at $(Get-Date -Format T)"
  Start-Sleep 5
  Test 'once' ((Alerts).Count -eq 1)

  # As after a restart.
  Stop-Urooj
  Start-Process "$app\urooj.exe" '--hidden'
  Test 'started as at log in, the page loads' (Until { PageReady } 40)
  Start-Sleep 3
  Test 'without showing a window' (((Running) -eq 1) -and -not (Visible))
  Test 'and does not ring again' ((Alerts).Count -le 1)
  Start-Process "$app\urooj.exe"
  Test 'opening it again shows the window' (Until { Visible })
} catch {
  $script:failed++
  Say "FAIL $_ (line $($_.InvocationInfo.ScriptLineNumber))"
} finally {
  # Everything below was not there before this script, which it checked at the start.
  Stop-Urooj
  try { [Windows.UI.Notifications.ToastNotificationManager]::History.Clear($id) } catch { }
  if (Test-Path "$app\uninstall.exe") { Start-Process "$app\uninstall.exe" '/S' -Wait }
  Test 'uninstalls' (Until { -not (Test-Path "$app\urooj.exe") } 40)
  Test 'and no longer starts with Windows' (Until { -not (Listed) } 10) (Listed)
  Start-Sleep 2
  if (Test-Path $data) { Remove-Item $data -Recurse -Force -ErrorAction SilentlyContinue }
  Test 'nothing is left' (-not (Test-Path $data) -and -not (Test-Path $app))
}
Say $(if ($script:failed) { "$script:failed failed" } else { 'all right' })
exit $script:failed

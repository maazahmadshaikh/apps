// Installs the freshly built Urooj on this Windows machine and uses it as a person would: turns alerts on, closes the
// window, and waits for a real prayer time. Only for the build machine: it installs Urooj and changes its settings.
// Run from urooj-web on Windows: npx tsx tools/desktop/e2e.ts
import { execFileSync, spawn } from 'node:child_process'
import { existsSync, mkdirSync, openSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { chromium, type Browser, type Page } from 'playwright-core'
import { defaultSettings } from '../../src/core/settings'
import { planEntries } from '../../src/desktop'
import type { Place } from '../../src/store'

const PICTURES = 'e2e'
const ID = 'com.maazahmadshaikh.urooj'
const PORT = 9222
mkdirSync(PICTURES, { recursive: true })

let failed = 0
const check = (name: string, ok: boolean, more: unknown = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'ok  ' : 'FAIL'} ${name}`, more)
}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms))
const ps = (script: string) => execFileSync('powershell', ['-NoProfile', '-Command', script], { encoding: 'utf8' }).trim()
/** Waits for something to become true, or gives the last answer. */
async function until<T>(get: () => T | Promise<T>, good: (v: T) => boolean, seconds = 20): Promise<T> {
  let v = await get()
  for (const end = Date.now() + seconds * 1000; !good(v) && Date.now() < end; v = await get()) await sleep(500)
  return v
}

const running = () => Number(ps(`@(Get-Process urooj -ErrorAction SilentlyContinue).Count`))
/** Whether Urooj's own window can be seen (or sits in the taskbar); the tray icon's hidden helper windows don't count. */
const visible = () => ps(`Add-Type -Namespace U -Name W -MemberDefinition '[DllImport("user32.dll", CharSet = CharSet.Unicode)] public static extern IntPtr FindWindow(string c, string t);
  [DllImport("user32.dll")] public static extern bool IsWindowVisible(IntPtr h);'
  [U.W]::IsWindowVisible([U.W]::FindWindow([NullString]::Value, 'Urooj'))`) === 'True'
const closeWindow = () => ps(`(Get-Process urooj | Where-Object { $_.MainWindowHandle -ne 0 }).CloseMainWindow()`)
const atLogIn = () => ps(`(Get-ItemProperty 'HKCU:\\Software\\Microsoft\\Windows\\CurrentVersion\\Run').PSObject.Properties | Where-Object { $_.Value -like '*urooj*' } | ForEach-Object { $_.Value }`)
const notifications = () => ps(`[void][Windows.UI.Notifications.ToastNotificationManager, Windows.UI.Notifications, ContentType = WindowsRuntime]
  try { [Windows.UI.Notifications.ToastNotificationManager]::History.GetHistory('${ID}') | ForEach-Object { $_.Content.GetXml() } } catch { "error: $_" }`)
const picture = (name: string) => ps(`Add-Type -AssemblyName System.Windows.Forms, System.Drawing
  $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $i = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  [System.Drawing.Graphics]::FromImage($i).CopyFromScreen($b.Location, [System.Drawing.Point]::Empty, $b.Size)
  $i.Save('${join(process.cwd(), PICTURES, name)}.png')`)

let exe = ''
/** What people get, but waiting 20 seconds, not three hours, before looking after a crashed page. */
const IMPATIENT = { UROOJ_QUIET_LIMIT: '20' }
let extra: Record<string, string> = {}
const log = openSync(join(PICTURES, 'app.log'), 'a')
const start = (...args: string[]) => spawn(exe, args, {
  detached: true, stdio: ['ignore', log, log], env: { ...process.env, ...extra },
}).unref()

async function connect(): Promise<{ browser: Browser; page: Page }> {
  let why: unknown
  const browser = await until(() => chromium.connectOverCDP(`http://127.0.0.1:${PORT}`, { timeout: 5000 }).catch((e) => { why = e; return null }), (b) => b !== null, 40)
  if (!browser) {
    console.log(ps(`Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'urooj|webview2' } | ForEach-Object { $_.ProcessId.ToString() + ' ' + $_.CommandLine.Substring(0, [Math]::Min(500, $_.CommandLine.Length)) }
      Get-NetTCPConnection -State Listen -LocalPort ${PORT} -ErrorAction SilentlyContinue | Out-String
      Get-WinEvent -FilterHashtable @{ LogName = 'Application'; StartTime = (Get-Date).AddMinutes(-5) } -ErrorAction SilentlyContinue | Where-Object { $_.Message -match 'urooj' } | ForEach-Object { $_.Message }`))
    throw new Error(`the window never answered: ${why}`)
  }
  const page = (await until(() => browser.contexts()[0]?.pages()[0], (p) => p !== undefined && p.url() !== 'about:blank'))!
  await page.waitForLoadState('load')
  return { browser, page }
}

async function main() {
  const folder = 'src-tauri/target/release/bundle/nsis'
  execFileSync(join(folder, readdirSync(folder).find((f) => f.endsWith('.exe'))!), ['/S'])
  exe = join(process.env.LOCALAPPDATA!, 'Urooj', 'urooj.exe')
  check('installs for this person only', existsSync(exe), exe)

  // Lets this script see the page. The build machine runs everything as administrator, where WebView2 ignores its
  // environment variable and listens only to this policy.
  ps(`$k = 'HKLM:\\SOFTWARE\\Policies\\Microsoft\\Edge\\WebView2\\AdditionalBrowserArguments'
    New-Item $k -Force | Out-Null; Set-ItemProperty $k 'urooj.exe' '--remote-debugging-port=${PORT}'`)

  // First start.
  start()
  let { browser, page } = await connect()
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()) })
  check('the page has its own address', page.url().startsWith('https://tauri.localhost/'), page.url())
  check('the window shows', await until(visible, (v) => v))
  await page.getByText('Which tradition do you follow?').waitFor()
  picture('1-first-start')

  // A place where Dhuhr is about two minutes away.
  const settings = defaultSettings()
  const now = Date.now() / 1000
  let found: { place: Place; at: number; line: string; title: string } | null = null
  for (let longitude = -180; longitude <= 180 && !found; longitude += 0.05) {
    const place: Place = { name: 'Test', latitude: 20, longitude, timeZoneID: 'Etc/UTC', followsDevice: false }
    const entry = planEntries(now, place, settings).find((e) => e.id.endsWith('.dhuhr') && e.at > now + 120 && e.at < now + 185)
    if (entry) found = { place, ...entry }
  }
  if (!found) throw new Error('no place with Dhuhr soon')
  console.log('Dhuhr comes in', Math.round(found.at - now), 's:', found.line)
  await page.evaluate((s) => localStorage.setItem('urooj.web.v1', s), JSON.stringify({ settings, place: found.place, onboarded: true, language: 'en' }))
  await page.reload()
  await page.goto('https://tauri.localhost/#settings')
  await page.getByText('Turn on prayer alerts').click()
  const login = page.getByRole('switch', { name: 'Open Urooj when I log in' })
  check('alerts also turn on starting with Windows', await until(() => login.isChecked(), (v) => v), atLogIn())
  check('Windows will start it hidden', atLogIn().includes('--hidden'))
  await page.screenshot({ path: `${PICTURES}/2-settings.png` })
  for (const tab of ['today', 'qibla', 'calendar', 'guides', 'quran/112']) {
    await page.goto(`https://tauri.localhost/#${tab}`)
    await sleep(700)
    await page.screenshot({ path: `${PICTURES}/tab-${tab.replace('/', '-')}.png` })
  }
  check('the Quran opens', (await page.locator('main').innerText()).includes('أَحَدٌ'))
  // The recitations' ayah times and the translations come from these two (src/quran/).
  for (const url of ['https://mp3quran.net/api/v3/ayat_timing?surah=112&read=5', 'https://quranenc.com/api/v1/translations/list/en']) {
    const got = await page.evaluate((u) => fetch(u, { credentials: 'omit', referrerPolicy: 'no-referrer' }).then((r) => r.status, String), url)
    check(`the page may read ${new URL(url).host}`, got === 200, got)
  }
  check('no errors on the page', errors.length === 0, errors)
  await page.goto('https://tauri.localhost/#settings')

  // Links to the web open in the browser, not in Urooj.
  await page.evaluate(() => { const a = document.createElement('a'); a.href = 'https://sunnah.com/'; a.target = '_blank'; a.textContent = 'test link'; a.style.cssText = 'position:fixed;top:0;left:0;z-index:99'; document.body.append(a) })
  await page.getByText('test link').click()
  await sleep(1500)
  check('a link leaves Urooj where it is', page.url().startsWith('https://tauri.localhost/') && browser.contexts()[0]?.pages().length === 1)
  const inBrowser = () => ps(`Get-CimInstance Win32_Process | Where-Object { $_.Name -match 'msedge.exe|chrome.exe|firefox.exe|iexplore' -and $_.CommandLine -like '*sunnah.com*' } | ForEach-Object { $_.Name }`)
  const outside = await until(inBrowser, (v) => v !== '', 10)
  check('and opens in the browser', outside !== '', outside)
  if (!outside) {
    picture('link')
    // The other way out of the page: an ordinary link.
    await page.evaluate(() => { location.href = 'https://sunnah.com/?same-window' })
    await sleep(3000)
    console.log('same window:', inBrowser(), page.url())
    console.log('log:', readFileSync(join(PICTURES, 'app.log'), 'utf8'))
    console.log(ps(`try { Start-Process 'https://sunnah.com/?by-hand' } catch { "by hand: $_" }; Start-Sleep 6
      Get-CimInstance Win32_Process | Where-Object { $_.Name -notmatch 'svchost|webview2' -and $_.CommandLine -match 'sunnah|edge|http' } | ForEach-Object { $_.Name + ' ' + $_.CommandLine.Substring(0, [Math]::Min(200, $_.CommandLine.Length)) }`))
    picture('link-by-hand')
  }

  // The alert comes with the window closed.
  closeWindow()
  check('closing hides the window', !(await until(visible, (v) => !v)))
  check('and Urooj keeps running', running() === 1, running())
  const wait = found.at - Date.now() / 1000
  check('there is still time before Dhuhr', wait > 5, Math.round(wait))
  check('nothing rings early', !notifications().includes('Dhuhr'))
  await sleep(Math.max(0, wait * 1000) + 2500)
  picture('3-alert')
  const shown = await until(notifications, (v) => v.includes(found.title), 10)
  check('the alert comes at its time', shown.includes(found.title), shown)
  await sleep(4000)
  check('once', notifications().split('<toast').length === 2)

  // Starting Urooj again only shows the window.
  start()
  check('a second start shows the window', await until(visible, (v) => v))
  check('without a second Urooj', (await until(running, (v) => v === 1)) === 1, running())
  picture('4-shown-again')

  // As after a restart of Windows.
  await browser.close().catch(() => {})
  ps('Stop-Process -Name urooj -Force')
  await until(running, (v) => v === 0)
  await sleep(2000)
  start('--hidden')
  ;({ browser, page } = await connect())
  await sleep(3000)
  check('started at log in, only the tray icon shows', running() === 1 && !visible())
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('urooj.web.v1') ?? '{}'))
  check('the settings are kept', saved.alerts === true && saved.place?.name === 'Test', saved)
  await sleep(3000)
  check('no second alert for the same prayer after a restart', notifications().split('<toast').length <= 2)

  // A crashed page comes back by itself, so that the alerts don't run out after some weeks.
  await browser.close().catch(() => {})
  ps('Stop-Process -Name urooj -Force')
  await until(running, (v) => v === 0)
  await sleep(2000)
  extra = IMPATIENT
  start('--hidden')
  ;({ browser, page } = await connect())
  const plan = join(process.env.LOCALAPPDATA!, ID, 'alerts.json')
  await sleep(3000)
  const before = statSync(plan).mtimeMs
  const cdp = await page.context().newCDPSession(page)
  cdp.send('Page.crash').catch(() => {})
  check('a crashed page is loaded again', (await until(() => statSync(plan).mtimeMs, (v) => v > before, 60)) > before)
  check('without showing the window', running() === 1 && !visible())
  await browser.close().catch(() => {})
  ps('Stop-Process -Name urooj -Force')
  await until(running, (v) => v === 0)
  await sleep(2000)
  extra = {}
  start('--hidden')
  ;({ browser, page } = await connect())

  // The switch turns it off again.
  start()
  await until(visible, (v) => v)
  await page.goto('https://tauri.localhost/#settings')
  await page.getByText('Open Urooj when I log in').click()
  check('starting with Windows can be turned off', (await until(atLogIn, (v) => v === '')) === '')

  await browser.close().catch(() => {})
  ps('Stop-Process -Name urooj -Force')
}

await main().catch((e) => {
  failed++
  console.error(e)
  try { picture('failed') } catch { /* no screen */ }
})
console.log(failed ? `${failed} failed` : 'all right')
process.exit(failed ? 1 : 0)

// Windows-only fullscreen / presentation detector using a fixed read-only
// PowerShell helper calling shell32!SHQueryUserNotificationState.
// No dynamic commands or stdin are accepted. Automatically disables on error.
import { spawn } from 'node:child_process'

const PS_SCRIPT = [
  'Add-Type -TypeDefinition @"',
  'using System;',
  'using System.Runtime.InteropServices;',
  'public static class QunsWatch {',
  '  [DllImport("shell32.dll")]',
  '  public static extern int SHQueryUserNotificationState(out int state);',
  '}',
  '"@',
  'while ($true) {',
  '  $s = 0',
  '  $hr = [QunsWatch]::SHQueryUserNotificationState([ref]$s)',
  '  if ($hr -eq 0) { [Console]::Out.WriteLine($s); [Console]::Out.Flush() }',
  '  Start-Sleep -Milliseconds 1500',
  '}',
].join('\n')

// QUNS_BUSY(2), QUNS_RUNNING_D3D_FULL_SCREEN(3), QUNS_PRESENTATION_MODE(4)
const FULLSCREEN_STATES = new Set([2, 3, 4])

export function createFullscreenWatcher(onChange) {
  let child = null
  let active = false
  let hidden = false
  let buf = ''

  function report(nextHidden) {
    if (nextHidden === hidden) return
    hidden = nextHidden
    onChange(hidden)
  }

  function stop() {
    active = false
    if (child) {
      try {
        child.kill()
      } catch {}
      child = null
    }
    report(false)
  }

  function start() {
    if (process.platform !== 'win32' || active) return
    active = true
    buf = ''
    try {
      const encoded = Buffer.from(PS_SCRIPT, 'utf16le').toString('base64')
      child = spawn(
        'powershell.exe',
        ['-NoProfile', '-NonInteractive', '-WindowStyle', 'Hidden', '-EncodedCommand', encoded],
        {
          stdio: ['ignore', 'pipe', 'ignore'],
          windowsHide: true,
        },
      )
      child.stdout.on('data', (chunk) => {
        if (!active) return
        buf += chunk.toString('ascii')
        let nl
        while ((nl = buf.indexOf('\n')) >= 0) {
          const line = buf.slice(0, nl).trim()
          buf = buf.slice(nl + 1)
          const code = Number(line)
          if (Number.isInteger(code) && code >= 1 && code <= 7) {
            report(FULLSCREEN_STATES.has(code))
          }
        }
      })
      child.once('error', () => stop())
      child.once('exit', () => {
        child = null
        if (active) stop()
      })
    } catch {
      stop()
    }
  }

  return {
    setEnabled(on) {
      if (on) start()
      else stop()
    },
    isHidden: () => hidden,
    stop,
  }
}

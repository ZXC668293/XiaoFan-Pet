// Main process only. Release metadata never supplies a shell command, output path or host.
import { createHash } from 'node:crypto'
import { open, mkdtemp, mkdir, readFile, unlink, copyFile } from 'node:fs/promises'
import { join } from 'node:path'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
const repo = 'ZXC668293/XiaoFan-Pet'
const api = 'https://api.github.com/repos/' + repo + '/releases?per_page=50'
const stable = /^v(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})\.(0|[1-9]\d{0,5})$/
const limit = 768 * 1024 * 1024
const requireOk = (ok) => {
  if (!ok) throw Error('未通过来源、格式或完整性检查')
}
const number = (v) =>
  stable.test(v)
    ? BigInt(
        v
          .slice(1)
          .split('.')
          .map((x) => x.padStart(6, '0'))
          .join(''),
      )
    : -1n
export function selectRelease(list, current, target) {
  requireOk(
    Array.isArray(list) &&
      number('v' + current) >= 0n &&
      ['Win64.zip', 'x86_64.AppImage', 'amd64.deb'].includes(target),
  )
  let candidate,
    highest = number('v' + current)
  for (const release of list) {
    const v = release.tag_name
    if (
      release.draft !== false ||
      release.prerelease !== false ||
      typeof v !== 'string' ||
      number(v) <= highest
    )
      continue
    const name = 'XiaoFan-' + v.slice(1) + '-' + target
    const asset = release.assets?.find((a) => a.name === name && a.state === 'uploaded')
    if (!asset) continue
    highest = number(v)
    candidate = { v, name, asset }
  }
  if (!candidate) return null
  const { v, name, asset } = candidate
  const url = 'https://github.com/' + repo + '/releases/download/' + v + '/' + name
  requireOk(
    asset.browser_download_url === url &&
      Number.isSafeInteger(asset.size) &&
      asset.size > 0 &&
      asset.size <= limit &&
      /^sha256:[a-f0-9]{64}$/.test(asset.digest),
  )
  return { v, name, url, size: asset.size, digest: asset.digest }
}
export async function latest(current, target, request = fetch) {
  const res = await request(api, {
    redirect: 'error',
    signal: AbortSignal.timeout(20000),
    headers: {
      Accept: 'application/vnd.github+json',
      'User-Agent': 'XiaoFan-Pet',
    },
  })
  if (!res.ok) throw Error('无法读取 GitHub 版本列表')
  const chunks = []
  let bytes = 0
  for await (const c of res.body) {
    bytes += c.length
    requireOk(bytes < 4194304)
    chunks.push(c)
  }
  return selectRelease(JSON.parse(Buffer.concat(chunks).toString('utf8')), current, target)
}
export async function download(item, root, request = fetch) {
  const signal = AbortSignal.timeout(15 * 60 * 1000)
  let url = item.url,
    res
  for (let n = 0; n < 4; n++) {
    res = await request(url, {
      signal,
      redirect: 'manual',
      headers: { 'Accept-Encoding': 'identity' },
    })
    if (res.status === 200) break
    await res.body?.cancel()
    requireOk([301, 302, 303, 307, 308].includes(res.status))
    const next = new URL(res.headers.get('location'))
    requireOk(
      next.protocol === 'https:' &&
        !next.username &&
        !next.password &&
        ['release-assets.githubusercontent.com', 'objects.githubusercontent.com'].includes(next.host),
    )
    url = next.href
  }
  if (res.status !== 200) throw Error('下载失败')
  await mkdir(root, { recursive: true })
  const dir = await mkdtemp(join(root, item.v + '-'))
  const path = join(dir, item.name)
  const file = await open(path, 'wx', 0o600)
  let bytes = 0,
    valid = false
  const hash = createHash('sha256')
  try {
    for await (const chunk of res.body) {
      bytes += chunk.length
      requireOk(bytes <= item.size)
      hash.update(chunk)
      await file.writeFile(chunk)
    }
    requireOk(bytes === item.size && 'sha256:' + hash.digest('hex') === item.digest)
    await file.sync()
    valid = true
  } finally {
    await file.close()
    if (!valid) await unlink(path).catch(() => {})
  }
  return { path, dir }
}
// A fixed local script. Use the system ZIP library and reject links, unsafe names,
// reparse attributes and existing files. Hash the locked stream before extraction.
const extract = String.raw`
$ErrorActionPreference='Stop'
Add-Type -AssemblyName System.IO.Compression
$f=[IO.File]::OpenRead($env:XF_PACKAGE)
try {
$h=[Security.Cryptography.SHA256]::Create().ComputeHash($f)
if([BitConverter]::ToString($h).Replace('-','') -ne $env:XF_SHA){throw 'digest'}
$f.Position=0
$zip=[IO.Compression.ZipArchive]::new($f,[IO.Compression.ZipArchiveMode]::Read)
if($zip.Entries.Count -gt 3000){throw 'count'}
$total=0L
foreach($e in $zip.Entries){
 $parts=$e.FullName.Split('/')
 if($parts.Count -lt 2 -or $parts[0] -cne '小梵桌宠' -or ($e.ExternalAttributes -band 1024) -or (($e.ExternalAttributes -shr 16) -band 61440) -eq 40960){throw 'entry'}
 foreach($p in $parts){
  if($p -notmatch '^[A-Za-z0-9_一-鿿][A-Za-z0-9_.一-鿿 -]*$' -or $p -match '[ .]$|^(aux|con|prn|nul|lpt\d|com\d)(\.|$)'){throw 'path'}
 }
 $total+=$e.Length
 if($total -gt 1800MB){throw 'budget'}
 $out=[IO.Path]::Combine($env:XF_DIR,$e.FullName)
 [void][IO.Directory]::CreateDirectory([IO.Path]::GetDirectoryName($out))
 $src=$e.Open()
 try{
  $dst=[IO.File]::Open($out,[IO.FileMode]::CreateNew)
  try{
   $buf=New-Object byte[] 131072
   while(($len=$src.Read($buf,0,$buf.Length)) -gt 0){
    if($dst.Position+$len -gt $e.Length){throw 'size'}
    $dst.Write($buf,0,$len)
   }
   if($dst.Position -ne $e.Length){throw 'length'}
  }finally{$dst.Dispose()}
 }finally{$src.Dispose()}
}
$zip.Dispose()
}finally{$f.Dispose()}
`
export async function unpack({ path, dir }, item) {
  await promisify(execFile)(
    join(process.env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe'),
    [
      '-NoLogo',
      '-NonInteractive',
      '-NoProfile',
      '-EncodedCommand',
      Buffer.from(extract, 'utf16le').toString('base64'),
    ],
    {
      windowsHide: true,
      timeout: 180000,
      env: {
        ...process.env,
        XF_PACKAGE: path,
        XF_DIR: dir,
        XF_SHA: item.digest.slice(7),
      },
    },
  )
  const base = join(dir, '小梵桌宠')
  const pkg = JSON.parse(await readFile(join(base, 'resources', 'app', 'package.json'), 'utf8'))
  requireOk(pkg.name === 'xiaofan-nocturne' && pkg.main === 'main.cjs' && 'v' + pkg.version === item.v)
  for (const name of ['resources/app/main.cjs', '小梵桌宠.exe']) {
    const check = await open(join(base, name), 'r')
    try {
      requireOk((await check.stat()).size > 0)
    } finally {
      await check.close()
    }
  }
  return join(base, '小梵桌宠.exe')
}
export function updateMenu(
  { app, shell, dialog, prefsFile, remember, settings, refresh },
  { platform = process.platform, appImage = process.env.APPIMAGE } = {},
) {
  const win = platform === 'win32'
  const target = win ? 'Win64.zip' : appImage ? 'x86_64.AppImage' : 'amd64.deb'
  const show = (message, detail, buttons = ['知道了']) =>
    dialog.showMessageBox({
      type: 'info',
      title: '小梵桌宠 · 更新',
      message,
      detail,
      buttons,
      cancelId: buttons.length - 1,
      defaultId: buttons.length - 1,
      noLink: true,
    })
  let busy = false,
    closed = false
  async function check(auto) {
    if (closed || busy || (auto && (!settings.auto || Date.now() - settings.last < 86400000))) return
    busy = true
    let accepted = false
    settings.last = Date.now()
    remember()
    try {
      const item = await latest(app.getVersion(), target)
      if (closed || (auto && !settings.auto)) return
      if (!item) {
        if (!auto)
          await show('没有可用的新版本', '当前 v' + app.getVersion() + ' · 已检查 GitHub 正式版 ' + target)
        return
      }
      const choice = await show(
        '发现小梵桌宠 ' + item.v,
        item.name +
          ' · ' +
          Math.ceil(item.size / 1048576) +
          ' MB\n从 GitHub 下载并核对 SHA-256。' +
          (win
            ? '自动解压到独立目录，保留旧版。Windows 程序未签名。'
            : appImage
              ? '下载后请检查文件并自行授予执行权限，确认后再打开。旧文件会保留。'
              : '下载后请使用系统安装器升级。桌宠不会自动安装软件。'),
        ['下载更新', '稍后'],
      )
      if (choice.response !== 0 || closed) return
      accepted = true
      const files = await download(item, join(app.getPath('downloads'), 'XiaoFan-Updates'))
      if (!win) {
        shell.showItemInFolder(files.path)
        return
      }
      const exe = await unpack(files, item)
      await copyFile(prefsFile, join(files.dir, 'preferences.backup.json')).catch((e) => {
        if (e.code !== 'ENOENT') throw e
      })
      if (closed) return
      const result = await show(
        '已校验并解压 ' + item.v,
        '新程序位于 ' +
          exe +
          '\n下次从新目录启动。回退时退出新版并打开原程序。校验仅证明文件与 GitHub 附件一致。',
        ['切换到新版', '打开目录', '暂不切换'],
      )
      if (result.response === 1) shell.showItemInFolder(exe)
      if (result.response === 0) {
        app.relaunch({ execPath: exe, args: [] })
        app.quit()
      }
    } catch {
      if (!closed && (!auto || accepted))
        await show(
          '本次未更新',
          '请检查网络、磁盘空间和官方发布包。只接受符合命名规则、有 SHA-256 的正式版。原程序可继续使用。',
        )
    } finally {
      busy = false
      if (!closed) refresh()
    }
  }
  const timer = setInterval(() => void check(true), 30 * 60000)
  app.once('before-quit', () => {
    closed = true
    clearInterval(timer)
  })
  const first = setTimeout(() => void check(true), 15000)
  app.once('before-quit', () => clearTimeout(first))
  return () => [
    {
      label: busy ? '正在检查或下载…' : '检查更新 · v' + app.getVersion(),
      enabled: !busy,
      click: () => void check(false),
    },
    {
      label: '每天自动检查更新 · 访问 GitHub',
      type: 'checkbox',
      checked: settings.auto,
      click: (i) => {
        settings.auto = i.checked
        remember()
        if (i.checked) void check(true)
      },
    },
  ]
}

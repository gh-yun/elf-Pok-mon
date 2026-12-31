# 只从程序实际入口和明确的资源清单收集文件。不要递归复制整个工程。
param([switch]$WebOnly)
$ErrorActionPreference = 'Stop'
Set-StrictMode -Version Latest
trap {
    Write-Host ('打包未完成。'+$_.Exception.Message) -ForegroundColor Red
    exit 1
}
Add-Type -AssemblyName System.IO.Compression.FileSystem
Add-Type -AssemblyName System.IO.Compression
$root = [IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$outDir = Join-Path $root '发行'
$files = [ordered]@{}
$utf8 = [Text.UTF8Encoding]::new($false, $true)
function Add-GameFile([string]$relative) {
    if ($files.Contains($relative)) { return }
    $path = $root
    foreach ($part in $relative.Split('/')) {
        if ($part -in @('', '.', '..') -or $part -match '[:\\]') { throw "无效的发行路径 $relative" }
        $path = Join-Path $path $part
        if (-not (Test-Path -LiteralPath $path)) { throw "缺少文件 $relative" }
        if ((Get-Item -LiteralPath $path -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) {
            throw "发行文件不能使用链接 $relative"
        }
    }
    if (-not [IO.File]::Exists($path) -or (Get-Item -LiteralPath $path).Length -eq 0) { throw "文件为空或不可用 $relative" }
    $files[$relative] = $path
}
function Get-StreamDigest([IO.Stream]$stream) {
    $hash = [Security.Cryptography.SHA256]::Create()
    try { return [BitConverter]::ToString($hash.ComputeHash($stream)).Replace('-','') }
    finally { $hash.Dispose(); $stream.Dispose() }
}

Add-GameFile '开始前读我.txt'
$guide = [IO.File]::ReadAllText($files['开始前读我.txt'], $utf8)
if ($guide -notmatch '(?m)^单机试玩版\s+(\d+(?:\.\d+){1,3})(?=\s|$)') { throw '请检查开始前读我.txt 的试玩版本号。' }
$version = $Matches[1]
Add-GameFile 'game/index.html'
$html = [IO.File]::ReadAllText($files['game/index.html'], $utf8)
$refs = [regex]::Matches($html, '(?i)<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*["'']([^"'']+)["'']')
foreach ($ref in $refs) {
    $name = ($ref.Groups[1].Value -split '[?#]')[0]
    if ($name -notmatch '^[\w.-]+\.(js|css)$') { throw "请检查入口引用 $name" }
    Add-GameFile "game/$name"
}
if (-not $files.Contains('game/main.js') -or -not $files.Contains('game/style.css')) { throw '入口缺少主脚本或样式表。' }

# 共享离线缓存的资源清单，避免浏览器和桌面包收录不同的图集。
$worker = [IO.File]::ReadAllText((Join-Path $root 'game/sw.js'), $utf8)
if ($worker -notmatch '(?m)^const art=(\[[^\]]+\]);') { throw '找不到离线资源清单。' }
$art = $Matches[1] | ConvertFrom-Json
foreach ($name in $art) { if ($name -notmatch '^[\w-]+$') { throw "资源名无效 $name" } }
foreach ($name in $art) { Add-GameFile "game/art/$name.png" }
foreach ($extra in Get-ChildItem -LiteralPath (Join-Path $root 'game/art') -File) {
    if (-not $files.Contains("game/art/$($extra.Name)")) {
        Write-Warning "已跳过未登记的美术文件 $($extra.Name)。如属正式资源，请在 game/sw.js 的 art 清单登记。"
    }
}
$node = Get-Command node.exe -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
foreach ($name in $files.Keys) {
    if ($name -notmatch '\.(js|css)$') { continue }
    $content = [IO.File]::ReadAllText($files[$name], $utf8)
    foreach ($match in [regex]::Matches($content,'art/[\w.-]+\.png')) {
        if (-not $files.Contains('game/'+$match.Value)) { throw "未登记资源 $($match.Value)" }
    }
    if ($node -and $name.EndsWith('.js')) {
        & $node.Source --check $files[$name]
        if ($LASTEXITCODE) { throw "脚本检查失败 $name" }
    }
}
if (-not $node) { Write-Warning '未安装 Node.js，跳过脚本语法检查。' }

$null = [IO.Directory]::CreateDirectory($outDir)
if ((Get-Item -LiteralPath $outDir -Force).Attributes -band [IO.FileAttributes]::ReparsePoint) { throw '请使用本地发行目录。' }
$target = Join-Path $outDir "溪桥镇-v$version-Windows-x64.zip"
$id = [Guid]::NewGuid().ToString('N')
# 直接构建可双击的单文件网页版。二进制图片保存在非执行脚本中，
# 页面加载后转成可复用的 Blob URL，避免把整张图集反复拷贝到每个宠物元素上。
$web = Join-Path $outDir "溪桥镇-v$version-网页版.html"
$webTmp = Join-Path $outDir "$id.web.partial"
$decoder = @'
<script>
(()=>{
 const artwork=window.creekArtwork=Object.create(null);
 for(const node of document.querySelectorAll('script[data-creek-art]')){
  const name=node.dataset.creekArt;
  const raw=atob(node.textContent),bytes=new Uint8Array(raw.length);
  for(let i=0;i<bytes.length;i++)bytes[i]=raw.charCodeAt(i);
  const url=URL.createObjectURL(new Blob([bytes],{type:'image/png'}));
  artwork[name]=url;
  document.documentElement.style.setProperty('--creek-'+name,'url("'+url+'")');
  node.remove()
 }
})();
</script>
'@
try {
    $inline = [regex]::Replace($html,'(?i)<(?:script|link)\b[^>]*?\b(?:src|href)\s*=\s*["'']([^"'']+)["''][^>]*>(?:\s*</script>)?', [Text.RegularExpressions.MatchEvaluator]{
        param($match)
        $name = ($match.Groups[1].Value -split '[?#]')[0]
        $code = [IO.File]::ReadAllText($files["game/$name"], $utf8)
        if ($name.EndsWith('.css')) {
            $code = $code -replace 'url\(["'']?art/([\w-]+)\.png["'']?\)','var(--creek-$1)'
            return "<style>`n$code`n</style>"
        }
        if ($code -match '</script') { throw "脚本内含未转义的结束标签 $name" }
        return "<script>`n$code`n</script>"
    })
    $split = $inline.IndexOf('<script>')
    if ($split -lt 0 -or $inline -match '<script[^>]+\bsrc=|<link[^>]+stylesheet|url\(.?art/') { throw '网页仍有外部脚本、样式或图片依赖。' }
    $writer = [IO.StreamWriter]::new($webTmp,$false,$utf8)
    try {
        $writer.Write($inline.Substring(0,$split))
        foreach ($name in $art) {
            $bytes = [IO.File]::ReadAllBytes($files["game/art/$name.png"])
            $writer.Write("<script type='application/octet-stream' data-creek-art='$name'>")
            $writer.Write([Convert]::ToBase64String($bytes))
            $writer.WriteLine('</script>')
        }
        $writer.WriteLine($decoder)
        $writer.Write($inline.Substring($split))
    } finally { $writer.Dispose() }
    if ([IO.File]::Exists($web)) {
        [IO.File]::Replace($webTmp,$web,[Management.Automation.Language.NullString]::Value)
    } else { [IO.File]::Move($webTmp,$web) }
    Write-Host '网页版已生成。只需发送这一个 HTML 文件，接收后保存到本地，用浏览器打开即可。'
    Write-Host $web -ForegroundColor Green
} finally {
    if ([IO.File]::Exists($webTmp)) { [IO.File]::Delete($webTmp) }
}
if ($WebOnly) { return }

foreach ($name in 'Microsoft.Web.WebView2.Core.dll','Microsoft.Web.WebView2.WinForms.dll','WebView2Loader.dll','LICENSE.txt','NOTICE.txt') {
    Add-GameFile "runtime/$name"
}
$temp = Join-Path ([IO.Path]::GetTempPath()) "CreekBuild-$id"
$partial = Join-Path $outDir "$id.partial"
$list = Join-Path $temp 'files.sha256'
$exe = Join-Path $temp '溪桥镇.exe'
$null = [IO.Directory]::CreateDirectory($temp)
try {
    $digests = @{}
    $entries = foreach ($name in $files.Keys) {
        $digests[$name] = Get-StreamDigest ([IO.File]::OpenRead($files[$name]))
        if ($name -notmatch '\.txt$') { "$($digests[$name]) $name" }
    }
    [IO.File]::WriteAllLines($list, [string[]]$entries, $utf8)
    & (Join-Path $PSScriptRoot 'build.ps1') -OutputPath $exe -IntegrityList $list | Out-Null
    $files['溪桥镇.exe'] = $exe
    $digests['溪桥镇.exe'] = Get-StreamDigest ([IO.File]::OpenRead($exe))

    $zip = [IO.Compression.ZipFile]::Open($partial, [IO.Compression.ZipArchiveMode]::Create,[Text.Encoding]::UTF8)
    try {
        foreach ($name in $files.Keys) {
            $null = [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,$files[$name],"溪桥镇/$name",[IO.Compression.CompressionLevel]::Fastest)
        }
    } finally { $zip.Dispose() }

    # 逐项解压校验，成功后再替换同版本旧包。中途缺件或源码变化不会发布半成品。
    $zip = [IO.Compression.ZipFile]::OpenRead($partial)
    try {
        if ($zip.Entries.Count -ne $files.Count) { throw '发行包文件数量错误。' }
        foreach ($name in $files.Keys) {
            $entry = $zip.GetEntry("溪桥镇/$name")
            if (-not $entry -or (Get-StreamDigest $entry.Open()) -ne $digests[$name]) { throw "校验失败，请重新打包 $name" }
        }
    } finally { $zip.Dispose() }
    if ([IO.File]::Exists($target)) {
        [IO.File]::Replace($partial, $target, [Management.Automation.Language.NullString]::Value)
    } else { [IO.File]::Move($partial, $target) }
    Write-Host "Windows 离线版已生成，已校验 $($files.Count) 个文件。"
    Write-Host $target -ForegroundColor Green
} finally {
    foreach ($item in $partial,$list,$exe) {
        if ([IO.File]::Exists($item)) { [IO.File]::Delete($item) }
    }
    [IO.Directory]::Delete($temp, $false)
}

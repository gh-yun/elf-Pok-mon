param([string]$OutputPath, [string]$IntegrityList)
$ErrorActionPreference='Stop'
$Root=[IO.Path]::GetFullPath((Join-Path $PSScriptRoot '..'))
$Runtime=Join-Path $Root 'runtime'
$Compiler=Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319\csc.exe'
$Exe=if($OutputPath){ $OutputPath }else{ Join-Path $Root '溪桥镇.exe' }
$Resources=@()
if($IntegrityList){ $Resources+="/resource:$IntegrityList,Creek.ReleaseFiles" }
$Icon=Join-Path $PSScriptRoot 'game.ico'
$Manifest=Join-Path $PSScriptRoot 'game.manifest'
$Source=Join-Path $PSScriptRoot 'Launcher.cs'
$Core=Join-Path $Runtime 'Microsoft.Web.WebView2.Core.dll'
$Forms=Join-Path $Runtime 'Microsoft.Web.WebView2.WinForms.dll'
$diagnostics = & $Compiler @Resources /nologo /target:winexe /platform:x64 /optimize+ /codepage:65001 /utf8output "/reference:$Core" "/reference:$Forms" /reference:System.Web.Extensions.dll /reference:System.Windows.Forms.dll /reference:System.Drawing.dll "/win32icon:$Icon" "/win32manifest:$Manifest" "/out:$Exe" $Source
if($LASTEXITCODE -ne 0){throw ("启动器编译失败。" + [Environment]::NewLine + ($diagnostics -join [Environment]::NewLine))}
Get-Item -LiteralPath $Exe | Select-Object FullName,Length

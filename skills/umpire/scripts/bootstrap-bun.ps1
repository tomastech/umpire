param([switch]$ApplyInstall)
$ErrorActionPreference = 'Stop'
$version = '1.4.4'
$dir = Join-Path $env:USERPROFILE ".umpire\runtime\bun-$version"
$target = Join-Path $dir 'bun.exe'
$homeBin = if ($env:BUN_INSTALL) { $env:BUN_INSTALL } else { Join-Path $env:USERPROFILE '.bun' }
$bundled = Join-Path $PSScriptRoot '..\..\..\runtime\bin\bun.exe'
$paths = @($bundled) + @(Get-Command bun.exe,bun.cmd -CommandType Application -ErrorAction SilentlyContinue | ForEach-Object { $_.Source })
foreach ($path in ($paths + $target + (Join-Path $homeBin 'bin\bun.exe'))) {
    if (!(Test-Path -LiteralPath $path -PathType Leaf)) { continue }
    try {
        $found = & $path --version 2>$null
        if ($LASTEXITCODE -eq 0 -and $found -is [string] -and $found -match '^[0-9]+\.[0-9]+\.[0-9]+$' -and [version]$found -ge [version]$version) { Write-Output $path; exit 0 }
    } catch { continue }
}
$cpu = if ($env:PROCESSOR_ARCHITEW6432) { $env:PROCESSOR_ARCHITEW6432 } else { $env:PROCESSOR_ARCHITECTURE }
$arch = switch ($cpu) {
    'ARM64' { 'aarch64' }
    'AMD64' { 'x64-baseline' }
    default { throw 'Unsupported CPU. Install Bun from bun.com/docs/installation.' }
}
$asset = "bun-windows-$arch"
$url = "https://github.com/oven-sh/bun/releases/download/bun-v$version/$asset.zip"
$line = Get-Content -LiteralPath (Join-Path $PSScriptRoot "bun-$version.sha256") | Where-Object { $_.EndsWith("  $asset.zip") }
$expected = ($line -split ' ')[0]
if ($expected -notmatch '^[a-f0-9]{64}$') { throw "No pinned checksum for $asset" }
if (!$ApplyInstall) {
    Write-Output "Download $url, verify SHA-256 $expected and install privately at $target. Repeat with -ApplyInstall to approve."
    exit 0
}
$tmp = Join-Path $dir ([guid]::NewGuid().ToString())
New-Item -ItemType Directory -Path $tmp -Force | Out-Null
try {
    $zip = Join-Path $tmp 'bun.zip'
    Invoke-WebRequest -UseBasicParsing -Uri $url -OutFile $zip -TimeoutSec 180
    $sha = [System.Security.Cryptography.SHA256]::Create()
    try {
        $stream = [System.IO.File]::OpenRead($zip)
        try {
            $actual = [System.BitConverter]::ToString($sha.ComputeHash($stream)).Replace('-', '')
        } finally {
            $stream.Dispose()
        }
    } finally {
        $sha.Dispose()
    }
    if ($actual -ne $expected) { throw 'Bun checksum mismatch. Installation stopped.' }
    Add-Type -AssemblyName System.IO.Compression.FileSystem
    [System.IO.Compression.ZipFile]::ExtractToDirectory($zip, $tmp)
    $exe = Join-Path $tmp "$asset\bun.exe"
    if ((& $exe --version) -ne $version -or $LASTEXITCODE -ne 0) { throw 'Unexpected Bun version' }
    Move-Item -LiteralPath $exe -Destination $target -Force
    Write-Output $target
} finally {
    Remove-Item -LiteralPath $tmp -Recurse -Force
}

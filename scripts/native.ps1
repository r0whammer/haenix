# Build in a per-checkout directory. No WSL, Linux service or machine-wide installs.
param([switch]$BuildOnly, [switch]$SmokeTest)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
if (-not [Environment]::Is64BitProcess -or $env:PROCESSOR_ARCHITECTURE -ne 'AMD64') {
    throw 'The Windows desktop build requires x64 Windows.'
}
$homeDir = Join-Path $env:LOCALAPPDATA 'Haenix'
$tools = Join-Path $homeDir 'tools'
$utf8 = New-Object System.Text.UTF8Encoding($false)
$hash = [Security.Cryptography.SHA256]::Create()
$checkout = [BitConverter]::ToString($hash.ComputeHash($utf8.GetBytes($PWD.Path))).Replace('-', '').Substring(0,16)
$out = Join-Path $homeDir "builds\$checkout"
if ($SmokeTest) { $out += '-test' }
$assets = Join-Path $out 'assets'
New-Item -ItemType Directory -Force -Path $tools,$assets | Out-Null

function Get-PinnedArchive($Name, $Url, $Digest) {
    $archive = Join-Path $tools $Name
    if (!(Test-Path -LiteralPath $archive) -or (Get-FileHash -LiteralPath $archive).Hash -ne $Digest) {
        Write-Host "Downloading $Name"
        $tmp = "$archive.$PID"
        try {
            curl.exe -fsSL --retry 2 -o $tmp $Url
            if ($LASTEXITCODE -ne 0 -or (Get-FileHash -LiteralPath $tmp).Hash -ne $Digest) {
                throw "Could not verify $Name"
            }
            Move-Item -LiteralPath $tmp -Destination $archive -Force
        } finally {
            if (Test-Path -LiteralPath $tmp) { Remove-Item -LiteralPath $tmp }
        }
    }
    return $archive
}
function Get-DesktopSdk($Dir, $Name, $Url, $Digest, $Prefix = '', $Files = @()) {
    $target = Join-Path $tools $Dir
    $stamp = Join-Path $target '.ready'
    $missing = $Files | Where-Object { !(Test-Path -LiteralPath (Join-Path $target $_) -PathType Leaf) }
    if ($missing -or !(Test-Path -LiteralPath $stamp) -or [IO.File]::ReadAllText($stamp).Trim() -ne $Digest) {
        $archive = Get-PinnedArchive $Name $Url $Digest
        New-Item -ItemType Directory -Force -Path $target | Out-Null
        $tarArgs = @()
        if ($Prefix) {
            $tarArgs = @('--strip-components', '1') + @($Files | ForEach-Object { "$Prefix/$_" })
        }
        tar.exe -xf $archive -C $target @tarArgs
        if ($LASTEXITCODE -ne 0) { throw "Could not unpack $Name" }
        Set-Content -LiteralPath $stamp -Value $Digest
    }
    return $target
}
$bloodVersion = '0.0.30'
$bloodDir = Get-DesktopSdk "blood-$bloodVersion" "blood-$bloodVersion.zip" `
    "https://github.com/anomalyco/blood/releases/download/v$bloodVersion/blood-$bloodVersion-windows-x86_64.zip" `
    'cd2afe5aeeb4a63d72cf7800b27bb349a99b069ddbae7592852778dbf9fddbec'
$blood = Join-Path $bloodDir 'bin\blood.exe'
$webviewVersion = '1.0.4443.33'
$sdk = Get-DesktopSdk "webview-$webviewVersion" "webview-$webviewVersion.zip" `
    "https://api.nuget.org/v3-flatcontainer/microsoft.web.webview2/$webviewVersion/microsoft.web.webview2.$webviewVersion.nupkg" `
    'a570cb0767db31c525040c4f889aa32cedbd71ff92d5fc2e0e98b85f9530d44b'

# The Windows x64 archive includes both linker names. Extract only the three tools.
$llvmVersion = '23.1.7'
$llvmPackage = "clang+llvm-$llvmVersion-x86_64-pc-windows-msvc"
$llvmDir = Get-DesktopSdk "llvm-$llvmVersion" "llvm-$llvmVersion.tar.xz" `
    "https://github.com/llvm/llvm-project/releases/download/llvmorg-$llvmVersion/$llvmPackage.tar.xz" `
    '3e54d03209f260e806a303304766ce1c8451b931f846fbfb94938416c632eac0' `
    -Prefix $llvmPackage -Files @('bin/clang.exe', 'bin/lld-link.exe', 'bin/wasm-ld.exe')
$llvm = Join-Path $llvmDir 'bin'
$env:Path = "$llvm;$env:Path"
$env:BLOOD_CC = "$llvm\clang.exe"
$env:BLOOD_WASM_LD = "$llvm\wasm-ld.exe"
$env:BLOOD_STD_STORE = "$bloodDir\share\blood\std-store"
$lock = [IO.File]::Open("$out\building", 'OpenOrCreate', 'ReadWrite', 'None')
try {
    function Build-Blood($Source, $OutputFile, $BuildArgs) {
        $inputs = Get-ChildItem -Path $Source -File -Filter '*.blood' | Sort-Object Name
        $digest = ((Get-FileHash -LiteralPath ($inputs.FullName + @("$PWD\package.blood", "$PSScriptRoot\native.ps1"))).Hash -join '')
        if ((Test-Path $OutputFile) -and (Test-Path "$OutputFile.stamp") -and (Get-Content -Raw "$OutputFile.stamp").Trim() -eq $digest) { return }
        & $blood build @BuildArgs -o $OutputFile
        if ($LASTEXITCODE -ne 0) { throw 'Blood build failed. Check Visual Studio C++ Build Tools and the Windows SDK.' }
        Set-Content -LiteralPath "$OutputFile.stamp" -Value $digest
    }
    Build-Blood 'src' "$out\haenix-core.exe" @('haenix.transport.main')
    Push-Location web
    try { Build-Blood '.' "$assets\app.wasm" @('--emit','cdylib','--target','wasm32-unknown-unknown') }
    finally { Pop-Location }

    foreach ($ext in 'js','css') {
        $parts = @(Get-Content web\assets.list | Where-Object { $_.EndsWith(".$ext") })
        $content = foreach ($item in $parts) { [IO.File]::ReadAllText("$PWD\web\$item") }
        [IO.File]::WriteAllText("$assets\$($parts[0])", ($content -join [Environment]::NewLine), $utf8)
    }
    Copy-Item web\mark.svg $assets
    Copy-Item scripts\packages\packages.tsv.gz,scripts\packages\options.jsonl.gz,scripts\packages\PACKAGES-NOTICES.txt $assets
    Copy-Item flake.lock,nix\rehearse.nix $assets
    $styles = foreach ($part in 'composer','accounts','people','packages','explorer','machines','layers','impact','deployment','inventory','setups') {
        [IO.File]::ReadAllText("$PWD\web\$part.css")
    }
    $styles = $styles -join [Environment]::NewLine
    [IO.File]::WriteAllText("$assets\composer.css", $styles, $utf8)
    $page = [IO.File]::ReadAllText("$PWD\web\index.html").Replace('<body>', '<body data-launch="native">').Replace('<section id="login"', '<section hidden id="login"')
    [IO.File]::WriteAllText("$assets\index.html", $page, $utf8)
    $welcome = [IO.File]::ReadAllText("$PWD\web\welcome.html").Replace('@APP_CSS@', [IO.File]::ReadAllText("$PWD\web\app.css")).Replace('@MARK@', [IO.File]::ReadAllText("$PWD\web\mark.svg"))
    [IO.File]::WriteAllText("$out\welcome.html", $welcome, $utf8)

    $references = foreach ($part in 'Core','WinForms') {
        $dll = "Microsoft.Web.WebView2.$part.dll"
        Copy-Item "$sdk\lib\net462\$dll" $out
        "/reference:$out\$dll"
    }
    Copy-Item "$sdk\runtimes\win-x64\native\WebView2Loader.dll" $out
    Copy-Item "$sdk\LICENSE.txt" "$out\WebView2-LICENSE.txt"
    Copy-Item "$bloodDir\LICENSE","$bloodDir\THIRD-PARTY-NOTICES.md","$bloodDir\UNICODE-LICENSE.txt" $out
    $csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
    $app = "$out\Haenix.exe"
    $extra = @()
    if ($SmokeTest) { $extra = @('/define:SMOKE'); Copy-Item tests\native-window.js $out }
    & $csc /nologo /target:winexe /platform:x64 /reference:System.Web.Extensions.dll @references @extra "/out:$app" scripts\Window.cs
    if ($LASTEXITCODE -ne 0) { throw 'Windows host compilation failed' }
} finally { $lock.Dispose() }
Write-Host "Built $app"
if (!$BuildOnly) {
    $process = Start-Process -FilePath $app -WorkingDirectory $out -WindowStyle $(if ($SmokeTest) {'Hidden'} else {'Normal'}) -PassThru -Wait
    if ($process.ExitCode -ne 0) { throw "Haenix exited with status $($process.ExitCode)" }
}

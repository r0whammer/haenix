# Local development APK only. Build Blood in the locked Ubuntu shell, then
# use the installed Windows SDK. No Gradle downloads or release credentials.
param(
    [string] $Sdk = "$env:LOCALAPPDATA\Android\Sdk",
    [string] $Jdk = "$Sdk\jdk-17",
    [switch] $Deliver,
    [string] $Address,
    [string] $NodePath
)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$tools = "$Sdk\build-tools\35.0.0"
$platform = "$Sdk\platforms\android-35\android.jar"
$java = "$Jdk\bin\java.exe"
foreach ($file in @($platform,$java,"$Jdk\bin\javac.exe","$tools\aapt2.exe","$tools\zipalign.exe",
                    "$tools\lib\apksigner.jar","$tools\lib\d8.jar")) {
    if (!(Test-Path -LiteralPath $file)) { throw "Missing Android build tool $file" }
}
function Invoke-AndroidTool([string] $Program, [string[]] $Arguments) {
    & $Program @Arguments
    if ($LASTEXITCODE -ne 0) { throw "$Program failed ($LASTEXITCODE)" }
}

function Get-DeliveryNetwork {
    $physical = (Get-NetAdapter -Physical | Where-Object Status -eq 'Up').ifIndex
    $private = (Get-NetConnectionProfile | Where-Object NetworkCategory -eq 'Private').InterfaceIndex
    $matchesLan = @(Get-NetIPAddress -AddressFamily IPv4 -AddressState Preferred | Where-Object {
        $_.InterfaceIndex -in $physical -and $_.InterfaceIndex -in $private -and !$_.SkipAsSource -and
        $_.IPAddress -match '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)' -and
        (!$Address -or $_.IPAddress -eq $Address)
    })
    if (!$matchesLan.Count) { throw 'Connect to a trusted Private Wi-Fi or Ethernet network with a local IPv4 address.' }
    if ($matchesLan.Count -gt 1) { throw "Select the device network with -Address followed by one of $($matchesLan.IPAddress -join ', ')." }
    return $matchesLan[0]
}

function Get-DeliveryRevision {
    $commit = Invoke-AndroidTool git.exe @('rev-parse','--short=10','HEAD')
    if (Invoke-AndroidTool git.exe @('status','--porcelain')) { return "$commit-local" }
    return $commit
}

function Get-AndroidInputs {
    # HEAD and the dirty flag alone cannot detect further edits to a draft.
    $files = @(Get-ChildItem -LiteralPath 'src','android','web','scripts/packages' -Recurse -File -Force)
    $files += Get-Item -LiteralPath 'flake.nix','flake.lock','scripts/android.ps1','scripts/android-assets.sh',
        'scripts/android-wsl.sh','scripts/android-delivery.mjs','scripts/android-download.html'
    return (($files | Sort-Object FullName | ForEach-Object {
        $_.FullName + ':' + (Get-FileHash -LiteralPath $_.FullName).Hash
    }) -join "`n")
}

if ($Deliver) {
    if (!$NodePath) { $NodePath = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source }
    $node = Get-Item -LiteralPath $NodePath
    $signature = Get-AuthenticodeSignature -LiteralPath $node.FullName
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notlike 'CN=OpenJS Foundation,*' -or
        $node.Name -ne 'node.exe' -or [version]$node.VersionInfo.ProductVersion -lt [version]'24.2.0') {
        throw 'Use a signed Node.js 24.2 or newer Windows installation for Android delivery.'
    }
    $Address = (Get-DeliveryNetwork).IPAddress
    $revision = Get-DeliveryRevision
    $inputs = Get-AndroidInputs
    $branch = Invoke-AndroidTool git.exe @('rev-parse','--abbrev-ref','HEAD')
    Write-Host "Building Haenix from $branch ($revision)"
}

$base = Join-Path $env:LOCALAPPDATA 'Haenix\Android'
$build = Join-Path $base ([Guid]::NewGuid().ToString('N'))
$classes = "$build\classes"
$source = "$build\io\github\r0whammer\haenix\local"
New-Item -ItemType Directory -Path $classes -Force | Out-Null
$key = "$base\development.p12"
$password = "$base\development.dpapi"
$lock = [IO.File]::Open("$base\building", 'OpenOrCreate', 'ReadWrite', 'None')
try {
    $target = Invoke-AndroidTool wsl.exe @('-d','Ubuntu','--exec','wslpath','-u',"$build\assets")
    Invoke-AndroidTool wsl.exe @('-d','Ubuntu','--exec','bash','-l','scripts/android-wsl.sh',$target)
    Invoke-AndroidTool "$tools\aapt2.exe" @('compile','--dir','android/res','-o',"$build\resources.zip")
    Invoke-AndroidTool "$tools\aapt2.exe" @('link','-I',$platform,'--manifest','android/AndroidManifest.xml',
        '-A',"$build\assets",'--java',$build,'-o',"$build\unsigned.apk","$build\resources.zip")
    Invoke-AndroidTool "$Jdk\bin\javac.exe" @('--release','8','-encoding','UTF-8','-classpath',$platform,
        '-d',$classes,"$source\R.java",'android/MainActivity.java')
    Invoke-AndroidTool "$Jdk\bin\jar.exe" @('cf',"$build\host.jar",'-C',$classes,'.')
    Invoke-AndroidTool $java @('-cp',"$tools\lib\d8.jar",'com.android.tools.r8.D8','--release',
        '--min-api','26','--lib',$platform,'--output',$build,"$build\host.jar")
    Invoke-AndroidTool "$Jdk\bin\jar.exe" @('uf',"$build\unsigned.apk",'-C',$build,'classes.dex')
    Invoke-AndroidTool "$tools\zipalign.exe" @('4',"$build\unsigned.apk","$build\aligned.apk")

    if ($Deliver -and ((Get-DeliveryRevision) -ne $revision -or (Get-AndroidInputs) -cne $inputs)) {
        throw 'Checkout changed while building. Run delivery again.'
    }

    # Keep one development signer per Windows user so local updates can
    # preserve app data. Neither the key nor a plaintext password enters Git.
    if (!(Test-Path -LiteralPath $key)) {
        $bytes = New-Object byte[] 32
        [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
        $env:HAENIX_APK_PASSWORD = [Convert]::ToBase64String($bytes)
        ConvertTo-SecureString $env:HAENIX_APK_PASSWORD -AsPlainText -Force |
            ConvertFrom-SecureString | Set-Content -LiteralPath $password
        Invoke-AndroidTool "$Jdk\bin\keytool.exe" @('-genkeypair','-storetype','PKCS12','-keystore',$key,
            '-storepass:env','HAENIX_APK_PASSWORD','-alias','local','-keyalg','RSA','-keysize','3072',
            '-validity','3650','-dname','CN=Haenix Local Development')
    } else {
        $secret = Get-Content -LiteralPath $password | ConvertTo-SecureString
        $env:HAENIX_APK_PASSWORD = [Net.NetworkCredential]::new('', $secret).Password
    }
    $apk = "$build\Haenix.apk"
    Invoke-AndroidTool $java @('-jar',"$tools\lib\apksigner.jar",'sign','--ks',$key,'--ks-pass',
        'env:HAENIX_APK_PASSWORD','--out',$apk,"$build\aligned.apk")
    Remove-Item Env:HAENIX_APK_PASSWORD
    Invoke-AndroidTool $java @('-jar',"$tools\lib\apksigner.jar",'verify','--verbose','--print-certs',$apk)
    Invoke-AndroidTool "$tools\zipalign.exe" @('-c','4',$apk)
    $permissions = Invoke-AndroidTool "$tools\aapt2.exe" @('dump','permissions',$apk)
    if ($permissions -match 'uses-permission') { throw 'Unexpected APK permission' }
    $digest = (Get-FileHash -LiteralPath $apk).Hash
    $destination = "$base\Haenix.apk"
    Copy-Item -LiteralPath $apk -Destination $destination -Force
    Write-Host "Built $destination"
    Write-Host "SHA-256 $digest"
} finally {
    Remove-Item Env:HAENIX_APK_PASSWORD -ErrorAction SilentlyContinue
    $lock.Dispose()
    $resolved = (Resolve-Path -LiteralPath $build).Path
    if ((Split-Path -Parent $resolved) -eq $base -and (Split-Path -Leaf $resolved) -match '^[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $resolved -Recurse -Force
    }
}

# Release the build lock and remove signing inputs before starting the server.
if ($Deliver) {
    $network = Get-DeliveryNetwork
    Invoke-AndroidTool $node.FullName @('scripts/android-delivery.mjs', $network.IPAddress, $network.PrefixLength,
        $revision, $destination, $digest)
}

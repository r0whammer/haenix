# Local development APK only. Build Blood in the locked Ubuntu shell, then
# use the installed Windows SDK. No Gradle downloads or release credentials.
param(
    [string] $Sdk = "$env:LOCALAPPDATA\Android\Sdk",
    [string] $Jdk = "$Sdk\jdk-17"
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
    Invoke-AndroidTool wsl.exe @('-d','Ubuntu','--exec','bash','-lc',
        'nix develop --no-update-lock-file -c bash scripts/android-assets.sh "$1"','android',$target)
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
    $destination = "$base\Haenix.apk"
    Copy-Item -LiteralPath $apk -Destination $destination -Force
    Write-Host "Built $destination"
    Write-Host "SHA-256 $((Get-FileHash -LiteralPath $destination).Hash)"
} finally {
    Remove-Item Env:HAENIX_APK_PASSWORD -ErrorAction SilentlyContinue
    $lock.Dispose()
    $resolved = (Resolve-Path -LiteralPath $build).Path
    if ((Split-Path -Parent $resolved) -eq $base -and (Split-Path -Leaf $resolved) -match '^[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $resolved -Recurse -Force
    }
}

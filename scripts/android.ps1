# Local development APK only. Build Blood in the locked Ubuntu shell, then
# use the installed Windows SDK. No Gradle downloads or release credentials.
param(
    [string] $Sdk = "$env:LOCALAPPDATA\Android\Sdk",
    [string] $Jdk = "$Sdk\jdk-17",
    [switch] $Deliver,
    [switch] $TestCopy,
    [string] $Address,
    [ValidateNotNullOrEmpty()] [string] $DeviceAddress,
    [string] $NodePath,
    [ValidateNotNullOrEmpty()] [string] $VpnSubnet
)
$ErrorActionPreference = 'Stop'
Set-Location -LiteralPath (Split-Path -Parent $PSScriptRoot)
$tools = "$Sdk\build-tools\37.0.0"
$platform = "$Sdk\platforms\android-37.2\android.jar"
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

# Only the public certificate goes into the APK. Never give the network
# process the Android signing key or its password.
function Export-UpdateCertificate {
    if (!(Test-Path -LiteralPath "$tls.p12")) {
        $random = New-Object byte[] 32
        [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($random)
        $env:HAENIX_TLS_PASSWORD = [Convert]::ToBase64String($random)
        ConvertTo-SecureString $env:HAENIX_TLS_PASSWORD -AsPlainText -Force |
            ConvertFrom-SecureString | Set-Content -LiteralPath "$tls.dpapi"
        Invoke-AndroidTool "$Jdk\bin\keytool.exe" @('-genkeypair','-storetype','PKCS12','-keystore',"$tls.p12",
            '-storepass:env','HAENIX_TLS_PASSWORD','-alias','wifi','-keyalg','RSA','-keysize','3072',
            '-validity','3650','-dname','CN=Haenix Wi-Fi Updates','-ext',"SAN=ip:$Address",'-ext','EKU=serverAuth')
    } else {
        $pass = Get-Content -LiteralPath "$tls.dpapi" | ConvertTo-SecureString
        $env:HAENIX_TLS_PASSWORD = [Net.NetworkCredential]::new('', $pass).Password
    }
    Invoke-AndroidTool "$Jdk\bin\keytool.exe" @('-exportcert','-keystore',"$tls.p12",
        '-storepass:env','HAENIX_TLS_PASSWORD','-alias','wifi','-file',"$build\assets\update.cer")
    Remove-Item Env:HAENIX_TLS_PASSWORD
    Set-Content -Encoding Ascii -NoNewline -LiteralPath "$build\assets\update.host" -Value $Address
}

function Get-AndroidInputs {
    # HEAD and the dirty flag alone cannot detect further edits to a draft.
    $files = @(Get-ChildItem -LiteralPath 'src','android','scripts/packages' -Recurse -File -Force)
    $files += Get-Item -LiteralPath 'flake.nix','flake.lock','scripts/android.ps1','scripts/android-assets.sh',
        'scripts/android-wsl.sh','scripts/android-delivery.mjs','scripts/android-download.html'
    return (($files | Sort-Object FullName | ForEach-Object {
        $_.FullName + ':' + (Get-FileHash -LiteralPath $_.FullName).Hash
    }) -join "`n")
}

if ($TestCopy -and $Deliver) { throw 'The separate test app cannot deliver updates.' }
if ($Deliver) {
    if ($DeviceAddress -and $VpnSubnet) { throw 'Choose either -DeviceAddress or -VpnSubnet.' }
    if ($DeviceAddress -and ($DeviceAddress -notmatch '^(10\.|192\.168\.|172\.(1[6-9]|2[0-9]|3[01])\.)' -or
            $DeviceAddress -notmatch '^([0-9]{1,3}\.){3}[0-9]{1,3}$' -or
            ([Net.IPAddress]::Parse($DeviceAddress)).ToString() -cne $DeviceAddress)) {
        throw 'DeviceAddress must be a single private IPv4 address.'
    }
    if (!$NodePath) { $NodePath = (Get-Command node.exe -CommandType Application | Select-Object -First 1).Source }
    $node = Get-Item -LiteralPath $NodePath
    $signature = Get-AuthenticodeSignature -LiteralPath $node.FullName
    if ($signature.Status -ne 'Valid' -or $signature.SignerCertificate.Subject -notlike 'CN=OpenJS Foundation,*' -or
        $node.Name -ne 'node.exe' -or [version]$node.VersionInfo.ProductVersion -lt [version]'24.2.0') {
        throw 'Use a signed Node.js 24.2 or newer Windows installation for Android delivery.'
    }
    $network = Get-DeliveryNetwork
    $Address = $network.IPAddress
    $extraPeer = @()
    if ($DeviceAddress) { $extraPeer += $DeviceAddress }
    if ($VpnSubnet) { $extraPeer += "--vpn-subnet=$VpnSubnet" }
    # Reuse the listener's validation before registering a replacement build.
    Invoke-AndroidTool $node.FullName (@('scripts/android-delivery.mjs','--check-network',
        $Address,$network.PrefixLength) + $extraPeer)
}
if ($Deliver -or $TestCopy) {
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
# Keep the offline test identity separate from both ordinary app variants.
# This is still a trusted-checkout build, never a sandbox for PR code.
$identity = if ($TestCopy) { 'offline-test' } else { 'development' }
$subject = if ($TestCopy) { 'CN=Haenix Offline Test' } else { 'CN=Haenix Local Development' }
$key = "$base\$identity.p12"
$password = "$base\$identity.dpapi"
$lock = [IO.File]::Open("$base\building", 'OpenOrCreate', 'ReadWrite', 'None')
try {
    $target = Invoke-AndroidTool wsl.exe @('-d','Ubuntu','--exec','wslpath','-u',"$build\assets")
    Invoke-AndroidTool wsl.exe @('-d','Ubuntu','--exec','bash','-l','scripts/android-wsl.sh',$target)
    $manifest = 'android/AndroidManifest.xml'
    $expected = @()
    $package = 'io.github.r0whammer.haenix.local'
    if ($TestCopy) {
        # Do not replace the earlier test installation signed by the development key.
        $package = 'io.github.r0whammer.haenix.test.offline'
        $xml = (Get-Content -Raw -LiteralPath $manifest).Replace('android:label="Haenix"', 'android:label="Haenix Offline Test"')
        $manifest = "$build\AndroidManifest.xml"
        $xml | Set-Content -LiteralPath $manifest -Encoding UTF8
    }
    if ($Deliver) {
        $tls = "$base\wifi-$Address"
        Export-UpdateCertificate
        $expected = @('android.permission.INTERNET', 'android.permission.ACCESS_LOCAL_NETWORK', 'android.permission.REQUEST_INSTALL_PACKAGES')
        $uses = $expected | ForEach-Object { '<uses-permission android:name="' + $_ + '"/>' }
        $receiver = '<receiver android:name=".Updates$Status" android:exported="false"/>'
        $xml = (Get-Content -Raw -LiteralPath $manifest).Replace('<!-- UPDATE_PERMISSIONS -->', ($uses -join "`n"))
        $manifest = "$build\AndroidManifest.xml"
        $xml.Replace('<!-- UPDATE_RECEIVER -->', $receiver) | Set-Content -LiteralPath $manifest -Encoding UTF8
    }
    # Serialize increasing versions across worktrees, even within the same second.
    $version = [DateTimeOffset]::UtcNow.ToUnixTimeSeconds() - 1577836800
    if (Test-Path -LiteralPath "$base\version") {
        $version = [Math]::Max($version, [long](Get-Content -LiteralPath "$base\version") + 1)
    }
    $version | Set-Content -LiteralPath "$base\version"
    $label = if ($Deliver -or $TestCopy) { "$revision.$version" } else { "local.$version" }
    Invoke-AndroidTool "$tools\aapt2.exe" @('compile','--dir','android/res','-o',"$build\resources.zip")
    Invoke-AndroidTool "$tools\aapt2.exe" @('link','-I',$platform,'--manifest',$manifest,
        '--rename-manifest-package',$package,'--replace-version','--version-code',$version,'--version-name',$label,
        '-A',"$build\assets",'--java',$build,'-o',"$build\unsigned.apk","$build\resources.zip")
    Invoke-AndroidTool "$Jdk\bin\javac.exe" @('--release','8','-encoding','UTF-8','-classpath',$platform,
        '-d',$classes,"$source\R.java",'android/MainActivity.java','android/NativeScreen.java',
        'android/ComposerIcon.java','android/SetupCanvas.java','android/Updates.java','android/UpdateClient.java')
    Invoke-AndroidTool "$Jdk\bin\jar.exe" @('cf',"$build\host.jar",'-C',$classes,'.')
    Invoke-AndroidTool $java @('-cp',"$tools\lib\d8.jar",'com.android.tools.r8.D8','--release',
        '--min-api','28','--lib',$platform,'--output',$build,"$build\host.jar")
    Invoke-AndroidTool "$Jdk\bin\jar.exe" @('uf',"$build\unsigned.apk",'-C',$build,'classes.dex','-C',$build,'lib')
    Invoke-AndroidTool "$tools\zipalign.exe" @('4',"$build\unsigned.apk","$build\aligned.apk")

    if (($Deliver -or $TestCopy) -and ((Get-DeliveryRevision) -ne $revision -or (Get-AndroidInputs) -cne $inputs)) {
        throw 'Checkout changed while building. Run the build again.'
    }

    # Keep a stable signer per identity and Windows user so local updates can
    # preserve app data. Neither the key nor a plaintext password enters Git.
    if (!(Test-Path -LiteralPath $key)) {
        $bytes = New-Object byte[] 32
        [Security.Cryptography.RandomNumberGenerator]::Create().GetBytes($bytes)
        $env:HAENIX_APK_PASSWORD = [Convert]::ToBase64String($bytes)
        ConvertTo-SecureString $env:HAENIX_APK_PASSWORD -AsPlainText -Force |
            ConvertFrom-SecureString | Set-Content -LiteralPath $password
        Invoke-AndroidTool "$Jdk\bin\keytool.exe" @('-genkeypair','-storetype','PKCS12','-keystore',$key,
            '-storepass:env','HAENIX_APK_PASSWORD','-alias','local','-keyalg','RSA','-keysize','3072',
            '-validity','3650','-dname',$subject)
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
    $actual = @($permissions | Where-Object { $_ -match 'uses-permission' } | ForEach-Object {
        if ($_ -notmatch "^uses-permission: name='([^']+)'$") { throw 'Unexpected APK permission entry' }
        $Matches[1]
    })
    if (($actual -join ',') -cne ($expected -join ',')) { throw 'Unexpected APK permissions' }
    $digest = (Get-FileHash -LiteralPath $apk).Hash
    $entries = Invoke-AndroidTool "$Jdk\bin\jar.exe" @('tf',$apk)
    if ('lib/arm64-v8a/libhaenix.so' -notin $entries -or ($entries -match '\.(js|mjs|html|css|wasm)$')) {
        throw 'Expected a native Blood library and no web assets.'
    }
    $badging = Invoke-AndroidTool "$tools\aapt2.exe" @('dump','badging',$apk)
    if (!($badging -like "package: name='$package' *")) { throw 'Unexpected APK application ID' }
    $destination = if ($TestCopy) { "$base\Haenix-offline-test.apk" } else { "$base\Haenix.apk" }
    Copy-Item -LiteralPath $apk -Destination $destination -Force
    if ($Deliver) {
        # Keep the publicly displayed checksum separate from the proof sent
        # over TLS. Store only a fingerprint of the proof, never the proof.
        $proof = (Get-FileHash -LiteralPath $apk -Algorithm SHA512).Hash.ToLowerInvariant()
        $fingerprint = [Security.Cryptography.SHA256]::Create().ComputeHash([Text.Encoding]::ASCII.GetBytes($proof))
        $id = [BitConverter]::ToString($fingerprint).Replace('-', '').ToLowerInvariant()
        # Browser tickets use a separate key, protected at rest by Windows.
        # No APK proof or long-lived credential goes in a browser URL.
        try {
            $browserKey = [Security.Cryptography.SHA256]::Create().ComputeHash(
                [Text.Encoding]::ASCII.GetBytes("haenix-browser-v1:$proof"))
            $sealed = ConvertTo-SecureString ([Convert]::ToBase64String($browserKey)) -AsPlainText -Force |
                ConvertFrom-SecureString
            Add-Content -LiteralPath "$tls.browser" -Encoding Ascii -Value "$id $sealed"
        } catch {
            Write-Warning 'Could not register this build for Use browser. Native updates remain available.'
        }
        Add-Content -LiteralPath "$tls.builds" -Encoding Ascii -Value $id
    }
    Write-Host "Built $destination"
    Write-Host "SHA-256 $digest"
} finally {
    Remove-Item Env:HAENIX_APK_PASSWORD -ErrorAction SilentlyContinue
    Remove-Item Env:HAENIX_TLS_PASSWORD -ErrorAction SilentlyContinue
    $lock.Dispose()
    $resolved = (Resolve-Path -LiteralPath $build).Path
    if ((Split-Path -Parent $resolved) -eq $base -and (Split-Path -Leaf $resolved) -match '^[a-f0-9]{32}$') {
        Remove-Item -LiteralPath $resolved -Recurse -Force
    }
}

# Release the build lock and remove signing inputs before starting the server.
if ($Deliver) {
    $network = Get-DeliveryNetwork
    $pass = Get-Content -LiteralPath "$tls.dpapi" | ConvertTo-SecureString
    $credentials = @([Net.NetworkCredential]::new('', $pass).Password)
    try { $registrations = Get-Content -LiteralPath "$tls.browser" }
    catch {
        Write-Warning 'Browser registrations unavailable. Continuing with native updates and the direct link.'
        $registrations = @()
    }
    foreach ($line in $registrations) {
        if ($line -match '^([a-f0-9]{64}) ([a-f0-9]+)$') {
            try {
                $key = ConvertTo-SecureString $Matches[2]
                $credentials += $Matches[1] + ' ' + [Net.NetworkCredential]::new('', $key).Password
            } catch { Write-Warning 'Skipping an unreadable browser registration.' }
        }
    }
    $deliveryArgs = @($network.IPAddress, $network.PrefixLength, $revision, $destination, $digest, $tls) + $extraPeer
    $credentials | & $node.FullName scripts/android-delivery.mjs @deliveryArgs
    if ($LASTEXITCODE -ne 0) { throw 'Android delivery stopped unexpectedly.' }
}

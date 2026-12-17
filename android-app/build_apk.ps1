$ErrorActionPreference = "Stop"

$AppDir = Split-Path -Parent $MyInvocation.MyCommand.Path
$RootDir = Split-Path -Parent $AppDir
$BuildDir = Join-Path $AppDir "build"
$ResCompiled = Join-Path $BuildDir "res-compiled"
$GenDir = Join-Path $BuildDir "gen"
$ClassesDir = Join-Path $BuildDir "classes"
$DexDir = Join-Path $BuildDir "dex"

$JdkHome = Get-ChildItem "$env:LOCALAPPDATA\Android\jdk-17" | Select-Object -First 1 -ExpandProperty FullName
$SdkRoot = "$env:LOCALAPPDATA\Android\Sdk"
$BuildTools = Join-Path $SdkRoot "build-tools\34.0.0"
$AndroidJar = Join-Path $SdkRoot "platforms\android-34\android.jar"

$env:JAVA_HOME = $JdkHome
$env:PATH = "$JdkHome\bin;$env:PATH"

$Aapt2 = Join-Path $BuildTools "aapt2.exe"
$D8 = Join-Path $BuildTools "d8.bat"
$ZipAlign = Join-Path $BuildTools "zipalign.exe"
$ApkSigner = Join-Path $BuildTools "apksigner.bat"
$Keytool = Join-Path $JdkHome "bin\keytool.exe"

Remove-Item $BuildDir -Recurse -Force -ErrorAction SilentlyContinue
New-Item -ItemType Directory -Force -Path $ResCompiled, $GenDir, $ClassesDir, $DexDir | Out-Null

Write-Host "1. Compiling resources with aapt2..."
$ResRoot = Join-Path $AppDir "res"
Get-ChildItem $ResRoot -Recurse -File | ForEach-Object {
    & $Aapt2 compile $_.FullName -o $ResCompiled
    if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed for $($_.FullName)" }
}

$UnalignedApk = Join-Path $BuildDir "app-unaligned.apk"
$AlignedApk = Join-Path $BuildDir "app-aligned.apk"
$FinalApk = Join-Path $RootDir "CuriousByte.apk"

Write-Host "2. Linking base APK..."
$FlatFiles = Get-ChildItem $ResCompiled -Filter "*.flat" | ForEach-Object { $_.FullName }
& $Aapt2 link `
    -o $UnalignedApk `
    -I $AndroidJar `
    --manifest (Join-Path $AppDir "AndroidManifest.xml") `
    --java $GenDir `
    --auto-add-overlay `
    $FlatFiles
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host "3. Compiling Java sources..."
$JavaFiles = @(
    (Get-ChildItem $GenDir -Recurse -Filter "*.java" | ForEach-Object { $_.FullName })
    (Get-ChildItem (Join-Path $AppDir "src") -Recurse -Filter "*.java" | ForEach-Object { $_.FullName })
)
& (Join-Path $JdkHome "bin\javac.exe") `
    -source 8 -target 8 `
    -bootclasspath $AndroidJar `
    -d $ClassesDir `
    $JavaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Host "4. Converting class files to DEX..."
$ClassFiles = Get-ChildItem $ClassesDir -Recurse -Filter "*.class" | ForEach-Object { $_.FullName }
& $D8 --lib $AndroidJar --min-api 24 --output $DexDir $ClassFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Host "5. Packaging classes.dex into APK..."
$PythonExe = Join-Path $RootDir ".venv\Scripts\python.exe"
& $PythonExe -c "import zipfile; z=zipfile.ZipFile(r'$UnalignedApk','a'); z.write(r'$DexDir\classes.dex','classes.dex'); z.close()"
if ($LASTEXITCODE -ne 0) { throw "zip append classes.dex failed" }

Write-Host "6. Aligning APK..."
& $ZipAlign -f -p 4 $UnalignedApk $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

$Keystore = Join-Path $AppDir "curiousbyte.keystore"
if (-not (Test-Path $Keystore)) {
    Write-Host "7. Creating signing keystore..."
    & $Keytool -genkeypair -v -keystore $Keystore -alias curiousbyte `
        -keyalg RSA -keysize 2048 -validity 10000 `
        -storepass curiousbyte123 -keypass curiousbyte123 `
        -dname "CN=Curious Byte, OU=Studio, O=Curious Byte, L=Local, ST=Local, C=ID"
    if ($LASTEXITCODE -ne 0) { throw "keytool failed" }
}

Write-Host "8. Signing APK..."
& $ApkSigner sign `
    --ks $Keystore `
    --ks-key-alias curiousbyte `
    --ks-pass pass:curiousbyte123 `
    --key-pass pass:curiousbyte123 `
    --out $FinalApk `
    $AlignedApk
if ($LASTEXITCODE -ne 0) { throw "apksigner sign failed" }

Write-Host "9. Verifying APK signature..."
& $ApkSigner verify --print-certs $FinalApk
if ($LASTEXITCODE -ne 0) { throw "apksigner verify failed" }

Get-Item $FinalApk | Select-Object FullName, Length

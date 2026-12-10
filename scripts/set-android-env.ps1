# Run in this PowerShell session before: npx expo run:android / gradlew
# Or paste the same values into: System Properties -> Environment Variables -> User

$studioJbr = "C:\Program Files\Android\Android Studio\jbr"
if (Test-Path "$studioJbr\bin\java.exe") {
  $env:JAVA_HOME = $studioJbr
} else {
  Write-Warning "JDK not found at $studioJbr — install Android Studio or set JAVA_HOME manually."
}

$sdk = "$env:LOCALAPPDATA\Android\Sdk"
if (Test-Path $sdk) {
  $env:ANDROID_HOME = $sdk
  $env:ANDROID_SDK_ROOT = $sdk
} else {
  Write-Warning "Android SDK not found at $sdk — open Android Studio -> SDK Manager."
}

$prepend = @()
if ($env:JAVA_HOME) { $prepend += "$env:JAVA_HOME\bin" }
if ($env:ANDROID_HOME) {
  $prepend += "$env:ANDROID_HOME\platform-tools"
  $prepend += "$env:ANDROID_HOME\emulator"
}
$env:Path = ($prepend -join ";") + ";" + $env:Path

Write-Host "JAVA_HOME=$env:JAVA_HOME"
Write-Host "ANDROID_HOME=$env:ANDROID_HOME"

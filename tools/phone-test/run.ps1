param([string]$script, [string]$shot)
$adb = "C:\Users\han\android-dev\sdk\platform-tools\adb.exe"
$sp = $PSScriptRoot
$env:Path = "C:\Program Files\nodejs;" + $env:Path
$appPid = (& $adb shell pidof com.hoon.runeshot.debug).Trim()
if (-not $appPid) { Write-Output "APP NOT RUNNING"; exit 1 }
& $adb forward tcp:9333 "localabstract:webview_devtools_remote_$appPid" | Out-Null
if ($script) { node "$sp\cdp.js" "$sp\$script" }
if ($shot) {
  & $adb shell "screencap -p /sdcard/Download/rg.png" 2>$null | Out-Null
  & $adb pull /sdcard/Download/rg.png "$sp\$shot.png" | Out-Null
  & $adb shell rm /sdcard/Download/rg.png
}

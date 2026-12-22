# Run on a fresh Windows runner only. Never operate on a developer's existing install.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:NEXUS_RUNNER -ne 'github-hosted') {
    throw 'A disposable GitHub-hosted runner is required'
}
$install = (Resolve-Path 'output/Nexus-Setup-x64.exe').Path
$folder = Join-Path $env:LOCALAPPDATA 'Programs\Nexus'
$remove = Join-Path $env:LOCALAPPDATA 'Nexus\Setup\RemoveNexus.exe'
$key = 'HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\NexusDesktop'
$link = Join-Path ([Environment]::GetFolderPath('Programs')) 'Nexus.lnk'
foreach ($path in $folder,$remove,$key,$link) {
    if (Test-Path -LiteralPath $path) {throw "Unexpected preexisting path $path"}
}
function Invoke-SetupCheck([string]$File, [bool]$ExpectSuccess=$true) {
    $proc = Start-Process -FilePath $File -ArgumentList '/quiet' -WindowStyle Hidden -PassThru
    if (!$proc.WaitForExit(60000)) {throw 'Setup timed out'}
    if (($proc.ExitCode -eq 0) -ne $ExpectSuccess) {throw "Unexpected exit code $($proc.ExitCode) from $File"}
}
function Test-InstalledFiles {
    if ((Get-ItemProperty $key).InstallLocation -ne $folder -or !(Test-Path $link)) {throw 'Missing registration'}
    foreach ($name in 'Nexus.exe','PresentMon.exe','PresentMon-LICENSE.txt') {
        if ((Get-FileHash "Nexus\$name").Hash -ne (Get-FileHash "$folder\$name").Hash) {throw "Invalid $name"}
    }
}
Invoke-SetupCheck $install
Test-InstalledFiles
$note = Join-Path $folder 'keep.txt'
Set-Content -LiteralPath $note -Value 'Preserve'
Invoke-SetupCheck $install
Test-InstalledFiles
# Simulate an earlier EXE registration on this disposable runner.
$version=(Get-ItemProperty $key).DisplayVersion
Set-ItemProperty $key DisplayVersion '0.0.1'
Invoke-SetupCheck $install
if((Get-ItemProperty $key).BackupVersion -ne '0.0.1'){throw 'Rollback copy missing'}
$revert=Start-Process -FilePath $remove -ArgumentList '/restore','/quiet' -WindowStyle Hidden -PassThru
if(!$revert.WaitForExit(60000) -or $revert.ExitCode -ne 0 -or (Get-ItemProperty $key).DisplayVersion -ne '0.0.1'){throw 'Restore failed'}
Test-InstalledFiles
Invoke-SetupCheck $install
if((Get-ItemProperty $key).DisplayVersion -ne $version){throw 'Upgrade failed'}
$held = [IO.File]::OpenRead("$folder\PresentMon.exe")
try {
    Invoke-SetupCheck $install $false
} finally { $held.Dispose() }
Test-InstalledFiles
Invoke-SetupCheck $remove
foreach ($path in $link,$key,"$folder\Nexus.exe","$folder\PresentMon.exe") {
    if (Test-Path -LiteralPath $path) {throw "Uninstall left $path"}
}
if ((Get-Content $note) -ne 'Preserve') {throw 'User file removed'}
Invoke-SetupCheck $install $false
Remove-Item -LiteralPath $note
Invoke-SetupCheck $install
Test-InstalledFiles
Invoke-SetupCheck $remove
if (Test-Path $folder) {throw 'Empty install folder left behind'}

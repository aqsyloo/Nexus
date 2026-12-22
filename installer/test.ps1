# Run on a fresh Windows runner only. Never operate on a developer's existing install.
$ErrorActionPreference = 'Stop'
if ($env:GITHUB_ACTIONS -ne 'true' -or $env:NEXUS_RUNNER -ne 'github-hosted') {
    throw 'A disposable GitHub-hosted runner is required'
}
$install = (Resolve-Path 'output/Nexus-Setup-x64.exe').Path
$expected=(Get-Content 'src-tauri/tauri.conf.json' -Raw | ConvertFrom-Json).version
$rc=$expected.Contains('-rc.')
$name=if($rc){'Nexus Beyond RC'}else{'Nexus'}
$folder=Join-Path $env:LOCALAPPDATA ("Programs\"+$name)
$remove=Join-Path $env:LOCALAPPDATA ($name+'\Setup\RemoveNexus.exe')
$key='HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\NexusDesktop'
if($rc){$key+='RC'}
$link=Join-Path ([Environment]::GetFolderPath('Programs')) ($name+'.lnk')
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
if ($expected -eq '1.0.0') {
    # Exercise the actual upgrade path and restore the old executable on the disposable runner.
    $oldSetup = Join-Path $env:RUNNER_TEMP 'Nexus-Setup-0.9.9.exe'
    Invoke-WebRequest 'https://github.com/aqsyloo/Nexus/releases/download/v0.9.9/Nexus-Setup-x64.exe' -OutFile $oldSetup
    if ((Get-FileHash $oldSetup).Hash -ne '16D04A5500D5873DA50150D512793084AA03FA2543948950A5AE659355169DCB') { throw '0.9.9 setup checksum mismatch' }
    Invoke-SetupCheck $oldSetup
    $oldHash=(Get-FileHash (Join-Path $folder 'Nexus.exe')).Hash
    Invoke-SetupCheck $install
    Test-InstalledFiles
    if ((Get-ItemProperty $key).BackupVersion -ne '0.9.9') {throw 'Expected a 0.9.9 backup'}
    $restoreOld=Start-Process -FilePath $remove -ArgumentList '/restore','/quiet' -WindowStyle Hidden -PassThru
    if (!$restoreOld.WaitForExit(60000) -or $restoreOld.ExitCode -ne 0 -or (Get-FileHash (Join-Path $folder 'Nexus.exe')).Hash -ne $oldHash) {throw '0.9.9 binary restore failed'}
}
Invoke-SetupCheck $install
Test-InstalledFiles
if((Get-ItemProperty $key).DisplayVersion -ne $expected){throw 'Version mismatch'}
$env:NEXUS_ACTION='installed'
$env:NEXUS_CURRENT=$expected
$env:NEXUS_APP=Join-Path $folder 'Nexus.exe'
function Get-SetupState {
 $state=& "$env:SystemRoot\System32\WindowsPowerShell\v1.0\powershell.exe" -NoProfile -NonInteractive -Command (Get-Content 'src-tauri/src/updates.ps1' -Raw)
 if($LASTEXITCODE){throw 'Detection failed'}
 $state|ConvertFrom-Json
}
if(!(Get-SetupState).installed){throw 'Update channel not registered'}
$note = Join-Path $folder 'keep.txt'
Set-Content -LiteralPath $note -Value 'Preserve'
Invoke-SetupCheck $install
Test-InstalledFiles
# Simulate an earlier EXE registration on this disposable runner.
$version=(Get-ItemProperty $key).DisplayVersion
Set-ItemProperty $key DisplayVersion '0.0.1'
Invoke-SetupCheck $install
if((Get-ItemProperty $key).BackupVersion -ne '0.0.1'){throw 'Rollback copy missing'}
if((Get-SetupState).backup -ne '0.0.1'){throw 'Backup not detected'}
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

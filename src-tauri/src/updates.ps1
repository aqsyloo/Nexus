$ErrorActionPreference='Stop'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding($false)
$ProgressPreference='SilentlyContinue'
$repo='aqsyloo/Nexus'
$curl="$env:SystemRoot\System32\curl.exe"
$rc=$env:NEXUS_CURRENT -cmatch '^1\.0\.0-rc\.[1-9]\d{0,3}$'
$channel=if($rc){'Nexus Beyond RC'}else{'Nexus'}
$reg=if($rc){'NexusDesktopRC'}else{'NexusDesktop'}
$auto=$env:NEXUS_ACTION -eq 'auto'
if($env:NEXUS_ACTION -in 'installed','auto','restore'){
 $key=Get-ItemProperty ('HKCU:\Software\Microsoft\Windows\CurrentVersion\Uninstall\'+$reg) -ErrorAction SilentlyContinue
 $valid=$key -and $key.InstallLocation -and $key.DisplayVersion -eq $env:NEXUS_CURRENT -and (Join-Path $key.InstallLocation 'Nexus.exe') -eq $env:NEXUS_APP
 if($env:NEXUS_ACTION -eq 'installed'){
   @{installed=[bool]$valid;backup=if($valid -and $key.BackupId){$key.BackupVersion}else{''}}|ConvertTo-Json -Compress
   exit
 }
 if(!$valid){throw 'not setup'}
 $app=Get-Process -Id ([int]$env:NEXUS_PID) -ErrorAction SilentlyContinue
 if($app -and !$app.WaitForExit(30000)){throw 'running'}
 if($env:NEXUS_ACTION -eq 'restore'){
   if(!$key.BackupId){throw 'backup'}
   $helper=Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) ($channel+'\Setup\RemoveNexus.exe')
   $locked=[IO.File]::OpenRead($helper)
   try{
    if((Get-FileHash -InputStream $locked -Algorithm SHA256).Hash -ne ($key.'RemoveNexus.exe' -replace '-','')){throw 'helper'}
    Start-Process -FilePath $helper -ArgumentList '/restore' -Wait
   }finally{$locked.Dispose()}
   exit
 }
}
if($rc){
 $json=& $curl -q --fail --silent --max-time 15 --user-agent Nexus-Beyond "https://api.github.com/repos/$repo/releases?per_page=50"
 if($LASTEXITCODE){throw 'release list'}
 $releases=ConvertFrom-Json -InputObject ($json -join [Environment]::NewLine)
 $candidate=$releases | Where-Object {
  $_.prerelease -and !$_.draft -and $_.tag_name -cmatch '^v1\.0\.0-rc\.[1-9]\d{0,3}$' -and
  $_.assets.name -ccontains 'Nexus-Setup-x64.exe' -and $_.assets.name -ccontains 'SHA256SUMS.txt'
 } | Sort-Object { [int]$_.tag_name.Split('.')[-1] } -Descending | Select-Object -First 1
 if(!$candidate){throw 'no rc'}
 $tag=$candidate.tag_name
}else{
$latest=& $curl -q --fail --silent --max-time 12 --head -o NUL -w '%{redirect_url}' "https://github.com/$repo/releases/latest"
if($LASTEXITCODE -or $latest -cnotmatch '^https://github\.com/aqsyloo/Nexus/releases/tag/(v[0-9]+\.[0-9]+\.[0-9]+)$'){throw 'version'}
$tag=$Matches[1]
}
$v=$tag.Substring(1)
if($env:NEXUS_ACTION -eq 'latest'){@{version=$v}|ConvertTo-Json -Compress;exit}
$msi=!$rc -and @(Get-ItemProperty "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*" -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -eq "Nexus" -and $_.WindowsInstaller -eq 1 }).Count -gt 0
$kind=if($msi){"MSI"}else{"EXE"}
if($env:NEXUS_ACTION -eq 'notes'){
  $log=& $curl -q --fail --silent --max-time 20 "https://raw.githubusercontent.com/$repo/$tag/CHANGELOG.md"
  if($LASTEXITCODE -or $log -notcontains "## $v"){throw 'notes'}
  $lines=foreach($line in $log){
    if($line -eq "## $v"){$active=$true;continue}
    if($active -and $line.StartsWith('## ')){break}
    if($active){$line}
  }
  @{version=$v;kind=$kind;notes=($lines -join [Environment]::NewLine).Trim()}|ConvertTo-Json -Compress
  exit
}
if($auto){if($msi){throw "msi"};$env:NEXUS_EXPECTED=$v;$env:NEXUS_ACTION="download"}
if($v -cne $env:NEXUS_EXPECTED){throw 'unexpected version'}
if($rc){
 if([int]$v.Split('.')[-1] -le [int]$env:NEXUS_CURRENT.Split('.')[-1]){throw 'older rc'}
}elseif([version]$v -le [version]$env:NEXUS_CURRENT){throw 'version'}
$file=if($msi){'Nexus-Windows-x64.msi'}else{'Nexus-Setup-x64.exe'}
$url="https://github.com/$repo/releases/download/$tag/$file"
$sums=& $curl -q --proto '=https' --proto-redir '=https' --max-time 20 --fail --silent --location "https://github.com/$repo/releases/download/$tag/SHA256SUMS.txt"
if($LASTEXITCODE){throw 'digest'}
$pattern='^[a-f0-9]{64}  '+[regex]::Escape($file)+'$'
$entries=@($sums | Where-Object {$_ -cmatch $pattern})
if($entries.Count -ne 1){throw 'digest'}
$asset=@{digest=('sha256:'+$entries[0].Substring(0,64))}
$dir=Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) ($channel+'\Updates')
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$path=Join-Path $dir "Nexus-$tag.$($kind.ToLowerInvariant())"
if($env:NEXUS_ACTION -eq 'download'){
  $part=Join-Path $dir ([IO.Path]::GetRandomFileName())
  try{
    & "$env:SystemRoot\System32\curl.exe" -q --proto '=https' --proto-redir '=https' --max-time 180 --fail --silent --location --output $part $url
    if($LASTEXITCODE -or "sha256:$((Get-FileHash -LiteralPath $part -Algorithm SHA256).Hash)" -ne $asset.digest){throw 'integrity'}
    Move-Item -LiteralPath $part -Destination $path -Force
  }finally{if(Test-Path -LiteralPath $part){Remove-Item -LiteralPath $part}}
}
if($auto -or $env:NEXUS_ACTION -eq 'install'){
  $locked=[IO.File]::OpenRead($path)
  try {
    if("sha256:$((Get-FileHash -InputStream $locked -Algorithm SHA256).Hash)" -ne $asset.digest){throw 'integrity'}
    if($auto){$result=Start-Process -FilePath $path -ArgumentList "/quiet" -Wait -WindowStyle Hidden -PassThru;if($result.ExitCode){throw "setup"}}elseif($msi){Start-Process -FilePath "$env:SystemRoot\System32\msiexec.exe" -ArgumentList "/i ""$path"""}else{Start-Process -FilePath $path}
  }finally{$locked.Dispose()}
}elseif($env:NEXUS_ACTION -ne 'download'){throw 'action'}
@{version=$v}|ConvertTo-Json -Compress

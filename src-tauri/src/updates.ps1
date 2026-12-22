$ErrorActionPreference='Stop'
[Console]::OutputEncoding = New-Object Text.UTF8Encoding($false)
$ProgressPreference='SilentlyContinue'
$repo='aqsyloo/Nexus'
$curl="$env:SystemRoot\System32\curl.exe"
$latest=& $curl -q --fail --silent --max-time 12 --head -o NUL -w '%{redirect_url}' "https://github.com/$repo/releases/latest"
if($LASTEXITCODE -or $latest -cnotmatch '^https://github\.com/aqsyloo/Nexus/releases/tag/(v[0-9]+\.[0-9]+\.[0-9]+)$'){throw 'version'}
$tag=$Matches[1]
$v=$tag.Substring(1)
$msi=@(Get-ItemProperty "HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall\*" -ErrorAction SilentlyContinue | Where-Object { $_.DisplayName -eq "Nexus" -and $_.WindowsInstaller -eq 1 }).Count -gt 0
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
if($v -ne $env:NEXUS_EXPECTED -or [version]$v -le [version]$env:NEXUS_CURRENT){throw 'version'}
$file=if($msi){'Nexus-Windows-x64.msi'}else{'Nexus-Setup-x64.exe'}
$url="https://github.com/$repo/releases/download/$tag/$file"
$sums=& $curl -q --proto '=https' --proto-redir '=https' --max-time 20 --fail --silent --location "https://github.com/$repo/releases/download/$tag/SHA256SUMS.txt"
if($LASTEXITCODE){throw 'digest'}
$pattern='^[a-f0-9]{64}  '+[regex]::Escape($file)+'$'
$entries=@($sums | Where-Object {$_ -cmatch $pattern})
if($entries.Count -ne 1){throw 'digest'}
$asset=@{digest=('sha256:'+$entries[0].Substring(0,64))}
$dir=Join-Path ([Environment]::GetFolderPath('LocalApplicationData')) 'Nexus\Updates'
New-Item -ItemType Directory -Force -Path $dir | Out-Null
$path=Join-Path $dir "Nexus-$tag.$($kind.ToLowerInvariant())"
if($env:NEXUS_ACTION -eq 'download'){
  $part=Join-Path $dir ([IO.Path]::GetRandomFileName())
  try{
    & "$env:SystemRoot\System32\curl.exe" -q --proto '=https' --proto-redir '=https' --max-time 180 --fail --silent --location --output $part $url
    if($LASTEXITCODE -or "sha256:$((Get-FileHash -LiteralPath $part -Algorithm SHA256).Hash)" -ne $asset.digest){throw 'integrity'}
    Move-Item -LiteralPath $part -Destination $path -Force
  }finally{if(Test-Path -LiteralPath $part){Remove-Item -LiteralPath $part}}
}elseif($env:NEXUS_ACTION -eq 'install'){
  $locked=[IO.File]::OpenRead($path)
  try {
    if("sha256:$((Get-FileHash -InputStream $locked -Algorithm SHA256).Hash)" -ne $asset.digest){throw 'integrity'}
    if($msi){Start-Process -FilePath "$env:SystemRoot\System32\msiexec.exe" -ArgumentList "/i ""$path"""}else{Start-Process -FilePath $path}
  }finally{$locked.Dispose()}
}else{throw 'action'}
@{version=$v}|ConvertTo-Json -Compress

# Feed selection only. Run the updater with a local fixture in place of curl.
$ErrorActionPreference = 'Stop'
$script = Get-Content "$PSScriptRoot/../src-tauri/src/updates.ps1" -Raw
$body = $script.Replace('$curl="$env:SystemRoot\System32\curl.exe"', '$curl="Get-ReleaseFixture"')
if ($body -eq $script) { throw 'Fixture did not bind' }
function Get-ReleaseFixture {
  $global:LASTEXITCODE=0
  $items=foreach($id in 'beta.9','rc.1','rc.2','rc.10','rc.11','rc.12','rc.13','rc.14'){
    $names=@(@{name='SHA256SUMS.txt'})
    if($id -ne 'rc.13'){$names+=@{name='Nexus-Setup-x64.exe'}}
    @{tag_name="v1.0.0-$id";assets=$names;draft=($id -eq 'rc.11');prerelease=($id -ne 'rc.12')}
  }
  $items[-1].tag_name='v2.0.0-rc.14'
  ConvertTo-Json -InputObject $items -Depth 6 -Compress
}
$env:NEXUS_ACTION='latest'
$env:NEXUS_CURRENT='1.0.0-rc.1'
$check=[scriptblock]::Create($body.Replace(';exit}', ';return}'))
$release=(& $check)|ConvertFrom-Json
if($release.version -ne '1.0.0-rc.10'){throw 'RC selection failed'}
$env:NEXUS_ACTION='download'
$env:NEXUS_EXPECTED=$release.version
$env:NEXUS_CURRENT='1.0.0-rc.11'
try { & $check; throw 'Downgrade accepted' } catch { if($_.Exception.Message -ne 'older rc'){throw} }
Write-Output 'RC channel ordering and downgrade prevention passed'

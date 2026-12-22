[Console]::OutputEncoding = New-Object Text.UTF8Encoding($false)
$ErrorActionPreference='SilentlyContinue'
$games = foreach($base in 'HKLM:\SOFTWARE','HKLM:\SOFTWARE\WOW6432Node'){
  foreach($store in 'GOG','Ubisoft'){
    $sub=if($store -eq 'GOG'){'GOG.com\Games'}else{'Ubisoft\Launcher\Installs'}
    foreach($key in (Get-ChildItem -LiteralPath "$base\$sub")){
      $id=$key.PSChildName
      if($id -notmatch '^[0-9]{1,14}$'){continue}
      $item=Get-ItemProperty -LiteralPath $key.PSPath
      $dir=if($store -eq 'GOG'){$item.path}else{$item.InstallDir}
      if($dir -notmatch '^[A-Za-z]:[\\/].+' -or !(Test-Path -LiteralPath $dir -PathType Container)){continue}
      $path=(Get-Item -LiteralPath $dir).FullName.TrimEnd('\')
      $name=if($item.gameName){$item.gameName}else{Split-Path $path -Leaf}
      if($name){@{store=$store;storeId=$id;path=$path;name=$name}}
    }
  }
}
ConvertTo-Json -InputObject @($games) -Compress

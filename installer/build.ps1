param([string]$Source="Nexus",[string]$Output="output",[switch]$Preview)
$ErrorActionPreference="Stop"
$root=Split-Path $PSScriptRoot
$framework=Join-Path $env:SystemRoot 'Microsoft.NET\Framework64\v4.0.30319'
$compiler=Join-Path $framework 'csc.exe'
$version=(Get-Content "$root/src-tauri/tauri.conf.json" -Raw|ConvertFrom-Json).version
if($version -notmatch '^\d+\.\d+\.\d+(-rc\.[1-9]\d{0,3})?$'){throw 'Invalid version'}
$base=$version.Split('-')[0]
$rev=if($version.Contains('-rc.')){[int]$version.Split('.')[-1]}else{0}
$work=New-Item -ItemType Directory -Force -Path "$Output.work"
$out=New-Item -ItemType Directory -Force -Path $Output
@"
using System.Reflection;
[assembly:AssemblyTitle("Nexus Setup")]
[assembly:AssemblyProduct("Nexus")]
[assembly:AssemblyVersion("$base.$rev")]
[assembly:AssemblyFileVersion("$base.$rev")]
[assembly:AssemblyInformationalVersion("$version")]
namespace NexusSetup { internal static class BuildInfo { internal const string Version="$version"; } }
"@ | Set-Content "$work\Version.cs" -Encoding ASCII
$flags=@('/nologo','/target:winexe','/platform:x64','/optimize+','/codepage:65001',"/win32icon:$root/src-tauri/icons/icon.ico","/win32manifest:$PSScriptRoot/setup.manifest",'/r:System.IO.Compression.dll','/r:System.Windows.Forms.dll','/r:System.Xaml.dll','/r:Microsoft.CSharp.dll')
foreach($lib in 'PresentationCore','PresentationFramework','WindowsBase'){$flags+="/r:$framework\WPF\$lib.dll"}
$code=@("$work\Version.cs","$PSScriptRoot\Package.cs","$PSScriptRoot\Setup.cs")
& $compiler @flags /define:REMOVE "/out:$work\RemoveNexus.exe" @code
if($LASTEXITCODE){throw 'Uninstaller compile failed'}
$zip=[IO.Compression.ZipArchive]::new([IO.File]::Create("$work\Payload.zip"),[IO.Compression.ZipArchiveMode]::Create)
try{
 foreach($name in 'Nexus.exe','PresentMon.exe','PresentMon-LICENSE.txt','WebView2Loader.dll','RemoveNexus.exe'){
  $path=if($name -eq 'RemoveNexus.exe'){"$work/$name"}else{"$Source/$name"}
  if($name -eq 'WebView2Loader.dll' -and !(Test-Path $path)){continue}
  [IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip,(Resolve-Path $path).Path,$name,[IO.Compression.CompressionLevel]::Optimal)|Out-Null
 }
}finally{$zip.Dispose()}
if($Preview){$flags+='/define:PREVIEW'}
& $compiler @flags "/resource:$PSScriptRoot\Setup.xaml,Layout" "/resource:$root/src/nexus.png,Mark" "/resource:$work\Payload.zip,Payload" "/out:$out\Nexus-Setup-x64.exe" @code
if($LASTEXITCODE){throw 'Installer compile failed'}

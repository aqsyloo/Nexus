using System;
using System.IO;
using System.IO.Compression;
using System.Reflection;
using System.Security.Cryptography;
using System.Collections.Generic;
using Microsoft.Win32;

namespace NexusSetup {
 internal static class Package {
  const string Key=@"Software\Microsoft\Windows\CurrentVersion\Uninstall\NexusDesktop";
  public static readonly string Version=Assembly.GetExecutingAssembly().GetName().Version.ToString(3);
  static string Local=Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
  public static string Default=Path.Combine(Local,"Programs","Nexus");
  static string Cache=Path.Combine(Local,"Nexus","Setup");
  static string Helper=Path.Combine(Cache,"RemoveNexus.exe");
  const string CacheKey=@"HKEY_CURRENT_USER\Software\Nexus\Setup";
  static string Link(bool desktop){return Path.Combine(Environment.GetFolderPath(desktop?Environment.SpecialFolder.DesktopDirectory:Environment.SpecialFolder.Programs),"Nexus.lnk");}
  static string[] Names={"Nexus.exe","PresentMon.exe","PresentMon-LICENSE.txt","WebView2Loader.dll"};
  public static string Read(string name){return Registry.GetValue(@"HKEY_CURRENT_USER\"+Key,name,"") as string??"";}
  public static string Installed{get{return Read("InstallLocation");}}
  public static bool Legacy(){
   using(var root=Registry.LocalMachine.OpenSubKey(@"SOFTWARE\Microsoft\Windows\CurrentVersion\Uninstall")){
    if(root!=null)foreach(var sub in root.GetSubKeyNames())using(var k=root.OpenSubKey(sub)){
     if(k!=null && Convert.ToString(k.GetValue("DisplayName",""))=="Nexus" && Convert.ToString(k.GetValue("WindowsInstaller"))=="1")return true;
    }
   }
   return false;
  }
  static string Hash(string file){
   using(var sha=SHA256.Create())using(var s=File.OpenRead(file))return BitConverter.ToString(sha.ComputeHash(s));
  }
  static bool Owned(string file,string key){return File.Exists(file)&&Read(key)==Hash(file);}
  static void EnsureLocal(string dir){
   var p=new DirectoryInfo(dir);
   if(p.Parent==null||p.FullName.StartsWith(@"\\")||p.FullName.Length>210||!String.Equals(dir,p.FullName,StringComparison.OrdinalIgnoreCase))throw new IOException("path");
   for(;p!=null;p=p.Parent)if(p.Exists&&(p.Attributes&FileAttributes.ReparsePoint)!=0)throw new IOException("path");
  }
  static void Shortcut(string link,string dir){
   dynamic shell=Activator.CreateInstance(Type.GetTypeFromProgID("WScript.Shell"));
   dynamic s=shell.CreateShortcut(link);s.TargetPath=Path.Combine(dir,"Nexus.exe");s.WorkingDirectory=dir;s.Description="Nexus";s.Save();
  }
  public static void Install(string dir,bool desktop,Action<int,int> progress){
   EnsureLocal(dir); EnsureLocal(Cache);
   string prior=Installed;
   if(prior!=""&&!String.Equals(dir,prior,StringComparison.OrdinalIgnoreCase))throw new IOException("path");
   if(prior==""&&Directory.Exists(dir)&&Directory.GetFileSystemEntries(dir).Length>0)throw new IOException("occupied");
   if(prior!=""&&new System.Version(Read("DisplayVersion"))>new System.Version(Version))throw new IOException("newer");
   if(Legacy())throw new IOException("msi");
   Directory.CreateDirectory(dir);Directory.CreateDirectory(Cache);
   var rollback=new Stack<Action>();
   var clean=new List<string>();
   string id=Guid.NewGuid().ToString("N");
   var info=new Dictionary<string,string>();
   var previous=new Dictionary<string,object>();
   using(var existing=Registry.CurrentUser.OpenSubKey(Key)){
    if(existing!=null)foreach(var k in existing.GetValueNames())previous.Add(k,existing.GetValue(k));
   }
   try{
    progress(2,0);
    using(var archive=new ZipArchive(Assembly.GetExecutingAssembly().GetManifestResourceStream("Payload"),ZipArchiveMode.Read)){
     long total=0,done=0;foreach(var e in archive.Entries)total+=e.Length;
     var buffer=new byte[131072];
     foreach(var e in archive.Entries){
      string name=e.FullName;if(name!="RemoveNexus.exe"&&Array.IndexOf(Names,name)<0)throw new IOException("package");
      string file=name=="RemoveNexus.exe"?Helper:Path.Combine(dir,name);
      if(File.Exists(file)&&!Owned(file,name)){
       bool cached=file==Helper&&Hash(file)==Convert.ToString(Registry.GetValue(CacheKey,"Helper",""));
       if(!cached)throw new IOException("changed");
      }
      string next=file+"."+id+".new",old=file+"."+id+".old";
      using(var src=e.Open())using(var dest=new FileStream(next,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
       clean.Add(next);int count;
       while((count=src.Read(buffer,0,buffer.Length))>0){dest.Write(buffer,0,count);done+=count;progress(4+(int)(done*78/total),1);}
       if(dest.Length!=e.Length)throw new IOException("package");
      }
      info.Add(name,Hash(next));
      if(File.Exists(file)){
       File.Replace(next,file,old);
       rollback.Push(()=>File.Replace(old,file,null));clean.Add(old);
      }else{File.Move(next,file);rollback.Push(()=>File.Delete(file));}
     }
    }
    progress(86,2);
    foreach(bool desk in new[]{false,true}){
     string link=Link(desk),key=desk?"Desktop":"StartMenu",old=link+"."+id+".old";
     bool owned=Owned(link,key);
     if(File.Exists(link)&&!owned)continue;
     if(owned){File.Move(link,old);rollback.Push(()=>File.Move(old,link));clean.Add(old);}
     if(!desk||desktop){
      Directory.CreateDirectory(Path.GetDirectoryName(link));
      rollback.Push(()=>File.Delete(link));Shortcut(link,dir);info[key]=Hash(link);
     }
    }
    progress(95,2);
    rollback.Push(delegate{
     if(prior==""){Registry.CurrentUser.DeleteSubKey(Key,false);return;}
     using(var k=Registry.CurrentUser.CreateSubKey(Key)){
      foreach(var name in k.GetValueNames())if(!previous.ContainsKey(name))k.DeleteValue(name);
      foreach(var kv in previous)k.SetValue(kv.Key,kv.Value);
     }
    });
    using(var k=Registry.CurrentUser.CreateSubKey(Key)){
     foreach(string stale in new[]{"StartMenu","Desktop"})k.DeleteValue(stale,false);
     foreach(var kv in info)k.SetValue(kv.Key,kv.Value);
     k.SetValue("DisplayName","Nexus");k.SetValue("DisplayVersion",Version);k.SetValue("Publisher","Nexus");
     k.SetValue("DisplayIcon",Path.Combine(dir,"Nexus.exe"));k.SetValue("InstallLocation",dir);
     k.SetValue("UninstallString","\""+Helper+"\"");k.SetValue("NoModify",1);k.SetValue("NoRepair",1);
    }
    progress(100,3);
   }catch{
    bool recovered=true;while(rollback.Count>0)try{rollback.Pop()();}catch{recovered=false;}
    if(!recovered)clean.Clear();
    throw;
   }finally{foreach(string f in clean)try{File.Delete(f);}catch{}}
  }
  public static void Remove(){
   string dir=Installed;if(dir=="")return;EnsureLocal(dir);
   var targets=new List<string>();
   foreach(string name in Names){
    string file=Path.Combine(dir,name);
    if(Owned(file,name))targets.Add(file);
   }
   foreach(bool desk in new[]{false,true})if(Owned(Link(desk),desk?"Desktop":"StartMenu"))targets.Add(Link(desk));
   foreach(var file in targets)File.Delete(file);
   Registry.SetValue(CacheKey,"Helper",Read("RemoveNexus.exe"));
   Registry.CurrentUser.DeleteSubKey(Key,false);
   if(Directory.Exists(dir)&&Directory.GetFileSystemEntries(dir).Length==0)Directory.Delete(dir);
  }
 }
}

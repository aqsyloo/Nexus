using System;
using System.IO;
using System.Reflection;
using System.Diagnostics;
using System.Globalization;
using System.Threading;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Input;
using System.Windows.Markup;
using System.Windows.Media;
using System.Windows.Media.Imaging;
using System.Windows.Media.Animation;
using System.Windows.Shapes;
using Path=System.IO.Path;

namespace NexusSetup {
 internal class Setup {
  static bool ru=CultureInfo.CurrentUICulture.TwoLetterISOLanguageName=="ru";
  static string L(string a,string b){return ru?a:b;}
  [STAThread] static int Main(string[] args){
   bool silent=Array.IndexOf(args,"/quiet")>=0;
   using(var gate=new Mutex(false,@"Local\NexusDesktopSetup")){
    try{
     if(!gate.WaitOne(0)){if(!silent)MessageBox.Show(L("Установщик Nexus уже открыт.","Nexus Setup is already open."),"Nexus");return 1618;}
#if REMOVE
     if(Array.IndexOf(args,"/restore")>=0){if(silent||MessageBox.Show(L("Вернуться к версии ","Restore version ")+Package.Read("BackupVersion")+"?","Nexus",MessageBoxButton.YesNo,MessageBoxImage.Question)==MessageBoxResult.Yes)Package.Restore();return 0;}
     if(!silent&&MessageBox.Show(L("Удалить Nexus? Личные настройки, история и клипы останутся на компьютере.","Remove Nexus? Your settings, history and clips will stay on this PC."),"Nexus",MessageBoxButton.YesNo,MessageBoxImage.Question,MessageBoxResult.No)!=MessageBoxResult.Yes)return 0;
     Package.Remove();
#else
     if(silent){Package.Install(Package.Installed==""?Package.Default:Package.Installed,Package.Read("Desktop")!="",delegate{});return 0;}
     new Setup().Show();
#endif
     return 0;
    }catch(Exception ex){
     #if PREVIEW
     File.WriteAllText(Path.Combine(Path.GetDirectoryName(Environment.GetEnvironmentVariable("NEXUS_PREVIEW_PATH")),"preview-error.txt"),ex.ToString());
#else
     if(!silent)MessageBox.Show(L("Закройте Nexus и повторите попытку.\n","Close Nexus and try again.\n")+ex.Message,"Nexus",MessageBoxButton.OK,MessageBoxImage.Warning);
     #endif
     return 1;
    }
   }
  }
#if !REMOVE
  Window window;
  T Get<T>(string name) where T:class{return (T)window.FindName(name);}
  TextBlock Text(string name){return Get<TextBlock>(name);}
  Button Button(string name){return Get<Button>(name);}
  CheckBox Check(string name){return Get<CheckBox>(name);}
  string dir,prior;
  bool busy,finished;
  void Show(){
   var assembly=Assembly.GetExecutingAssembly();
   using(var resource=assembly.GetManifestResourceStream("Layout"))window=(Window)XamlReader.Load(resource);
   var bmp=new BitmapImage();
   using(var data=assembly.GetManifestResourceStream("Mark")){
    bmp.BeginInit();bmp.CacheOption=BitmapCacheOption.OnLoad;bmp.DecodePixelWidth=310;bmp.StreamSource=data;bmp.EndInit();bmp.Freeze();
   }
   Get<Image>("Mark").Source=bmp;
   var random=new Random(19);
   for(int i=0;i<99;i++){
    var s=new Ellipse{Width=i%7==0?2:1,Fill=Brushes.White,Opacity=.14+random.NextDouble()*.65};
    s.Height=s.Width;Canvas.SetLeft(s,random.Next(306));Canvas.SetTop(s,random.Next(365));Get<Canvas>("Sky").Children.Add(s);
   }
   var tree=Geometry.Parse("M0 0 L-5 15 -2 14 -8 26 -4 24 -10 36 -1 34 -1 42 1 42 1 34 10 36 4 24 8 26 2 14 5 15Z");
   var ink=new SolidColorBrush(Color.FromRgb(10,20,41));
   for(int x=0;x<315;x+=random.Next(5,14)){
    double h=(Math.Abs(150-x)*.26+8)*(random.NextDouble()+.62);
    var t=new System.Windows.Shapes.Path{Data=tree,Fill=ink,Width=h*.48,Height=h,Stretch=Stretch.Fill};
    Canvas.SetLeft(t,x-h*.24);Canvas.SetTop(t,462-Math.Pow(Math.Max(0,170-x)/170.0,2)*52-Math.Max(0,x-186)*.21-h*.76);Get<Canvas>("Pines").Children.Add(t);
   }
   prior=Package.Installed;dir=prior==""?Package.Default:prior;
   Check("Desktop").IsChecked=Package.Read("Desktop")!="";
   Button("Browse").IsEnabled=prior=="";
   Button("Browse").Click+=delegate{
    using(var picker=new System.Windows.Forms.FolderBrowserDialog()){
     picker.Description=L("Выберите папку для установки Nexus","Choose where to install Nexus");
     picker.SelectedPath=Directory.Exists(dir)?dir:Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
     if(picker.ShowDialog()!=System.Windows.Forms.DialogResult.OK)return;
     var path=picker.SelectedPath;
     dir=String.Equals(Path.GetFileName(path),Package.Name,StringComparison.OrdinalIgnoreCase)?path:Path.Combine(path,Package.Name);
     Text("Hint").Text="";Labels();
    }
   };
   Button("CloseButton").Click+=delegate{window.Close();};
   window.Closing+=(s,e)=>e.Cancel=busy;
   window.KeyDown+=(s,e)=>{if(e.Key==Key.Escape&&!busy)window.Close();};
   window.MouseLeftButtonDown+=(s,e)=>{if(e.LeftButton==MouseButtonState.Pressed)window.DragMove();};
   Button("Language").Click+=delegate{ru=!ru;Text("Hint").Text="";Labels();};
   Button("Primary").Click+=delegate{
    if(finished){
     if(Check("Launch").IsChecked==true)try{Process.Start(new ProcessStartInfo(Path.Combine(dir,"Nexus.exe")){WorkingDirectory=dir,UseShellExecute=false});}
     catch(Exception ex){Text("Hint").Text=ex.Message;return;}
     window.Close();return;
    }
    Start();
   };
   if(SystemParameters.WorkArea.Height<window.Height||SystemParameters.WorkArea.Width<window.Width){
    double scale=Math.Min(SystemParameters.WorkArea.Height/window.Height,SystemParameters.WorkArea.Width/window.Width);
    var content=(FrameworkElement)window.Content;content.Width=window.Width;content.Height=window.Height;content.LayoutTransform=new ScaleTransform(scale,scale);window.Width*=scale;window.Height*=scale;
   }
   Labels();
#if PREVIEW
   ru=Environment.GetEnvironmentVariable("NEXUS_PREVIEW_LANG")=="ru";dir=@"C:\Users\Alex\AppData\Local\Programs\"+Package.Name;prior="";Labels();
   if(Environment.GetEnvironmentVariable("NEXUS_PREVIEW_DONE")=="1"){finished=true;Labels();Text("Percent").Text="100%";Text("ActionText").Text=L("Готово","Complete");Get<Border>("Bar").Width=442;}
   window.ShowInTaskbar=false;window.Left=-5000;window.WindowStartupLocation=WindowStartupLocation.Manual;window.Show();
   window.UpdateLayout();var root=(FrameworkElement)window.Content;var r=new RenderTargetBitmap(836,526,96,96,PixelFormats.Pbgra32);
   r.Render(root);var png=new PngBitmapEncoder();png.Frames.Add(BitmapFrame.Create(r));using(var f=File.Create(Environment.GetEnvironmentVariable("NEXUS_PREVIEW_PATH")))png.Save(f);window.Close();
#else
   window.ContentRendered+=delegate{Get<Image>("Mark").BeginAnimation(UIElement.OpacityProperty,new DoubleAnimation(.35,1,TimeSpan.FromMilliseconds(350)));};
   window.ShowDialog();
#endif
  }
  void Labels(){
   window.Title=L("Установка Nexus","Nexus Setup");
   Text("Build").Text="Windows x64     /     v"+Package.Version;
   Button("Language").Content=ru?"English":"Русский";
   Button("CloseButton").ToolTip=L("Закрыть","Close");
   Text("Step").Text=finished?L("УСТАНОВЛЕНО","COMPLETE"):busy?L("УСТАНОВКА","INSTALLING"):L("НАСТРОЙКА","SETUP");
   Text("Heading").Text=finished?L("Nexus готов","Nexus is ready"):busy?L("Устанавливаем Nexus","Installing Nexus"):prior==""?L("Установка Nexus","Install Nexus"):L("Обновление Nexus","Update Nexus");
   Text("Sub").Text=finished?L("Откройте Nexus и настройте свою первую игровую сессию.","Open Nexus to set up your first gaming session."):busy?L("Копируем файлы и создаём ярлыки. После установки можно сразу запустить Nexus.","Copying your files and creating shortcuts. You can launch Nexus when setup finishes."):prior==""?L("Только для вашей учётной записи Windows. Ярлык появится в меню «Пуск».","Install for your Windows account. A shortcut will be added to the Start menu."):L("Закройте Nexus перед обновлением. Ваши настройки и история сохранятся.","Close Nexus before updating. Your settings and history will be kept.");
   if(Package.Preview){
    window.Title="Nexus Beyond RC";
    Text("Step").Text=finished?L("ГОТОВО","READY"):busy?L("УСТАНОВКА","INSTALLING"):L("РЕЛИЗ-КАНДИДАТ","RELEASE CANDIDATE");
    if(!busy&&!finished){
     Text("Heading").Text=prior==""?L("Установка Beyond RC","Install Beyond RC"):L("Обновление Beyond RC","Update Beyond RC");
     Text("Sub").Text=L("Отдельная установка с профилем Beta. Закройте Nexus перед продолжением.","Uses your Beta profile and a separate installation folder. Close Nexus before continuing.");
    }
   }
   Text("FolderLabel").Text=L("Папка установки","Installation folder");
   Text("Folder").Text=dir;Text("Folder").ToolTip=dir;
   Button("Browse").ToolTip=L("Выбрать папку","Browse");
   Check("Desktop").Content=L("Создать ярлык на рабочем столе","Create a desktop shortcut");
   Check("Launch").Content=L("Запустить Nexus после установки","Launch Nexus after setup");
   Get<StackPanel>("Options").Visibility=busy||finished?Visibility.Collapsed:Visibility.Visible;
   Get<StackPanel>("Progress").Visibility=busy||finished?Visibility.Visible:Visibility.Collapsed;
   Button("Primary").Content=finished?(Check("Launch").IsChecked==true?L("Запустить Nexus","Launch Nexus"):L("Закрыть","Close")):busy?L("Установка…","Installing…"):prior==""?L("Установить  →","Install  →"):L("Обновить  →","Update  →");
   foreach(string key in new[]{"Language","CloseButton","Primary"})Button(key).IsEnabled=!busy;
   if(finished)Text("ActionText").Text=L("Готово","Complete");
  }
  void Start(){
   if(busy)return;
   busy=true;Labels();Text("Hint").Text="";bool desktop=Check("Desktop").IsChecked==true;
   var thread=new Thread(new ThreadStart(delegate{
    try{
     int last=-1;
     Package.Install(dir,desktop,delegate(int value,int step){
      if(value==last)return;last=value;
      window.Dispatcher.BeginInvoke(new Action(delegate{
       Text("Percent").Text=value+"%";
       Text("ActionText").Text=(ru?new[]{"Подготовка","Распаковка файлов","Создание ярлыков","Готово"}:new[]{"Preparing","Extracting files","Creating shortcuts","Complete"})[step];
       Get<Border>("Bar").Width=Get<Border>("Track").ActualWidth*value/100;
      }));
     });
     window.Dispatcher.BeginInvoke(new Action(delegate{busy=false;finished=true;Labels();}));
    }catch(Exception ex){
     window.Dispatcher.BeginInvoke(new Action(delegate{
      busy=false;Labels();
      switch(ex.Message){
       case "msi":Text("Hint").Text=L("Обнаружена версия MSI. Обновите её через MSI или удалите в параметрах Windows перед переходом на EXE.","MSI installation found. Update via MSI or uninstall that copy in Windows before switching to EXE.");break;
       case "newer":Text("Hint").Text=L("Установлена более новая версия Nexus.","A newer version is already installed.");break;
       case "path":case "occupied":case "changed":Text("Hint").Text=L("Выберите пустую локальную папку без ссылок. Изменённые файлы не перезаписываются.","Choose an empty local folder without links. Modified files are protected.");break;
       default:Text("Hint").Text=L("Закройте Nexus, проверьте доступ и свободное место. ","Close Nexus and check permissions and space. ")+ex.Message;break;
      }
     }));
    }
   }));
   thread.SetApartmentState(ApartmentState.STA);thread.Start();
  }
#endif
 }
}

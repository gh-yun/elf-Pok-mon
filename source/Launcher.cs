using System;
using System.IO;
using System.Text;
using System.Reflection;
using System.Diagnostics;
using System.Threading;
using System.Drawing;
using System.Windows.Forms;
using System.Runtime.CompilerServices;
using System.Runtime.InteropServices;
using System.Web.Script.Serialization;
using System.Collections.Generic;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
using Map = System.Collections.Generic.Dictionary<string, object>;

[assembly: AssemblyTitle("溪桥镇")]
[assembly: AssemblyProduct("溪桥镇启程日")]
[assembly: AssemblyDescription("溪桥镇单机试玩版")]
[assembly: AssemblyVersion("1.2.0.0")]
[assembly: AssemblyFileVersion("1.5.0.0")]

internal static class Launcher {
    internal const string Title = "溪桥镇  —  启程日与回铃林";
    internal static readonly string Home = AppDomain.CurrentDomain.BaseDirectory;
    internal static readonly string Runtime = Path.Combine(Home, "runtime");
    [DllImport("user32.dll")] static extern bool SetForegroundWindow(IntPtr window);
    [DllImport("user32.dll")] static extern bool ShowWindowAsync(IntPtr window, int cmd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr window);

    static Assembly Resolve(object sender, ResolveEventArgs args) {
        string name = new AssemblyName(args.Name).Name;
        if (name != "Microsoft.Web.WebView2.Core" && name != "Microsoft.Web.WebView2.WinForms") return null;
        return Assembly.LoadFrom(Path.Combine(Runtime, name + ".dll"));
    }
    static void ActivateExisting() {
        using (Process current = Process.GetCurrentProcess()) {
            foreach (Process p in Process.GetProcessesByName(current.ProcessName)) {
                using (p) {
                    try {
                        if (current.Id == p.Id || current.SessionId != p.SessionId ||
                            !String.Equals(p.MainModule.FileName, Application.ExecutablePath, StringComparison.OrdinalIgnoreCase)) continue;
                        IntPtr handle = p.MainWindowHandle;
                        if (handle == IntPtr.Zero) continue;
                        if (IsIconic(handle)) ShowWindowAsync(handle, 9);
                        SetForegroundWindow(handle);
                        return;
                    } catch { /* The original process can finish concurrently. */ }
                }
            }
        }
    }
    // Development builds read editable scripts. A release embeds its own file list.
    static void VerifyReleaseFiles() {
        using (Stream manifest = Assembly.GetExecutingAssembly().GetManifestResourceStream("Creek.ReleaseFiles")) {
            if (manifest == null) return;
            using (var reader = new StreamReader(manifest, Encoding.UTF8))
            using (var hash = System.Security.Cryptography.SHA256.Create()) {
                string line;
                while ((line = reader.ReadLine()) != null) {
                    string name = line.Substring(65);
                    string path = Path.Combine(Home, name);
                    try {
                        using (var input = File.OpenRead(path)) {
                            string actual = BitConverter.ToString(hash.ComputeHash(input)).Replace("-", "");
                            if (String.Equals(actual, line.Substring(0, 64), StringComparison.OrdinalIgnoreCase)) continue;
                        }
                    } catch (IOException) {
                        // A missing file and an incomplete update have the same recovery steps.
                    } catch (UnauthorizedAccessException) {
                        throw new InvalidDataException("无法读取 " + name + "。请将整个游戏包解压到有读写权限的文件夹。");
                    }
                    throw new InvalidDataException("游戏文件缺失或版本不一致。\n" + name +
                        "\n请完整解压同一版游戏包。已有进度请保留 saves 文件夹。");
                }
            }
        }
    }
    [STAThread]
    static void Main() {
        // One writer for each installed copy. Hash only the path, never player data.
        uint key = 2166136261;
        foreach (char c in Home.ToUpperInvariant()) key = unchecked((key ^ c) * 16777619);
        bool created;
        using (var instance = new Mutex(false, @"Local\XiQiao.Play." + key.ToString("X8"), out created)) {
            if (!created) { ActivateExisting(); return; }
            AppDomain.CurrentDomain.AssemblyResolve += Resolve;
            Application.EnableVisualStyles();
            Application.SetCompatibleTextRenderingDefault(false);
            try {
                VerifyReleaseFiles();
                if (!File.Exists(Path.Combine(Home, "game", "index.html")))
                    throw new FileNotFoundException("未找到 game 文件夹内的 index.html，请保留完整的游戏目录。");
                Start();
            } catch(Exception e) {
                MessageBox.Show("无法启动溪桥镇。\n\n" + e.Message, Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
            }
        }
    }
    [MethodImpl(MethodImplOptions.NoInlining)]
    static void Start() {
        CoreWebView2Environment.SetLoaderDllFolderPath(Runtime);
        using (GameWindow game = new GameWindow()) Application.Run(game);
    }
}

internal sealed class Saves {
    static readonly UTF8Encoding Utf8 = new UTF8Encoding(false, true);
    static readonly JavaScriptSerializer Json = new JavaScriptSerializer { MaxJsonLength=16*1024*1024, RecursionLimit=100 };
    readonly string folder = Path.Combine(Launcher.Home, "saves");
    readonly string primary, backup;
    bool loaded;
    public Saves() {
        primary = Path.Combine(folder, "save.json");
        backup = Path.Combine(folder, "backup.json");
    }
    public static Map Parse(string json) { return Json.DeserializeObject(json) as Map; }
    public static string Encode(object value) { return Json.Serialize(value); }
    static bool Keys(Map map, params string[] keys) {
        return map != null && Array.TrueForAll(keys, map.ContainsKey);
    }
    static bool Number(object a) { return a is int || a is long || a is decimal || a is double; }
    static bool Range(object a,int lo,int hi) {
        return a is int && (int)a>=lo && (int)a<=hi;
    }
    static bool Vector(object value,int hi) {
        object[] xs=value as object[];
        return xs!=null && xs.Length==6 && Array.TrueForAll(xs,x=>Range(x,0,hi));
    }
    static readonly HashSet<string> moves=new HashSet<string>(new[]{"轻碰","跃击","飞叶爪","小火星","水涡","栗壳撞","花瓣雨","泡影","踏风","烟幕","潮甲","花露","安眠粉","蓄势","守势","闪弧","岩甲撞"});
    static bool ValidPet(object value) {
        Map p=value as Map;
        if (!Keys(p,"id","lv","hp","xp","iv","plans","plan","nat","tr","skills","bond","auto")) return false;
        if (p.ContainsKey("locked") && !(p["locked"] is bool)) return false;
        object[] plans=p["plans"] as object[], skills=p["skills"] as object[];
        return Range(p["id"],0,7) && Range(p["lv"],1,100) && Range(p["nat"],0,5)
            && Range(p["hp"],0,9999) && Range(p["xp"],0,99999) && Range(p["tr"],0,(int)p["lv"]/2)
            && Range(p["plan"],0,2) && Range(p["bond"],0,100) && p["auto"] is bool
            && Vector(p["iv"],31) && plans!=null && plans.Length==3 && Array.TrueForAll(plans,a=>Vector(a,80))
            && skills!=null && skills.Length>=1 && skills.Length<=4 && Array.TrueForAll(skills,a=>moves.Contains(a as string));
    }
    static bool ValidRegion(Map m, Map stats) {
        // The first two releases have neither field. A partial new save needs backup recovery.
        if (!m.ContainsKey("region") && !m.ContainsKey("grove")) return true;
        if (!Keys(m,"region","grove")) return false;
        Map grove=m["grove"] as Map;
        if (!Keys(grove,"starter") || !Range(grove["starter"],0,2)) return false;
        bool unlocked=Object.Equals(m["step"],4) && Keys(stats,"clue") && Object.Equals(stats["clue"],true);
        if (!Object.Equals(m["region"],"town") && !(unlocked && Object.Equals(m["region"],"grove"))) return false;
        bool previous=unlocked;
        foreach(string key in new[]{"met","solved","found","won","done"}) {
            if (grove.ContainsKey(key) && !(grove[key] is bool)) return false;
            bool complete=grove.ContainsKey(key) && (bool)grove[key];
            if (complete && !previous) return false;
            previous=complete;
        }
        return true;
    }
    static bool ValidEconomy(Map m) {
        if (!m.ContainsKey("economy")) return true;
        Map e=m["economy"] as Map;
        if (!Keys(e,"coins","claimed","rematches") || !Range(e["coins"],0,int.MaxValue) || !Range(e["rematches"],0,1)) return false;
        object[] ids=e["claimed"] as object[];
        var seen=new HashSet<int>();
        return ids!=null && ids.Length<=8 && Array.TrueForAll(ids,id=>Range(id,0,7) && seen.Add((int)id));
    }
    static bool Valid(Map m) {
        if (!Keys(m,"version","team","box","pos","step","items","dex","options","stats","timers","direction")) return false;
        object[] team = m["team"] as object[];
        Map pos = m["pos"] as Map, items = m["items"] as Map;
        Map stats=m["stats"] as Map, opts=m["options"] as Map;
        return Object.Equals(m["version"],1) && m["step"] is int && (int)m["step"]>=0 && (int)m["step"]<=4
            && ValidRegion(m,stats) && ValidEconomy(m)
            && team != null && team.Length >= 1 && team.Length <= 6 && Array.TrueForAll(team,ValidPet)
            && m["box"] is object[] && Array.TrueForAll((object[])m["box"],ValidPet)
            && Keys(pos,"x","y") && Number(pos["x"]) && Number(pos["y"])
            && Keys(items,"orb","berry","med") && Range(items["orb"],0,int.MaxValue) && Range(items["berry"],0,int.MaxValue) && Range(items["med"],0,int.MaxValue)
            && Range(m["direction"],-1,2) && m["dex"] is Map && m["timers"] is Map
            && Keys(opts,"share","sound") && opts["share"] is bool && opts["sound"] is bool
            && Keys(stats,"observe","catch","badge","win","time") && stats["observe"] is Map && stats["badge"] is bool
            && Number(stats["time"]) && Number(stats["catch"]) && Number(stats["win"]);
    }
    static Map Read(string path) {
        string raw;
        try { raw = File.ReadAllText(path, Utf8); }
        catch (FileNotFoundException) { return null; }
        catch (DecoderFallbackException) { return null; }
        try {
            Map m = Parse(raw);
            if (m != null && m.ContainsKey("version") && m["version"] is int && (int)m["version"]>1)
                throw new InvalidDataException("存档来自较新版本，已停止写入。请使用相应的游戏版本。");
            return Valid(m) ? m : null;
        } catch(ArgumentException) { return null; }
          catch(InvalidOperationException) { return null; }
          catch(FormatException) { return null; }
          catch(OverflowException) { return null; }
    }
    public object Load() {
        loaded = false;
        Directory.CreateDirectory(folder);
        Map progress=Read(primary);
        bool recovered=false;
        if (progress==null) { progress=Read(backup); recovered=progress!=null; }
        if (progress==null && (File.Exists(primary) || File.Exists(backup)))
            throw new InvalidDataException("存档和备份均无法读取，原文件已保留。请先退出游戏，检查 saves 文件夹。");
        loaded=true;
        return new { type="loaded", data=progress, recovered=recovered };
    }
    static void WriteAtomic(string path, string text, string keepOldAs) {
        string temp=Path.Combine(Path.GetDirectoryName(path),Guid.NewGuid().ToString("N")+".tmp");
        try {
            byte[] bytes=Utf8.GetBytes(text);
            using(FileStream f=new FileStream(temp, FileMode.CreateNew,FileAccess.Write,FileShare.None)) {
                f.Write(bytes,0,bytes.Length); f.Flush(true);
            }
            if (File.Exists(path)) File.Replace(temp,path,keepOldAs,true);
            else File.Move(temp,path);
        } finally { if(File.Exists(temp)) File.Delete(temp); }
    }
    public object Save(Map data) {
        if (!loaded) throw new InvalidDataException("尚未成功读取存档，已停止写入。");
        if (!Valid(data)) throw new InvalidDataException("进度数据不完整，已保留上次存档。");
        string json = Encode(data);
        bool currentOk = Read(primary) != null;
        // Never rotate a corrupt primary over a usable backup.
        if(!currentOk && Read(backup)==null) WriteAtomic(backup,json,null);
        WriteAtomic(primary,json,currentOk ? backup : null);
        return new { type="saved" };
    }
}

internal sealed class GameWindow : Form {
    const string Origin="https://xiqiao.test";
    const string Entry=Origin+"/index.html";
    readonly WebView2 browser = new WebView2();
    readonly Saves saves=new Saves();
    FormWindowState previousState;
    Rectangle previousBounds;
    bool full;
    public GameWindow() {
        Text=Launcher.Title;
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(29,65,55);
        AutoScaleMode=AutoScaleMode.None;
        StartPosition=FormStartPosition.CenterScreen;
        Rectangle screen = Screen.FromPoint(Cursor.Position).WorkingArea;
        double width=Math.Min(screen.Width*.90, (screen.Height-64)*16.0/9.0);
        ClientSize=new Size((int)width, (int)(width*9/16));
        MinimumSize=new Size(Math.Min(900,screen.Width-32),Math.Min(545,screen.Height-32));
        browser.Dock=DockStyle.Fill;
        browser.DefaultBackgroundColor=BackColor;
        Controls.Add(browser);
        Shown+=OnReady;
    }
    void Fullscreen() {
        if (full) {
            FormBorderStyle=FormBorderStyle.Sizable;
            Bounds=previousBounds;
            WindowState=previousState;
        } else {
            var target=Screen.FromControl(this).Bounds;
            previousState=WindowState;
            previousBounds=(WindowState==FormWindowState.Normal) ? Bounds : RestoreBounds;
            WindowState=FormWindowState.Normal;
            FormBorderStyle=FormBorderStyle.None;
            Bounds=target;
        }
        full=!full;
        browser.Focus();
    }
    static bool Trusted(string src) {
        return String.Equals(src,Entry,StringComparison.Ordinal);
    }
    void Message(object sender,CoreWebView2WebMessageReceivedEventArgs e) {
        if(!Trusted(e.Source))return;
        object result;
        try {
            Map m=Saves.Parse(e.WebMessageAsJson);
            if (m==null || !m.ContainsKey("type")) return;
            switch(m["type"] as string) {
                case "fullscreen": Fullscreen(); return;
                case "load": result=saves.Load(); break;
                case "save": result=saves.Save(m.ContainsKey("data") ? m["data"] as Map : null); break;
                default: return;
            }
        } catch(Exception err) {
            string reason=err is InvalidDataException ? err.Message : "存档操作失败，请检查游戏文件夹的写入权限与可用空间。";
            result=new { type="error", message=reason };
        }
        browser.CoreWebView2.PostWebMessageAsJson(Saves.Encode(result));
    }
    async void OnReady(object sender, EventArgs args) {
        try {
            string local=Directory.CreateDirectory(Path.Combine(Launcher.Home,"local")).FullName;
            var config=new CoreWebView2EnvironmentOptions("--enable-low-end-device-mode --disable-background-networking --disable-sync --no-first-run --disable-component-update --disable-features=msEdgeTranslate,Translate");
            var env=await CoreWebView2Environment.CreateAsync(null,local,config);
            if(IsDisposed || Disposing)return;
            await browser.EnsureCoreWebView2Async(env);
            if(IsDisposed || Disposing)return;
            var view=browser.CoreWebView2;
            browser.AllowExternalDrop=false;
            view.Settings.AreDefaultContextMenusEnabled=false;
            view.Settings.AreDevToolsEnabled=false;
            view.Settings.AreBrowserAcceleratorKeysEnabled=false;
            view.Settings.AreHostObjectsAllowed=false;
            view.Settings.IsStatusBarEnabled=false;
            view.Settings.IsZoomControlEnabled=false;
            view.Settings.IsPinchZoomEnabled=false;
            view.Settings.IsSwipeNavigationEnabled=false;
            view.Settings.IsGeneralAutofillEnabled=false;
            view.Settings.IsPasswordAutosaveEnabled=false;
            view.Settings.IsWebMessageEnabled=true;
            view.SetVirtualHostNameToFolderMapping("xiqiao.test",Path.Combine(Launcher.Home,"game"),CoreWebView2HostResourceAccessKind.Deny);
            view.NavigationStarting+=(s,e)=>{if(!Trusted(e.Uri)) e.Cancel=true;};
            view.FrameNavigationStarting+=(s,e)=>{e.Cancel=true;};
            view.NewWindowRequested+=(s,e)=>{e.Handled=true;};
            view.DownloadStarting+=(s,e)=>{e.Cancel=true;};
            view.PermissionRequested+=(s,e)=>{e.State=CoreWebView2PermissionState.Deny;};
            view.AddWebResourceRequestedFilter("*",CoreWebView2WebResourceContext.All);
            view.WebResourceRequested+=(s,e)=>{
                string u=e.Request.Uri;
                if(!u.StartsWith(Origin+"/",StringComparison.Ordinal) && !u.StartsWith("data:",StringComparison.Ordinal) && !u.StartsWith("blob:"+Origin+"/",StringComparison.Ordinal))
                    e.Response=env.CreateWebResourceResponse(null,403,"Offline","");
            };
            view.WebMessageReceived+=Message;
            await view.AddScriptToExecuteOnDocumentCreatedAsync(
              "addEventListener('keydown',function(e){if(e.key==='F11'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)window.chrome.webview.postMessage({type:'fullscreen'});}},true);");
            if(IsDisposed || Disposing)return;
            view.Navigate(Entry);
            browser.Focus();
        } catch(Exception ex) {
            if(IsDisposed || Disposing)return;
            string message = ex is WebView2RuntimeNotFoundException
                ? "未检测到 Microsoft Edge WebView2 运行时。请安装微软官方 WebView2 运行时（x64）后重新打开游戏。"
                : ex is UnauthorizedAccessException
                ? "游戏目录无法写入。请先完整解压到有读写权限的文件夹，再打开游戏。"
                : "无法打开本地游戏。请检查 Microsoft Edge WebView2 运行时和游戏文件夹的写入权限。\n\n"+ex.Message;
            MessageBox.Show(this,message,Launcher.Title,MessageBoxButtons.OK,MessageBoxIcon.Error);
            Close();
        }
    }
}

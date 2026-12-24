using System;
using System.IO;
using System.Diagnostics;
using System.Drawing;
using System.Windows.Forms;
using System.Runtime.InteropServices;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;
[assembly:System.Reflection.AssemblyTitle("No7ely")]
[assembly:System.Reflection.AssemblyVersion("0.1.0.0")]

class No7ely : Form {
    readonly string root=AppDomain.CurrentDomain.BaseDirectory;
    readonly string data=Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData),"No7ely");
    readonly WebView2 web=new WebView2();
    Process worker;
    readonly bool check;
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("kernel32.dll")] static extern IntPtr CreateJobObject(IntPtr a,string name);
    [DllImport("kernel32.dll")] static extern bool AssignProcessToJobObject(IntPtr job,IntPtr process);
    [DllImport("kernel32.dll")] static extern bool SetInformationJobObject(IntPtr job,int info,IntPtr settings,uint size);
    [DllImport("kernel32.dll")] static extern bool CloseHandle(IntPtr handle);
    IntPtr job;
    // x64 JOBOBJECT_EXTENDED_LIMIT_INFORMATION, KILL_ON_JOB_CLOSE.
    void Track(Process p) {
        job=CreateJobObject(IntPtr.Zero,null);
        var settings=Marshal.AllocHGlobal(144);
        try {
            Marshal.Copy(new byte[144],0,settings,144);
            Marshal.WriteInt32(settings,16,0x2000);
            if(SetInformationJobObject(job,9,settings,144)) AssignProcessToJobObject(job,p.Handle);
        } finally {Marshal.FreeHGlobal(settings);}
    }
    No7ely(bool test) {
        check=test;
        Text="No7ely  /  Piano Score Annotator";
        Icon=Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        BackColor=Color.FromArgb(255,121,160);
        StartPosition=FormStartPosition.CenterScreen;
        ClientSize=new Size(Math.Min(1400,Screen.PrimaryScreen.WorkingArea.Width-60),Math.Min(920,Screen.PrimaryScreen.WorkingArea.Height-90));
        MinimumSize=new Size(720,520);
        Controls.Add(new Label{Text="No7ely    /    OPENING STUDIO",Dock=DockStyle.Fill,Font=new Font("Consolas",18),TextAlign=ContentAlignment.MiddleCenter});
        Shown+=Start;
    }
    async void Start(object sender,EventArgs args) {
        try {
            Directory.CreateDirectory(data);
            var config=new ProcessStartInfo(Path.Combine(root,@"python\python.exe"),"-B server.py");
            config.WorkingDirectory=root;
            config.CreateNoWindow=true;
            config.UseShellExecute=false;
            config.RedirectStandardOutput=true;
            config.RedirectStandardInput=true;
            worker=Process.Start(config);
            Track(worker);
            string url=await worker.StandardOutput.ReadLineAsync();
            if(url==null||!url.StartsWith("http://127.0.0.1:"))throw new Exception("Local engine failed to start. Reinstall No7ely.");
            var env=await CoreWebView2Environment.CreateAsync(null,Path.Combine(data,"WebView"));
            web.Dock=DockStyle.Fill;
            Controls.Add(web);
            web.BringToFront();
            await web.EnsureCoreWebView2Async(env);
            var core=web.CoreWebView2;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.IsPasswordAutosaveEnabled=false;
            core.NavigationStarting+=(s,e)=>{if(!e.Uri.StartsWith(url,StringComparison.Ordinal))e.Cancel=true;};
            core.NewWindowRequested+=(s,e)=>e.Handled=true;
            core.DownloadStarting+=(s,e)=>{
                using(var picker=new SaveFileDialog{Filter="PNG image|*.png",DefaultExt="png",FileName=Path.GetFileName(e.ResultFilePath)}){
                    if(picker.ShowDialog(this)==DialogResult.OK){e.ResultFilePath=picker.FileName;e.Handled=true;}
                    else e.Cancel=true;
                }
            };
            if(check)core.WebMessageReceived+=async(s,e)=>{
                if(e.Source.StartsWith(url)&&e.TryGetWebMessageAsString()=="ready"){
                    using(var f=File.Create(Path.Combine(data,"startup-check.png")))
                        await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,f);
                    Close();
                }
            };
            core.Navigate(url);
        } catch(Exception ex) {
            if(check){File.WriteAllText(Path.Combine(data,"startup-error.txt"),ex.ToString());Environment.ExitCode=1;}
            else MessageBox.Show("Could not start No7ely. Check that Microsoft Edge WebView2 Runtime is installed.\n\n"+ex.Message,"No7ely");
            Close();
        }
    }
    protected override void OnFormClosed(FormClosedEventArgs args){
        web.Dispose();
        if(worker!=null){try{worker.StandardInput.Close();}catch{} worker.Dispose();}
        if(job!=IntPtr.Zero) CloseHandle(job);
        base.OnFormClosed(args);
    }
    [STAThread] static void Main(string[] args){
        SetProcessDPIAware();
        Application.EnableVisualStyles();
        Application.Run(new No7ely(args.Length==1&&args[0]=="--check"));
    }
}

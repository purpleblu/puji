#define Version GetEnv("NO7ELY_VERSION")
[Setup]
AppId=No7ely.Desktop
AppName=No7ely
AppVersion={#Version}
AppPublisher=No7ely
AppPublisherURL=https://purpleblu.github.io/puji/
DefaultDirName={localappdata}\Programs\No7ely
DefaultGroupName=No7ely
DisableDirPage=no
DisableProgramGroupPage=yes
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
MinVersion=10.0
OutputDir=..\build\out
OutputBaseFilename=No7ely-{#Version}-Windows-x64
SetupIconFile=..\build\No7ely.ico
UninstallDisplayIcon={app}\No7ely.exe
Compression=lzma2/fast
SolidCompression=yes
WizardStyle=modern
InfoBeforeFile=NOTICE.txt
CloseApplications=yes
[Tasks]
Name: desktopicon; Description: "Create a desktop shortcut"
[Files]
Source: "..\build\app\*"; DestDir: "{app}"; Flags: recursesubdirs createallsubdirs ignoreversion
[Icons]
Name: "{group}\No7ely"; Filename: "{app}\No7ely.exe"
Name: "{userdesktop}\No7ely"; Filename: "{app}\No7ely.exe"; Tasks: desktopicon
[Run]
Filename: "{app}\No7ely.exe"; Description: "Open No7ely"; Flags: nowait postinstall skipifsilent


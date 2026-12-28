// FAUX JEU du robot testeur (voir docs/robot-testeur.md).
//
// Un petit programme Windows qui IMITE un jeu, un launcher ou un magasin, pour tester Gamer Room sans vrai jeu.
// Son comportement se choisit avec des options (ex. « --delai 5000 » : la fenêtre n'arrive qu'après 5 s).
// Sa fenêtre est d'une couleur vive et unie (rose par défaut) : l'espion (Espion.cs) la reconnaît sur l'écran.
// Il note ce qui lui arrive dans un journal (« --journal fichier ») : démarré, fenêtre visible, fermé…
//
// Compilé par scripts/robot/compiler.mjs avec le compilateur C# livré avec Windows (rien à installer).
// (C# « ancien » exprès : ce compilateur ne connaît pas les écritures récentes.)

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;
using System.Windows.Forms;

static class FauxJeu
{
    [DllImport("user32.dll")]
    static extern bool SetProcessDPIAware();

    /// Les options qui attendent une valeur (les autres sont de simples « oui »).
    static readonly string[] WithValue = {
        "titre", "delai", "couleur", "taille", "accueil", "meurt", "quitte-apres", "redimensionne",
        "fermeture-lente", "fermeture-figee", "blanc", "fige", "journal", "lance", "lance-args", "apres", "ouvre",
        "demarre-apres", "redemarre", "place", "reste-apres", "dossier"
    };

    static Dictionary<string, string> options = new Dictionary<string, string>();
    static string journal;

    static bool Has(string name) { return options.ContainsKey(name); }
    static string Text(string name, string fallback) { return options.ContainsKey(name) ? options[name] : fallback; }
    static int Number(string name, int fallback)
    {
        int value;
        return options.ContainsKey(name) && int.TryParse(options[name], out value) ? value : fallback;
    }

    /// Écrit une ligne dans le journal : « heure (ms) ; numéro du programme ; nom du .exe ; ce qui se passe ».
    public static void Log(string what)
    {
        if (journal == null) return;
        long now = (long)(DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalMilliseconds;
        string exe = Path.GetFileNameWithoutExtension(Application.ExecutablePath);
        string line = now + ";" + Process.GetCurrentProcess().Id + ";" + exe + ";" + what + "\r\n";
        // Plusieurs faux jeux écrivent dans le même fichier : on réessaie s'il est occupé
        for (int i = 0; i < 20; i++)
        {
            try { File.AppendAllText(journal, line); return; }
            catch (IOException) { Thread.Sleep(5); }
        }
    }

    [STAThread]
    static int Main(string[] args)
    {
        SetProcessDPIAware();
        for (int i = 0; i < args.Length; i++)
        {
            if (!args[i].StartsWith("--")) continue;
            string name = args[i].Substring(2);
            if (Array.IndexOf(WithValue, name) >= 0 && i + 1 < args.Length) options[name] = args[++i];
            else options[name] = "1";
        }
        journal = Text("journal", null);
        Application.EnableVisualStyles();
        Log("demarre " + string.Join(" ", args));

        // « --demarre-apres 5000 » : le programme met du temps à démarrer (launcher qui vient de se mettre à jour)
        if (Has("demarre-apres")) Thread.Sleep(Number("demarre-apres", 1000));

        // Page : la fenêtre d'un AUTRE programme qu'un launcher ouvre pour le joueur (comme une page de connexion
        // dans le navigateur). Elle a un champ de texte, et note sa place et ce qu'on y tape.
        if (Has("page")) { Application.Run(new PageWindow()); return 0; }

        // Fond témoin : une fenêtre verte qui couvre l'écran, rangée derrière Gamer Room. Si l'espion voit du
        // vert, c'est qu'on voit « derrière » Gamer Room (comme si le bureau apparaissait).
        if (Has("temoin")) { Application.Run(new Witness()); return 0; }

        // Le programme meurt sans jamais ouvrir de fenêtre (jeu qui plante au démarrage)
        if (Has("meurt")) { Thread.Sleep(Number("meurt", 1000)); Log("meurt"); return 1; }

        // Relais : pas de fenêtre, il démarre un autre programme et s'arrête aussitôt
        if (Has("relais")) { StartOther(); Log("relais-termine"); return 0; }

        // Magasin (façon Steam / Epic) : il démarre le jeu plus tard, et reste ouvert
        if (Has("magasin"))
        {
            Form store = Has("fenetre") ? (Form)new LauncherWindow(false) : new HiddenForm();
            // « --erreur » : le magasin affiche un message d'erreur (compte déconnecté…) et ne démarre JAMAIS le jeu
            if (Has("erreur")) { new ErrorBox().Show(); Log("erreur-affichee"); Application.Run(store); return 0; }
            System.Windows.Forms.Timer later = new System.Windows.Forms.Timer();
            later.Interval = Math.Max(1, Number("apres", 3000));
            later.Tick += delegate { later.Stop(); StartOther(); };
            later.Start();
            Application.Run(store);
            return 0;
        }

        // Launcher : une fenêtre avec un bouton « Jouer » qui démarre le jeu
        if (Has("launcher")) { Application.Run(new LauncherWindow(true)); return 0; }

        // Écran d'accueil : petite fenêtre sans bordure, toujours au-dessus, avant la vraie fenêtre
        if (Has("accueil"))
        {
            Splash splash = new Splash();
            splash.Show();
            Log("accueil-visible");
            Wait(Number("accueil", 1500));
            splash.Close();
        }

        // Question avant de démarrer (« Choisir DirectX 11 ou 12 ? ») : une vraie boîte de dialogue de Windows
        if (Has("question"))
        {
            Log("question-affichee");
            DialogResult answer = MessageBox.Show("Lancer le jeu en mode DirectX 12 ?", Text("titre", "Faux jeu"), MessageBoxButtons.YesNo);
            Log("question-repondue " + answer);
            if (answer == DialogResult.No) return 0;
        }

        Wait(Number("delai", 800));
        Application.Run(new GameWindow());
        // « --reste-apres 40000 » : la fenêtre est fermée pour de bon (détruite), mais le programme tourne encore, sans
        // rien montrer (envoi d'un rapport, service en arrière-plan…). (« --fermeture-lente » fige le programme AVANT
        // que Windows détruise la fenêtre : ce n'est pas le même cas.)
        if (Has("reste-apres")) { Log("reste-ouvert"); Thread.Sleep(Number("reste-apres", 30000)); }
        Log("termine");
        return 0;
    }

    /// Attend sans figer le programme (Windows le croirait planté).
    static void Wait(int ms)
    {
        DateTime end = DateTime.UtcNow.AddMilliseconds(ms);
        while (DateTime.UtcNow < end) { Application.DoEvents(); Thread.Sleep(10); }
    }

    /// Démarre le programme donné par « --lance » avec les options de « --lance-args » (séparées par des « ; »).
    /// « --detache » : par l'intermédiaire de cmd, pour que le jeu ne soit PAS un enfant de ce programme
    /// (comme un jeu démarré par Steam : Gamer Room ne peut pas le suivre par sa « famille »).
    /// « --ouvre <lien> » : à la place, ouvre un lien comme le fait un vrai jeu (Windows choisit le navigateur).
    public static void StartOther()
    {
        string link = Text("ouvre", null);
        if (link != null)
        {
            try
            {
                ProcessStartInfo open = new ProcessStartInfo(link);
                open.UseShellExecute = true;
                Process.Start(open);
                Log("ouvre");
            }
            catch (Exception error) { Log("ouvre-rate " + error.Message); }
            return;
        }
        string exe = Text("lance", null);
        if (exe == null) return;
        string[] parts = Text("lance-args", "").Split(new char[] { ';' }, StringSplitOptions.RemoveEmptyEntries);
        string arguments = "";
        foreach (string part in parts) arguments += (part.Contains(" ") ? "\"" + part + "\"" : part) + " ";
        try
        {
            ProcessStartInfo info = new ProcessStartInfo();
            if (Has("detache"))
            {
                info.FileName = "cmd.exe";
                info.Arguments = "/c start \"\" \"" + exe + "\" " + arguments;
                info.CreateNoWindow = true;
            }
            else
            {
                info.FileName = exe;
                info.Arguments = arguments;
            }
            info.UseShellExecute = false;
            info.WorkingDirectory = Path.GetDirectoryName(exe);
            Process.Start(info);
            Log("lance " + Path.GetFileName(exe));
        }
        catch (Exception error) { Log("lance-rate " + error.Message); }
    }

    public static Color GameColor()
    {
        try { return ColorTranslator.FromHtml("#" + Text("couleur", "FF00FF")); }
        catch (Exception) { return Color.Magenta; }
    }

    /// Le launcher se relance lui-même (même .exe) et s'arrête : comme un launcher qui se met à jour. Sa nouvelle
    /// fenêtre n'arrive qu'après « --redemarre <ms> ».
    public static void Restart()
    {
        try
        {
            ProcessStartInfo info = new ProcessStartInfo();
            info.FileName = Application.ExecutablePath;
            info.Arguments = "--launcher --launcher-reste --titre \"" + Title() + "\" --demarre-apres " + Number("redemarre", 5000)
                + (journal != null ? " --journal \"" + journal + "\"" : "");
            info.UseShellExecute = false;
            Process.Start(info);
            Log("redemarre");
        }
        catch (Exception error) { Log("redemarre-rate " + error.Message); }
    }

    public static string Title() { return Text("titre", "Faux jeu"); }
    public static bool Option(string name) { return Has(name); }
    public static int OptionNumber(string name, int fallback) { return Number(name, fallback); }
    public static string OptionText(string name, string fallback) { return Text(name, fallback); }
}

/// La fenêtre du faux jeu.
class GameWindow : Form
{
    bool closingConfirmed;
    /// « Toujours au-dessus » en ce moment ? (voir « --exclusif »)
    bool above;

    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr hwnd, IntPtr after, int x, int y, int w, int h, uint flags);

    /// Met la fenêtre « toujours au-dessus » ou l'enlève, SANS l'activer (la propriété TopMost de Windows Forms
    /// l'active au passage : le faux jeu croyait avoir repris la main).
    void SetAbove(bool on)
    {
        above = on;
        SetWindowPos(Handle, new IntPtr(on ? -1 : -2), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010); // NOSIZE | NOMOVE | NOACTIVATE
    }

    public GameWindow()
    {
        Text = FauxJeu.Title();
        // « --blanc 3500 » : la fenêtre reste toute blanche un moment, comme celle d'un jeu qui n'a encore rien
        // dessiné (Elden Ring), puis prend sa couleur
        BackColor = FauxJeu.Option("blanc") ? Color.White : FauxJeu.GameColor();
        StartPosition = FormStartPosition.Manual;
        Rectangle screen = Screen.PrimaryScreen.Bounds;
        if (FauxJeu.Option("plein-ecran"))
        {
            // Le jeu se met tout seul en plein écran sans bordure
            FormBorderStyle = FormBorderStyle.None;
            Bounds = screen;
        }
        else
        {
            string[] size = FauxJeu.OptionText("taille", "1280x720").Split('x');
            ClientSize = new Size(int.Parse(size[0]), int.Parse(size[1]));
            Location = new Point(screen.Left + (screen.Width - Width) / 2, screen.Top + (screen.Height - Height) / 2);
        }

        Shown += delegate
        {
            FauxJeu.Log("fenetre-visible " + Width + "x" + Height);
            // Le jeu « charge » : il ne répond plus à Windows pendant un moment
            if (FauxJeu.Option("fige")) { Thread.Sleep(FauxJeu.OptionNumber("fige", 3000)); FauxJeu.Log("ne-fige-plus"); }
            After("blanc", delegate { BackColor = FauxJeu.GameColor(); Invalidate(); FauxJeu.Log("dessine"); });
            After("redimensionne", delegate
            {
                // Le jeu reprend sa bordure et sa taille tout seul, juste après le démarrage
                FormBorderStyle = FormBorderStyle.Sizable;
                ClientSize = new Size(1280, 720);
                FauxJeu.Log("se-redimensionne");
            });
            After("quitte-apres", delegate { closingConfirmed = true; FauxJeu.Log("quitte-tout-seul"); Close(); });
        };
        Activated += delegate { FauxJeu.Log("a-la-main"); };
        Deactivate += delegate { FauxJeu.Log("perd-la-main"); };
        // « --exclusif » : comme un jeu en plein écran EXCLUSIF (Divinity: Original Sin 2). Tant qu'il a la main, sa
        // fenêtre est « toujours au-dessus » ; il la range LUI-MÊME un instant après avoir perdu la main. S'il est
        // figé par Gamer Room avant, il ne la range jamais : sa dernière image reste par-dessus tout.
        // « --exclusif-tetu » : il ne la range jamais (le pire cas).
        if (FauxJeu.Option("exclusif") || FauxJeu.Option("exclusif-tetu"))
        {
            System.Windows.Forms.Timer lower = new System.Windows.Forms.Timer();
            lower.Interval = 150;
            lower.Tick += delegate { lower.Stop(); if (above) { SetAbove(false); FauxJeu.Log("plus-au-dessus"); } };
            // (la main revenue avant la fin du délai : la fenêtre reste « toujours au-dessus »)
            Activated += delegate { lower.Stop(); if (!above) { SetAbove(true); FauxJeu.Log("au-dessus"); } };
            if (FauxJeu.Option("exclusif")) Deactivate += delegate { lower.Stop(); lower.Start(); };
        }
        ResizeEnd += delegate { FauxJeu.Log("taille " + Width + "x" + Height); };
        VisibleChanged += delegate { if (!Visible) FauxJeu.Log("fenetre-cachee"); };
        FormClosing += OnClosing;
        FormClosed += delegate
        {
            FauxJeu.Log("fenetre-fermee");
            // Le programme traîne après la fermeture de sa fenêtre (sauvegarde, envoi des succès…)
            if (FauxJeu.Option("fermeture-lente")) Thread.Sleep(FauxJeu.OptionNumber("fermeture-lente", 3000));
        };
    }

    void After(string option, EventHandler action)
    {
        if (!FauxJeu.Option(option)) return;
        System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer();
        timer.Interval = Math.Max(1, FauxJeu.OptionNumber(option, 1000));
        timer.Tick += delegate(object sender, EventArgs e) { timer.Stop(); action(sender, e); };
        timer.Start();
    }

    void OnClosing(object sender, FormClosingEventArgs e)
    {
        FauxJeu.Log("fermeture-demandee");
        if (closingConfirmed) return;
        if (FauxJeu.Option("ignore-fermeture")) { e.Cancel = true; FauxJeu.Log("fermeture-ignoree"); return; }
        // Le jeu se ferme LENTEMENT : sa fenêtre reste là, figée (« Ne répond pas »), puis disparaît (Elden Ring : 20 s)
        if (FauxJeu.Option("fermeture-figee")) { Thread.Sleep(FauxJeu.OptionNumber("fermeture-figee", 10000)); FauxJeu.Log("fermeture-figee-finie"); }
        if (FauxJeu.Option("refuse-fermeture"))
        {
            // « Voulez-vous vraiment quitter ? » : le jeu attend une réponse
            FauxJeu.Log("demande-confirmation");
            DialogResult answer = MessageBox.Show(this, "Voulez-vous vraiment quitter ?", FauxJeu.Title(), MessageBoxButtons.YesNo);
            if (answer != DialogResult.Yes) { e.Cancel = true; return; }
        }
    }

    protected override void OnPaint(PaintEventArgs e)
    {
        // Le nom du faux jeu en grand : pour s'y retrouver sur les photos de l'espion
        using (Font font = new Font("Segoe UI", 28, FontStyle.Bold))
        {
            if (BackColor != Color.White) e.Graphics.DrawString(FauxJeu.Title(), font, Brushes.White, 40, 40);
        }
    }
}

/// La fenêtre d'un faux launcher : un bouton « Jouer » (cliqué tout seul avec « --apres »).
class LauncherWindow : Form
{
    public LauncherWindow(bool closesAfterPlay)
    {
        Text = FauxJeu.Title() + (closesAfterPlay ? " Launcher" : "");
        BackColor = Color.FromArgb(0, 90, 200);
        ClientSize = new Size(900, 560);
        StartPosition = FormStartPosition.CenterScreen;
        Button play = new Button();
        play.Text = "Jouer";
        play.Font = new Font("Segoe UI", 20, FontStyle.Bold);
        play.SetBounds(330, 400, 240, 80);
        play.BackColor = Color.White;
        Controls.Add(play);
        EventHandler start = delegate
        {
            FauxJeu.Log("jouer-clique");
            FauxJeu.StartOther();
            if (closesAfterPlay && !FauxJeu.Option("launcher-reste")) Close();
        };
        play.Click += start;
        Shown += delegate { FauxJeu.Log("launcher-visible"); };
        FormClosed += delegate { FauxJeu.Log("launcher-ferme"); };
        // « --redemarre 5000 » : 6 s après s'être affiché, le launcher se ferme et se relance (mise à jour)
        if (FauxJeu.Option("redemarre"))
        {
            System.Windows.Forms.Timer update = new System.Windows.Forms.Timer();
            update.Interval = 6000;
            update.Tick += delegate { update.Stop(); FauxJeu.Restart(); Close(); };
            update.Start();
        }
        if (closesAfterPlay && FauxJeu.Option("apres"))
        {
            System.Windows.Forms.Timer auto = new System.Windows.Forms.Timer();
            auto.Interval = Math.Max(1, FauxJeu.OptionNumber("apres", 3000));
            auto.Tick += delegate(object sender, EventArgs e) { auto.Stop(); start(sender, e); };
            auto.Start();
        }
        // « --dossier 3000 » : 3 s après s'être affiché, il demande où installer le jeu, avec la vraie fenêtre « Choisir un
        // dossier » de Windows. Le journal dit ce qu'il a reçu : « dossier C:\Jeux », ou « dossier-annule ».
        if (FauxJeu.Option("dossier"))
        {
            System.Windows.Forms.Timer ask = new System.Windows.Forms.Timer();
            ask.Interval = Math.Max(1, FauxJeu.OptionNumber("dossier", 3000));
            ask.Tick += delegate
            {
                ask.Stop();
                FauxJeu.Log("dossier-demande");
                string folder = FolderWindow.Ask(Handle);
                FauxJeu.Log(folder == null ? "dossier-annule" : "dossier " + folder);
            };
            ask.Start();
        }
    }
}

/// La fenêtre « Choisir un dossier » de Windows, celle des vrais magasins (Epic, Battle.net…). FolderBrowserDialog, tout prêt
/// dans C#, ouvre encore l'ancienne : une simple liste, que Gamer Room laisse telle quelle.
static class FolderWindow
{
    [ComImport, Guid("DC1C5A9C-E88A-4dde-A5A1-60F82A20AEF7")]
    class FileOpenDialog { }

    [ComImport, Guid("43826D1E-E718-42EE-BC55-A1E261C37BFE"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IShellItem
    {
        void BindToHandler(IntPtr context, ref Guid handler, ref Guid type, out IntPtr result);
        void GetParent(out IShellItem parent);
        void GetDisplayName(uint kind, [MarshalAs(UnmanagedType.LPWStr)] out string name);
    }

    // (Dans l'ordre où Windows les range : ne rien enlever, même ce qui ne sert pas)
    [ComImport, Guid("42f85136-db7e-439c-85f1-e4075d135fc8"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)]
    interface IFileDialog
    {
        [PreserveSig] int Show(IntPtr parent);
        void SetFileTypes(uint count, IntPtr filters);
        void SetFileTypeIndex(uint index);
        void GetFileTypeIndex(out uint index);
        void Advise(IntPtr events, out uint cookie);
        void Unadvise(uint cookie);
        void SetOptions(uint options);
        void GetOptions(out uint options);
        void SetDefaultFolder(IShellItem folder);
        void SetFolder(IShellItem folder);
        void GetFolder(out IShellItem folder);
        void GetCurrentSelection(out IShellItem item);
        void SetFileName([MarshalAs(UnmanagedType.LPWStr)] string name);
        void GetFileName([MarshalAs(UnmanagedType.LPWStr)] out string name);
        void SetTitle([MarshalAs(UnmanagedType.LPWStr)] string title);
        void SetOkButtonLabel([MarshalAs(UnmanagedType.LPWStr)] string text);
        void SetFileNameLabel([MarshalAs(UnmanagedType.LPWStr)] string text);
        void GetResult(out IShellItem item);
    }

    const uint PickFolders = 0x20;
    const uint RealFolderOnly = 0x40;
    const uint FullPath = 0x80058000;

    /// Demande un dossier. null : le joueur (ou Gamer Room) a annulé.
    public static string Ask(IntPtr owner)
    {
        IFileDialog dialog = (IFileDialog)new FileOpenDialog();
        uint options;
        dialog.GetOptions(out options);
        dialog.SetOptions(options | PickFolders | RealFolderOnly);
        dialog.SetTitle("Emplacement du jeu");
        if (dialog.Show(owner) != 0) return null;
        IShellItem item;
        dialog.GetResult(out item);
        string path;
        item.GetDisplayName(FullPath, out path);
        return path;
    }
}

/// La fenêtre d'un AUTRE programme, ouverte par un launcher pour le joueur (comme une page de connexion dans le
/// navigateur). Jaune vif (pas orange : la lave du hub en contient). Elle demande la main en s'ouvrant, comme un navigateur. Elle note sa place à chaque
/// changement (« page-place gauche,haut,largeur,hauteur,état ») et ce qui est tapé dans son champ (« page-texte … » :
/// seulement un texte d'essai du robot, jamais un vrai mot de passe).
class PageWindow : Form
{
    string lastPlace = "";

    public PageWindow()
    {
        Text = FauxJeu.Title();
        BackColor = Color.FromArgb(255, 240, 0);
        StartPosition = FormStartPosition.Manual;
        string[] place = FauxJeu.OptionText("place", "140,100,1000,640").Split(',');
        SetBounds(int.Parse(place[0]), int.Parse(place[1]), int.Parse(place[2]), int.Parse(place[3]));
        if (FauxJeu.Option("agrandie")) WindowState = FormWindowState.Maximized;
        Label label = new Label();
        label.Text = "Connecte-toi pour continuer";
        label.Font = new Font("Segoe UI", 22, FontStyle.Bold);
        label.AutoSize = true;
        label.Location = new Point(60, 60);
        Controls.Add(label);
        TextBox field = new TextBox();
        field.Font = new Font("Segoe UI", 18);
        field.SetBounds(60, 140, 520, 44);
        field.TextChanged += delegate { FauxJeu.Log("page-texte " + field.Text); };
        Controls.Add(field);
        Shown += delegate { FauxJeu.Log("page-visible"); NotePlace(); Activate(); field.Focus(); };
        FormClosed += delegate { FauxJeu.Log("page-fermee"); };
        System.Windows.Forms.Timer watch = new System.Windows.Forms.Timer();
        watch.Interval = 200;
        watch.Tick += delegate { NotePlace(); };
        watch.Start();
    }

    void NotePlace()
    {
        Rectangle b = WindowState == FormWindowState.Normal ? Bounds : RestoreBounds;
        string place = b.Left + "," + b.Top + "," + b.Width + "," + b.Height + "," + WindowState;
        if (place == lastPlace) return;
        lastPlace = place;
        FauxJeu.Log("page-place " + place);
    }
}

/// Message d'erreur d'un magasin : petite fenêtre à part (sans propriétaire), barre de titre, taille fixe. Comme
/// « Une connexion à votre compte a eu lieu depuis un autre appareil » de Battle.net. Jaune vif, pour l'espion.
class ErrorBox : Form
{
    public ErrorBox()
    {
        Text = "Erreur " + FauxJeu.Title();
        BackColor = Color.FromArgb(255, 230, 0);
        FormBorderStyle = FormBorderStyle.FixedDialog;
        MaximizeBox = false;
        MinimizeBox = false;
        ClientSize = new Size(420, 220);
        StartPosition = FormStartPosition.CenterScreen;
        Button again = new Button();
        again.Text = "Se reconnecter";
        again.SetBounds(30, 150, 170, 40);
        again.BackColor = Color.White;
        again.Click += delegate { FauxJeu.Log("erreur-reconnecter"); };
        Controls.Add(again);
    }
}

/// Écran d'accueil : sans bordure, toujours au-dessus (comme celui de Riot).
class Splash : Form
{
    public Splash()
    {
        FormBorderStyle = FormBorderStyle.None;
        TopMost = true;
        ShowInTaskbar = false;
        BackColor = Color.FromArgb(0, 255, 255); // (cyan : une couleur que la lampe à lave ne prend jamais)
        ClientSize = new Size(600, 340);
        StartPosition = FormStartPosition.CenterScreen;
    }
}

/// Programme sans fenêtre visible (magasin qui tourne en arrière-plan).
class HiddenForm : Form
{
    public HiddenForm() { ShowInTaskbar = false; WindowState = FormWindowState.Minimized; Opacity = 0; }
    protected override void SetVisibleCore(bool value) { base.SetVisibleCore(false); }
}

/// Fond témoin : vert vif, tout l'écran, jamais au premier plan, absent de la barre des tâches.
///
/// Il doit rester JUSTE derrière Gamer Room, devant toutes les autres applis. Or Windows remonte parfois une
/// autre appli (celle qui avait la main avant) quand une fenêtre se ferme : elle passait devant le fond témoin,
/// et l'espion ne voyait plus de vert alors qu'on voyait bien « derrière » Gamer Room. Toutes les 30 ms, le fond
/// témoin regarde donc l'ordre des fenêtres : si une fenêtre « étrangère » (ni Gamer Room, ni un faux jeu) est
/// au-dessus de lui, il se replace juste au-dessus d'elle. Si cette étrangère était passée DEVANT Gamer Room,
/// le vert couvre alors Gamer Room : c'est voulu, l'espion le signale (une autre appli devant le hub = un bug).
class Witness : Form
{
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback, IntPtr param);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd, out RECT rect);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr hwnd, int index);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hwnd, uint direction);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll")] static extern bool SetWindowPos(IntPtr hwnd, IntPtr after, int x, int y, int w, int h, uint flags);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr hwnd, int attribute, out int value, int size);
    delegate bool EnumProc(IntPtr hwnd, IntPtr param);
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }

    Dictionary<uint, bool> gamerRoom = new Dictionary<uint, bool>();

    /// Une fenêtre de Gamer Room (« electron » en développement) ?
    bool IsGamerRoom(uint pid)
    {
        bool known;
        if (gamerRoom.TryGetValue(pid, out known)) return known;
        string name = "";
        try { name = Process.GetProcessById((int)pid).ProcessName.ToLowerInvariant(); } catch (Exception) { }
        known = name.StartsWith("electron") || name.StartsWith("gamer room");
        gamerRoom[pid] = known;
        return known;
    }

    /// Une fenêtre qui se voit : affichée, pas réduite, pas minuscule, pas « masquée » par Windows.
    bool IsShown(IntPtr hwnd)
    {
        if (!IsWindowVisible(hwnd) || IsIconic(hwnd)) return false;
        RECT r; GetWindowRect(hwnd, out r);
        if (r.Right - r.Left < 200 || r.Bottom - r.Top < 200) return false;
        int cloaked = 0; DwmGetWindowAttribute(hwnd, 14, out cloaked, 4);
        return cloaked == 0;
    }

    /// Le témoin se range JUSTE SOUS la fenêtre la plus basse de Gamer Room (hub, ou rideau derrière le jeu) : tout
    /// ce qu'on voit « à travers » ou « autour » de Gamer Room et du jeu, c'est lui. Une fenêtre d'un autre
    /// programme (Claude, un navigateur, un launcher ouvert derrière) ne peut donc pas se glisser entre les deux et
    /// cacher le vert. Une fenêtre passée DEVANT Gamer Room (Steam qui s'impose…) reste devant : c'est l'espion
    /// qui la signale. Les fenêtres « toujours au-dessus » (le rideau pendant un lancement) ne comptent pas : on ne
    /// peut pas se ranger juste sous elles ; tant qu'il n'y a qu'elles, le témoin ne bouge pas.
    ///
    /// ⚠️ Le témoin ne doit JAMAIS devenir « toujours au-dessus » : se ranger sous une fenêtre qui l'est le rend
    /// pareil, et il passe alors devant le jeu (du vert plein écran = « bureau visible » à tort). Ça arrivait quand
    /// le rideau devenait « toujours au-dessus » entre le moment où on le choisit et celui où on se range dessous.
    void KeepJustBehindGamerRoom()
    {
        if (IsTopmost(Handle)) LeaveTopmost();
        IntPtr lowest = IntPtr.Zero;
        EnumWindows(delegate(IntPtr hwnd, IntPtr param)
        {
            if (hwnd == Handle || (GetWindowLong(hwnd, -20) & 8) != 0 || !IsShown(hwnd)) return true;
            uint pid; GetWindowThreadProcessId(hwnd, out pid);
            if (IsGamerRoom(pid)) lowest = hwnd;
            return true;
        }, IntPtr.Zero);
        if (lowest == IntPtr.Zero) return;
        // Déjà juste dessous ? (la première fenêtre qui se voit, après elle, c'est nous)
        IntPtr next = GetWindow(lowest, 2);
        while (next != IntPtr.Zero && next != Handle && !IsShown(next)) next = GetWindow(next, 2);
        if (next == Handle) return;
        if (IsTopmost(lowest)) return; // (elle vient de passer « toujours au-dessus » : on verra au prochain passage)
        SetWindowPos(Handle, lowest, 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010); // (ni taille, ni place, ni la main)
        if (IsTopmost(Handle)) LeaveTopmost();
        else FauxJeu.Log("temoin-replace");
    }

    static bool IsTopmost(IntPtr hwnd) { return (GetWindowLong(hwnd, -20) & 8) != 0; }

    /// Plus « toujours au-dessus », et tout en bas de la pile (le passage suivant le remet à sa place).
    void LeaveTopmost()
    {
        SetWindowPos(Handle, new IntPtr(-2), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);
        SetWindowPos(Handle, new IntPtr(1), 0, 0, 0, 0, 0x0001 | 0x0002 | 0x0010);
        FauxJeu.Log("temoin-plus-au-dessus");
    }

    public Witness()
    {
        System.Windows.Forms.Timer timer = new System.Windows.Forms.Timer();
        timer.Interval = 30;
        timer.Tick += delegate { KeepJustBehindGamerRoom(); };
        timer.Start();
        FormBorderStyle = FormBorderStyle.None;
        ShowInTaskbar = false;
        BackColor = Color.FromArgb(0, 255, 0);
        StartPosition = FormStartPosition.Manual;
        Bounds = Screen.PrimaryScreen.Bounds;
        Text = "Fond temoin du robot";
    }

    protected override bool ShowWithoutActivation { get { return true; } }

    protected override CreateParams CreateParams
    {
        get
        {
            CreateParams p = base.CreateParams;
            p.ExStyle |= 0x80 | 0x08000000; // fenêtre « outil » (pas dans Alt+Tab) + ne prend jamais la main
            return p;
        }
    }
}

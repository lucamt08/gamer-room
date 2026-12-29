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
        "demarre-apres", "redemarre", "place", "reste-apres", "dossier", "suite", "ouvre-liste", "accueil-pendant", "valide-apres",
        "tient-ecran", "reduit-apres", "entre-deux", "prend-en-chargeant"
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

        // « --sans-optimisation » : il se relance SANS les « optimisations de plein écran » de Windows (voir DirectScreen)
        if (Has("sans-optimisation") && Environment.GetEnvironmentVariable("__COMPAT_LAYER") == null)
        {
            string again = "";
            foreach (string arg in args) again += (arg.Contains(" ") ? "\"" + arg + "\"" : arg) + " ";
            ProcessStartInfo info = new ProcessStartInfo(Application.ExecutablePath, again);
            info.UseShellExecute = false;
            info.EnvironmentVariables["__COMPAT_LAYER"] = "DisableDXMaximizedWindowedMode";
            Process.Start(info);
            return 0;
        }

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

        // Réglages avant de démarrer (« Langue ▾ », « Résolution ▾ »), comme la démo d'Attack on Titan 2.
        // « --suite <exe> » : le jeu est un AUTRE programme, que celui-ci démarre une fois les réglages validés
        if (Has("reglages"))
        {
            if (!SettingsWindow.Ask()) return 0;
            string next = Text("suite", null);
            if (next != null)
            {
                Process.Start(next, "--titre \"" + Title() + "\" --delai 1000" + (journal != null ? " --journal \"" + journal + "\"" : ""));
                Log("lance " + Path.GetFileName(next));
                return 0;
            }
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

    [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr hwnd, int how);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern bool SetPropW(IntPtr hwnd, string name, IntPtr value);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr GetPropW(IntPtr hwnd, string name);

    /// Essai sur un bureau caché : Windows n'y donne la main à personne, et ne fait donc pas passer le jeu devant. L'essai pose une
    /// marque sur sa fenêtre en lui donnant une main imaginaire, et le jeu passe devant tout seul, avant de réagir au reste.
    void RiseWhenTold()
    {
        System.Windows.Forms.Timer told = new System.Windows.Forms.Timer();
        told.Interval = 15;
        MethodInvoker rise = delegate
        {
            if (GetPropW(Handle, "GamerRoomEssaiMonte") == IntPtr.Zero) return;
            SetPropW(Handle, "GamerRoomEssaiMonte", IntPtr.Zero);
            if (!above) { SetAbove(true); SetAbove(false); }
        };
        HandleCreated += delegate { SetPropW(Handle, "GamerRoomEssaiSeule", new IntPtr(1)); told.Start(); };
        Activated += delegate { rise(); };
        told.Tick += delegate { rise(); }; // (rouvert, il est parfois déjà « activé » avant d'avoir reçu la marque)
    }
    [StructLayout(LayoutKind.Sequential)] struct AREA { public int Left, Top, Right, Bottom; }
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hwnd, uint direction);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd, out AREA area);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowTextW(IntPtr hwnd, System.Text.StringBuilder text, int size);
    /// Le titre de la fenêtre qui couvre le jeu (pour comprendre un essai raté).
    string coveredBy = "";

    /// Une autre fenêtre couvre-t-elle celle du jeu ? Windows refuse alors l'écran à un jeu qui le veut pour lui tout seul.
    /// (Sa partie visible : une fenêtre à bordures dépasse un peu de l'écran.)
    bool Covered()
    {
        Rectangle seen = Rectangle.Intersect(Bounds, Screen.PrimaryScreen.Bounds);
        for (IntPtr above = GetWindow(Handle, 3); above != IntPtr.Zero; above = GetWindow(above, 3))
        {
            AREA a; GetWindowRect(above, out a);
            if (IsWindowVisible(above) && !IsIconic(above) && a.Left <= seen.Left && a.Top <= seen.Top && a.Right >= seen.Right && a.Bottom >= seen.Bottom)
            {
                System.Text.StringBuilder title = new System.Text.StringBuilder(80);
                GetWindowTextW(above, title, 80);
                coveredBy = title.ToString();
                return true;
            }
        }
        return false;
    }

    /// Le jeu prend l'écran pour lui tout seul, ou le rend (voir « --tient-ecran »). La marque posée sur sa fenêtre sert aux essais
    /// sur un bureau caché, où un vrai plein écran exclusif est impossible.
    void HoldScreen(bool on)
    {
        SetAbove(on);
        SetPropW(Handle, "GamerRoomEssaiExclusif", new IntPtr(on ? 1 : 0));
        FauxJeu.Log(on ? "prend-l-ecran" : "rend-l-ecran");
    }

    /// « --tient-ecran 120 » : comme un jeu en plein écran exclusif qui se RÉDUIT en perdant la main (Baldur's Gate 3). 120 ms après
    /// avoir appris qu'il ne l'a plus, il rend l'écran, puis (« --reduit-apres 200 » : 200 ms plus tard) il se réduit tout seul, même
    /// si on lui a redonné la main entre-temps. Rouvert, il lui faut un moment pour reprendre l'écran. Figé avant d'avoir appris
    /// quoi que ce soit, il ne rend rien ; figé entre les deux, il se réduit à son réveil. Couvert par une autre fenêtre au moment de
    /// reprendre l'écran, Windows le lui refuse : il se réduit.
    void BeExclusive()
    {
        System.Windows.Forms.Timer give = new System.Windows.Forms.Timer(), shrink = new System.Windows.Forms.Timer(), take = new System.Windows.Forms.Timer();
        give.Interval = Math.Max(1, FauxJeu.OptionNumber("tient-ecran", 120));
        shrink.Interval = Math.Max(1, FauxJeu.OptionNumber("reduit-apres", 200));
        take.Interval = 300;
        bool once = false;
        give.Tick += delegate { give.Stop(); HoldScreen(false); shrink.Start(); };
        shrink.Tick += delegate { shrink.Stop(); FauxJeu.Log("se-reduit"); ShowWindow(Handle, 6); }; // SW_MINIMIZE
        take.Tick += delegate
        {
            take.Stop();
            if (above || IsIconic(Handle)) return;
            if (!Covered()) { once = true; HoldScreen(true); return; }
            if (!once) { take.Start(); return; } // (il démarre : il attend que l'écran soit libre)
            FauxJeu.Log("ecran-refuse " + coveredBy);
            ShowWindow(Handle, 6);
        };
        Activated += delegate { take.Stop(); take.Start(); };
        Deactivate += delegate { take.Stop(); if (above) give.Start(); };
    }

    delegate bool EachWindow(IntPtr hwnd, IntPtr data);
    [DllImport("user32.dll")] static extern bool EnumWindows(EachWindow each, IntPtr data);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassNameW(IntPtr hwnd, System.Text.StringBuilder text, int size);
    [DllImport("user32.dll")] static extern int GetWindowLongW(IntPtr hwnd, int index);

    /// Les fenêtres de Gamer Room qui se voient (et celles faites comme elles), de la plus haute à la plus basse, avec leur place.
    static string OtherWindows()
    {
        System.Text.StringBuilder all = new System.Text.StringBuilder();
        EnumWindows(delegate(IntPtr hwnd, IntPtr data)
        {
            if (!IsWindowVisible(hwnd)) return true;
            System.Text.StringBuilder name = new System.Text.StringBuilder(40);
            GetClassNameW(hwnd, name, 40);
            if (!name.ToString().StartsWith("Chrome_WidgetWin")) return true;
            AREA a; GetWindowRect(hwnd, out a);
            System.Text.StringBuilder title = new System.Text.StringBuilder(40);
            GetWindowTextW(hwnd, title, 40);
            string above = (GetWindowLongW(hwnd, -20) & 8) != 0 ? " dessus" : ""; // (WS_EX_TOPMOST : « toujours au-dessus » ou plus, ça compte aussi)
            all.Append(title + "#" + hwnd + " " + a.Left + "," + a.Top + "," + a.Right + "," + a.Bottom + above + (IsIconic(hwnd) ? " reduite" : "") + "|");
            return true;
        }, IntPtr.Zero);
        return all.ToString();
    }

    /// « --susceptible » : comme Baldur's Gate 3 (25/12/2026). Au début, c'est un jeu comme les autres : les fenêtres passent devant lui
    /// et rien ne le dérange. Mais s'il APPREND qu'il n'a plus la main (figé avant, et la main revenue avant son réveil, il n'en sait
    /// rien), il se réduit. Une fois rouvert, il prend l'écran pour lui tout seul, sans que Windows le dise « exclusif » ; et dans cet
    /// état, il s'en va 200 ms après que la moindre fenêtre se montre, se cache ou change de place, même derrière lui.
    ///
    /// « --entre-deux 450 » : il ne se réduit pas d'un coup. Il sort d'abord de son plein écran, reste occupé ce temps-là (il ne répond
    /// plus ; « --repond » : il répond quand même), puis se réduit. « --bordure » : sorti de SON plein écran, il se rouvre d'abord dans une
    /// fenêtre ordinaire, avec ses bordures ; elle ne doit pas se voir. Couvert par une de nos fenêtres, il reprend l'écran quand même, en passant devant elle
    /// (« --refuse-couvert » : non, Windows le lui refuse, et il se réduit). « --renonce 1 » : après une fois, il ne le reprend plus, il reste
    /// dans sa fenêtre à bordures. C'est là qu'il est FRAGILE (27/12/2026) : figé au milieu, ou touché
    /// par un ordre de place ou de style qui ne vient pas de lui, il s'y perd. Il croit que sa taille est celle d'une fenêtre réduite, et
    /// revient en 640 × 480 (chez Isaac, tout l'écran de Windows est passé en 640 × 480 avec lui).
    void BeTouchy()
    {
        System.Windows.Forms.Timer lost = new System.Windows.Forms.Timer(), take = new System.Windows.Forms.Timer();
        System.Windows.Forms.Timer look = new System.Windows.Forms.Timer(), leave = new System.Windows.Forms.Timer();
        lost.Interval = 120; take.Interval = 300; look.Interval = 20; leave.Interval = 200;
        int between = FauxJeu.OptionNumber("entre-deux", 0);
        bool shrunk = FauxJeu.Option("prend-en-chargeant");
        int takes = 0;
        string around = "";
        MethodInvoker shrink = delegate { FauxJeu.Log("se-reduit"); Mine(delegate { ShowWindow(Handle, 6); }); }; // SW_MINIMIZE
        System.Windows.Forms.Timer half = new System.Windows.Forms.Timer();
        System.Diagnostics.Stopwatch since = new System.Diagnostics.Stopwatch();
        MethodInvoker finish = delegate
        {
            half.Stop();
            halfway = false;
            if (since.ElapsedMilliseconds > between + 700) { astray = true; FauxJeu.Log("fige-au-milieu " + since.ElapsedMilliseconds); }
            shrink();
        };
        half.Tick += delegate { finish(); };
        MethodInvoker go = delegate
        {
            look.Stop(); leave.Stop(); take.Stop();
            if (halfway) return;
            bool held = above;
            if (above) { SetAbove(false); FauxJeu.Log("rend-l-ecran"); }
            shrunk = true;
            if (between == 0) { shrink(); return; }
            halfway = true;
            FauxJeu.Log("entre-deux");
            if (held && FauxJeu.Option("bordure")) Mine(delegate { FormBorderStyle = FormBorderStyle.Sizable; Bounds = Bordered(); });
            since.Restart();
            if (FauxJeu.Option("repond")) { half.Interval = between; half.Start(); return; }
            Thread.Sleep(between);
            finish();
        };
        disturb = delegate { if (!leave.Enabled && !halfway) leave.Start(); };
        lost.Tick += delegate { lost.Stop(); if (!IsIconic(Handle)) go(); };
        leave.Tick += delegate { leave.Stop(); go(); };
        take.Tick += delegate
        {
            take.Stop();
            if (above || IsIconic(Handle)) return;
            if (++takes > FauxJeu.OptionNumber("renonce", 1000)) { FauxJeu.Log("reste-en-fenetre"); return; }
            if (Covered())
            {
                if (FauxJeu.Option("refuse-couvert")) { FauxJeu.Log("ecran-refuse " + coveredBy); go(); return; }
                FauxJeu.Log("passe-devant " + coveredBy);
            }
            TakeScreen();
            around = OtherWindows();
            look.Start();
        };
        Shown += delegate { if (above) { around = OtherWindows(); look.Start(); } }; // (pris pendant qu'il chargeait)
        look.Tick += delegate
        {
            string now = OtherWindows();
            if (now == around) return;
            FauxJeu.Log("derange " + around + " puis " + now);
            around = now;
            if (!leave.Enabled) leave.Start();
        };
        Activated += delegate { lost.Stop(); if (shrunk && !above) { take.Stop(); take.Start(); } };
        Deactivate += delegate { take.Stop(); lost.Start(); };
    }

    /// Il est au milieu de son rangement (voir « --entre-deux »).
    bool halfway;
    /// Il s'y est perdu : il reviendra en 640 × 480.
    bool astray;
    /// Les changements de sa fenêtre qui viennent de lui (les autres sont des ordres reçus).
    int mine;
    /// Un ordre reçu au mauvais moment le fait partir.
    MethodInvoker disturb;
    void Mine(MethodInvoker change) { mine++; try { change(); } finally { mine--; } }
    /// La place d'une fenêtre à bordures dont l'intérieur a la taille de l'écran (elle dépasse un peu, comme celle de Baldur's Gate 3).
    static Rectangle Bordered() { Rectangle s = Screen.PrimaryScreen.Bounds; return new Rectangle(s.Left - 8, s.Top - 31, s.Width + 16, s.Height + 39); }

    /// Le jeu prend l'écran pour lui tout seul, à sa taille… ou en 640 × 480 s'il s'est perdu.
    void TakeScreen()
    {
        Rectangle screen = Screen.PrimaryScreen.Bounds;
        Mine(delegate
        {
            if (FormBorderStyle != FormBorderStyle.None) FormBorderStyle = FormBorderStyle.None;
            Bounds = astray ? new Rectangle(screen.Left, screen.Top, 640, 480) : screen;
            SetAbove(true);
        });
        if (astray) FauxJeu.Log("revient-en-640x480");
        FauxJeu.Log("prend-l-ecran");
    }

    [StructLayout(LayoutKind.Sequential)] struct PLACE { public IntPtr Hwnd, After; public int X, Y, W, H; public uint Flags; }
    protected override void WndProc(ref Message m)
    {
        // Un ordre qui ne vient pas de lui (style, place ou taille), alors qu'il tient l'écran ou qu'il se range (voir « --entre-deux »)
        if (mine == 0 && (above || halfway) && FauxJeu.Option("entre-deux") && !IsIconic(Handle))
        {
            string order = null;
            if (m.Msg == 0x007C) order = "style"; // WM_STYLECHANGING
            if (m.Msg == 0x0046) // WM_WINDOWPOSCHANGING (0x0003 : ni sa place ni sa taille ne changent)
            {
                PLACE p = (PLACE)Marshal.PtrToStructure(m.LParam, typeof(PLACE));
                if ((p.Flags & 0x0003) != 0x0003) order = "place";
            }
            if (order != null) { astray = true; FauxJeu.Log("ordre-recu " + order); if (disturb != null) disturb(); }
        }
        base.WndProc(ref m);
    }

    public GameWindow()
    {
        RiseWhenTold();
        Text = FauxJeu.Title();
        // « --blanc 3500 » : la fenêtre reste toute blanche un moment, comme celle d'un jeu qui n'a encore rien
        // dessiné (Elden Ring), puis prend sa couleur
        BackColor = FauxJeu.Option("blanc") ? Color.White : FauxJeu.GameColor();
        StartPosition = FormStartPosition.Manual;
        Rectangle screen = Screen.PrimaryScreen.Bounds;
        if (FauxJeu.Option("prend-en-chargeant")) Bounds = Bordered();
        else if (FauxJeu.Option("plein-ecran"))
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
            // « --prend-en-chargeant 3500 » : il charge (il ne répond à rien), et prend l'écran pour lui AU MILIEU de son chargement,
            // comme Baldur's Gate 3 ouvert par son launcher (27/12/2026). Tout ce qu'on lui demande entre-temps attend, et arrive après.
            if (FauxJeu.Option("prend-en-chargeant")) { Thread.Sleep(FauxJeu.OptionNumber("prend-en-chargeant", 3500)); TakeScreen(); }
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
        // « --exclusif --reduit-apres 30 » : en plus, il se RÉDUIT aussitôt, même si on lui a redonné la main entre-temps (Baldur's
        // Gate 3 et d'autres jeux faits avec SDL).
        if (FauxJeu.Option("exclusif") || FauxJeu.Option("exclusif-tetu"))
        {
            System.Windows.Forms.Timer lower = new System.Windows.Forms.Timer();
            lower.Interval = 150;
            lower.Tick += delegate { lower.Stop(); if (above) { SetAbove(false); FauxJeu.Log("plus-au-dessus"); } };
            // (la main revenue avant la fin du délai : la fenêtre reste « toujours au-dessus »)
            Activated += delegate { lower.Stop(); if (!above) { SetAbove(true); FauxJeu.Log("au-dessus"); } };
            if (FauxJeu.Option("exclusif")) Deactivate += delegate { lower.Stop(); lower.Start(); };
            if (FauxJeu.Option("exclusif") && FauxJeu.Option("reduit-apres"))
            {
                System.Windows.Forms.Timer small = new System.Windows.Forms.Timer();
                small.Interval = Math.Max(1, FauxJeu.OptionNumber("reduit-apres", 30));
                small.Tick += delegate { small.Stop(); SetAbove(false); FauxJeu.Log("se-reduit"); ShowWindow(Handle, 6); }; // SW_MINIMIZE
                Deactivate += delegate { if (above) small.Start(); };
            }
        }
        if (FauxJeu.Option("tient-ecran")) BeExclusive();
        if (FauxJeu.Option("susceptible")) BeTouchy();
        if (FauxJeu.Option("direct3d")) new DirectScreen(this);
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

    protected override void OnPaintBackground(PaintEventArgs e) { if (!FauxJeu.Option("direct3d")) base.OnPaintBackground(e); }

    protected override void OnPaint(PaintEventArgs e)
    {
        if (FauxJeu.Option("direct3d")) return; // (c'est la carte graphique qui dessine)
        // Le nom du faux jeu en grand : pour s'y retrouver sur les photos de l'espion
        using (Font font = new Font("Segoe UI", 28, FontStyle.Bold))
        {
            if (BackColor != Color.White) e.Graphics.DrawString(FauxJeu.Title(), font, Brushes.White, 40, 40);
        }
    }
}

/// « --direct3d » : un VRAI plein écran exclusif (Direct3D 11), réglé comme Baldur's Gate 3 chez Isaac. Les autres faux jeux imitent ce
/// que fait un tel jeu ; ici, c'est Windows lui-même : il donne l'écran au jeu tout seul, et réduit sa fenêtre dès qu'elle perd la
/// main. Impossible sur un bureau caché (« exclusif-refuse »). Avec ses « optimisations de plein écran », Windows fait souvent
/// semblant (le jeu se croit seul à l'écran) : « --sans-optimisation » les coupe, pour ce programme seulement.
class DirectScreen
{
    [StructLayout(LayoutKind.Sequential)] struct MODE { public uint Width, Height, RateTop, RateBottom; public int Format, Order, Scaling; }
    [StructLayout(LayoutKind.Sequential)] struct CHAIN { public MODE Mode; public uint Samples, Quality, Usage, Buffers; public IntPtr Window; public int Windowed, Swap; public uint Flags; }
    [DllImport("d3d11.dll")]
    static extern int D3D11CreateDeviceAndSwapChain(IntPtr adapter, int driver, IntPtr software, uint flags, IntPtr levels, uint count, uint sdk,
        ref CHAIN chain, out IntPtr swap, out IntPtr device, out int level, out IntPtr context);

    // Les commandes de Direct3D sont rangées dans un tableau d'adresses : on prend celle qu'on veut à son numéro (Method)
    [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate int PresentCall(IntPtr self, uint sync, uint flags);
    [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate int BufferCall(IntPtr self, uint index, ref Guid kind, out IntPtr buffer);
    [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate int TakeCall(IntPtr self, int alone, IntPtr output);
    [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate int AskCall(IntPtr self, out int alone, IntPtr output);
    [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate int ViewCall(IntPtr self, IntPtr resource, IntPtr desc, out IntPtr view);
    [UnmanagedFunctionPointer(CallingConvention.StdCall)] delegate void ClearCall(IntPtr self, IntPtr view, float[] color);
    static T Method<T>(IntPtr thing, int index)
    {
        return (T)(object)Marshal.GetDelegateForFunctionPointer(Marshal.ReadIntPtr(Marshal.ReadIntPtr(thing), index * IntPtr.Size), typeof(T));
    }

    Form form;
    IntPtr swap, device, context, view;
    PresentCall present; TakeCall take; AskCall ask; ClearCall clear;
    System.Windows.Forms.Timer draw = new System.Windows.Forms.Timer();
    bool alone, small, active;
    int lastRefusal;
    DateTime nextTry = DateTime.MinValue;

    public DirectScreen(Form form)
    {
        this.form = form;
        form.Shown += delegate { if (Start()) draw.Start(); };
        form.Activated += delegate { active = true; nextTry = DateTime.UtcNow.AddMilliseconds(400); }; // (Windows lui rend l'écran tout seul ; sinon il le redemande)
        form.Deactivate += delegate { active = false; };
        form.FormClosed += delegate { draw.Stop(); if (swap != IntPtr.Zero) take(swap, 0, IntPtr.Zero); }; // (l'écran se rend avant de partir)
        draw.Interval = 15;
        draw.Tick += delegate { Draw(); };
    }

    bool Start()
    {
        CHAIN chain = new CHAIN();
        chain.Mode.Width = (uint)form.ClientSize.Width; chain.Mode.Height = (uint)form.ClientSize.Height;
        chain.Mode.Format = 28; // R8G8B8A8
        chain.Samples = 1; chain.Usage = 0x20; chain.Buffers = 2; chain.Window = form.Handle; chain.Windowed = 1;
        int level, result = D3D11CreateDeviceAndSwapChain(IntPtr.Zero, 1, IntPtr.Zero, 0, IntPtr.Zero, 0, 7, ref chain, out swap, out device, out level, out context);
        if (result < 0) { FauxJeu.Log("direct3d-impossible 0x" + result.ToString("X8")); return false; }
        present = Method<PresentCall>(swap, 8); take = Method<TakeCall>(swap, 10); ask = Method<AskCall>(swap, 11); clear = Method<ClearCall>(context, 50);
        Guid texture = new Guid("6f15aaf2-d208-4e89-9ab4-489535d34f9c");
        IntPtr buffer; Method<BufferCall>(swap, 9)(swap, 0, ref texture, out buffer);
        Method<ViewCall>(device, 9)(device, buffer, IntPtr.Zero, out view);
        Marshal.Release(buffer);
        return true;
    }

    void Draw()
    {
        int now; ask(swap, out now, IntPtr.Zero);
        if ((now != 0) != alone) { alone = now != 0; lastRefusal = 0; FauxJeu.Log(alone ? "exclusif-pris" : "exclusif-rendu"); }
        bool minimized = form.WindowState == FormWindowState.Minimized;
        if (minimized != small) { small = minimized; FauxJeu.Log(small ? "reduit" : "rouvert"); }
        // Comme un jeu : tant qu'il a la main, il veut l'écran pour lui tout seul
        if (!alone && !small && active && DateTime.UtcNow >= nextTry)
        {
            nextTry = DateTime.UtcNow.AddMilliseconds(500);
            int result = take(swap, 1, IntPtr.Zero);
            if (result != 0 && result != lastRefusal) FauxJeu.Log("exclusif-refuse 0x" + result.ToString("X8"));
            lastRefusal = result;
        }
        Color c = FauxJeu.GameColor();
        clear(context, view, new float[] { c.R / 255f, c.G / 255f, c.B / 255f, 1 });
        present(swap, small ? 0u : 1u, 0);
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

/// Les réglages qu'un jeu demande avant de démarrer (démo d'Attack on Titan 2) : une vraie boîte de dialogue de Windows, avec deux
/// listes déroulantes, une case et « OK ». Comme celle du vrai jeu, elle IGNORE Échap. Le journal dit ce qui y est choisi
/// (« reglages-valides 1 2 0 »), et, tant qu'une liste est ouverte, si le joueur la voit : « liste-devant », ou « liste-sous … »
/// avec ce qui la cache. Il dit aussi où cliquer : « reglages-places 101:gauche,haut,largeur,hauteur … », « liste-place … ».
/// « --ouvre-liste 3000 » : 3 s après, la première liste s'ouvre toute seule pendant 4 s (pour essayer sans souris).
/// « --accueil-pendant 9000 » : 9 s après, le même programme affiche un écran d'accueil 3 s. Lui doit rester caché.
/// « --valide-apres 14000 » : 14 s après, « OK » tout seul.
static class SettingsWindow
{
    const int Ok = 1, Cancel = 2, Language = 101, Resolution = 102, Windowed = 103;
    const int OpenList = 1, CloseList = 2, WatchList = 3, ShowSplash = 4, HideSplash = 5, Validate = 6, Places = 7;

    delegate IntPtr DialogProc(IntPtr hwnd, uint message, IntPtr wParam, IntPtr lParam);
    delegate bool EnumProc(IntPtr hwnd, IntPtr param);
    [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)] struct COMBOBOXINFO { public int Size; public RECT Item, Button; public int State; public IntPtr Combo, Edit, List; }
    [DllImport("user32.dll", SetLastError = true)] static extern IntPtr DialogBoxIndirectParamW(IntPtr instance, byte[] template, IntPtr owner, DialogProc proc, IntPtr param);
    [DllImport("user32.dll")] static extern bool EndDialog(IntPtr hwnd, IntPtr result);
    [DllImport("user32.dll")] static extern IntPtr GetDlgItem(IntPtr hwnd, int id);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern IntPtr SendMessageW(IntPtr hwnd, uint message, IntPtr wParam, string lParam);
    [DllImport("user32.dll", EntryPoint = "SendMessageW")] static extern IntPtr SendNumber(IntPtr hwnd, uint message, IntPtr wParam, IntPtr lParam);
    [DllImport("user32.dll")] static extern IntPtr SetTimer(IntPtr hwnd, IntPtr id, uint ms, IntPtr proc);
    [DllImport("user32.dll")] static extern bool KillTimer(IntPtr hwnd, IntPtr id);
    [DllImport("user32.dll")] static extern bool GetComboBoxInfo(IntPtr hwnd, ref COMBOBOXINFO info);
    [DllImport("user32.dll")] static extern IntPtr GetWindow(IntPtr hwnd, uint direction);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd, out RECT rect);
    [DllImport("user32.dll")] static extern int GetWindowLongW(IntPtr hwnd, int index);
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassNameW(IntPtr hwnd, System.Text.StringBuilder name, int size);

    static Splash splash;
    static string lastSeen = "", lastPlaces = "", lastListPlace = "";

    /// Affiche les réglages. true : validés, le jeu peut démarrer.
    public static bool Ask()
    {
        DialogProc proc = OnMessage; // (gardé tant que la fenêtre est ouverte)
        long result = DialogBoxIndirectParamW(IntPtr.Zero, Template(), IntPtr.Zero, proc, IntPtr.Zero).ToInt64();
        if (result == -1) FauxJeu.Log("reglages-rates " + Marshal.GetLastWin32Error());
        GC.KeepAlive(proc);
        return result == 1;
    }

    static IntPtr OnMessage(IntPtr hwnd, uint message, IntPtr wParam, IntPtr lParam)
    {
        if (message == 0x0110) // WM_INITDIALOG
        {
            Fill(hwnd, Language, new string[] { "English", "Français", "Deutsch", "Italiano", "Español" });
            Fill(hwnd, Resolution, new string[] { "1280 x 720", "1920 x 1080", "2560 x 1440", "3440 x 1440" });
            if (FauxJeu.Option("ouvre-liste")) SetTimer(hwnd, new IntPtr(OpenList), (uint)FauxJeu.OptionNumber("ouvre-liste", 3000), IntPtr.Zero);
            if (FauxJeu.Option("accueil-pendant")) SetTimer(hwnd, new IntPtr(ShowSplash), (uint)FauxJeu.OptionNumber("accueil-pendant", 9000), IntPtr.Zero);
            if (FauxJeu.Option("valide-apres")) SetTimer(hwnd, new IntPtr(Validate), (uint)FauxJeu.OptionNumber("valide-apres", 14000), IntPtr.Zero);
            SetTimer(hwnd, new IntPtr(Places), 200, IntPtr.Zero);
            FauxJeu.Log("reglages-visibles");
            return new IntPtr(1);
        }
        if (message == 0x0010) { FauxJeu.Log("reglages-fermes"); EndDialog(hwnd, IntPtr.Zero); return new IntPtr(1); } // WM_CLOSE (la croix)
        if (message == 0x0113) { OnTimer(hwnd, wParam.ToInt32()); return new IntPtr(1); } // WM_TIMER
        if (message != 0x0111) return IntPtr.Zero; // WM_COMMAND
        int id = (int)(wParam.ToInt64() & 0xFFFF), what = (int)((wParam.ToInt64() >> 16) & 0xFFFF);
        if (id == Ok && what == 0)
        {
            FauxJeu.Log("reglages-valides " + Picked(hwnd, Language) + " " + Picked(hwnd, Resolution) + " " + SendNumber(GetDlgItem(hwnd, Windowed), 0x00F0, IntPtr.Zero, IntPtr.Zero));
            EndDialog(hwnd, new IntPtr(1));
        }
        else if (id == Cancel) FauxJeu.Log("reglages-echap-ignore");
        else if (id == Windowed && what == 0) FauxJeu.Log("reglages-case");
        else if ((id == Language || id == Resolution) && what == 7) // CBN_DROPDOWN
        {
            FauxJeu.Log("liste-ouverte " + id);
            lastSeen = lastListPlace = "";
            SetTimer(hwnd, new IntPtr(WatchList), 60, IntPtr.Zero);
        }
        else if ((id == Language || id == Resolution) && what == 8) // CBN_CLOSEUP
        {
            KillTimer(hwnd, new IntPtr(WatchList));
            FauxJeu.Log("liste-fermee " + id + " " + Picked(hwnd, id));
        }
        else if ((id == Language || id == Resolution) && what == 1) FauxJeu.Log("liste-choix " + id + " " + Picked(hwnd, id)); // CBN_SELCHANGE
        return new IntPtr(1);
    }

    static void OnTimer(IntPtr hwnd, int timer)
    {
        if (timer == WatchList) { Watch(hwnd); return; }
        if (timer == Places) { LogPlaces(hwnd); return; }
        KillTimer(hwnd, new IntPtr(timer));
        if (timer == OpenList || timer == CloseList) SendNumber(GetDlgItem(hwnd, Language), 0x014F, new IntPtr(timer == OpenList ? 1 : 0), IntPtr.Zero); // CB_SHOWDROPDOWN
        if (timer == OpenList) SetTimer(hwnd, new IntPtr(CloseList), 4000, IntPtr.Zero);
        if (timer == ShowSplash) { splash = new Splash(); splash.Show(); FauxJeu.Log("accueil-visible"); SetTimer(hwnd, new IntPtr(HideSplash), 3000, IntPtr.Zero); }
        if (timer == HideSplash) { splash.Close(); FauxJeu.Log("accueil-ferme"); }
        if (timer == Validate) SendNumber(GetDlgItem(hwnd, Ok), 0x00F5, IntPtr.Zero, IntPtr.Zero); // BM_CLICK
    }

    static string PlaceOf(IntPtr hwnd)
    {
        RECT r; GetWindowRect(hwnd, out r);
        return r.Left + "," + r.Top + "," + (r.Right - r.Left) + "," + (r.Bottom - r.Top);
    }

    /// Où sont les listes, la case et « OK » à l'écran, noté à chaque fois que la fenêtre a bougé (le robot y clique).
    static void LogPlaces(IntPtr hwnd)
    {
        string places = "";
        foreach (int id in new int[] { Language, Resolution, Windowed, Ok }) places += " " + id + ":" + PlaceOf(GetDlgItem(hwnd, id));
        if (places != lastPlaces) FauxJeu.Log("reglages-places" + places);
        lastPlaces = places;
    }

    /// Le joueur voit-il la liste ouverte ? On cherche ce qui est posé par-dessus elle.
    static void Watch(IntPtr hwnd)
    {
        foreach (int id in new int[] { Language, Resolution })
        {
            COMBOBOXINFO info = new COMBOBOXINFO();
            info.Size = Marshal.SizeOf(typeof(COMBOBOXINFO));
            if (!GetComboBoxInfo(GetDlgItem(hwnd, id), ref info) || !IsWindowVisible(info.List)) continue;
            string seen = "liste-devant";
            RECT list; GetWindowRect(info.List, out list);
            for (IntPtr above = GetWindow(info.List, 3); above != IntPtr.Zero; above = GetWindow(above, 3))
            {
                RECT r; GetWindowRect(above, out r);
                if (!IsWindowVisible(above) || r.Left >= list.Right || r.Right <= list.Left || r.Top >= list.Bottom || r.Bottom <= list.Top) continue;
                uint pid; GetWindowThreadProcessId(above, out pid);
                System.Text.StringBuilder name = new System.Text.StringBuilder(100); GetClassNameW(above, name, 100);
                string program = "?"; try { program = Process.GetProcessById((int)pid).ProcessName; } catch (Exception) { }
                if (name.ToString() == "SysShadow") continue; // (l'ombre d'une autre petite fenêtre)
                if ((GetWindowLongW(above, -20) & 0x20) != 0) continue; // (transparente aux clics : le cadre lumineux de Gamer Room)
                seen = "liste-sous " + program + " " + name + " " + (r.Right - r.Left) + "x" + (r.Bottom - r.Top);
                break;
            }
            if (seen != lastSeen) FauxJeu.Log(seen);
            lastSeen = seen;
            string place = PlaceOf(info.List);
            if (place != lastListPlace) FauxJeu.Log("liste-place " + place);
            lastListPlace = place;
        }
    }

    static int Picked(IntPtr hwnd, int id) { return SendNumber(GetDlgItem(hwnd, id), 0x0147, IntPtr.Zero, IntPtr.Zero).ToInt32(); } // CB_GETCURSEL

    static void Fill(IntPtr hwnd, int id, string[] lines)
    {
        IntPtr list = GetDlgItem(hwnd, id);
        foreach (string line in lines) SendMessageW(list, 0x0143, IntPtr.Zero, line); // CB_ADDSTRING
        SendNumber(list, 0x014E, IntPtr.Zero, IntPtr.Zero); // CB_SETCURSEL
    }

    /// La description de la fenêtre, comme Windows l'attend (DLGTEMPLATE).
    static byte[] Template()
    {
        MemoryStream memory = new MemoryStream();
        BinaryWriter to = new BinaryWriter(memory);
        to.Write(0x90C808C0u); // sans menu, barre de titre, croix, centrée, avec sa police
        to.Write(0u);
        to.Write((ushort)6);
        Place(to, 0, 0, 230, 120);
        to.Write((ushort)0); to.Write((ushort)0);
        Write(to, FauxJeu.Title());
        to.Write((ushort)9); Write(to, "Segoe UI");
        Control(to, 0x0082, 0x50000000u, 14, 16, 70, 12, 200, "Langue");
        Control(to, 0x0085, 0x50210003u, 90, 14, 124, 110, Language, "");
        Control(to, 0x0082, 0x50000000u, 14, 40, 70, 12, 201, "Résolution");
        Control(to, 0x0085, 0x50210003u, 90, 38, 124, 110, Resolution, "");
        Control(to, 0x0080, 0x50010003u, 14, 66, 120, 12, Windowed, "Jouer dans une fenêtre");
        Control(to, 0x0080, 0x50010001u, 14, 94, 60, 16, Ok, "OK");
        return memory.ToArray();
    }

    static void Control(BinaryWriter to, ushort kind, uint style, short x, short y, short w, short h, int id, string text)
    {
        while (to.BaseStream.Length % 4 != 0) to.Write((byte)0);
        to.Write(style); to.Write(0u);
        Place(to, x, y, w, h);
        to.Write((ushort)id); to.Write((ushort)0xFFFF); to.Write(kind);
        Write(to, text);
        to.Write((ushort)0);
    }

    static void Place(BinaryWriter to, short x, short y, short w, short h) { to.Write(x); to.Write(y); to.Write(w); to.Write(h); }
    static void Write(BinaryWriter to, string text) { to.Write(System.Text.Encoding.Unicode.GetBytes(text)); to.Write((ushort)0); }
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

// ESPION du robot testeur (voir docs/robot-testeur.md).
//
// Il regarde l'écran environ 60 fois par seconde pendant un test et note, pour chaque image :
//  - v  : part de VERT vif   = le fond témoin (FauxJeu --temoin) → on voit « derrière » Gamer Room (le bureau) ;
//  - vv : part de vert voilé = le fond témoin vu à travers une fenêtre à moitié transparente ;
//  - r  : part de ROSE vif   = la fenêtre d'un faux jeu ; bl : part de BLEU = un faux launcher ; pg : JAUNE = la fausse page d'un autre programme ; o : CYAN = un faux
//         écran d'accueil ;
//  - n  : part de noir ; l : lumière moyenne ; d : différence avec l'image d'avant (un saut = un flash) ;
//  - b  : part de vert sur les 4 bords de l'écran (une ligne d'1 pixel ne se voit pas dans l'image réduite).
// Il note aussi quelle fenêtre a la main et l'ordre des fenêtres visibles, quand ça change.
// Tout part dans un fichier .jsonl (une ligne = un objet JSON), lu ensuite par scripts/robot/robot.mjs.
// Quand du vert apparaît, il garde une photo de l'écran (dossier « --images »).
//
// Il s'arrête quand le fichier « <sortie>.stop » apparaît.
// Compilé par scripts/robot/compiler.mjs avec le compilateur C# livré avec Windows.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Drawing;
using System.Drawing.Imaging;
using System.IO;
using System.Runtime.InteropServices;
using System.Text;
using System.Threading;

static class Espion
{
    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("user32.dll")] static extern int GetSystemMetrics(int index);
    [DllImport("user32.dll")] static extern IntPtr GetDC(IntPtr hwnd);
    [DllImport("gdi32.dll")] static extern IntPtr CreateCompatibleDC(IntPtr dc);
    [DllImport("gdi32.dll")] static extern IntPtr SelectObject(IntPtr dc, IntPtr obj);
    [DllImport("gdi32.dll")] static extern bool BitBlt(IntPtr dst, int x, int y, int w, int h, IntPtr src, int sx, int sy, uint rop);
    [DllImport("gdi32.dll")] static extern IntPtr CreateDIBSection(IntPtr dc, ref BITMAPINFO info, uint usage, out IntPtr bits, IntPtr section, uint offset);
    [DllImport("user32.dll")] static extern IntPtr GetForegroundWindow();
    [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetClassName(IntPtr hwnd, StringBuilder text, int max);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr hwnd, StringBuilder text, int max);
    [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool IsIconic(IntPtr hwnd);
    [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr hwnd, out RECT rect);
    [DllImport("user32.dll")] static extern int GetWindowLong(IntPtr hwnd, int index);
    [DllImport("user32.dll")] static extern bool GetLayeredWindowAttributes(IntPtr hwnd, out uint key, out byte alpha, out uint flags);
    [DllImport("user32.dll")] static extern bool EnumWindows(EnumProc callback, IntPtr param);
    [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr hwnd, int attribute, out int value, int size);
    delegate bool EnumProc(IntPtr hwnd, IntPtr param);

    [StructLayout(LayoutKind.Sequential)] struct RECT { public int Left, Top, Right, Bottom; }
    [StructLayout(LayoutKind.Sequential)]
    struct BITMAPINFO
    {
        public int Size, Width, Height; public short Planes, BitCount; public int Compression, SizeImage, XPerMeter, YPerMeter, ClrUsed, ClrImportant;
        public int Colors;
    }

    const uint SRCCOPY = 0x00CC0020, CAPTUREBLT = 0x40000000;
    const int W = 96, H = 54; // taille de l'image réduite qu'on analyse

    static int screenW, screenH;
    static IntPtr screenDc;
    static Dictionary<uint, string> exeNames = new Dictionary<uint, string>();

    /// Crée une petite image en mémoire dont on peut lire les points directement.
    static IntPtr NewCanvas(int w, int h, out IntPtr bits)
    {
        BITMAPINFO info = new BITMAPINFO();
        info.Size = 40; info.Width = w; info.Height = -h; info.Planes = 1; info.BitCount = 32;
        IntPtr dc = CreateCompatibleDC(screenDc);
        IntPtr bitmap = CreateDIBSection(screenDc, ref info, 0, out bits, IntPtr.Zero, 0);
        SelectObject(dc, bitmap);
        return dc;
    }

    /// Un point « verdâtre » : le fond témoin, même vu à travers une fenêtre à moitié transparente.
    static bool Greenish(int p) { return ((p >> 8) & 255) - Math.Max((p >> 16) & 255, p & 255) > 70; }

    static long Now() { return (long)(DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalMilliseconds; }

    static string Json(string text)
    {
        StringBuilder result = new StringBuilder("\"");
        foreach (char c in text)
        {
            if (c == '"' || c == '\\') result.Append('\\').Append(c);
            else if (c < 32) result.Append(' ');
            else result.Append(c);
        }
        return result.Append('"').ToString();
    }

    static string ExeOf(uint pid)
    {
        string name;
        if (exeNames.TryGetValue(pid, out name)) return name;
        try { name = Process.GetProcessById((int)pid).ProcessName; } catch (Exception) { name = "?"; }
        exeNames[pid] = name;
        return name;
    }

    /// Décrit une fenêtre : programme, classe, titre, place, « toujours au-dessus », transparence.
    static string Describe(IntPtr hwnd)
    {
        if (hwnd == IntPtr.Zero) return "{\"exe\":\"(aucune)\"}";
        uint pid; GetWindowThreadProcessId(hwnd, out pid);
        StringBuilder cls = new StringBuilder(80), title = new StringBuilder(80);
        GetClassName(hwnd, cls, 80); GetWindowText(hwnd, title, 80);
        RECT r; GetWindowRect(hwnd, out r);
        int ex = GetWindowLong(hwnd, -20);
        string alpha = "";
        if ((ex & 0x80000) != 0)
        {
            uint key, flags; byte a;
            if (GetLayeredWindowAttributes(hwnd, out key, out a, out flags) && (flags & 2) != 0) alpha = ",\"alpha\":" + a;
        }
        return "{\"h\":" + hwnd.ToInt64() + ",\"exe\":" + Json(ExeOf(pid)) + ",\"pid\":" + pid + ",\"classe\":" + Json(cls.ToString()) +
            ",\"titre\":" + Json(title.ToString()) + ",\"rect\":[" + r.Left + "," + r.Top + "," + r.Right + "," + r.Bottom + "]" +
            ((ex & 8) != 0 ? ",\"dessus\":true" : "") + alpha + "}";
    }

    /// Les fenêtres visibles, de la plus haute à la plus basse (les 10 premières).
    static string Stack()
    {
        List<string> list = new List<string>();
        EnumWindows(delegate(IntPtr hwnd, IntPtr param)
        {
            if (list.Count >= 10) return false;
            if (!IsWindowVisible(hwnd) || IsIconic(hwnd)) return true;
            RECT r; GetWindowRect(hwnd, out r);
            if (r.Right - r.Left < 50 || r.Bottom - r.Top < 50) return true;
            int cloaked = 0; DwmGetWindowAttribute(hwnd, 14, out cloaked, 4);
            if (cloaked != 0) return true; // (fenêtre « masquée » par Windows : pas à l'écran)
            list.Add(Describe(hwnd));
            return true;
        }, IntPtr.Zero);
        return "[" + string.Join(",", list.ToArray()) + "]";
    }

    static int Main(string[] args)
    {
        SetProcessDPIAware();
        string output = null, images = null;
        int photoEvery = 0;
        for (int i = 0; i + 1 < args.Length; i++)
        {
            if (args[i] == "--sortie") output = args[i + 1];
            if (args[i] == "--images") images = args[i + 1];
            if (args[i] == "--photo-toutes") photoEvery = int.Parse(args[i + 1]);
        }
        if (output == null) { Console.Error.WriteLine("Usage : Espion.exe --sortie fichier.jsonl [--images dossier] [--photo-toutes ms]"); return 2; }
        if (images != null) Directory.CreateDirectory(images);
        string stopFile = output + ".stop";

        screenW = GetSystemMetrics(0); screenH = GetSystemMetrics(1);
        screenDc = GetDC(IntPtr.Zero);
        // UNE seule lecture de l'écran par image, en taille réelle : chaque lecture coûte environ une image d'écran
        // (~17 ms), quelle que soit sa taille. On pioche ensuite dedans les points à analyser.
        IntPtr bits;
        IntPtr canvas = NewCanvas(screenW, screenH, out bits);
        int[] pixels = new int[W * H];
        byte[] previous = new byte[W * H];

        using (StreamWriter writer = new StreamWriter(output, false, new UTF8Encoding(false)))
        {
            writer.WriteLine("{\"t\":" + Now() + ",\"debut\":true,\"ecran\":[" + screenW + "," + screenH + "]}");
            string lastForeground = "", lastStack = "";
            long lastPhoto = 0, lastRegularPhoto = 0;
            int photos = 0, frame = 0;
            double edge = 0;
            while (!File.Exists(stopFile))
            {
                long t = Now();
                BitBlt(canvas, 0, 0, screenW, screenH, screenDc, 0, 0, SRCCOPY | CAPTUREBLT);
                for (int y = 0; y < H; y++)
                {
                    int row = ((y * 2 + 1) * screenH / (H * 2)) * screenW;
                    for (int x = 0; x < W; x++) pixels[y * W + x] = Marshal.ReadInt32(bits, (row + (x * 2 + 1) * screenW / (W * 2)) * 4);
                }
                int green = 0, veiled = 0, pink = 0, black = 0, blue = 0, cyan = 0, white = 0, yellow = 0; long light = 0, diff = 0;
                for (int i = 0; i < pixels.Length; i++)
                {
                    int p = pixels[i];
                    int r = (p >> 16) & 255, g = (p >> 8) & 255, b = p & 255;
                    if (g > 200 && r < 60 && b < 60) green++;
                    else if (g - Math.Max(r, b) > 70) veiled++;
                    if (r > 200 && b > 200 && g < 60) pink++;
                    if (r < 30 && g > 70 && g < 110 && b > 180) blue++;
                    if (r < 40 && g > 215 && b > 215) cyan++; // (cyan : le faux écran d'accueil)
                    if (r > 235 && g > 225 && b < 50) yellow++; // (jaune : la fausse page d'un autre programme ; pas orange, la lave en contient)
                    if (r < 10 && g < 10 && b < 10) black++;
                    if (r > 250 && g > 250 && b > 250) white++; // (blanc pur : une fenêtre pas encore dessinée)
                    int lum = (r * 3 + g * 6 + b) / 10;
                    light += lum;
                    diff += Math.Abs(lum - previous[i]);
                    previous[i] = (byte)lum;
                }

                // Les 4 bords en taille réelle (une ligne d'1 pixel ne se voit pas dans l'image réduite)
                int edgeGreen = 0;
                for (int x = 0; x < screenW; x++)
                {
                    if (Greenish(Marshal.ReadInt32(bits, x * 4))) edgeGreen++;
                    if (Greenish(Marshal.ReadInt32(bits, ((screenH - 1) * screenW + x) * 4))) edgeGreen++;
                }
                for (int y = 0; y < screenH; y++)
                {
                    if (Greenish(Marshal.ReadInt32(bits, y * screenW * 4))) edgeGreen++;
                    if (Greenish(Marshal.ReadInt32(bits, (y * screenW + screenW - 1) * 4))) edgeGreen++;
                }
                edge = (double)edgeGreen / (2 * screenW + 2 * screenH);

                double total = pixels.Length;
                double v = green / total, vv = veiled / total;
                StringBuilder line = new StringBuilder();
                line.Append("{\"t\":").Append(t)
                    .Append(",\"v\":").Append(v.ToString("0.####", System.Globalization.CultureInfo.InvariantCulture))
                    .Append(",\"vv\":").Append(vv.ToString("0.####", System.Globalization.CultureInfo.InvariantCulture))
                    .Append(",\"r\":").Append((pink / total).ToString("0.####", System.Globalization.CultureInfo.InvariantCulture))
                    .Append(",\"bl\":").Append((blue / total).ToString("0.####", System.Globalization.CultureInfo.InvariantCulture))
                    .Append(",\"pg\":").Append((yellow / total).ToString("0.####", System.Globalization.CultureInfo.InvariantCulture))
                    .Append(",\"o\":").Append((cyan / total).ToString("0.####", System.Globalization.CultureInfo.InvariantCulture))
                    .Append(",\"n\":").Append((black / total).ToString("0.###", System.Globalization.CultureInfo.InvariantCulture))
                    .Append(",\"w\":").Append((white / total).ToString("0.###", System.Globalization.CultureInfo.InvariantCulture))
                    .Append(",\"l\":").Append(light / pixels.Length)
                    .Append(",\"d\":").Append((diff / total).ToString("0.##", System.Globalization.CultureInfo.InvariantCulture))
                    .Append(",\"b\":").Append(edge.ToString("0.####", System.Globalization.CultureInfo.InvariantCulture));

                // Qui a la main, et l'ordre des fenêtres (seulement quand ça change ; l'ordre : une image sur trois)
                string foreground = Describe(GetForegroundWindow());
                if (foreground != lastForeground) { line.Append(",\"main\":").Append(foreground); lastForeground = foreground; }
                if (frame % 3 == 0)
                {
                    string stack = Stack();
                    if (stack != lastStack) { line.Append(",\"pile\":").Append(stack); lastStack = stack; }
                }

                // Photo : quand on voit derrière Gamer Room (au plus une toutes les 120 ms, 60 par test), ou régulièrement
                bool suspicious = v > 0.003 || vv > 0.03 || edge > 0.01;
                bool regular = photoEvery > 0 && t - lastRegularPhoto >= photoEvery;
                if (images != null && ((suspicious && t - lastPhoto >= 120 && photos < 60) || regular))
                {
                    string name = t + (suspicious ? "-vert" : "") + ".jpg";
                    try
                    {
                        using (Bitmap full = new Bitmap(screenW, screenH, screenW * 4, PixelFormat.Format32bppRgb, bits))
                        using (Bitmap reduced = new Bitmap(640, 640 * screenH / screenW))
                        {
                            using (Graphics g = Graphics.FromImage(reduced)) g.DrawImage(full, 0, 0, reduced.Width, reduced.Height);
                            reduced.Save(Path.Combine(images, name), ImageFormat.Jpeg);
                        }
                        line.Append(",\"photo\":").Append(Json(name));
                    }
                    catch (Exception) { }
                    if (suspicious) { lastPhoto = t; photos++; }
                    if (regular) lastRegularPhoto = t;
                }

                writer.WriteLine(line.Append('}').ToString());
                if (frame % 30 == 0) writer.Flush();
                frame++;
                long spent = Now() - t;
                if (spent < 8) Thread.Sleep((int)(8 - spent)); // (la lecture de l'écran attend déjà l'image suivante)
            }
            writer.WriteLine("{\"t\":" + Now() + ",\"fin\":true,\"images\":" + frame + "}");
        }
        try { File.Delete(stopFile); } catch (Exception) { }
        return 0;
    }
}

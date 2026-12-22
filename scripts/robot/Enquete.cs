// L'ENQUÊTEUR du robot testeur : quand Gamer Room ne répond plus, il dit POURQUOI, pendant que c'est encore bloqué.
//
//   Enquete.exe <pid>      → une ligne de JSON : ce que chaque fil de ce programme attend, et de qui ; les programmes
//                            du PC dont les fenêtres ne répondent plus.
//   Enquete.exe --liberer  → après une fermeture forcée de Gamer Room : remontre la barre des tâches et remet le
//                            curseur de Windows (Gamer Room les cache, et ne peut plus les remettre s'il est tué).
//   Enquete.exe --ranger <pid>
//                          → un jeu que Windows interdit de fermer : ses fenêtres réduites et rangées derrière.
//
// « Qui attend qui » vient de Windows (Wait Chain Traversal, la même chose que « Analyser la chaîne d'attente » du
// Gestionnaire des tâches). Il ne fait que LIRE. Le TITRE des fenêtres n'est jamais noté (ce peut être le navigateur
// du joueur) : le nom du programme suffit pour comprendre.

using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;

static class Enquete
{
    // --- Qui attend qui (advapi32) ---
    [DllImport("advapi32.dll", SetLastError = true)]
    static extern IntPtr OpenThreadWaitChainSession(uint flags, IntPtr callback);
    [DllImport("advapi32.dll")]
    static extern void CloseThreadWaitChainSession(IntPtr session);
    [DllImport("advapi32.dll", SetLastError = true)]
    static extern bool GetThreadWaitChain(IntPtr session, IntPtr context, uint flags, uint tid, ref int count, IntPtr nodes, out int cycle);

    // --- Fenêtres (user32) ---
    delegate bool EnumProc(IntPtr hwnd, IntPtr lParam);
    [DllImport("user32.dll")]
    static extern bool EnumWindows(EnumProc callback, IntPtr lParam);
    [DllImport("user32.dll")]
    static extern uint GetWindowThreadProcessId(IntPtr hwnd, out uint pid);
    [DllImport("user32.dll")]
    static extern bool IsWindowVisible(IntPtr hwnd);
    [DllImport("user32.dll", CharSet = CharSet.Unicode)]
    static extern int GetClassNameW(IntPtr hwnd, StringBuilder text, int max);
    [DllImport("user32.dll")]
    static extern IntPtr SendMessageTimeoutW(IntPtr hwnd, uint message, IntPtr w, IntPtr l, uint flags, uint timeout, out IntPtr result);
    [DllImport("user32.dll")]
    static extern bool ShowWindowAsync(IntPtr hwnd, int command);
    [DllImport("user32.dll")]
    static extern bool SystemParametersInfoW(uint action, uint param, IntPtr data, uint flags);

    const int MAX_NODES = 16;
    const int NODE_SIZE = 280; // WAITCHAIN_NODE_INFO : type, état, puis 272 octets (un objet attendu, ou un fil)
    const int THREAD_NODE = 8;
    static readonly string[] TYPES = {
        "?", "section critique", "réponse d'une fenêtre", "mutex", "ALPC", "COM", "fin d'un fil", "fin d'un programme",
        "fil", "démarrage COM", "inconnu", "réseau", "fichier réseau"
    };
    static readonly string[] STATES = { "?", "accès refusé", "tourne", "bloqué", "programme seul", "programme seul", "pris", "libre", "abandonné", "inconnu", "erreur" };

    static readonly Dictionary<int, string> names = new Dictionary<int, string>();
    static string NameOf(int pid)
    {
        string name;
        if (names.TryGetValue(pid, out name)) return name;
        try { name = Process.GetProcessById(pid).ProcessName + ".exe"; } catch { name = "?"; }
        names[pid] = name;
        return name;
    }

    static string Quote(string text)
    {
        var result = new StringBuilder("\"");
        foreach (char c in text ?? "")
        {
            if (c == '"' || c == '\\') result.Append('\\').Append(c);
            else if (c < ' ') result.Append(' ');
            else result.Append(c);
        }
        return result.Append('"').ToString();
    }

    static string Name(string[] list, int index) { return index >= 0 && index < list.Length ? list[index] : "?"; }

    /// Ce qu'un fil attend, maillon par maillon : fil → ce qu'il attend → le fil qui le tient… (null : illisible)
    static string Chain(IntPtr session, int pid, int tid, bool main)
    {
        IntPtr nodes = Marshal.AllocHGlobal(NODE_SIZE * MAX_NODES);
        try
        {
            int count = MAX_NODES;
            int cycle;
            // (7 = regarder aussi dans les autres programmes, COM et sections critiques compris)
            if (!GetThreadWaitChain(session, IntPtr.Zero, 7, (uint)tid, ref count, nodes, out cycle)) return null;
            var parts = new List<string>();
            bool elsewhere = false;
            for (int i = 0; i < Math.Min(count, MAX_NODES); i++)
            {
                IntPtr node = IntPtr.Add(nodes, i * NODE_SIZE);
                int type = Marshal.ReadInt32(node, 0);
                string state = Name(STATES, Marshal.ReadInt32(node, 4));
                if (type == THREAD_NODE)
                {
                    int owner = Marshal.ReadInt32(node, 8);
                    if (owner != pid && owner != 0) elsewhere = true;
                    parts.Add("{\"type\":\"fil\",\"etat\":" + Quote(state) + ",\"pid\":" + owner + ",\"exe\":" + Quote(NameOf(owner)) +
                        ",\"fil\":" + Marshal.ReadInt32(node, 12) + "}");
                }
                else parts.Add("{\"type\":" + Quote(Name(TYPES, type)) + ",\"etat\":" + Quote(state) + "}");
            }
            // Le fil principal toujours ; les autres seulement s'ils attendent un autre programme
            if (!main && !elsewhere) return null;
            return "{\"fil\":" + tid + ",\"principal\":" + (main ? "true" : "false") + ",\"cycle\":" + (cycle != 0 ? "true" : "false") +
                ",\"chaine\":[" + string.Join(",", parts) + "]}";
        }
        finally { Marshal.FreeHGlobal(nodes); }
    }

    static List<string> Threads(int pid)
    {
        var result = new List<string>();
        Process process;
        try { process = Process.GetProcessById(pid); } catch { return result; }
        IntPtr session = OpenThreadWaitChainSession(0, IntPtr.Zero);
        if (session == IntPtr.Zero) return result;
        try
        {
            // Le fil principal = le premier démarré (c'est lui qui tient les fenêtres, la souris et le clavier)
            var threads = process.Threads.Cast<ProcessThread>().Select(t =>
            {
                DateTime start = DateTime.MaxValue;
                try { start = t.StartTime; } catch { }
                return new { t.Id, start };
            }).OrderBy(t => t.start).ToList();
            for (int i = 0; i < threads.Count; i++)
            {
                string chain = Chain(session, pid, threads[i].Id, i == 0);
                if (chain != null) result.Add(chain);
            }
        }
        finally { CloseThreadWaitChainSession(session); }
        return result;
    }

    /// Les programmes dont un fil de fenêtres ne répond plus (une seule question par fil, 200 ms au plus).
    static List<string> SilentWindows()
    {
        var asked = new Dictionary<uint, bool>();
        var result = new List<string>();
        EnumWindows(delegate(IntPtr hwnd, IntPtr l)
        {
            uint pid;
            uint tid = GetWindowThreadProcessId(hwnd, out pid);
            if (tid == 0 || asked.ContainsKey(tid)) return true;
            IntPtr answer;
            asked[tid] = SendMessageTimeoutW(hwnd, 0, IntPtr.Zero, IntPtr.Zero, 2, 200, out answer) != IntPtr.Zero;
            if (asked[tid]) return true;
            var cls = new StringBuilder(128);
            GetClassNameW(hwnd, cls, cls.Capacity);
            result.Add("{\"pid\":" + pid + ",\"exe\":" + Quote(NameOf((int)pid)) + ",\"fil\":" + tid + ",\"classe\":" + Quote(cls.ToString()) +
                ",\"visible\":" + (IsWindowVisible(hwnd) ? "true" : "false") + "}");
            return true;
        }, IntPtr.Zero);
        return result;
    }

    static void Release()
    {
        EnumWindows(delegate(IntPtr hwnd, IntPtr l)
        {
            var cls = new StringBuilder(64);
            GetClassNameW(hwnd, cls, cls.Capacity);
            string name = cls.ToString();
            if (name == "Shell_TrayWnd" || name == "Shell_SecondaryTrayWnd") ShowWindowAsync(hwnd, 8); // (8 = sans lui donner la main)
            return true;
        }, IntPtr.Zero);
        SystemParametersInfoW(0x0057, 0, IntPtr.Zero, 0); // SPI_SETCURSORS : les curseurs choisis par le joueur
    }

    [DllImport("user32.dll")]
    static extern bool SetWindowPos(IntPtr hwnd, IntPtr after, int x, int y, int cx, int cy, uint flags);

    static void PutAway(int target)
    {
        EnumWindows(delegate(IntPtr hwnd, IntPtr l)
        {
            uint pid;
            GetWindowThreadProcessId(hwnd, out pid);
            if (pid != target || !IsWindowVisible(hwnd)) return true;
            // (Demandes seulement déposées : un jeu figé ne bloque pas le robot. 0x4013 = sans bouger, sans la main)
            SetWindowPos(hwnd, new IntPtr(-2), 0, 0, 0, 0, 0x4013); // plus « toujours au-dessus »
            SetWindowPos(hwnd, new IntPtr(1), 0, 0, 0, 0, 0x4013); // tout en bas de la pile
            ShowWindowAsync(hwnd, 7); // réduite, sans donner la main à une autre
            return true;
        }, IntPtr.Zero);
    }

    static int Main(string[] args)
    {
        Console.OutputEncoding = new UTF8Encoding(false);
        if (args.Length == 1 && args[0] == "--liberer") { Release(); return 0; }
        int pid;
        if (args.Length == 2 && args[0] == "--ranger" && int.TryParse(args[1], out pid)) { PutAway(pid); return 0; }
        if (args.Length != 1 || !int.TryParse(args[0], out pid)) { Console.Error.WriteLine("Usage : Enquete.exe <pid> | --liberer"); return 2; }
        // (Les fils d'abord : si le blocage cesse pendant l'enquête, c'est eux qu'on veut avoir lus)
        var threads = Threads(pid);
        Console.WriteLine("{\"fils\":[" + string.Join(",", threads) + "],\"muettes\":[" + string.Join(",", SilentWindows()) + "]}");
        return 0;
    }
}

// La GARDE de la tournée autonome (voir autonome.mjs) : ce qui touche au PC pendant que le joueur est parti.
//
//   Garde.exe <fichier>
//
//  - empêche la mise en veille et l'extinction de l'écran tant qu'elle tourne (rien n'est changé dans les réglages de
//    Windows : dès qu'elle s'arrête, tout redevient comme avant) ;
//  - ARRÊT D'URGENCE : Ctrl + Alt + S tenu une seconde → « stop » (le joueur revient et veut son PC) ;
//  - « verrouille » : la session s'est verrouillée (plus rien ne se voit à l'écran, le robot ne peut plus regarder) ;
//  - « autorisation » : Windows demande « Voulez-vous autoriser cette application… ? » (seul le joueur peut répondre ;
//    Windows refuse tout seul au bout de 2 minutes).
// Chaque événement est une ligne « heure en ms;événement » ajoutée au fichier. Elle ne lit AUCUNE autre touche.
// Elle s'arrête avec le programme qui l'a lancée (son entrée se ferme).

using System;
using System.IO;
using System.Runtime.InteropServices;
using System.Threading;

static class Garde
{
    [DllImport("kernel32.dll")]
    static extern uint SetThreadExecutionState(uint flags);
    [DllImport("user32.dll")]
    static extern short GetAsyncKeyState(int key);
    [DllImport("user32.dll", SetLastError = true)]
    static extern IntPtr OpenInputDesktop(uint flags, bool inherit, uint access);
    [DllImport("user32.dll")]
    static extern bool CloseDesktop(IntPtr desktop);
    [DllImport("wtsapi32.dll", CharSet = CharSet.Unicode, SetLastError = true)]
    static extern bool WTSQuerySessionInformationW(IntPtr server, int session, int info, out IntPtr buffer, out int bytes);
    [DllImport("wtsapi32.dll")]
    static extern void WTSFreeMemory(IntPtr buffer);

    const int VK_CONTROL = 0x11, VK_MENU = 0x12, VK_S = 0x53;
    const uint AWAKE = 0x80000000 | 0x1 | 0x2; // tant que ce programme tourne : ni veille, ni écran éteint

    static bool Down(int key) { return (GetAsyncKeyState(key) & 0x8000) != 0; }

    /// La session est-elle verrouillée ? (WTSSessionInfoEx : 0 = verrouillée, 1 = ouverte)
    static bool Locked()
    {
        IntPtr buffer;
        int bytes;
        if (!WTSQuerySessionInformationW(IntPtr.Zero, -1, 25, out buffer, out bytes)) return false;
        try { return bytes >= 20 && Marshal.ReadInt32(buffer, 0) == 1 && Marshal.ReadInt32(buffer, 16) == 0; }
        finally { WTSFreeMemory(buffer); }
    }

    /// L'écran est-il pris par Windows (demande d'autorisation, sur un bureau à part que personne ne peut piloter) ?
    static bool SecureDesktop()
    {
        IntPtr desktop = OpenInputDesktop(0, false, 0x0001);
        if (desktop == IntPtr.Zero) return true;
        CloseDesktop(desktop);
        return false;
    }

    static int Main(string[] args)
    {
        if (args.Length != 1) { Console.Error.WriteLine("Usage : Garde.exe <fichier>"); return 2; }
        string file = args[0];
        Action<string> note = delegate(string what)
        {
            long now = (long)(DateTime.UtcNow - new DateTime(1970, 1, 1)).TotalMilliseconds;
            for (int i = 0; i < 20; i++)
            {
                try { File.AppendAllText(file, now + ";" + what + "\n"); return; } catch (IOException) { Thread.Sleep(5); }
            }
        };
        var parent = new Thread(delegate() { while (Console.In.Read() >= 0) { } Environment.Exit(0); });
        parent.IsBackground = true;
        parent.Start();

        note(SetThreadExecutionState(AWAKE) != 0 ? "garde" : "garde-sans-veille");
        int held = 0;
        bool stopped = false, locked = false, asking = false;
        for (int turn = 0; ; turn++)
        {
            held = Down(VK_CONTROL) && Down(VK_MENU) && Down(VK_S) ? held + 1 : 0;
            if (held >= 10 && !stopped) { stopped = true; note("stop"); }
            if (turn % 10 == 0)
            {
                bool nowLocked = Locked();
                if (nowLocked != locked) { locked = nowLocked; note(locked ? "verrouille" : "deverrouille"); }
                bool nowAsking = !locked && SecureDesktop();
                if (nowAsking != asking) { asking = nowAsking; note(asking ? "autorisation" : "autorisation-finie"); }
            }
            Thread.Sleep(100);
        }
    }
}

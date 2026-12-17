using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Linq;
using System.Runtime.InteropServices;
using System.Text;
using System.Text.RegularExpressions;
using System.Threading;
using System.Drawing;
using System.Drawing.Imaging;
using System.Windows.Automation;
using System.Windows.Forms;

namespace BuffyBridge
{
    internal static class Program
    {
        private const int SW_HIDE = 0;
        private const int SW_SHOWNOACTIVATE = 4;
        private const int SW_SHOW = 5;
        private const int SW_MINIMIZE = 6;
        private const int SW_RESTORE = 9;

        private const int GWL_EXSTYLE = -20;
        private const long WS_EX_TOPMOST = 0x00000008L;
        private const long WS_EX_TRANSPARENT = 0x00000020L;
        private const long WS_EX_TOOLWINDOW = 0x00000080L;
        private const long WS_EX_LAYERED = 0x00080000L;
        private const uint LWA_ALPHA = 0x00000002;
        private static readonly IntPtr HWND_TOPMOST = new IntPtr(-1);
        private static readonly IntPtr HWND_NOTOPMOST = new IntPtr(-2);
        private const uint SWP_NOSIZE = 0x0001;
        private const uint SWP_NOMOVE = 0x0002;
        private const uint SWP_NOZORDER = 0x0004;
        private const uint SWP_NOACTIVATE = 0x0010;
        private const uint SWP_FRAMECHANGED = 0x0020;
        private const uint SWP_SHOWWINDOW = 0x0040;
        private const uint SWP_NOOWNERZORDER = 0x0200;

        private const uint KEYEVENTF_KEYUP = 0x0002;
        private const byte VK_MENU = 0x12;
        private const byte VK_CONTROL = 0x11;
        private const byte VK_A = 0x41;
        private const byte VK_V = 0x56;
        private const byte VK_RETURN = 0x0D;

        private delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

        [DllImport("user32.dll")]
        private static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
        [DllImport("user32.dll")]
        private static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);
        [DllImport("user32.dll")]
        private static extern bool IsWindow(IntPtr hWnd);
        [DllImport("user32.dll")]
        private static extern bool IsWindowVisible(IntPtr hWnd);
        [DllImport("user32.dll")]
        private static extern bool IsIconic(IntPtr hWnd);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern int GetClassName(IntPtr hWnd, StringBuilder lpClassName, int nMaxCount);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);
        [DllImport("user32.dll")]
        private static extern IntPtr GetForegroundWindow();
        [DllImport("user32.dll")]
        private static extern bool SetForegroundWindow(IntPtr hWnd);
        [DllImport("user32.dll")]
        private static extern bool BringWindowToTop(IntPtr hWnd);
        [DllImport("user32.dll")]
        private static extern bool ShowWindowAsync(IntPtr hWnd, int nCmdShow);
        [DllImport("user32.dll")]
        private static extern bool AttachThreadInput(uint idAttach, uint idAttachTo, bool fAttach);
        [DllImport("kernel32.dll")]
        private static extern uint GetCurrentThreadId();
        [DllImport("user32.dll")]
        private static extern void keybd_event(byte bVk, byte bScan, uint dwFlags, UIntPtr dwExtraInfo);
        [DllImport("user32.dll")]
        private static extern uint MapVirtualKey(uint uCode, uint uMapType);
        [DllImport("user32.dll")]
        private static extern bool GetGUIThreadInfo(uint idThread, ref GUITHREADINFO lpgui);
        [DllImport("user32.dll")]
        private static extern bool SetWindowPos(IntPtr hWnd, IntPtr hWndInsertAfter, int X, int Y, int cx, int cy, uint uFlags);
        [DllImport("user32.dll", CharSet = CharSet.Unicode)]
        private static extern IntPtr SendMessageTimeout(IntPtr hWnd, uint Msg, IntPtr wParam, IntPtr lParam, uint fuFlags, uint uTimeout, out IntPtr lpdwResult);
        [DllImport("user32.dll")]
        private static extern bool IsZoomed(IntPtr hWnd);
        [DllImport("user32.dll")]
        private static extern bool GetWindowPlacement(IntPtr hWnd, ref WINDOWPLACEMENT lpwndpl);
        [DllImport("user32.dll", EntryPoint = "GetWindowLongPtrW")]
        private static extern IntPtr GetWindowLongPtr(IntPtr hWnd, int nIndex);
        [DllImport("user32.dll", EntryPoint = "SetWindowLongPtrW")]
        private static extern IntPtr SetWindowLongPtr(IntPtr hWnd, int nIndex, IntPtr dwNewLong);
        [DllImport("user32.dll")]
        private static extern bool SetLayeredWindowAttributes(IntPtr hWnd, uint crKey, byte bAlpha, uint dwFlags);
        [DllImport("user32.dll")]
        private static extern bool GetLayeredWindowAttributes(IntPtr hWnd, out uint pcrKey, out byte pbAlpha, out uint pdwFlags);
        [DllImport("user32.dll")]
        private static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

        [StructLayout(LayoutKind.Sequential)]
        private struct RECT { public int Left, Top, Right, Bottom; }

        [StructLayout(LayoutKind.Sequential)]
        private struct POINT { public int X, Y; }

        [StructLayout(LayoutKind.Sequential)]
        private struct WINDOWPLACEMENT
        {
            public int length;
            public int flags;
            public int showCmd;
            public POINT ptMinPosition;
            public POINT ptMaxPosition;
            public RECT rcNormalPosition;
        }

        [StructLayout(LayoutKind.Sequential)]
        private struct GUITHREADINFO
        {
            public int cbSize;
            public uint flags;
            public IntPtr hwndActive;
            public IntPtr hwndFocus;
            public IntPtr hwndCapture;
            public IntPtr hwndMenuOwner;
            public IntPtr hwndMoveSize;
            public IntPtr hwndCaret;
            public RECT rcCaret;
        }

        private sealed class Options
        {
            public string Command = "";
            public string Exe = "";
            public string Target = "buffy";
            public long Hwnd = 0;
            public int Index = 0;
            public int Session = 0;
            public string StatePath = "";
            public List<string> AttachPaths = new List<string>();
            public bool DryRun = false;
            public bool Started = false;
        }

        private sealed class WindowState
        {
            public int Session = 0;
            public long Hwnd = 0;
            public bool StartedByBuffy = false;
            public string OrigShow = "normal";
            public int OrigLeft = 0;
            public int OrigTop = 0;
            public int OrigRight = 0;
            public int OrigBottom = 0;
            public long OrigExStyle = 0;
            public bool Ghosted = false;
            public bool UserOpened = false;
        }

        private sealed class WindowInfo
        {
            public IntPtr Handle;
            public int Pid;
            public string Title = "";
        }

        [STAThread]
        private static int Main(string[] args)
        {
            try
            {
                var utf8 = new UTF8Encoding(false);
                Console.SetOut(new StreamWriter(Console.OpenStandardOutput(), utf8) { AutoFlush = true });
            }
            catch { }
            var opts = ParseArgs(args);
            if (opts == null)
            {
                Console.WriteLine(JsonError("bad_args", "BuffyBridge needs a command: send, open, or inspect."));
                return 2;
            }
            try
            {
                switch (opts.Command)
                {
                    case "send":
                        return RunSend(opts, false);
                    case "inspect":
                        return RunInspect(opts);
                    case "status":
                        return RunStatus(opts);
                    case "cleanup":
                        return RunCleanup(opts);
                    case "transcript":
                        return RunTranscript(opts);
                    case "open":
                        return RunOpen(opts);
                    default:
                        Console.WriteLine(JsonError("bad_command", "Unknown bridge command."));
                        return 2;
                }
            }
            catch (Exception ex)
            {
                Console.WriteLine(JsonError("bridge_error", FriendlyError(ex)));
                return 1;
            }
        }

        private static Options ParseArgs(string[] args)
        {
            if (args == null || args.Length == 0) return null;
            var o = new Options();
            o.Command = args[0].ToLowerInvariant();
            for (int i = 1; i < args.Length; i++)
            {
                string a = args[i];
                if (a == "--exe" && i + 1 < args.Length) o.Exe = args[++i];
                else if (a == "--target" && i + 1 < args.Length) o.Target = args[++i].ToLowerInvariant();
                else if (a == "--hwnd" && i + 1 < args.Length) long.TryParse(args[++i], out o.Hwnd);
                else if (a == "--index" && i + 1 < args.Length) int.TryParse(args[++i], out o.Index);
                else if (a == "--session" && i + 1 < args.Length) int.TryParse(args[++i], out o.Session);
                else if (a == "--state" && i + 1 < args.Length) o.StatePath = args[++i];
                else if (a == "--attach" && i + 1 < args.Length) o.AttachPaths.Add(args[++i]);
                else if (a == "--dry-run") o.DryRun = true;
            }
            if (o.Target != "buffy" && o.Target != "current") o.Target = "buffy";
            return o;
        }

        // ---------------------------------------------------------------- commands

        private static int RunOpen(Options opts)
        {
            var st = LoadState(opts.StatePath);
            IntPtr existing = FindWindowForSend(opts);
            if (existing == IntPtr.Zero && st != null && IsWindow(new IntPtr(st.Hwnd))) existing = new IntPtr(st.Hwnd);
            if (existing != IntPtr.Zero)
            {
                bool wasMinimized = IsIconic(existing);
                bool wasVisible = IsWindowVisible(existing);
                DeleteOwner(opts.StatePath);
                if (st != null && st.Hwnd == existing.ToInt64())
                {
                    st.UserOpened = true;
                    if (st.Ghosted || !wasVisible || wasMinimized) MoveWindowToOrig(existing, st);
                    if (st.Ghosted) UnghostWindow(existing, st);
                    SaveState(opts.StatePath, st);
                }
                if (!IsWindowVisible(existing)) ShowWindowAsync(existing, SW_SHOW);
                if (wasMinimized || IsIconic(existing)) ShowWindowAsync(existing, SW_RESTORE);
                ForceForeground(existing, null, false);
                Console.WriteLine("{\"ok\":true,\"opened\":\"existing\"}");
                return 0;
            }
            string error;
            if (StartFreeBuff(opts.Exe, false, out error))
            {
                Console.WriteLine("{\"ok\":true,\"opened\":\"launched\"}");
                return 0;
            }
            Console.WriteLine(JsonError("launch_failed", error));
            return 0;
        }

        private static int RunStatus(Options opts)
        {
            var st = LoadState(opts.StatePath);
            if (st != null && opts.Session > 0 && st.Session != opts.Session) st = null;
            IntPtr hwnd = IntPtr.Zero;
            if (st != null && IsWindow(new IntPtr(st.Hwnd))) hwnd = new IntPtr(st.Hwnd);
            else if (opts.Hwnd != 0) hwnd = new IntPtr(opts.Hwnd);
            else hwnd = FindFreeBuffWindow(null);
            if (hwnd == IntPtr.Zero)
            {
                Console.WriteLine("{\"ok\":true,\"found\":false,\"working\":false,\"known\":true}");
                return 0;
            }
            var root = TryRoot(hwnd);
            if (root == null)
            {
                Console.WriteLine("{\"ok\":true,\"found\":false,\"working\":false,\"known\":false}");
                return 0;
            }
            if (st != null)
            {
                bool changed = false;
                if (!st.UserOpened)
                {
                    if (!st.Ghosted)
                    {
                        if (IsIconic(hwnd) || !IsWindowVisible(hwnd))
                        {
                            bool wasStarted = st.StartedByBuffy;
                            int session = st.Session;
                            st = CaptureWindowState(hwnd, wasStarted);
                            st.Session = session;
                            if (wasStarted) st.OrigShow = "hidden";
                            GhostWindow(hwnd, st);
                            changed = true;
                        }
                    }
                    else if (!IsActivelyGhosted(hwnd) && IsWindowVisible(hwnd) && !IsIconic(hwnd))
                    {
                        // FreeBuff is on screen now, so the user restored it. Keep it visible.
                        st.Ghosted = false;
                        st.UserOpened = true;
                        changed = true;
                    }
                    else if (!IsWindowVisible(hwnd))
                    {
                        ApplyGhostStyle(hwnd, st.OrigExStyle);
                        ShowWindowAsync(hwnd, SW_SHOWNOACTIVATE);
                        Thread.Sleep(40);
                        changed = true;
                    }
                }
                if (changed) SaveState(opts.StatePath, st);
            }
            var composer = FindComposer(root);
            bool known;
            bool working = DetectWorking(root, composer, out known);
            var transcript = working ? new TranscriptSummary() : ReadTranscript(root, true);
            Console.WriteLine("{\"ok\":true,\"found\":" + (composer != null ? "true" : "false") +
                ",\"working\":" + (working ? "true" : "false") +
                ",\"known\":" + (known ? "true" : "false") +
                ",\"composerName\":" + JsonString(composer != null ? SafeName(composer) : "") +
                ",\"assistantCount\":" + transcript.AssistantCount +
                ",\"reply\":" + JsonString(transcript.Reply) +
                ",\"lastUser\":" + JsonString(transcript.LastUser) + "}");
            return 0;
        }

        private sealed class TranscriptSummary
        {
            public int AssistantCount;
            public string Reply = "";
            public string LastUser = "";
        }

        private static bool HasClassToken(AutomationElement el, string token)
        {
            try
            {
                string cls = el.Current.ClassName ?? "";
                if (cls.Length == 0) return false;
                foreach (var part in cls.Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries))
                    if (string.Equals(part, token, StringComparison.OrdinalIgnoreCase)) return true;
            }
            catch { }
            return false;
        }

        private static bool IsSkippedTranscriptClass(AutomationElement el)
        {
            try
            {
                string cls = el.Current.ClassName ?? "";
                if (cls.Length == 0) return false;
                foreach (var part in cls.Split(new[] { ' ' }, StringSplitOptions.RemoveEmptyEntries))
                {
                    string p = part.ToLowerInvariant();
                    if (p == "run-step" || p.StartsWith("run-step-") ||
                        p == "subagent-line" || p == "subagent-name" || p.StartsWith("subagent-line-") ||
                        p == "run-stretch-toggle" || p == "acts-toggle" || p == "turn-changes-badge" ||
                        p.StartsWith("workspace-turn-review") || p.StartsWith("suggested-prompt") ||
                        p == "msg-copy" || p == "msg-verdict-btn" || p.StartsWith("fb-loading-indicator") ||
                        p.StartsWith("fb-response-loading") || p == "reasoning-loading")
                        return true;
                }
            }
            catch { }
            return false;
        }

        private static void CollectLeafText(AutomationElement el, StringBuilder sb, int depth)
        {
            if (el == null || depth > 24) return;
            try
            {
                if (IsSkippedTranscriptClass(el)) return;
                var c = el.Current;
                var type = c.ControlType;
                var walker = TreeWalker.RawViewWalker;
                if (type == ControlType.Text)
                {
                    bool hasTextChild = false;
                    var ch = walker.GetFirstChild(el);
                    while (ch != null)
                    {
                        try { if (ch.Current.ControlType == ControlType.Text) { hasTextChild = true; break; } } catch { }
                        ch = walker.GetNextSibling(ch);
                    }
                    if (!hasTextChild)
                    {
                        string name = c.Name ?? "";
                        if (name.Length > 0) sb.Append(name);
                        return;
                    }
                }
                if (type == ControlType.List)
                {
                    string listText = ExtractListText(el);
                    if (listText.Length > 0)
                    {
                        if (sb.Length > 0 && sb[sb.Length - 1] != '\n') sb.Append('\n');
                        sb.Append(listText);
                        sb.Append('\n');
                    }
                    return;
                }
                var child = walker.GetFirstChild(el);
                while (child != null)
                {
                    CollectLeafText(child, sb, depth + 1);
                    child = walker.GetNextSibling(child);
                }
            }
            catch { }
        }

        private static string CleanItemText(string s)
        {
            if (s == null) return "";
            s = s.Replace('\u00a0', ' ').Trim();
            while (s.StartsWith("•")) s = s.Substring(1).TrimStart();
            return s;
        }

        private static string ExtractListText(AutomationElement list)
        {
            var sb = new StringBuilder();
            if (list == null) return "";
            try
            {
                var walker = TreeWalker.RawViewWalker;
                var child = walker.GetFirstChild(list);
                int items = 0;
                while (child != null)
                {
                    bool isItem = false;
                    try { isItem = child.Current.ControlType == ControlType.ListItem; } catch { }
                    if (isItem)
                    {
                        var item = new StringBuilder();
                        CollectLeafText(child, item, 0);
                        string text = CleanItemText(item.ToString());
                        if (text.Length > 0)
                        {
                            if (sb.Length > 0) sb.Append('\n');
                            sb.Append("• ").Append(text);
                            items++;
                        }
                    }
                    child = walker.GetNextSibling(child);
                }
                if (items > 0) return sb.ToString();
            }
            catch { }
            var fallback = new StringBuilder();
            CollectLeafText(list, fallback, 0);
            return fallback.ToString().Trim();
        }

        private static string ExtractBlockText(AutomationElement el)
        {
            if (el == null) return "";
            try
            {
                if (el.Current.ControlType == ControlType.List) return ExtractListText(el);
            }
            catch { }
            var sb = new StringBuilder();
            CollectLeafText(el, sb, 0);
            return sb.ToString().Trim();
        }

        private static bool IsContentBlock(AutomationElement el)
        {
            if (el == null) return false;
            try
            {
                if (IsSkippedTranscriptClass(el)) return false;
                var type = el.Current.ControlType;
                return type == ControlType.Group || type == ControlType.List || type == ControlType.Table || type == ControlType.DataGrid || type == ControlType.Custom;
            }
            catch { return false; }
        }

        private static AutomationElement FindRunSequence(AutomationElement response)
        {
            if (response == null) return null;
            try
            {
                var walker = TreeWalker.RawViewWalker;
                var child = walker.GetFirstChild(response);
                while (child != null)
                {
                    if (HasClassToken(child, "run-sequence")) return child;
                    child = walker.GetNextSibling(child);
                }
            }
            catch { }
            return null;
        }

        private static string ExtractResponseText(AutomationElement response)
        {
            if (response == null) return "";
            var container = FindRunSequence(response) ?? response;
            var blocks = new List<string>();
            try
            {
                var walker = TreeWalker.RawViewWalker;
                var child = walker.GetFirstChild(container);
                while (child != null)
                {
                    string cls = "";
                    try { cls = child.Current.ClassName ?? ""; } catch { }
                    bool isStep = cls.IndexOf("run-step", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                  cls.IndexOf("subagent", StringComparison.OrdinalIgnoreCase) >= 0;
                    if (isStep)
                    {
                        // Progress and tool steps come before the final answer. Keep only content after the last step.
                        blocks.Clear();
                    }
                    else if (IsContentBlock(child))
                    {
                        string text = ExtractBlockText(child);
                        if (!string.IsNullOrWhiteSpace(text)) blocks.Add(text.Trim());
                    }
                    child = walker.GetNextSibling(child);
                }
            }
            catch { }
            if (blocks.Count == 0 && container != response)
            {
                // Some responses keep the final text outside the run sequence.
                try
                {
                    var walker = TreeWalker.RawViewWalker;
                    var child = walker.GetFirstChild(response);
                    while (child != null)
                    {
                        if (!IsSkippedTranscriptClass(child))
                        {
                            string cls = "";
                            try { cls = child.Current.ClassName ?? ""; } catch { }
                            if (cls.IndexOf("run-sequence", StringComparison.OrdinalIgnoreCase) < 0 && IsContentBlock(child))
                            {
                                string text = ExtractBlockText(child);
                                if (!string.IsNullOrWhiteSpace(text)) blocks.Add(text.Trim());
                            }
                        }
                        child = walker.GetNextSibling(child);
                    }
                }
                catch { }
            }
            string result = string.Join("\n", blocks).Trim();
            result = Regex.Replace(result, @"\n{3,}", "\n\n");
            if (result.Length > 6000) result = result.Substring(0, 6000).TrimEnd() + "…";
            return result;
        }

        private static void CollectByClassToken(AutomationElement el, string token, List<AutomationElement> results, int depth)
        {
            if (el == null || depth > 60) return;
            try
            {
                if (HasClassToken(el, token)) results.Add(el);
                var walker = TreeWalker.RawViewWalker;
                var child = walker.GetFirstChild(el);
                while (child != null)
                {
                    CollectByClassToken(child, token, results, depth + 1);
                    child = walker.GetNextSibling(child);
                }
            }
            catch { }
        }

        private static string ExtractBuffyBlockText(AutomationElement block)
        {
            if (block == null) return "";
            var parts = new List<string>();
            try
            {
                var walker = TreeWalker.RawViewWalker;
                var child = walker.GetFirstChild(block);
                while (child != null)
                {
                    try
                    {
                        var type = child.Current.ControlType;
                        if (type == ControlType.Group || type == ControlType.List || type == ControlType.Table || type == ControlType.DataGrid || type == ControlType.Custom)
                        {
                            string text = ExtractBlockText(child);
                            if (!string.IsNullOrWhiteSpace(text)) parts.Add(text.Trim());
                        }
                    }
                    catch { }
                    child = walker.GetNextSibling(child);
                }
            }
            catch { }
            if (parts.Count > 0) return string.Join("\n", parts);
            return ExtractBlockText(block);
        }

        private static string ExtractBuffyBubbleText(AutomationElement container)
        {
            if (container == null) return "";
            var blocks = new List<string>();
            var textEls = new List<AutomationElement>();
            CollectByClassToken(container, "buffy-bubble-text", textEls, 0);
            foreach (AutomationElement el in textEls)
            {
                string text = ExtractBuffyBlockText(el);
                if (!string.IsNullOrWhiteSpace(text)) blocks.Add(text.Trim());
            }
            if (blocks.Count == 0)
            {
                string fallback = ExtractBlockText(container);
                if (!string.IsNullOrWhiteSpace(fallback)) blocks.Add(fallback.Trim());
            }
            string result = string.Join("\n", blocks).Trim();
            result = Regex.Replace(result, @"\n{3,}", "\n\n");
            if (result.Length > 6000) result = result.Substring(0, 6000).TrimEnd() + "…";
            return result;
        }

        private static string ExtractBuffyReplyText(AutomationElement reply)
        {
            return ExtractBuffyBubbleText(reply);
        }

        private static List<string> ReadAssistantReplyTexts(AutomationElement root)
        {
            var replies = new List<string>();
            if (root == null) return replies;
            var buffyAll = new List<AutomationElement>();
            CollectByClassToken(root, "buffy-reply", buffyAll, 0);
            if (buffyAll.Count > 0)
            {
                foreach (AutomationElement el in buffyAll)
                {
                    string text = ExtractBuffyReplyText(el);
                    if (!string.IsNullOrWhiteSpace(text)) replies.Add(text);
                }
                return replies;
            }
            try
            {
                var cond = new PropertyCondition(AutomationElement.ClassNameProperty, "msg assistant workspace-response");
                var all = root.FindAll(TreeScope.Descendants, cond);
                foreach (AutomationElement el in all) replies.Add(ExtractResponseText(el));
            }
            catch { }
            return replies;
        }

        private static TranscriptSummary ReadTranscript(AutomationElement root, bool includeReply)
        {
            var info = new TranscriptSummary();
            var replies = ReadAssistantReplyTexts(root);
            info.AssistantCount = replies.Count;
            if (includeReply && replies.Count > 0)
            {
                for (int i = replies.Count - 1; i >= 0; i--)
                {
                    if (!string.IsNullOrWhiteSpace(replies[i])) { info.Reply = replies[i]; break; }
                }
            }
            try
            {
                var users = new List<AutomationElement>();
                CollectByClassToken(root, "buffy-bubble-user", users, 0);
                if (users.Count > 0) info.LastUser = ExtractBuffyBubbleText(users[users.Count - 1]);
            }
            catch { }
            return info;
        }

        private static bool DetectWorking(AutomationElement root, AutomationElement composer, out bool known)
        {
            known = false;
            bool working = false;
            if (root != null)
            {
                try
                {
                    var cond = new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button);
                    var all = root.FindAll(TreeScope.Descendants, cond);
                    foreach (AutomationElement el in all)
                    {
                        try
                        {
                            string cls = el.Current.ClassName ?? "";
                            string name = (el.Current.Name ?? "").Trim();
                            if (name == "Stop response" || name == "Stopping response" ||
                                name == "Queue message" || name == "Send now" || name == "Sending now" ||
                                name == "Stop" || name == "Cancel response")
                            {
                                working = true;
                                known = true;
                            }
                            else if (name == "Send message" && cls.IndexOf("send-key", StringComparison.OrdinalIgnoreCase) >= 0)
                            {
                                known = true;
                            }
                        }
                        catch { }
                    }
                }
                catch { }
            }
            if (composer != null)
            {
                try
                {
                    string val = GetValue(composer);
                    string help = composer.Current.HelpText ?? "";
                    if (IsPlaceholder(composer, val))
                    {
                        if (help.IndexOf("queue", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            val.IndexOf("queue", StringComparison.OrdinalIgnoreCase) >= 0)
                        {
                            working = true;
                            known = true;
                        }
                        else if (help.Length > 0 || val.Length > 0)
                        {
                            // A normal empty placeholder with no Stop/Queue key means the thread is idle.
                            known = true;
                        }
                    }
                }
                catch { }
            }
            return working;
        }

        private static bool HasDraft(AutomationElement root, AutomationElement composer)
        {
            if (root == null || composer == null) return false;
            if (CountPendingImageAttachments(root) > 0) return true;
            var sendKey = FindSendButton(root);
            if (sendKey == null) return false;
            string name = SafeName(sendKey);
            if (name == "Send the suggested message") return false;
            if (IsPlaceholderValue(composer)) return false;
            return !string.IsNullOrEmpty(GetValue(composer));
        }

        // ---------------------------------------------------------------- background window state

        private static string BoolText(bool value) { return value ? "true" : "false"; }

        private static WindowState LoadState(string statePath)
        {
            if (string.IsNullOrWhiteSpace(statePath)) return null;
            try
            {
                if (!File.Exists(statePath)) return null;
                var st = new WindowState();
                foreach (var line in File.ReadAllLines(statePath))
                {
                    int eq = line.IndexOf('=');
                    if (eq <= 0) continue;
                    string key = line.Substring(0, eq).Trim();
                    string val = line.Substring(eq + 1).Trim();
                    int iv; long lv; bool bv;
                    switch (key)
                    {
                        case "session": if (int.TryParse(val, out iv)) st.Session = iv; break;
                        case "hwnd": if (long.TryParse(val, out lv)) st.Hwnd = lv; break;
                        case "started": if (bool.TryParse(val, out bv)) st.StartedByBuffy = bv; break;
                        case "origShow": st.OrigShow = val; break;
                        case "left": if (int.TryParse(val, out iv)) st.OrigLeft = iv; break;
                        case "top": if (int.TryParse(val, out iv)) st.OrigTop = iv; break;
                        case "right": if (int.TryParse(val, out iv)) st.OrigRight = iv; break;
                        case "bottom": if (int.TryParse(val, out iv)) st.OrigBottom = iv; break;
                        case "exstyle": if (long.TryParse(val, out lv)) st.OrigExStyle = lv; break;
                        case "ghosted": if (bool.TryParse(val, out bv)) st.Ghosted = bv; break;
                        case "userOpened": if (bool.TryParse(val, out bv)) st.UserOpened = bv; break;
                    }
                }
                return st.Hwnd != 0 ? st : null;
            }
            catch { return null; }
        }

        private static void SaveState(string statePath, WindowState st)
        {
            if (string.IsNullOrWhiteSpace(statePath) || st == null) return;
            try
            {
                var dir = Path.GetDirectoryName(statePath);
                if (!string.IsNullOrEmpty(dir) && !Directory.Exists(dir)) Directory.CreateDirectory(dir);
                var sb = new StringBuilder();
                sb.Append("session=").Append(st.Session).Append('\n');
                sb.Append("hwnd=").Append(st.Hwnd).Append('\n');
                sb.Append("started=").Append(BoolText(st.StartedByBuffy)).Append('\n');
                sb.Append("origShow=").Append(st.OrigShow ?? "normal").Append('\n');
                sb.Append("left=").Append(st.OrigLeft).Append('\n');
                sb.Append("top=").Append(st.OrigTop).Append('\n');
                sb.Append("right=").Append(st.OrigRight).Append('\n');
                sb.Append("bottom=").Append(st.OrigBottom).Append('\n');
                sb.Append("exstyle=").Append(st.OrigExStyle).Append('\n');
                sb.Append("ghosted=").Append(BoolText(st.Ghosted)).Append('\n');
                sb.Append("userOpened=").Append(BoolText(st.UserOpened)).Append('\n');
                string tmp = statePath + ".tmp";
                File.WriteAllText(tmp, sb.ToString(), new UTF8Encoding(false));
                File.Copy(tmp, statePath, true);
                File.Delete(tmp);
            }
            catch { }
        }

        private static void DeleteState(string statePath)
        {
            try { if (!string.IsNullOrWhiteSpace(statePath) && File.Exists(statePath)) File.Delete(statePath); } catch { }
        }

        private static WindowState CaptureWindowState(IntPtr hwnd, bool startedByBuffy)
        {
            var st = new WindowState();
            st.Hwnd = hwnd.ToInt64();
            st.StartedByBuffy = startedByBuffy;
            try { st.OrigExStyle = GetWindowLongPtr(hwnd, GWL_EXSTYLE).ToInt64(); } catch { }
            var wp = new WINDOWPLACEMENT();
            wp.length = Marshal.SizeOf(typeof(WINDOWPLACEMENT));
            bool placed = false;
            try { placed = GetWindowPlacement(hwnd, ref wp); } catch { }
            RECT wr = new RECT();
            bool gotRect = false;
            try { gotRect = GetWindowRect(hwnd, out wr); } catch { }
            bool visible = IsWindowVisible(hwnd);
            bool iconic = IsIconic(hwnd);
            bool zoomed = IsZoomed(hwnd);
            RECT rect = wr;
            if (iconic)
            {
                st.OrigShow = "minimized";
                if (placed) rect = wp.rcNormalPosition;
            }
            else if (!visible)
            {
                st.OrigShow = "hidden";
                bool bad = !gotRect || wr.Right - wr.Left < 200 || wr.Bottom - wr.Top < 200 || wr.Left <= -30000;
                if (bad && placed) rect = wp.rcNormalPosition;
            }
            else if (zoomed)
            {
                st.OrigShow = "maximized";
            }
            else
            {
                st.OrigShow = "normal";
            }
            if (startedByBuffy) st.OrigShow = "hidden";
            if (rect.Right - rect.Left < 200 || rect.Bottom - rect.Top < 200)
            {
                rect.Left = 100; rect.Top = 100; rect.Right = 1540; rect.Bottom = 1000;
            }
            st.OrigLeft = rect.Left;
            st.OrigTop = rect.Top;
            st.OrigRight = rect.Right;
            st.OrigBottom = rect.Bottom;
            return st;
        }

        private static void ApplyGhostStyle(IntPtr hwnd, long origExStyle)
        {
            long ex = origExStyle | WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW;
            try { SetWindowLongPtr(hwnd, GWL_EXSTYLE, new IntPtr(ex)); } catch { }
            try { SetLayeredWindowAttributes(hwnd, 0, 0, LWA_ALPHA); } catch { }
        }

        private static void RemoveGhostStyle(IntPtr hwnd, long origExStyle)
        {
            try { SetLayeredWindowAttributes(hwnd, 0, 255, LWA_ALPHA); } catch { }
            try { SetWindowLongPtr(hwnd, GWL_EXSTYLE, new IntPtr(origExStyle)); } catch { }
        }

        // Keep the FreeBuff window on its screen rectangle (so Chromium keeps painting and UI Automation
        // stays live) while making it invisible, click-through, and absent from the taskbar.
        private static bool IsActivelyGhosted(IntPtr hwnd)
        {
            if (hwnd == IntPtr.Zero || !IsWindow(hwnd)) return false;
            try
            {
                long ex = GetWindowLongPtr(hwnd, GWL_EXSTYLE).ToInt64();
                long ghostBits = WS_EX_LAYERED | WS_EX_TRANSPARENT | WS_EX_TOOLWINDOW;
                if ((ex & ghostBits) != ghostBits) return false;
                uint key, flags;
                byte alpha;
                if (!GetLayeredWindowAttributes(hwnd, out key, out alpha, out flags)) return false;
                return (flags & LWA_ALPHA) != 0 && alpha == 0;
            }
            catch { return false; }
        }

        private static void GhostWindow(IntPtr hwnd, WindowState st)
        {
            if (hwnd == IntPtr.Zero || st == null || !IsWindow(hwnd)) return;
            if (!st.Ghosted && (st.OrigShow == "normal" || st.OrigShow == "maximized") &&
                IsWindowVisible(hwnd) && !IsIconic(hwnd) && !IsActivelyGhosted(hwnd))
            {
                // Never hide a window that is already open on screen for the user.
                st.Ghosted = false;
                return;
            }
            if (st.OrigExStyle == 0)
            {
                try { st.OrigExStyle = GetWindowLongPtr(hwnd, GWL_EXSTYLE).ToInt64(); } catch { }
            }
            if (st.Ghosted)
            {
                ApplyGhostStyle(hwnd, st.OrigExStyle);
                return;
            }
            bool wasIconic = IsIconic(hwnd);
            bool wasVisible = IsWindowVisible(hwnd);
            ApplyGhostStyle(hwnd, st.OrigExStyle);
            int w = Math.Max(400, st.OrigRight - st.OrigLeft);
            int h = Math.Max(300, st.OrigBottom - st.OrigTop);
            if (wasIconic)
            {
                ShowWindowAsync(hwnd, SW_RESTORE);
                Thread.Sleep(80);
                SetWindowPos(hwnd, HWND_TOPMOST, st.OrigLeft, st.OrigTop, w, h, SWP_NOACTIVATE | SWP_FRAMECHANGED);
            }
            else if (!wasVisible)
            {
                SetWindowPos(hwnd, HWND_TOPMOST, st.OrigLeft, st.OrigTop, w, h, SWP_NOACTIVATE | SWP_FRAMECHANGED);
                ShowWindowAsync(hwnd, SW_SHOWNOACTIVATE);
                Thread.Sleep(60);
                SetWindowPos(hwnd, HWND_TOPMOST, st.OrigLeft, st.OrigTop, w, h, SWP_NOACTIVATE | SWP_FRAMECHANGED);
            }
            else
            {
                SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED);
            }
            st.Ghosted = true;
        }

        private static void UnghostWindow(IntPtr hwnd, WindowState st)
        {
            if (hwnd == IntPtr.Zero || st == null || !IsWindow(hwnd)) return;
            if (!st.Ghosted) return;
            RemoveGhostStyle(hwnd, st.OrigExStyle);
            IntPtr after = (st.OrigExStyle & WS_EX_TOPMOST) != 0 ? HWND_TOPMOST : HWND_NOTOPMOST;
            SetWindowPos(hwnd, after, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED);
            st.Ghosted = false;
        }

        private static void MoveWindowToOrig(IntPtr hwnd, WindowState st)
        {
            int w = Math.Max(400, st.OrigRight - st.OrigLeft);
            int h = Math.Max(300, st.OrigBottom - st.OrigTop);
            SetWindowPos(hwnd, IntPtr.Zero, st.OrigLeft, st.OrigTop, w, h, SWP_NOZORDER | SWP_NOACTIVATE);
        }

        private static void RestoreWindowState(IntPtr hwnd, WindowState st)
        {
            if (hwnd == IntPtr.Zero || st == null || !IsWindow(hwnd)) return;
            if (st.UserOpened)
            {
                UnghostWindow(hwnd, st);
                ShowWindowAsync(hwnd, SW_SHOWNOACTIVATE);
                return;
            }
            bool ghosted = st.Ghosted;
            string orig = st.OrigShow ?? "normal";
            if (orig == "hidden")
            {
                if (ghosted) MoveWindowToOrig(hwnd, st);
                ShowWindowAsync(hwnd, SW_HIDE);
                Thread.Sleep(30);
                if (ghosted) UnghostWindow(hwnd, st);
                return;
            }
            if (orig == "minimized")
            {
                if (ghosted) MoveWindowToOrig(hwnd, st);
                ShowWindowAsync(hwnd, SW_MINIMIZE);
                Thread.Sleep(50);
                if (ghosted) UnghostWindow(hwnd, st);
                return;
            }
            if (ghosted) UnghostWindow(hwnd, st);
            if (orig == "maximized")
            {
                if (!ghosted && IsZoomed(hwnd) && IsWindowVisible(hwnd)) return;
                ShowWindowAsync(hwnd, SW_SHOWNOACTIVATE);
                ShowWindowAsync(hwnd, 3);
                return;
            }
            if (!ghosted && IsWindowVisible(hwnd) && !IsIconic(hwnd)) return;
            MoveWindowToOrig(hwnd, st);
            ShowWindowAsync(hwnd, SW_SHOWNOACTIVATE);
        }

        private static void GhostLaunchWindow(IntPtr hwnd, Dictionary<long, long> styles)
        {
            if (hwnd == IntPtr.Zero || styles == null) return;
            long key = hwnd.ToInt64();
            if (styles.ContainsKey(key)) return;
            long ex = 0;
            try { ex = GetWindowLongPtr(hwnd, GWL_EXSTYLE).ToInt64(); } catch { }
            styles[key] = ex;
            ApplyGhostStyle(hwnd, ex);
            try
            {
                SetWindowPos(hwnd, HWND_TOPMOST, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED);
            }
            catch { }
        }

        private static void RestoreLaunchWindow(IntPtr hwnd, long origExStyle, bool demote)
        {
            if (hwnd == IntPtr.Zero || !IsWindow(hwnd)) return;
            RemoveGhostStyle(hwnd, origExStyle);
            try
            {
                IntPtr after = (origExStyle & WS_EX_TOPMOST) != 0 ? HWND_TOPMOST : HWND_NOTOPMOST;
                SetWindowPos(hwnd, after, 0, 0, 0, 0, SWP_NOMOVE | SWP_NOSIZE | SWP_NOACTIVATE | SWP_FRAMECHANGED);
            }
            catch { }
            if (demote) ShowWindowAsync(hwnd, SW_SHOWNOACTIVATE);
        }

        private static string OwnerPath(string statePath) { return (statePath ?? "") + ".owner"; }

        private static void WriteOwner(string statePath, IntPtr hwnd)
        {
            try { File.WriteAllText(OwnerPath(statePath), hwnd.ToInt64().ToString(), new UTF8Encoding(false)); } catch { }
        }

        private static void DeleteOwner(string statePath)
        {
            try { string p = OwnerPath(statePath); if (!string.IsNullOrWhiteSpace(statePath) && File.Exists(p)) File.Delete(p); } catch { }
        }

        private static bool IsFreeBuffHwnd(IntPtr hwnd)
        {
            if (hwnd == IntPtr.Zero || !IsWindow(hwnd)) return false;
            try
            {
                uint pid;
                GetWindowThreadProcessId(hwnd, out pid);
                if (pid == 0) return false;
                using (var p = Process.GetProcessById((int)pid))
                {
                    string name = p.ProcessName ?? "";
                    return name.Equals("Freebuff", StringComparison.OrdinalIgnoreCase) || name.Equals("FreeBuff", StringComparison.OrdinalIgnoreCase);
                }
            }
            catch { return false; }
        }

        private static IntPtr FindWindowForSend(Options opts)
        {
            if (opts.Hwnd != 0) return new IntPtr(opts.Hwnd);
            if (!string.IsNullOrWhiteSpace(opts.StatePath))
            {
                var prior = LoadState(opts.StatePath);
                if (prior != null && IsFreeBuffHwnd(new IntPtr(prior.Hwnd))) return new IntPtr(prior.Hwnd);
                try
                {
                    string owner = OwnerPath(opts.StatePath);
                    if (File.Exists(owner))
                    {
                        long h;
                        if (long.TryParse(File.ReadAllText(owner).Trim(), out h) && IsFreeBuffHwnd(new IntPtr(h))) return new IntPtr(h);
                        DeleteOwner(opts.StatePath);
                    }
                }
                catch { }
            }
            return FindFreeBuffWindow(null);
        }

        private static int RunCleanup(Options opts)
        {
            var st = LoadState(opts.StatePath);
            if (st == null)
            {
                Console.WriteLine("{\"ok\":true,\"cleaned\":false}");
                return 0;
            }
            if (opts.Session > 0 && st.Session != opts.Session)
            {
                Console.WriteLine("{\"ok\":true,\"ignored\":true}");
                return 0;
            }
            try
            {
                IntPtr hwnd = new IntPtr(st.Hwnd);
                if (IsWindow(hwnd))
                {
                    RestoreWindowState(hwnd, st);
                    if (!st.UserOpened && (st.OrigShow ?? "normal") == "hidden" && IsWindow(hwnd)) WriteOwner(opts.StatePath, hwnd);
                    else DeleteOwner(opts.StatePath);
                }
            }
            catch { }
            DeleteState(opts.StatePath);
            Console.WriteLine("{\"ok\":true,\"cleaned\":true}");
            return 0;
        }

        private static int RunInspect(Options opts)
        {
            IntPtr hwnd = opts.Hwnd != 0 ? new IntPtr(opts.Hwnd) : FindFreeBuffWindow(null);
            if (hwnd == IntPtr.Zero)
            {
                Console.WriteLine("{\"ok\":false,\"error\":\"FreeBuff window not found.\"}");
                return 0;
            }
            var root = AutomationElement.FromHandle(hwnd);
            var composer = FindComposer(root);
            var buttons = FindButtons(root);
            var sb = new StringBuilder();
            sb.Append("{");
            sb.Append("\"ok\":true");
            sb.Append(",\"hwnd\":").Append(hwnd.ToInt64());
            sb.Append(",\"title\":").Append(JsonString(GetTitle(hwnd)));
            sb.Append(",\"visible\":").Append(IsWindowVisible(hwnd) ? "true" : "false");
            sb.Append(",\"minimized\":").Append(IsIconic(hwnd) ? "true" : "false");
            sb.Append(",\"composerFound\":").Append(composer != null ? "true" : "false");
            sb.Append(",\"composerName\":").Append(JsonString(composer != null ? composer.Current.Name : ""));
            sb.Append(",\"composerValue\":").Append(JsonString(composer != null ? GetValue(composer) : ""));
            sb.Append(",\"composerHelp\":").Append(JsonString(composer != null ? composer.Current.HelpText : ""));
            sb.Append(",\"buffyNav\":").Append(FindBuffyNav(root) != null ? "true" : "false");
            sb.Append(",\"buttons\":[");
            for (int i = 0; i < buttons.Count; i++)
            {
                if (i > 0) sb.Append(",");
                sb.Append(JsonString(buttons[i]));
            }
            sb.Append("]}");
            Console.WriteLine(sb.ToString());
            return 0;
        }

        private static int RunTranscript(Options opts)
        {
            IntPtr hwnd = opts.Hwnd != 0 ? new IntPtr(opts.Hwnd) : FindFreeBuffWindow(null);
            if (hwnd == IntPtr.Zero)
            {
                Console.WriteLine("{\"ok\":false,\"error\":\"FreeBuff window not found.\"}");
                return 0;
            }
            var root = TryRoot(hwnd);
            if (root == null)
            {
                Console.WriteLine("{\"ok\":false,\"error\":\"Could not read the FreeBuff window.\"}");
                return 0;
            }
            int count = 0;
            string reply = "";
            try
            {
                var replies = ReadAssistantReplyTexts(root);
                count = replies.Count;
                if (count > 0)
                {
                    int index = opts.Index > 0 && opts.Index <= count ? opts.Index - 1 : count - 1;
                    reply = replies[index];
                }
            }
            catch { }
            Console.WriteLine("{\"ok\":true,\"assistantCount\":" + count + ",\"reply\":" + JsonString(reply) + "}");
            return 0;
        }

        private static int RunSend(Options opts, bool unused)
        {
            string text = Console.In.ReadToEnd();
            text = text.Replace("\r\n", "\n").Replace("\r", "\n").TrimEnd('\n');
            var imagePaths = new List<string>();
            if (opts.AttachPaths != null)
            {
                foreach (string rawPath in opts.AttachPaths)
                {
                    if (imagePaths.Count >= 4) break;
                    string full = "";
                    try { full = Path.GetFullPath(rawPath ?? ""); } catch { }
                    if (string.IsNullOrEmpty(full) || !File.Exists(full)) continue;
                    if (!imagePaths.Contains(full)) imagePaths.Add(full);
                }
            }
            if (string.IsNullOrWhiteSpace(text) && imagePaths.Count == 0)
            {
                Console.WriteLine(JsonError("empty", "Type a message or add an image."));
                return 0;
            }
            if (text.Length > 4000) text = text.Substring(0, 4000);

            bool started = false;
            bool manageBackground = !string.IsNullOrWhiteSpace(opts.StatePath);
            WindowState st = null;
            bool reusedPrior = false;
            string priorStateText = null;
            if (manageBackground)
            {
                try { if (File.Exists(opts.StatePath)) priorStateText = File.ReadAllText(opts.StatePath); } catch { }
            }
            var launchGhosts = new Dictionary<long, long>();
            IntPtr hwnd = FindWindowForSend(opts);
            if (hwnd == IntPtr.Zero)
            {
                string startError;
                if (!StartFreeBuff(opts.Exe, manageBackground, out startError))
                {
                    Console.WriteLine(JsonError("not_installed", startError));
                    return 0;
                }
                started = true;
                var until = DateTime.UtcNow.AddSeconds(45);
                while (DateTime.UtcNow < until)
                {
                    if (manageBackground) GhostNewFreeBuffWindows(launchGhosts);
                    hwnd = FindFreeBuffWindow(null);
                    if (hwnd != IntPtr.Zero)
                    {
                        var tryRoot = TryRoot(hwnd);
                        if (tryRoot != null && FindComposer(tryRoot) != null) break;
                    }
                    Thread.Sleep(manageBackground ? 120 : 300);
                }
                if (manageBackground) GhostNewFreeBuffWindows(launchGhosts);
                if (hwnd == IntPtr.Zero)
                {
                    if (manageBackground)
                    {
                        foreach (var kv in launchGhosts) RestoreLaunchWindow(new IntPtr(kv.Key), kv.Value, true);
                    }
                    Console.WriteLine(JsonError("launch_timeout", "FreeBuff did not open in time. Open FreeBuff once, then try again."));
                    return 0;
                }
            }

            if (manageBackground)
            {
                try
                {
                    WindowState prior = LoadState(opts.StatePath);
                    if (prior != null && prior.Hwnd == hwnd.ToInt64() && IsWindow(hwnd) && prior.Ghosted && IsActivelyGhosted(hwnd))
                    {
                        st = prior;
                        reusedPrior = true;
                        if (opts.Session > 0) st.Session = opts.Session;
                        st.UserOpened = false;
                        GhostWindow(hwnd, st);
                        SaveState(opts.StatePath, st);
                    }
                    else
                    {
                        if (prior != null && prior.Hwnd != hwnd.ToInt64() && IsWindow(new IntPtr(prior.Hwnd)) && prior.Ghosted)
                            RestoreWindowState(new IntPtr(prior.Hwnd), prior);
                        if (started)
                        {
                            long origEx = 0;
                            launchGhosts.TryGetValue(hwnd.ToInt64(), out origEx);
                            st = CaptureWindowState(hwnd, true);
                            if (origEx != 0) st.OrigExStyle = origEx;
                            st.OrigShow = "hidden";
                            st.Session = opts.Session;
                            st.UserOpened = false;
                            GhostWindow(hwnd, st);
                            SaveState(opts.StatePath, st);
                        }
                        else
                        {
                            st = CaptureWindowState(hwnd, false);
                            if (opts.Session > 0) st.Session = opts.Session;
                            st.UserOpened = false;
                            bool userVisible = st.OrigShow == "normal" || st.OrigShow == "maximized";
                            if (userVisible)
                            {
                                // The window was already open on screen: keep it open and visible.
                                st.Ghosted = false;
                            }
                            else
                            {
                                GhostWindow(hwnd, st);
                            }
                            SaveState(opts.StatePath, st);
                        }
                    }
                }
                catch { }
            }

            var root = TryRoot(hwnd);
            if (root == null)
            {
                if (manageBackground && !reusedPrior)
                {
                    try { if (st != null) RestoreWindowState(hwnd, st); } catch { }
                    DeleteState(opts.StatePath);
                    try { if (priorStateText != null) File.WriteAllText(opts.StatePath, priorStateText, new UTF8Encoding(false)); } catch { }
                    if (started)
                    {
                        foreach (var kv in launchGhosts)
                        {
                            if (kv.Key == hwnd.ToInt64()) continue;
                            RestoreLaunchWindow(new IntPtr(kv.Key), kv.Value, true);
                        }
                    }
                }
                Console.WriteLine(JsonError("window_error", "Could not read the FreeBuff window."));
                return 0;
            }
            if (started && manageBackground)
            {
                foreach (var kv in launchGhosts)
                {
                    if (kv.Key == hwnd.ToInt64()) continue;
                    var other = new IntPtr(kv.Key);
                    if (!IsWindow(other)) continue;
                    RemoveGhostStyle(other, kv.Value);
                    ShowWindowAsync(other, SW_HIDE);
                }
            }

            Action failCleanup = () =>
            {
                if (!manageBackground) return;
                try
                {
                    if (reusedPrior)
                    {
                        if (priorStateText != null) File.WriteAllText(opts.StatePath, priorStateText, new UTF8Encoding(false));
                        return;
                    }
                    if (st != null && IsWindow(hwnd)) RestoreWindowState(hwnd, st);
                    DeleteState(opts.StatePath);
                    if (priorStateText != null) File.WriteAllText(opts.StatePath, priorStateText, new UTF8Encoding(false));
                }
                catch { }
            };

            // Wait for the message box to be ready.
            AutomationElement composer = null;
            var composerDeadline = DateTime.UtcNow.AddSeconds(started ? 12 : 4);
            while (DateTime.UtcNow < composerDeadline)
            {
                composer = FindComposer(root);
                if (composer != null) break;
                Thread.Sleep(200);
                root = TryRoot(hwnd) ?? root;
            }
            if (composer == null)
            {
                failCleanup();
                Console.WriteLine(JsonError("no_composer", "FreeBuff is not showing a message box. Open FreeBuff and sign in, then try again."));
                return 0;
            }

            // Never type over a draft someone is writing in FreeBuff, and never switch views
            // while a draft is sitting in the composer.
            if (HasDraft(root, composer))
            {
                failCleanup();
                Console.WriteLine(JsonError("draft", "FreeBuff already has an unsent draft. Clear it or send it from FreeBuff, then try again."));
                return 0;
            }

            bool fallbackToCurrent = false;
            string targetUsed = "current";

            if (opts.Target == "buffy")
            {
                if (IsBuffyComposer(composer))
                {
                    targetUsed = "buffy";
                }
                else
                {
                    var nav = FindBuffyNav(root);
                    if (nav != null)
                    {
                        if (!InvokeElement(nav))
                        {
                            // A second attempt after a short pause helps while the page is still hydrating.
                            Thread.Sleep(250);
                            nav = FindBuffyNav(root);
                            if (nav != null) InvokeElement(nav);
                        }
                        var buffyDeadline = DateTime.UtcNow.AddSeconds(8);
                        while (DateTime.UtcNow < buffyDeadline)
                        {
                            Thread.Sleep(220);
                            root = TryRoot(hwnd) ?? root;
                            var c = FindComposer(root);
                            if (c != null && IsBuffyComposer(c))
                            {
                                composer = c;
                                targetUsed = "buffy";
                                break;
                            }
                        }
                    }
                    if (targetUsed != "buffy")
                    {
                        composer = FindComposer(root) ?? composer;
                        targetUsed = "current";
                        fallbackToCurrent = true;
                    }
                }
            }
            else
            {
                targetUsed = IsBuffyComposer(composer) ? "buffy" : "current";
            }

            if (opts.DryRun)
            {
                failCleanup();
                Console.WriteLine("{\"ok\":true,\"dryRun\":true,\"targetUsed\":" + JsonString(targetUsed) + ",\"fallback\":" + (fallbackToCurrent ? "true" : "false") + ",\"started\":" + (started ? "true" : "false") + "}");
                return 0;
            }

            // Check again on the view we will actually send to (Buffy may hold its own draft).
            composer = FindComposer(root) ?? composer;
            if (HasDraft(root, composer))
            {
                failCleanup();
                Console.WriteLine(JsonError("draft", "FreeBuff already has an unsent draft. Clear it or send it from FreeBuff, then try again."));
                return 0;
            }

            IntPtr previousForeground = GetForegroundWindow();
            bool wasVisible = IsWindowVisible(hwnd);
            bool wasMinimized = IsIconic(hwnd);
            bool queued = false;
            bool sent = false;
            string failure = null;
            TranscriptSummary baseline = null;
            try { baseline = ReadTranscript(root, true); } catch { baseline = new TranscriptSummary(); }

            try
            {
                // Focus the composer, then activate FreeBuff if it is not in front.
                try { composer.SetFocus(); } catch { }
                if (GetForegroundWindow() != hwnd)
                {
                    if (!manageBackground)
                    {
                        if (!wasVisible) ShowWindowAsync(hwnd, SW_SHOW);
                        if (wasMinimized) ShowWindowAsync(hwnd, SW_RESTORE);
                    }
                    ForceForeground(hwnd, composer, true);
                }
                Thread.Sleep(90);

                // Focus may have refreshed the tree; get the live composer again.
                root = TryRoot(hwnd) ?? root;
                composer = FindComposerNamed(root, targetUsed == "buffy" ? "Buffy" : null) ?? FindComposer(root) ?? composer;

                IDataObject oldClipboard = null;
                try { oldClipboard = Clipboard.GetDataObject(); } catch { }
                bool clipboardSet = false;
                bool clipboardTouched = false;
                int attachedCount = 0;
                try
                {
                    // Attach images first. FreeBuff turns a pasted image into an attachment chip.
                    foreach (string imagePath in imagePaths)
                    {
                        clipboardTouched = true;
                        string attachError;
                        if (!PasteImageAttachment(hwnd, ref root, composer, imagePath, out attachError))
                        {
                            failure = attachError ?? "FreeBuff could not attach that image. Try again.";
                            break;
                        }
                        attachedCount++;
                    }

                    if (failure == null)
                    {
                        root = TryRoot(hwnd) ?? root;
                        composer = FindComposerNamed(root, targetUsed == "buffy" ? "Buffy" : null) ?? FindComposer(root) ?? composer;

                        bool hasText = !string.IsNullOrEmpty(text);
                        if (hasText)
                        {
                            SetClipboardText(text);
                            clipboardSet = true;
                            Thread.Sleep(45);
                            try { composer.SetFocus(); } catch { }
                            Thread.Sleep(35);

                            // Clear anything left in the composer, then paste with a real Ctrl+V so the
                            // editor's React state updates (setting the value through UIA does not).
                            // Keep attached images in place when they are already in the composer.
                            if (imagePaths.Count == 0 && CountPendingImageAttachments(root) == 0 && GetValue(composer) != GetPlaceholder(composer))
                            {
                                SendKeyCombo(VK_CONTROL, VK_A);
                                Thread.Sleep(35);
                                SendKey(0x2E, false, false); // Delete
                                Thread.Sleep(60);
                            }

                            SendKeyCombo(VK_CONTROL, VK_V);
                            Thread.Sleep(140);
                        }

                        root = TryRoot(hwnd) ?? root;
                        bool hasPendingImages = CountPendingImageAttachments(root) > 0;
                        AutomationElement sendButton = WaitForSendButton(root, 1800);
                        bool enterSent = false;
                        if (sendButton == null && (hasText || hasPendingImages || imagePaths.Count > 0))
                        {
                            // No send button is visible, so submit the same way the keyboard does.
                            SendKey(VK_RETURN, false, false);
                            enterSent = true;
                            Thread.Sleep(180);
                        }

                        // Clipboard no longer needed.
                        RestoreClipboard(oldClipboard);
                        clipboardSet = false;
                        clipboardTouched = false;

                        root = TryRoot(hwnd) ?? root;
                        sendButton = FindSendButton(root);
                        bool clickedSend = false;
                        if (sendButton != null)
                        {
                            string btnName = SafeName(sendButton);
                            queued = btnName.IndexOf("Queue", StringComparison.OrdinalIgnoreCase) >= 0;
                            clickedSend = InvokeElement(sendButton);
                        }
                        if (!clickedSend && !enterSent)
                        {
                            // Fall back to Enter when the send button does not accept the click.
                            try { composer.SetFocus(); } catch { }
                            Thread.Sleep(40);
                            SendKey(VK_RETURN, false, false);
                        }

                        // Confirm the composer emptied (the message and its images left the box).
                        var clearUntil = DateTime.UtcNow.AddMilliseconds(4500);
                        while (DateTime.UtcNow < clearUntil)
                        {
                            Thread.Sleep(90);
                            var liveRoot = TryRoot(hwnd);
                            if (liveRoot == null) continue;
                            var liveComposer = FindComposer(liveRoot);
                            var liveSend = FindSendButton(liveRoot);
                            if (CountPendingImageAttachments(liveRoot) > 0) continue;
                            if (liveComposer != null)
                            {
                                string val = GetValue(liveComposer);
                                bool textOk = !hasText || !ValuesMatch(val, text) || IsPlaceholder(liveComposer, val);
                                if (textOk && (liveSend == null || IsPlaceholder(liveComposer, val) || !ValuesMatch(val, text)))
                                {
                                    sent = true;
                                    break;
                                }
                            }
                            else
                            {
                                // View changed after sending; treat as sent if the send key is gone.
                                if (liveSend == null) { sent = true; break; }
                            }
                        }

                        if (!sent)
                        {
                            // One last Enter fallback while FreeBuff is still in front.
                            SendKey(VK_RETURN, false, false);
                            Thread.Sleep(550);
                            var liveRoot = TryRoot(hwnd);
                            var liveComposer = liveRoot != null ? FindComposer(liveRoot) : null;
                            bool textOk = !hasText || liveComposer == null || IsPlaceholder(liveComposer, GetValue(liveComposer)) || !ValuesMatch(GetValue(liveComposer), text);
                            bool imagesOk = liveRoot == null || CountPendingImageAttachments(liveRoot) == 0;
                            if (liveRoot == null || (textOk && imagesOk))
                            {
                                sent = true;
                            }
                            else
                            {
                                failure = "FreeBuff did not accept the message. Open FreeBuff and try again.";
                            }
                        }
                    }
                }
                finally
                {
                    if (clipboardSet || clipboardTouched) RestoreClipboard(oldClipboard);
                    if ((failure != null || !sent) && attachedCount > 0)
                    {
                        try { ClearPendingImageAttachments(hwnd, attachedCount); } catch { }
                    }
                }
            }
            catch (Exception ex)
            {
                failure = FriendlyError(ex);
            }
            finally
            {
                if (!manageBackground)
                {
                    // Legacy behavior when no background state file is given.
                    if (started)
                    {
                        Thread.Sleep(120);
                        ShowWindowAsync(hwnd, SW_HIDE);
                    }
                    else if (!wasVisible)
                    {
                        Thread.Sleep(100);
                        ShowWindowAsync(hwnd, SW_HIDE);
                    }
                    else if (wasMinimized)
                    {
                        Thread.Sleep(80);
                        ShowWindowAsync(hwnd, SW_MINIMIZE);
                    }
                }
                if (previousForeground != IntPtr.Zero && previousForeground != hwnd && IsWindow(previousForeground))
                {
                    // Restoring focus must never turn an already-sent message into an error.
                    try
                    {
                        Thread.Sleep(60);
                        ForceForeground(previousForeground, null, false);
                    }
                    catch { }
                }
            }

            if (failure != null)
            {
                failCleanup();
                Console.WriteLine(JsonError("send_failed", failure));
                return 0;
            }
            if (!sent)
            {
                failCleanup();
                Console.WriteLine(JsonError("send_failed", "FreeBuff did not accept the message. Open FreeBuff and try again."));
                return 0;
            }

            if (manageBackground && st != null) SaveState(opts.StatePath, st);

            var result = new StringBuilder();
            result.Append("{");
            result.Append("\"ok\":true");
            result.Append(",\"targetUsed\":").Append(JsonString(targetUsed));
            result.Append(",\"fallback\":").Append(fallbackToCurrent ? "true" : "false");
            result.Append(",\"queued\":").Append(queued ? "true" : "false");
            result.Append(",\"started\":").Append(started ? "true" : "false");
            result.Append(",\"assistantBefore\":").Append(baseline != null ? baseline.AssistantCount : 0);
            result.Append(",\"replyBefore\":").Append(JsonString(baseline != null ? baseline.Reply : ""));
            result.Append("}");
            Console.WriteLine(result.ToString());
            return 0;
        }

        // ---------------------------------------------------------------- FreeBuff discovery

        private static bool StartFreeBuff(string exe, bool background, out string error)
        {
            error = null;
            if (string.IsNullOrWhiteSpace(exe) || !File.Exists(exe))
            {
                error = "FreeBuff Desktop was not found on this PC. Install FreeBuff, then try again.";
                return false;
            }
            try
            {
                var psi = new ProcessStartInfo(exe);
                psi.WorkingDirectory = Path.GetDirectoryName(exe);
                psi.UseShellExecute = true;
                if (background)
                {
                    // Keep the FreeBuff page painting while Buffy holds its window invisible behind the scenes.
                    psi.Arguments = "--disable-background-timer-throttling --disable-renderer-backgrounding --disable-backgrounding-occluded-windows --disable-features=CalculateNativeWinOcclusion";
                }
                Process.Start(psi);
                return true;
            }
            catch (Exception ex)
            {
                error = "Could not start FreeBuff: " + ex.Message;
                return false;
            }
        }

        private static HashSet<int> FreeBuffProcessIds()
        {
            var pids = new HashSet<int>();
            foreach (var name in new[] { "Freebuff", "FreeBuff" })
            {
                try
                {
                    foreach (var p in Process.GetProcessesByName(name))
                    {
                        pids.Add(p.Id);
                        p.Dispose();
                    }
                }
                catch { }
            }
            return pids;
        }

        private static List<WindowInfo> FreeBuffWindows()
        {
            var pids = FreeBuffProcessIds();
            var list = new List<WindowInfo>();
            if (pids.Count == 0) return list;
            EnumWindows((hWnd, lParam) =>
            {
                uint pid;
                GetWindowThreadProcessId(hWnd, out pid);
                if (!pids.Contains((int)pid)) return true;
                var cls = new StringBuilder(256);
                GetClassName(hWnd, cls, cls.Capacity);
                if (!cls.ToString().StartsWith("Chrome_WidgetWin", StringComparison.OrdinalIgnoreCase)) return true;
                string title = GetTitle(hWnd);
                if (title.IndexOf("companion", StringComparison.OrdinalIgnoreCase) >= 0) return true;
                // Skip message-only / invisible helper windows with no class chrome.
                list.Add(new WindowInfo { Handle = hWnd, Pid = (int)pid, Title = title });
                return true;
            }, IntPtr.Zero);
            return list;
        }

        private static void GhostNewFreeBuffWindows(Dictionary<long, long> styles)
        {
            if (styles == null) return;
            try
            {
                foreach (var w in FreeBuffWindows())
                {
                    RECT r;
                    if (!GetWindowRect(w.Handle, out r)) continue;
                    if (r.Right - r.Left < 200 || r.Bottom - r.Top < 200) continue;
                    if (!IsWindowVisible(w.Handle) && string.IsNullOrEmpty(w.Title)) continue;
                    GhostLaunchWindow(w.Handle, styles);
                }
            }
            catch { }
        }

        private static IntPtr FindFreeBuffWindow(string titleLike)
        {
            var windows = FreeBuffWindows();
            if (windows.Count == 0) return IntPtr.Zero;
            // Prefer the window that actually holds a composer (works even when the app is hidden).
            foreach (var w in windows.OrderByDescending(w => w.Title.Length))
            {
                var root = TryRoot(w.Handle);
                if (root == null) continue;
                if (FindComposer(root) != null) return w.Handle;
            }
            foreach (var w in windows.OrderByDescending(w => w.Title.Length))
            {
                if (!string.IsNullOrEmpty(w.Title) && w.Title.IndexOf("Freebuff", StringComparison.OrdinalIgnoreCase) >= 0)
                    return w.Handle;
            }
            return windows[0].Handle;
        }

        private static string GetTitle(IntPtr hWnd)
        {
            var sb = new StringBuilder(512);
            GetWindowText(hWnd, sb, sb.Capacity);
            return sb.ToString();
        }

        // ---------------------------------------------------------------- UIA helpers

        private static AutomationElement TryRoot(IntPtr hwnd)
        {
            try { return AutomationElement.FromHandle(hwnd); }
            catch { return null; }
        }

        private static AutomationElement FindComposer(AutomationElement root)
        {
            if (root == null) return null;
            try
            {
                var cond = new PropertyCondition(AutomationElement.ClassNameProperty, "composer-input");
                var all = root.FindAll(TreeScope.Descendants, cond);
                foreach (AutomationElement el in all)
                {
                    try
                    {
                        if (!el.Current.IsEnabled) continue;
                        return el;
                    }
                    catch { }
                }
            }
            catch { }
            return null;
        }

        private static AutomationElement FindComposerNamed(AutomationElement root, string nameContains)
        {
            if (root == null) return null;
            try
            {
                var cond = new PropertyCondition(AutomationElement.ClassNameProperty, "composer-input");
                var all = root.FindAll(TreeScope.Descendants, cond);
                AutomationElement first = null;
                foreach (AutomationElement el in all)
                {
                    try
                    {
                        if (!el.Current.IsEnabled) continue;
                        if (first == null) first = el;
                        if (string.IsNullOrEmpty(nameContains) || el.Current.Name.IndexOf(nameContains, StringComparison.OrdinalIgnoreCase) >= 0)
                            return el;
                    }
                    catch { }
                }
                return first;
            }
            catch { return null; }
        }

        private static bool IsBuffyComposer(AutomationElement composer)
        {
            if (composer == null) return false;
            try { return composer.Current.Name.IndexOf("Buffy", StringComparison.OrdinalIgnoreCase) >= 0; }
            catch { return false; }
        }

        private static AutomationElement FindBuffyNav(AutomationElement root)
        {
            if (root == null) return null;
            try
            {
                var cond = new AndCondition(
                    new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button),
                    new PropertyCondition(AutomationElement.NameProperty, "Buffy"));
                var all = root.FindAll(TreeScope.Descendants, cond);
                foreach (AutomationElement el in all)
                {
                    try
                    {
                        string cls = el.Current.ClassName ?? "";
                        if (cls.IndexOf("shell-nav", StringComparison.OrdinalIgnoreCase) >= 0) return el;
                    }
                    catch { }
                }
                foreach (AutomationElement el in all)
                {
                    try
                    {
                        if (el.Current.IsEnabled) return el;
                    }
                    catch { }
                }
            }
            catch { }
            return null;
        }

        private static readonly Regex SendButtonName = new Regex(
            "^(Send message|Queue message|Send now|Save message|Send the suggested message|Start mission)$",
            RegexOptions.IgnoreCase | RegexOptions.Compiled);

        private static List<string> FindButtons(AutomationElement root)
        {
            var names = new List<string>();
            if (root == null) return names;
            try
            {
                var cond = new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button);
                var all = root.FindAll(TreeScope.Descendants, cond);
                foreach (AutomationElement el in all)
                {
                    try
                    {
                        string cls = el.Current.ClassName ?? "";
                        string name = el.Current.Name ?? "";
                        if (cls.IndexOf("send-key", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            name.IndexOf("Send message", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            name.IndexOf("Queue message", StringComparison.OrdinalIgnoreCase) >= 0 ||
                            name.IndexOf("Stop response", StringComparison.OrdinalIgnoreCase) >= 0)
                            names.Add(name + " | " + cls + " | enabled=" + el.Current.IsEnabled);
                    }
                    catch { }
                }
            }
            catch { }
            return names;
        }

        private static AutomationElement FindSendButton(AutomationElement root)
        {
            if (root == null) return null;
            try
            {
                var cond = new PropertyCondition(AutomationElement.ControlTypeProperty, ControlType.Button);
                var all = root.FindAll(TreeScope.Descendants, cond);
                AutomationElement fallback = null;
                foreach (AutomationElement el in all)
                {
                    try
                    {
                        if (!el.Current.IsEnabled) continue;
                        string cls = el.Current.ClassName ?? "";
                        string name = (el.Current.Name ?? "").Trim();
                        if (!SendButtonName.IsMatch(name)) continue;
                        if (cls.IndexOf("send-key", StringComparison.OrdinalIgnoreCase) >= 0) return el;
                        if (fallback == null) fallback = el;
                    }
                    catch { }
                }
                return fallback;
            }
            catch { return null; }
        }

        private static AutomationElement WaitForSendButton(AutomationElement root, int timeoutMs)
        {
            var until = DateTime.UtcNow.AddMilliseconds(timeoutMs);
            while (DateTime.UtcNow < until)
            {
                var liveRoot = root;
                var btn = FindSendButton(liveRoot);
                if (btn != null) return btn;
                Thread.Sleep(70);
            }
            return null;
        }

        private static string SafeName(AutomationElement el)
        {
            try { return el.Current.Name ?? ""; } catch { return ""; }
        }

        private static string GetValue(AutomationElement composer)
        {
            if (composer == null) return "";
            try
            {
                object pattern;
                if (composer.TryGetCurrentPattern(ValuePattern.Pattern, out pattern))
                    return ((ValuePattern)pattern).Current.Value ?? "";
            }
            catch { }
            return "";
        }

        private static string GetPlaceholder(AutomationElement composer)
        {
            string val = GetValue(composer);
            try
            {
                string help = composer.Current.HelpText ?? "";
                if (help.Length > 0 && help.Length < 200) return help;
            }
            catch { }
            return val;
        }

        private static bool IsPlaceholderValue(AutomationElement composer)
        {
            string val = GetValue(composer);
            return IsPlaceholder(composer, val);
        }

        private static bool IsPlaceholder(AutomationElement composer, string val)
        {
            if (string.IsNullOrEmpty(val)) return true;
            string help = "";
            try { help = composer.Current.HelpText ?? ""; } catch { }
            if (help.Length > 0 && val == help) return true;
            string trimmed = val.Trim();
            if (trimmed.StartsWith("Type a message")) return true;
            if (trimmed == "Ask Freebuff" || trimmed.StartsWith("Ask Freebuff…") || trimmed.StartsWith("Ask Freebuff...")) return true;
            if (trimmed == "Edit the queued message" || trimmed == "Follow up" || trimmed == "What should this mission achieve?") return true;
            if (trimmed == "Message Buffy" || trimmed == "Message Freebuff") return true;
            return false;
        }

        private static bool ValuesMatch(string a, string b)
        {
            if (a == null) a = "";
            if (b == null) b = "";
            return string.Equals(a.Replace("\r\n", "\n").Trim(), b.Replace("\r\n", "\n").Trim(), StringComparison.Ordinal);
        }

        private static bool ComposerLooksCleared(AutomationElement composer, string sentText)
        {
            if (composer == null) return true;
            string val = GetValue(composer);
            return !ValuesMatch(val, sentText);
        }

        private static bool InvokeElement(AutomationElement el)
        {
            if (el == null) return false;
            try
            {
                object pattern;
                if (el.TryGetCurrentPattern(InvokePattern.Pattern, out pattern))
                {
                    ((InvokePattern)pattern).Invoke();
                    return true;
                }
            }
            catch { }
            return false;
        }

        // ---------------------------------------------------------------- image attachments

        private static bool IsPendingAttachmentElement(string cls, string name)
        {
            cls = cls ?? "";
            name = (name ?? "").Trim();
            if (cls.IndexOf("attachment-image-remove", StringComparison.OrdinalIgnoreCase) >= 0) return true;
            if (cls.IndexOf("attachment-remove", StringComparison.OrdinalIgnoreCase) >= 0) return true;
            if (cls.IndexOf("attachment-gallery", StringComparison.OrdinalIgnoreCase) >= 0 &&
                Regex.IsMatch(cls, @"(^|\s)pending(\s|$)", RegexOptions.IgnoreCase)) return true;
            if (name.StartsWith("Remove image", StringComparison.OrdinalIgnoreCase)) return true;
            if (name.StartsWith("Remove attachment", StringComparison.OrdinalIgnoreCase)) return true;
            return false;
        }

        private static int CountPendingImageAttachments(AutomationElement root)
        {
            if (root == null) return 0;
            int count = 0;
            try
            {
                var all = root.FindAll(TreeScope.Descendants, Condition.TrueCondition);
                foreach (AutomationElement el in all)
                {
                    try
                    {
                        if (IsPendingAttachmentElement(el.Current.ClassName ?? "", el.Current.Name ?? "")) count++;
                    }
                    catch { }
                }
            }
            catch { }
            return count;
        }

        private static AutomationElement FindPendingRemoveTarget(AutomationElement root)
        {
            if (root == null) return null;
            try
            {
                var all = root.FindAll(TreeScope.Descendants, Condition.TrueCondition);
                foreach (AutomationElement el in all)
                {
                    try
                    {
                        string cls = el.Current.ClassName ?? "";
                        string name = (el.Current.Name ?? "").Trim();
                        bool removeClass = cls.IndexOf("attachment-image-remove", StringComparison.OrdinalIgnoreCase) >= 0 ||
                                           cls.IndexOf("attachment-remove", StringComparison.OrdinalIgnoreCase) >= 0;
                        bool removeName = name.StartsWith("Remove image", StringComparison.OrdinalIgnoreCase) ||
                                          name.StartsWith("Remove attachment", StringComparison.OrdinalIgnoreCase);
                        if (removeClass || removeName) return el;
                    }
                    catch { }
                }
            }
            catch { }
            return null;
        }

        private static void ClearPendingImageAttachments(IntPtr hwnd, int maxToRemove)
        {
            int removed = 0;
            var deadline = DateTime.UtcNow.AddMilliseconds(2600);
            while (removed < maxToRemove && DateTime.UtcNow < deadline)
            {
                var root = TryRoot(hwnd);
                if (root == null) break;
                int before = CountPendingImageAttachments(root);
                AutomationElement target = FindPendingRemoveTarget(root);
                if (target == null) break;
                bool clicked = InvokeElement(target);
                if (!clicked)
                {
                    try
                    {
                        target.SetFocus();
                        Thread.Sleep(40);
                        SendKey(VK_RETURN, false, false);
                    }
                    catch { }
                }
                removed++;
                // Wait for the chip to disappear before touching the next one.
                var waitUntil = DateTime.UtcNow.AddMilliseconds(650);
                while (DateTime.UtcNow < waitUntil)
                {
                    Thread.Sleep(70);
                    var live = TryRoot(hwnd);
                    if (live != null && CountPendingImageAttachments(live) < before) break;
                }
            }
        }

        private static bool PasteImageAttachment(IntPtr hwnd, ref AutomationElement root, AutomationElement composer, string path, out string error)
        {
            error = null;
            string label = "image";
            try { label = Path.GetFileName(path); } catch { }
            if (string.IsNullOrEmpty(label)) label = "image";
            long length = 0;
            try { length = new FileInfo(path).Length; } catch { }
            if (length <= 0 || length > 15 * 1024 * 1024)
            {
                error = "Each image must be 10 MB or smaller.";
                return false;
            }
            Image image;
            try { image = Image.FromFile(path); }
            catch
            {
                error = "Could not read " + label + ". Use a PNG, JPG, GIF, or BMP image.";
                return false;
            }
            using (image)
            {
                int before = CountPendingImageAttachments(root);
                bool hadSend = FindSendButton(root) != null;
                try { SetClipboardImage(image); }
                catch
                {
                    error = "The clipboard is busy. Please try again.";
                    return false;
                }
                Thread.Sleep(85);
                try { composer.SetFocus(); } catch { }
                Thread.Sleep(40);
                // Paste once. Retrying a slow paste makes FreeBuff add the image more than once.
                SendKeyCombo(VK_CONTROL, VK_V);
                var until = DateTime.UtcNow.AddMilliseconds(5000);
                while (DateTime.UtcNow < until)
                {
                    Thread.Sleep(150);
                    var live = TryRoot(hwnd) ?? root;
                    root = live;
                    if (CountPendingImageAttachments(live) > before) return true;
                    // The send/queue key appears once the composer has an attachment.
                    if (!hadSend && FindSendButton(live) != null) return true;
                    var liveComposer = FindComposer(live) ?? composer;
                    string val = GetValue(liveComposer);
                    if (!string.IsNullOrEmpty(val) && !IsPlaceholder(liveComposer, val)) return true;
                }
                // A busy FreeBuff window can show the chip after this wait. Never paste twice.
                return true;
            }
        }

        private static void SetClipboardImage(Image image)
        {
            var data = new DataObject();
            data.SetData(DataFormats.Bitmap, true, image);
            try
            {
                using (var ms = new MemoryStream())
                {
                    image.Save(ms, ImageFormat.Png);
                    data.SetData("PNG", false, new MemoryStream(ms.ToArray()));
                }
            }
            catch { }
            Clipboard.SetDataObject(data, true, 5, 40);
        }

        // ---------------------------------------------------------------- keyboard / clipboard

        private static void SetClipboardText(string text)
        {
            Clipboard.SetDataObject(new DataObject(DataFormats.UnicodeText, text), true, 4, 40);
        }

        private static void RestoreClipboard(IDataObject oldData)
        {
            try
            {
                if (oldData != null) Clipboard.SetDataObject(oldData, true, 3, 30);
                else Clipboard.Clear();
            }
            catch { }
        }

        private static void SendKeyCombo(byte modifier, byte key)
        {
            byte scanMod = (byte)MapVirtualKey(modifier, 0);
            byte scanKey = (byte)MapVirtualKey(key, 0);
            keybd_event(modifier, scanMod, 0, UIntPtr.Zero);
            Thread.Sleep(25);
            keybd_event(key, scanKey, 0, UIntPtr.Zero);
            Thread.Sleep(25);
            keybd_event(key, scanKey, KEYEVENTF_KEYUP, UIntPtr.Zero);
            Thread.Sleep(20);
            keybd_event(modifier, scanMod, KEYEVENTF_KEYUP, UIntPtr.Zero);
        }

        private static void SendKey(byte vk, bool extended, bool up)
        {
            byte scan = (byte)MapVirtualKey(vk, 0);
            uint flags = (up ? KEYEVENTF_KEYUP : 0) | (extended ? 0x0001u : 0);
            keybd_event(vk, scan, flags, UIntPtr.Zero);
        }

        // ---------------------------------------------------------------- window activation

        private static void ForceForeground(IntPtr target, AutomationElement focusEl, bool showFirst)
        {
            if (target == IntPtr.Zero) return;
            IntPtr fg = GetForegroundWindow();
            if (fg == target)
            {
                if (focusEl != null) { try { focusEl.SetFocus(); } catch { } }
                return;
            }

            uint dummy;
            uint fgThread = fg != IntPtr.Zero ? GetWindowThreadProcessId(fg, out dummy) : 0;
            uint targetThread = GetWindowThreadProcessId(target, out dummy);
            uint curThread = GetCurrentThreadId();
            bool attachedFg = false, attachedTarget = false;
            try
            {
                if (fgThread != 0 && fgThread != curThread) attachedFg = AttachThreadInput(curThread, fgThread, true);
                if (targetThread != 0 && targetThread != curThread) attachedTarget = AttachThreadInput(curThread, targetThread, true);
                if (showFirst)
                {
                    if (IsIconic(target)) ShowWindowAsync(target, SW_RESTORE);
                    else if (!IsWindowVisible(target)) ShowWindowAsync(target, SW_SHOW);
                }
                BringWindowToTop(target);
                SetForegroundWindow(target);
            }
            finally
            {
                if (attachedFg) AttachThreadInput(curThread, fgThread, false);
                if (attachedTarget) AttachThreadInput(curThread, targetThread, false);
            }

            Thread.Sleep(50);
            if (GetForegroundWindow() != target)
            {
                // Alt-tap plus SetForegroundWindow is the classic way around the foreground lock.
                keybd_event(VK_MENU, (byte)MapVirtualKey(VK_MENU, 0), 0, UIntPtr.Zero);
                keybd_event(VK_MENU, (byte)MapVirtualKey(VK_MENU, 0), KEYEVENTF_KEYUP, UIntPtr.Zero);
                Thread.Sleep(30);
                SetForegroundWindow(target);
                Thread.Sleep(40);
            }
            if (focusEl != null)
            {
                try { focusEl.SetFocus(); } catch { }
            }
        }

        // ---------------------------------------------------------------- JSON / errors

        private static string FriendlyError(Exception ex)
        {
            if (ex is ElementNotAvailableException) return "The FreeBuff window changed while sending. Please try again.";
            if (ex is InvalidOperationException && ex.Message.IndexOf("clipboard", StringComparison.OrdinalIgnoreCase) >= 0)
                return "The clipboard is busy. Please try again.";
            return ex.Message;
        }

        private static string JsonError(string code, string message)
        {
            return "{\"ok\":false,\"code\":" + JsonString(code) + ",\"error\":" + JsonString(message ?? "Something went wrong.") + "}";
        }

        private static string JsonString(string s)
        {
            if (s == null) return "\"\"";
            var sb = new StringBuilder(s.Length + 8);
            sb.Append('"');
            foreach (char c in s)
            {
                switch (c)
                {
                    case '\\': sb.Append("\\\\"); break;
                    case '"': sb.Append("\\\""); break;
                    case '\n': sb.Append("\\n"); break;
                    case '\r': sb.Append("\\r"); break;
                    case '\t': sb.Append("\\t"); break;
                    default:
                        if (c < 0x20) sb.Append("\\u").Append(((int)c).ToString("x4"));
                        else sb.Append(c);
                        break;
                }
            }
            sb.Append('"');
            return sb.ToString();
        }
    }
}

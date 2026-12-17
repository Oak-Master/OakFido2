using System;
using System.Collections.Generic;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Threading;

static class OakConf {
    static readonly Dictionary<string, string> Mime = new Dictionary<string, string>(StringComparer.OrdinalIgnoreCase) {
        { ".html", "text/html; charset=utf-8" },
        { ".htm",  "text/html; charset=utf-8" },
        { ".css",  "text/css; charset=utf-8" },
        { ".js",   "application/javascript; charset=utf-8" },
        { ".json", "application/json; charset=utf-8" },
        { ".enc",  "application/json; charset=utf-8" },
        { ".zip",  "application/zip" }
    };

    [STAThread]
    static void Main() {
        string baseDir = AppDomain.CurrentDomain.BaseDirectory;
        string appDir = Path.Combine(baseDir, "APP");
        if (!Directory.Exists(appDir)) appDir = baseDir;

        var listener = new HttpListener();
        listener.Prefixes.Add("http://localhost:8765/");
        try {
            listener.Start();
        } catch {
            Process.Start(new ProcessStartInfo("http://localhost:8765/") { UseShellExecute = true });
            return;
        }

        Process.Start(new ProcessStartInfo("http://localhost:8765/") { UseShellExecute = true });

        DateTime? shutdownAt = null;
        while (listener.IsListening) {
            var ar = listener.BeginGetContext(null, null);
            while (!ar.AsyncWaitHandle.WaitOne(350)) {
                if (shutdownAt.HasValue && DateTime.UtcNow >= shutdownAt.Value) {
                    listener.Stop();
                    return;
                }
            }

            HttpListenerContext ctx;
            try { ctx = listener.EndGetContext(ar); }
            catch { break; }

            string rel = ctx.Request.Url.AbsolutePath.TrimStart('/');
            if (string.Equals(rel, "__shutdown", StringComparison.OrdinalIgnoreCase)) {
                shutdownAt = DateTime.UtcNow.AddSeconds(2);
                ctx.Response.StatusCode = 204;
                ctx.Response.Close();
                continue;
            }
            shutdownAt = null;

            if (string.IsNullOrEmpty(rel)) rel = "index.html";
            string safeRel = rel.Replace('/', Path.DirectorySeparatorChar);
            string file = Path.Combine(appDir, safeRel);
            if (!File.Exists(file) && string.Equals(rel, "index.html", StringComparison.OrdinalIgnoreCase)) {
                file = Path.Combine(appDir, "INDEX.HTM");
            }

            if (File.Exists(file)) {
                string ext = Path.GetExtension(file);
                string ctype;
                ctx.Response.ContentType = Mime.TryGetValue(ext, out ctype) ? ctype : "application/octet-stream";
                byte[] bytes = File.ReadAllBytes(file);
                ctx.Response.ContentLength64 = bytes.Length;
                ctx.Response.OutputStream.Write(bytes, 0, bytes.Length);
            } else {
                ctx.Response.StatusCode = 404;
            }
            ctx.Response.Close();
        }
    }
}

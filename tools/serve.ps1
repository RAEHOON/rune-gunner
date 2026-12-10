# PC 브라우저에서 게임을 바로 돌려 보기 위한 아주 작은 웹 서버 (http://localhost:8766)
$root = Join-Path $PSScriptRoot "..\app\src\main\assets\game" | Resolve-Path
$listener = New-Object System.Net.HttpListener
$listener.Prefixes.Add("http://localhost:8766/")
$listener.Start()
Write-Host "serving $root on http://localhost:8766/"
$types = @{ ".html" = "text/html; charset=utf-8"; ".js" = "text/javascript; charset=utf-8"; ".css" = "text/css; charset=utf-8"; ".png" = "image/png" }
while ($listener.IsListening) {
    $ctx = $listener.GetContext()
    try {
        $rel = [Uri]::UnescapeDataString($ctx.Request.Url.AbsolutePath.TrimStart("/"))
        if ($rel -eq "") { $rel = "index.html" }
        $path = Join-Path $root $rel
        if ((Test-Path $path -PathType Leaf) -and ((Resolve-Path $path).Path.StartsWith($root.Path))) {
            $bytes = [IO.File]::ReadAllBytes($path)
            $ext = [IO.Path]::GetExtension($path)
            if ($types.ContainsKey($ext)) { $ctx.Response.ContentType = $types[$ext] }
            $ctx.Response.Headers.Add("Cache-Control", "no-store")
            $ctx.Response.OutputStream.Write($bytes, 0, $bytes.Length)
        } else { $ctx.Response.StatusCode = 404 }
    } catch { $ctx.Response.StatusCode = 500 }
    $ctx.Response.Close()
}

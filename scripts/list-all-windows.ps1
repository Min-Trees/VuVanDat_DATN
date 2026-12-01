Add-Type @'
using System;
using System.Runtime.InteropServices;
using System.Text;

public class WinList {
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll")]
    public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("user32.dll")]
    public static extern bool IsWindowVisible(IntPtr hWnd);
}
'@

$results = @()
[WinList]::EnumWindows({
    param($hwnd, $lparam)
    if ([WinList]::IsWindowVisible($hwnd)) {
        $sb = New-Object System.Text.StringBuilder 256
        [WinList]::GetWindowText($hwnd, $sb, $sb.Capacity) | Out-Null
        $title = $sb.ToString()
        if ($title.Trim() -ne "") {
            [uint32]$procId = 0
            [WinList]::GetWindowThreadProcessId($hwnd, [ref]$procId) | Out-Null
            $p = Get-Process -Id $procId -ErrorAction SilentlyContinue
            $pName = if ($p) { $p.ProcessName } else { "Unknown" }
            Write-Host "$procId | $pName | $title"
        }
    }
    return $true
}, [IntPtr]::Zero) | Out-Null

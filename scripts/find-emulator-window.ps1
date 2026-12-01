Add-Type @'
using System;
using System.Runtime.InteropServices;
using System.Text;

public class WinUtils {
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);

    [DllImport("user32.dll")]
    public static extern uint GetWindowThreadProcessId(IntPtr hWnd, out uint lpdwProcessId);

    [DllImport("user32.dll")]
    public static extern int GetWindowText(IntPtr hWnd, StringBuilder lpString, int nMaxCount);

    [DllImport("user32.dll")]
    public static extern bool IsWindowVisible(IntPtr hWnd);

    [DllImport("user32.dll")]
    public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);

    [DllImport("user32.dll")]
    public static extern bool SetForegroundWindow(IntPtr hWnd);
}
'@

$procs = Get-Process -Name "qemu*", "emulator*" -ErrorAction SilentlyContinue
$targetPids = $procs | Select-Object -ExpandProperty Id

Write-Host "Found PIDs: $($targetPids -join ', ')"

[WinUtils]::EnumWindows({
    param($hwnd, $lparam)
    [uint32]$procId = 0
    [WinUtils]::GetWindowThreadProcessId($hwnd, [ref]$procId)
    if ($procId -in $targetPids) {
        $sb = New-Object System.Text.StringBuilder 256
        [WinUtils]::GetWindowText($hwnd, $sb, $sb.Capacity) | Out-Null
        $visible = [WinUtils]::IsWindowVisible($hwnd)
        $title = $sb.ToString()
        Write-Host "HWND: $hwnd | PID: $procId | Visible: $visible | Title: '$title'"
        if ($title -ne "") {
            Write-Host "  -> Bringing '$title' to foreground (SW_RESTORE=9, SW_SHOW=5)..." -ForegroundColor Green
            [WinUtils]::ShowWindow($hwnd, 9)
            [WinUtils]::ShowWindow($hwnd, 5)
            [WinUtils]::SetForegroundWindow($hwnd)
        }
    }
    return $true
}, [IntPtr]::Zero) | Out-Null

Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
using System.Text;

public class Win32 {
    [DllImport("user32.dll")]
    public static extern bool EnumWindows(EnumWindowsProc lpEnumFunc, IntPtr lParam);
    public delegate bool EnumWindowsProc(IntPtr hWnd, IntPtr lParam);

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
"@

$emuPids = (Get-Process -Name qemu-system-x86_64, emulator -ErrorAction SilentlyContinue).Id
Write-Host "Target PIDs: $($emuPids -join ', ')"

[Win32]::EnumWindows([Win32+EnumWindowsProc]{
    param($hwnd, $lparam)
    $pId = 0
    [Win32]::GetWindowThreadProcessId($hwnd, [ref]$pId)
    if ($pId -in $emuPids) {
        $sb = New-Object System.Text.StringBuilder 256
        [Win32]::GetWindowText($hwnd, $sb, 256)
        $title = $sb.ToString()
        $vis = [Win32]::IsWindowVisible($hwnd)
        Write-Host "HWND: $hwnd | PID: $pId | Visible: $vis | Title: '$title'"
        if ($title -ne "") {
            [Win32]::ShowWindow($hwnd, 9) # SW_RESTORE
            [Win32]::SetForegroundWindow($hwnd)
        }
    }
    return $true
}, [IntPtr]::Zero)

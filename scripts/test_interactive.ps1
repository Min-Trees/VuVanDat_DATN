$shell = New-Object -ComObject Shell.Application
$shell.ShellExecute("notepad.exe", "", "", "open", 1)
Start-Sleep -Seconds 2
$np = Get-Process notepad -ErrorAction SilentlyContinue
if ($np) {
    Write-Host "Notepad PID: $($np.Id), MainWindowTitle: '$($np.MainWindowTitle)'"
    $np | Stop-Process -Force
} else {
    Write-Host "Notepad not started"
}

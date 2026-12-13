import { spawnSync } from 'node:child_process';

// Windows 7's PowerShell 2.0 has neither ConvertFrom-Json nor Set-Clipboard.
// Pass UTF-16 paths as data, and use the .NET clipboard API in an STA process.
export const WINDOWS_FILE_CLIPBOARD_SCRIPT = `
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
$decoded = [System.Text.Encoding]::Unicode.GetString([System.Convert]::FromBase64String($env:COPYCAT_CLIPBOARD_PATHS))
$paths = New-Object System.Collections.Specialized.StringCollection
foreach ($path in $decoded.Split([char]0)) { [void]$paths.Add($path) }
[System.Windows.Forms.Clipboard]::SetFileDropList($paths)
$actual = [System.Windows.Forms.Clipboard]::GetFileDropList()
if ($actual.Count -ne $paths.Count) { throw 'Clipboard file list was not updated' }
for ($i = 0; $i -lt $paths.Count; $i++) {
  if ($actual[$i] -cne $paths[$i]) { throw 'Clipboard file list was not updated' }
}
`;

export function writeWindowsFilePaths(paths: string[]): void {
  if (paths.length === 0 || paths.some((path) => !path || path.includes('\0'))) {
    throw new Error('Cannot copy an empty or invalid file list');
  }
  const result = spawnSync(
    'powershell.exe',
    ['-NoLogo', '-NoProfile', '-NonInteractive', '-STA', '-Command', WINDOWS_FILE_CLIPBOARD_SCRIPT],
    {
      env: {
        ...process.env,
        COPYCAT_CLIPBOARD_PATHS: Buffer.from(paths.join('\0'), 'utf16le').toString('base64'),
      },
      windowsHide: true,
      timeout: 10_000,
    },
  );
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error('PowerShell failed to copy file paths to clipboard');
}

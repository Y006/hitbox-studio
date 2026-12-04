# Bootstrap only; application logic remains in backend/.
$ErrorActionPreference = 'Stop'
$forwardedArgs = @($args)
$exitCode = 1
$useColor = -not [Console]::IsOutputRedirected -and -not (Test-Path Env:NO_COLOR) -and $env:CLICOLOR -ne '0' -and $env:TERM -ne 'dumb' -and $forwardedArgs -notcontains '--no-color'

function Write-Status([string]$Message) {
    if ($useColor) { Write-Host $Message -ForegroundColor Cyan }
    else { Write-Host $Message }
}

function Find-Python {
    $candidates = @()
    foreach ($name in @('py', 'python', 'python3')) {
        $command = Get-Command $name -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if (-not $command) { continue }
        # Skip Store aliases that open a UI instead of running an interpreter.
        if ($name -ne 'py' -and $command.Source -match '\\Microsoft\\WindowsApps\\python3?\.exe$') { continue }
        $prefix = @()
        if ($name -eq 'py') { $prefix = @('-3') }
        $candidates += [pscustomobject]@{ Path = $command.Source; Prefix = $prefix }
    }
    if ($env:LOCALAPPDATA) {
        $candidates += [pscustomobject]@{ Path = (Join-Path $env:LOCALAPPDATA 'Programs\Python\Python314\python.exe'); Prefix = @() }
    }
    foreach ($candidate in $candidates) {
        if (-not (Test-Path -LiteralPath $candidate.Path -PathType Leaf)) { continue }
        try {
            $prefix = @($candidate.Prefix)
            & $candidate.Path @prefix -I -S -c 'import sys; sys.exit(0 if sys.version_info >= (3, 10) else 1)' *> $null
            if ($LASTEXITCODE -eq 0) { return $candidate }
        } catch { continue }
    }
    return $null
}

Push-Location $PSScriptRoot
try {
    $python = Find-Python
    if (-not $python) {
        Write-Status 'Hitbox 环境准备'
        Write-Host "  $PSScriptRoot`n"
        Write-Status '没有找到可用的 Python 3.10 或更新版本。'
        $winget = Get-Command winget -CommandType Application -ErrorAction SilentlyContinue | Select-Object -First 1
        if (-not $winget) {
            Write-Status '未检测到 WinGet，当前无法自动安装 Python。'
            Write-Host '  请从 https://www.python.org/downloads/windows/ 安装后，重新运行本脚本。'
            exit 1
        }
        Write-Host '  安装方式：WinGet 安装 Python 3.14（当前用户）。'
        if ([Console]::IsInputRedirected -or [Console]::IsOutputRedirected -or -not [Environment]::UserInteractive) {
            Write-Status '当前为非交互环境，未执行安装。请在终端重新运行并确认。'
            exit 1
        }
        while ($true) {
            Write-Status '按 Enter 同意包及源协议、安装 Python 并继续，输入 q 取消。'
            $choice = Read-Host '  选择'
            if ($null -eq $choice -or $choice.Trim().ToLowerInvariant() -eq 'q') {
                Write-Status '已取消，未执行安装。'
                exit 130
            }
            if ($choice.Trim() -eq '') { break }
            Write-Status '请按 Enter 或输入 q。'
        }
        Write-Status '正在安装 Python…'
        $originalColor = $Host.UI.RawUI.ForegroundColor
        try {
            if ($useColor) { $Host.UI.RawUI.ForegroundColor = 'DarkGray' }
            & $winget.Source install --id Python.Python.3.14 --exact --source winget --scope user --accept-package-agreements --accept-source-agreements --disable-interactivity
            $installStatus = $LASTEXITCODE
        } finally {
            if ($useColor) { $Host.UI.RawUI.ForegroundColor = $originalColor }
        }
        if ($installStatus -ne 0) {
            Write-Status "Python 安装未完成（退出码 $installStatus），请根据上方提示处理后重新运行。"
            exit 1
        }
        # Refresh this process only so a newly installed interpreter is immediately usable.
        $env:PATH = @([Environment]::GetEnvironmentVariable('Path', 'User'), [Environment]::GetEnvironmentVariable('Path', 'Machine'), $env:PATH) -join ';'
        $python = Find-Python
        if (-not $python) {
            Write-Status '安装命令已结束，但 Python 仍不可用。请重新打开终端后再试。'
            exit 1
        }
        Write-Status 'Python 已就绪，继续运行。'
    }
    $prefix = @($python.Prefix)
    & $python.Path @prefix -m backend @forwardedArgs
    $exitCode = $LASTEXITCODE
} catch {
    Write-Status ('未完成：' + $_.Exception.Message)
    $exitCode = 1
} finally {
    Pop-Location
}
exit $exitCode

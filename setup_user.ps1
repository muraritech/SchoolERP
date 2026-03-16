# ============================================================================
# PowerShell Script to Create SQL Server Authentication User
# School ERP Database Setup
# ============================================================================

# Configuration
$SQLServer = "VAARADHI007"
$SQLDatabase = "SchoolERP"
$Username = "sa"  # Change this if using different admin user
$SqlScriptPath = ".\create_sql_user.sql"

Write-Host "========================================" -ForegroundColor Cyan
Write-Host "SQL Server User Creation Script" -ForegroundColor Cyan
Write-Host "========================================" -ForegroundColor Cyan
Write-Host ""

# Check if SQL script exists
if (-not (Test-Path $SqlScriptPath)) {
    Write-Host "ERROR: SQL script not found at ${SqlScriptPath}" -ForegroundColor Red
    Write-Host "Please ensure create_sql_user.sql exists in the current directory" -ForegroundColor Red
    exit 1
}

# Check if sqlcmd is available
$sqlcmdPath = Get-Command sqlcmd -ErrorAction SilentlyContinue
if (-not $sqlcmdPath) {
    Write-Host "ERROR: sqlcmd not found in PATH" -ForegroundColor Red
    Write-Host "Please ensure SQL Server tools are installed and added to PATH" -ForegroundColor Red
    exit 1
}

Write-Host "Connecting to SQL Server: $SQLServer" -ForegroundColor Green
Write-Host "Target Database: $SQLDatabase" -ForegroundColor Green
Write-Host ""

# Prompt for password
$Password = Read-Host -AsSecureString -Prompt "Enter SQL Server SA password"
$PlainPassword = [System.Runtime.InteropServices.Marshal]::PtrToStringAuto([System.Runtime.InteropServices.Marshal]::SecureStringToCoTaskMemUnicode($Password))

# Execute the SQL script
Write-Host "Executing SQL script..." -ForegroundColor Yellow
try {
    sqlcmd -S $SQLServer -U $Username -P $PlainPassword -i $SqlScriptPath -v DatabaseName=$SQLDatabase
    
    if ($LASTEXITCODE -eq 0) {
        Write-Host ""
        Write-Host "========================================" -ForegroundColor Green
        Write-Host "SUCCESS: SQL user created successfully!" -ForegroundColor Green
        Write-Host "========================================" -ForegroundColor Green
        Write-Host ""
        Write-Host "Connection Details:" -ForegroundColor Cyan
        Write-Host "  Server: $SQLServer"
        Write-Host "  Database: $SQLDatabase"
        Write-Host "  Username: erp_user"
        Write-Host "  Password: p@ssw0rd123!"
        Write-Host ""
    }
    else {
        Write-Host "ERROR: Script execution failed with exit code $LASTEXITCODE" -ForegroundColor Red
        exit 1
    }
}
catch {
    Write-Host "ERROR: Failed to execute script: $_" -ForegroundColor Red
    exit 1
}

# Clear the password from memory
Remove-Variable PlainPassword -Force
Remove-Variable Password -Force

Write-Host "Script execution completed." -ForegroundColor Green

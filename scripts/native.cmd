:; exec bash scripts/native-linux.sh "$@"
@echo off
powershell.exe -NoProfile -ExecutionPolicy RemoteSigned -File "%~dp0native.ps1" %*
exit /b %errorlevel%

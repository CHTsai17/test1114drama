@echo off
cd /d "%~dp0"

echo 正在啟動本機伺服器並為您開啟瀏覽器...
start http://localhost:8000

python run.py
if errorlevel 1 (
    echo.
    echo [提示] 執行發生問題，請確認 Python 是否正常安裝。
    pause
)

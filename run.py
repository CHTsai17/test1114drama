import http.server
import socketserver
import threading
import time
import os
import sys

# 確保工作目錄為當前腳本所在的專案資料夾
os.chdir(os.path.dirname(os.path.abspath(__file__)))

PORT = 8000

def open_browser(port):
    time.sleep(0.5)
    try:
        if os.name == 'nt':
            # Windows 原生指令，100% 能成功喚起預設瀏覽器
            os.system(f'start http://localhost:{port}')
        else:
            import webbrowser
            webbrowser.open(f'http://localhost:{port}')
    except Exception as e:
        print(f"自動開啟瀏覽器失敗，請手動開啟：http://localhost:{port}")

print("=" * 55)
print(" ☕ 韓劇觀影手帳 (K-Drama Journal) 本機伺服器運作中...")
print(f" 🌐 網址：http://localhost:{PORT}")
print(" 💡 提示：在小黑窗按下鍵盤 [Ctrl + C] 即可停止伺服器")
print("=" * 55)

Handler = http.server.SimpleHTTPRequestHandler

def start_server(port):
    try:
        threading.Thread(target=open_browser, args=(port,), daemon=True).start()
        with socketserver.TCPServer(("", port), Handler) as httpd:
            httpd.serve_forever()
    except OSError:
        fallback_port = 8080
        print(f"\n⚠️ 通訊埠 {port} 已被佔用，自動改用 http://localhost:{fallback_port}")
        threading.Thread(target=open_browser, args=(fallback_port,), daemon=True).start()
        with socketserver.TCPServer(("", fallback_port), Handler) as httpd:
            httpd.serve_forever()
    except KeyboardInterrupt:
        print("\n\n伺服器已安全停止，下次追劇見！👋\n")
        sys.exit(0)

if __name__ == "__main__":
    start_server(PORT)

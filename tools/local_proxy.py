#!/usr/bin/env python3
"""Local CONNECT forwarder for browser egress (sandbox helper).

Chromium does not send pre-emptive Proxy-Authorization on CONNECT, so the
sandbox's authenticated egress proxy rejects its tunnels (Playwright's
built-in proxy auth hits the same failure). This forwarder listens on 127.0.0.1:18080, accepts CONNECT requests from the browser,
re-issues them upstream with Proxy-Authorization, and pipes bytes both ways.

Credentials come from the ``https_proxy`` environment variable and are never
stored in this file or the repo. Only needed in this sandbox; on a normal
machine run the suite without it (see README).

Usage:
    python3 tools/local_proxy.py          # foreground; Ctrl-C to stop
"""

import base64
import os
import socket
import threading
import urllib.parse

LISTEN_HOST = "127.0.0.1"
LISTEN_PORT = 18080
BUF = 65536


def upstream_settings():
    url = urllib.parse.urlparse(os.environ["https_proxy"])
    auth = base64.b64encode(
        f"{url.username}:{url.password}".encode()
    ).decode()
    return url.hostname, url.port or 3128, auth


def pipe(src, dst):
    try:
        while True:
            data = src.recv(BUF)
            if not data:
                break
            dst.sendall(data)
    except OSError:
        pass
    finally:
        try:
            dst.shutdown(socket.SHUT_WR)
        except OSError:
            pass


def handle(client):
    try:
        client.settimeout(30)
        request = b""
        while b"\r\n\r\n" not in request:
            chunk = client.recv(BUF)
            if not chunk:
                return
            request += chunk
        first_line = request.split(b"\r\n", 1)[0].decode("latin-1")
        parts = first_line.split()
        if len(parts) < 2 or parts[0] != "CONNECT":
            client.sendall(b"HTTP/1.1 405 Method Not Allowed\r\n\r\n")
            return
        target = parts[1]
        host, port, auth = upstream_settings()
        upstream = socket.create_connection((host, port), timeout=30)
        upstream.sendall(
            f"CONNECT {target} HTTP/1.1\r\n"
            f"Host: {target}\r\n"
            f"Proxy-Authorization: Basic {auth}\r\n\r\n".encode("latin-1")
        )
        response = b""
        while b"\r\n\r\n" not in response:
            chunk = upstream.recv(BUF)
            if not chunk:
                return
            response += chunk
        if b" 200 " not in response.split(b"\r\n", 1)[0]:
            client.sendall(b"HTTP/1.1 502 Bad Gateway\r\n\r\n")
            upstream.close()
            return
        client.sendall(b"HTTP/1.1 200 Connection Established\r\n\r\n")
        client.settimeout(None)
        upstream.settimeout(None)
        t1 = threading.Thread(target=pipe, args=(client, upstream), daemon=True)
        t2 = threading.Thread(target=pipe, args=(upstream, client), daemon=True)
        t1.start()
        t2.start()
        t1.join()
        t2.join()
    except OSError:
        pass
    finally:
        try:
            client.close()
        except OSError:
            pass


def main():
    server = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    server.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    server.bind((LISTEN_HOST, LISTEN_PORT))
    server.listen(50)
    print(f"CONNECT forwarder listening on {LISTEN_HOST}:{LISTEN_PORT}", flush=True)
    while True:
        client, _ = server.accept()
        threading.Thread(target=handle, args=(client,), daemon=True).start()


if __name__ == "__main__":
    main()

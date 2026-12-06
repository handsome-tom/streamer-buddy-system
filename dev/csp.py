#!/usr/bin/env python3
"""Works out index.html's content security policy hashes again after either inline script
changes. Run from the repo's top folder: python3 dev/csp.py"""
import base64, hashlib, re

path = "index.html"
page = open(path).read()
blocks = re.findall(r"<script>(.*?)</script>", page, flags=re.S)
hashes = " ".join("'sha256-%s'" % base64.b64encode(hashlib.sha256(b.encode()).digest()).decode() for b in blocks)
new = re.sub(r"script-src 'self'( 'sha256-[^']+')*", "script-src 'self' " + hashes, page, count=1)
if new != page:
    open(path, "w").write(new)
    print("Updated the hashes in index.html")
else:
    print("Hashes already match")

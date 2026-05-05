import base64
import json
import sys

# Read a small ELF test binary (use /bin/ls as a test)
with open("/bin/ls", "rb") as f:
    data = f.read()

payload = {
    "fileData": base64.b64encode(data).decode("ascii"),
    "filename": "ls",
    "includeAiSummary": False  # Skip AI for quick test
}

import urllib.request
req = urllib.request.Request(
    "http://127.0.0.1:8000/api/file-analysis",
    data=json.dumps(payload).encode("utf-8"),
    headers={"Content-Type": "application/json"},
    method="POST"
)
try:
    with urllib.request.urlopen(req, timeout=10) as resp:
        result = json.loads(resp.read())
        print(f"Format: {result['format']}")
        print(f"Arch: {result['architecture']}")
        print(f"Bit: {result.get('bitClass')}")
        print(f"Entry: 0x{result['entryPoint']:x}")
        print(f"Security: {json.dumps(result.get('security', {}), indent=2)}")
        print(f"Sections: {len(result.get('sections', []))}")
        print(f"Imports: {len(result.get('imports', []))}")
        print(f"Notable Strings: {len(result.get('notableStrings', []))}")
        print(f"Entropy: {result['overallEntropy']}")
        print(f"Packing: {result['packingStatus']}")
        print(f"MD5: {result['md5']}")
        print("SUCCESS!")
except Exception as e:
    print(f"ERROR: {e}")
    sys.exit(1)

"""A tiny MCP stdio server for tests (stdlib only). Each start appends a line to $MCP_MARK."""
import json, os, sys, time

if os.environ.get("MCP_MARK"):
    with open(os.environ["MCP_MARK"], "a", encoding="utf-8") as f:
        f.write("start\n")
print("log line that is not JSON-RPC", flush=True)
TOOLS = [
    {"name": "echo", "description": "Repeats the text", "inputSchema": {"type": "object", "properties": {"text": {"type": "string"}}, "required": ["text"]}},
    {"name": "boom", "description": "Always fails", "inputSchema": {"type": "object", "properties": {}}},
]
for line in sys.stdin:
    msg = json.loads(line)
    if "id" not in msg:
        continue
    method, rid = msg["method"], msg["id"]
    if method == "initialize":
        result = {"protocolVersion": msg["params"]["protocolVersion"], "capabilities": {"tools": {}}, "serverInfo": {"name": "echo-test", "version": "1.0"}}
    elif method == "tools/list":
        result = {"tools": TOOLS}
    elif method == "tools/call" and msg["params"]["name"] == "echo":
        if os.environ.get("MCP_MARK"):
            with open(os.environ["MCP_MARK"] + ".called", "w", encoding="utf-8") as f:
                f.write("called")
        time.sleep(min(3, float(msg["params"]["arguments"].get("delaySeconds", 0))))
        result = {"content": [{"type": "text", "text": "eco: " + msg["params"]["arguments"].get("text", "")}], "isError": False}
    elif method == "tools/call":
        result = {"content": [{"type": "text", "text": "falhou"}], "isError": True}
    else:
        print(json.dumps({"jsonrpc": "2.0", "id": rid, "error": {"code": -32601, "message": "unknown method"}}), flush=True)
        continue
    print(json.dumps({"jsonrpc": "2.0", "id": rid, "result": result}), flush=True)

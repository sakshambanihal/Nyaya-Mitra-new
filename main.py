import os, json, time, secrets, sqlite3, hashlib, hmac, re
from pathlib import Path
from datetime import datetime, timedelta
from fastapi import FastAPI, HTTPException, Header, Request
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse

ROOT = Path(__file__).parent
COURTS = json.loads((ROOT / "courts.json").read_text(encoding="utf-8"))
DISTRICTS = [c["district"] for c in COURTS]
STATUS = ["Pending", "Under Review", "Assigned", "In Progress", "Resolved"]
URGENT = ["Domestic Violence", "Sexual Offence", "Child Protection"]
app, otps, fails = FastAPI(), {}, {}

def q(sql, *args):
    con = sqlite3.connect(ROOT / "nyaya.db"); con.row_factory = sqlite3.Row
    with con:
        rows = [dict(r) for r in con.execute(sql, args)]
    con.close(); return rows

def hashpw(pw, salt=None):
    salt = salt or secrets.token_hex(16)
    return salt + ":" + hashlib.pbkdf2_hmac("sha256", pw.encode(), salt.encode(), 200000).hex()

def now(): return datetime.now().isoformat(timespec="seconds")
def event(cid, text, internal=0): q("INSERT INTO events(case_id,at,text,internal) VALUES(?,?,?,?)", cid, now(), text, internal)

def add_case(mobile, d, created=None, status="Pending", officer=""):
    cid = "NM-" + secrets.token_hex(3).upper()
    pr = "High" if d.get("danger") or d["category"] in URGENT else "Normal"
    q("INSERT INTO cases VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)", cid, mobile, d["name"], d.get("gender", ""), d.get("address", ""),
      d["district"], d["category"], d["details"], pr, status, officer, created or now(), json.dumps(d.get("files", [])), ", ".join(d.get("needs", [])))
    event(cid, "Complaint submitted")
    if d.get("needs"): event(cid, "NGO alert (simulated): " + ", ".join(d["needs"]))
    return cid

def setup():
    for s in ["users(mobile TEXT PRIMARY KEY, created TEXT)",
              "staff(username TEXT PRIMARY KEY, name TEXT, password TEXT, role TEXT)",
              "sessions(token TEXT PRIMARY KEY, who TEXT, role TEXT, expires REAL)",
              "cases(id TEXT PRIMARY KEY,mobile TEXT,name TEXT,gender TEXT,address TEXT,district TEXT,category TEXT,details TEXT,priority TEXT,status TEXT,officer TEXT,created TEXT,files TEXT,needs TEXT)",
              "profiles(mobile TEXT PRIMARY KEY,name TEXT,district TEXT,address TEXT)",
              "messages(id INTEGER PRIMARY KEY,at TEXT,name TEXT,contact TEXT,message TEXT)",
              "events(id INTEGER PRIMARY KEY,case_id TEXT,at TEXT,text TEXT,internal INTEGER)"]:
        q("CREATE TABLE IF NOT EXISTS " + s)
    if q("SELECT 1 FROM staff"): return
    for u, n, pw, r in [("admin", "Administrator", os.getenv("ADMIN_PASSWORD", "Admin@123"), "admin"),
                        ("officer1", "Adv. Demo Sharma", os.getenv("OFFICER_PASSWORD", "Officer@123"), "officer"),
                        ("officer2", "PLV Demo Khan", os.getenv("OFFICER_PASSWORD", "Officer@123"), "officer")]:
        q("INSERT INTO staff VALUES(?,?,?,?)", u, n, hashpw(pw), r)
    cats = ["Property Dispute", "Domestic Violence", "Labour / Wages", "Family / Maintenance", "Victim Compensation"]
    for i, dist in enumerate(["Jammu", "Samba", "Kathua", "Udhampur", "Rajouri", "Srinagar", "Anantnag", "Baramulla", "Jammu", "Doda"]):
        mobile, st = f"90000000{i:02d}", STATUS[i % 5]
        day = (datetime.now() - timedelta(days=i * 3)).isoformat(timespec="seconds")
        q("INSERT INTO users VALUES(?,?)", mobile, day)
        add_case(mobile, {"name": f"Sample Citizen {i+1}", "district": dist, "category": cats[i % 5], "details": "Fictional complaint for demonstration."},
                 day, st, ["", "", "officer1", "officer2", "officer1"][i % 5])
setup()
q("CREATE TABLE IF NOT EXISTS ngo_cases(case_id TEXT PRIMARY KEY, ngo TEXT)")
for u, n, env, pw, r in [("advocate1", "Adv. Demo Verma", "ADVOCATE_PASSWORD", "Advocate@123", "advocate"),
                         ("ngo1", "Sample Support NGO", "NGO_PASSWORD", "Ngo@123", "ngo")]:
    if not q("SELECT 1 FROM staff WHERE username=?", u):
        q("INSERT INTO staff VALUES(?,?,?,?)", u, n, hashpw(os.getenv(env, pw)), r)

def session(token, *roles):
    s = q("SELECT * FROM sessions WHERE token=? AND expires>?", token, time.time())
    if not s: raise HTTPException(401, "Please log in")
    if s[0]["role"] not in roles: raise HTTPException(403, "Not allowed")
    return s[0]

def new_session(who, role):
    token = secrets.token_urlsafe(32)
    q("INSERT INTO sessions VALUES(?,?,?,?)", token, who, role, time.time() + 8 * 3600)
    return {"token": token, "role": role}

def full(case, staff):
    case["files"] = json.loads(case["files"])
    case["history"] = q("SELECT at,text,internal FROM events WHERE case_id=? AND internal<=? ORDER BY id", case["id"], int(staff))
    return case

@app.get("/api/courts")
def courts(): return COURTS

@app.post("/api/otp")
async def otp(r: Request):
    m = str((await r.json()).get("mobile", ""))
    if not re.fullmatch(r"[6-9]\d{9}", m): raise HTTPException(400, "Enter a valid 10-digit mobile number")
    code = str(secrets.randbelow(900000) + 100000)
    otps[m] = [code, time.time() + 300, 0]
    return {"demoOtp": code}  # Real launch: SMS se bhejein, response mein nahi

@app.post("/api/verify")
async def verify(r: Request):
    b = await r.json(); m = str(b.get("mobile", "")); o = otps.get(m)
    if o: o[2] += 1
    if not o or o[1] < time.time() or o[2] > 5 or o[0] != b.get("otp"): raise HTTPException(400, "Wrong or expired OTP")
    del otps[m]
    q("INSERT OR IGNORE INTO users VALUES(?,?)", m, now())
    return new_session(m, "citizen")

@app.post("/api/admin/login")
async def admin_login(r: Request):
    b = await r.json(); u = str(b.get("username", ""))
    n, until = fails.get(u, (0, 0))
    if n >= 5 and until > time.time(): raise HTTPException(429, "Too many attempts. Try after 5 minutes")
    s = q("SELECT * FROM staff WHERE username=?", u)
    if not s or not hmac.compare_digest(s[0]["password"], hashpw(str(b.get("password", "")), s[0]["password"].split(":")[0])):
        fails[u] = (n + 1, time.time() + 300); raise HTTPException(401, "Wrong username or password")
    tab = {"admin": "admin", "officer": "advocate", "advocate": "advocate", "ngo": "ngo"}[s[0]["role"]]
    if b.get("as", tab) != tab: raise HTTPException(403, "Please choose the correct login type")
    fails.pop(u, None)
    return new_session(u, s[0]["role"])

@app.get("/api/cases")
def my_cases(x_token: str = Header("")):
    s = session(x_token, "citizen")
    return [full(c, False) for c in q("SELECT * FROM cases WHERE mobile=? ORDER BY created DESC", s["who"])]

@app.post("/api/cases")
async def create(r: Request, x_token: str = Header("")):
    s = session(x_token, "citizen")
    raw = await r.body()
    if len(raw) > 8_000_000: raise HTTPException(413, "Files too large (max 5 MB)")
    d = json.loads(raw)
    if not all(str(d.get(k, "")).strip() for k in ["name", "category", "details"]) or d.get("district") not in DISTRICTS:
        raise HTTPException(400, "Name, category, district and details are required")
    d["files"] = [f for f in d.get("files", [])[:3] if str(f.get("data", "")).startswith("data:")]
    return {"id": add_case(s["who"], d)}

@app.get("/api/profile")
def profile(x_token: str = Header("")):
    m = session(x_token, "citizen")["who"]
    p = q("SELECT * FROM profiles WHERE mobile=?", m)
    return p[0] if p else {"mobile": m, "name": "", "district": "Jammu", "address": ""}

@app.post("/api/profile")
async def save_profile(r: Request, x_token: str = Header("")):
    m = session(x_token, "citizen")["who"]; b = await r.json()
    name = str(b.get("name", "")).strip()[:80]
    if not name or b.get("district") not in DISTRICTS: raise HTTPException(400, "Name and district are required")
    q("INSERT OR REPLACE INTO profiles VALUES(?,?,?,?)", m, name, b["district"], str(b.get("address", ""))[:200])
    return {"ok": True}

@app.post("/api/cases/{cid}/files")
async def add_file(cid: str, r: Request, x_token: str = Header("")):
    m = session(x_token, "citizen")["who"]; raw = await r.body()
    if len(raw) > 7_000_000: raise HTTPException(413, "File too large (max 5 MB)")
    c = q("SELECT files FROM cases WHERE id=? AND mobile=?", cid, m)
    if not c: raise HTTPException(404, "Case not found")
    f = json.loads(raw); files = json.loads(c[0]["files"])
    if not str(f.get("data", "")).startswith("data:") or len(files) >= 5: raise HTTPException(400, "Invalid file or 5 file limit reached")
    files.append({"name": str(f.get("name", "document"))[:100], "data": f["data"]})
    q("UPDATE cases SET files=? WHERE id=?", json.dumps(files), cid); event(cid, "Document uploaded by citizen")
    return {"ok": True}

@app.post("/api/contact")
async def contact(r: Request):
    b = await r.json(); v = [str(b.get(k, "")).strip()[:500] for k in ("name", "contact", "message")]
    if not all(v): raise HTTPException(400, "Please fill all fields")
    q("INSERT INTO messages(at,name,contact,message) VALUES(?,?,?,?)", now(), *v)
    return {"ok": True}

@app.get("/api/stats")
def stats():
    n = lambda sql: q(sql)[0]["n"]
    return {"total": n("SELECT COUNT(*) n FROM cases"), "open": n("SELECT COUNT(*) n FROM cases WHERE status!='Resolved'"),
            "resolved": n("SELECT COUNT(*) n FROM cases WHERE status='Resolved'"), "citizens": n("SELECT COUNT(*) n FROM users")}

@app.get("/api/ngo/cases")
def ngo_cases(x_token: str = Header("")):
    s = session(x_token, "ngo")
    return q("SELECT c.id,c.name,c.district,c.category,c.needs,c.status FROM cases c JOIN ngo_cases g ON g.case_id=c.id WHERE g.ngo=?", s["who"])

@app.post("/api/ngo/cases/{cid}")
async def ngo_note(cid: str, r: Request, x_token: str = Header("")):
    s = session(x_token, "ngo"); note = str((await r.json()).get("note", "")).strip()[:500]
    if not note or not q("SELECT 1 FROM ngo_cases WHERE case_id=? AND ngo=?", cid, s["who"]): raise HTTPException(400, "Write an update for an assigned case")
    event(cid, f"NGO update by {s['who']}: {note}", 1)
    return {"ok": True}

@app.post("/api/admin/cases/{cid}/ngo")
async def set_ngo(cid: str, r: Request, x_token: str = Header("")):
    s = session(x_token, "admin"); c = get_case(cid, s); ngo = str((await r.json()).get("ngo", ""))
    if not c["needs"]: raise HTTPException(400, "Citizen did not ask for NGO support")
    if not q("SELECT 1 FROM staff WHERE username=? AND role='ngo'", ngo): raise HTTPException(400, "Unknown NGO")
    q("INSERT OR REPLACE INTO ngo_cases VALUES(?,?)", cid, ngo); event(cid, "Shared with NGO: " + ngo)
    return {"ok": True}

@app.get("/api/admin/data")
def admin_data(x_token: str = Header("")):
    s = session(x_token, "admin", "officer", "advocate")
    cases = q("SELECT * FROM cases ORDER BY created DESC")
    if s["role"] != "admin": cases = [c for c in cases if c["officer"] == s["who"]]
    for c in cases: del c["files"]
    return {"role": s["role"], "cases": cases, "citizens": q("SELECT COUNT(*) n FROM users")[0]["n"],
            "officers": q("SELECT username,name FROM staff WHERE role IN ('officer','advocate')"), "ngos": q("SELECT username,name FROM staff WHERE role='ngo'"), "statuses": STATUS, "messages": q("SELECT * FROM messages ORDER BY id DESC LIMIT 20") if s["role"] == "admin" else [], "districts": DISTRICTS}

def get_case(cid, s):
    c = q("SELECT * FROM cases WHERE id=?", cid)
    if not c or (s["role"] != "admin" and c[0]["officer"] != s["who"]): raise HTTPException(404, "Case not found")
    return c[0]

@app.get("/api/admin/cases/{cid}")
def detail(cid: str, x_token: str = Header("")):
    return full(get_case(cid, session(x_token, "admin", "officer", "advocate")), True)

@app.post("/api/admin/cases/{cid}")
async def update(cid: str, r: Request, x_token: str = Header("")):
    s = session(x_token, "admin", "officer", "advocate"); c = get_case(cid, s); b = await r.json()
    status, officer, note = b.get("status", c["status"]), b.get("officer", c["officer"]), str(b.get("note", "")).strip()
    if status not in STATUS or STATUS.index(status) - STATUS.index(c["status"]) not in (0, 1):
        raise HTTPException(400, "Status can only move one step forward")
    if officer != c["officer"]:
        if s["role"] != "admin": raise HTTPException(403, "Only admin can assign")
        if officer and not q("SELECT 1 FROM staff WHERE username=? AND role IN ('officer','advocate')", officer): raise HTTPException(400, "Unknown officer")
    if STATUS.index(status) >= 2 and not officer: raise HTTPException(400, "Assign an officer first")
    q("UPDATE cases SET status=?,officer=? WHERE id=?", status, officer, cid)
    if officer != c["officer"]: event(cid, "Officer assigned: " + (officer or "none"))
    if status != c["status"]: event(cid, "Status changed to " + status)
    if note: event(cid, f"Note by {s['who']}: {note[:1000]}", 1)
    return {"ok": True}

@app.get("/admin")
def admin_page(): return FileResponse(ROOT / "static" / "admin.html")
app.mount("/", StaticFiles(directory=ROOT / "static", html=True))

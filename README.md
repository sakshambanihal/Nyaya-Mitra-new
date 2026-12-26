# Nyaya Mitra (FastAPI + SQLite)
## Files
- main.py: backend, database, login, roles
- courts.json: DLSA/TLSC data
- requirements.txt: Python packages
- static/index.html, app.js: citizen website
- static/admin.html, admin.js: admin panel
- static/common.js, style.css: shared code and theme

## Run (Windows)
1. python.org se Python install karein, "Add python.exe to PATH" tick karein.
2. Is folder ko VS Code mein kholein (main.py seedha dikhe), Terminal kholein.
3. `python -m pip install -r requirements.txt`
4. `python -m uvicorn main:app --reload`
5. Citizen: http://localhost:8000  Admin: http://localhost:8000/admin

## Demo logins
admin / Admin@123, officer1 ya officer2 / Officer@123
Password badalne ke liye pehli run se pehle ADMIN_PASSWORD aur OFFICER_PASSWORD set karein (ya nyaya.db delete karke dobara chalayein).

## Test
1. Citizen login, complaint submit.
2. Admin: case kholein, Under Review karein, officer assign karke Assigned, phir In Progress, Resolved.
3. Citizen "Track case" mein status dekhein (internal notes nahi dikhte).

## Render (update)
Build: `pip install -r requirements.txt`
Start: `uvicorn main:app --host 0.0.0.0 --port $PORT`
Env: ADMIN_PASSWORD, OFFICER_PASSWORD

Demo only: OTP screen par dikhta hai, NGO alerts simulated. Asli data na dalein.

## v4: real vs demo
Real: FastAPI + SQLite, citizen/admin/officer roles, complaints, uploads, profile, contact messages, admin reports.
Demo: OTP on screen, NGO list and alerts, sample cases. Koi NALSA/DLSA/SMS integration nahi hai.

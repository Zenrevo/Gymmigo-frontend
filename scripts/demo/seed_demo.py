"""Demo data for marketing screenshots, against the LOCAL e2e stack only (gymmigo-backend: E2E_KEEP=1 scripts/e2e.sh).
Run from gymmigo-backend:  E2E_BASE_URL=http://127.0.0.1:8765/api/v1 JWT_SECRET_KEY=e2e-secret \
  uv run python ../gymmigo-frontend/scripts/demo/seed_demo.py"""
import os, sys, time, uuid, random
from datetime import datetime, timedelta, timezone

sys.path.insert(0, os.path.join(os.getcwd(), "tests", "e2e"))
from test_api_e2e import _role_token, client, db, login, ok, seed_otp  # noqa: E402

OWNER, TRAINER, MEMBER = "+919811100001", "+919811100002", "+919811100010"
OTP = "135790"
NAMES = ["Priya Sharma", "Rahul Verma", "Ananya Iyer", "Karan Mehta", "Sneha Reddy", "Vikram Singh", "Aisha Khan",
         "Rohan Das", "Neha Kapoor", "Arjun Nair", "Pooja Joshi", "Siddharth Rao"]
TODAY = datetime.now(timezone(timedelta(hours=5, minutes=30))).date()
random.seed(7)

def user(phone, name, role=None):
    for attempt in range(6):
        seed_otp(phone, OTP)
        try:
            u = login(phone, OTP, name); break
        except AssertionError as e:
            if '429' not in str(e): raise
            time.sleep(20)
    time.sleep(6)
    if role:
        u["token"] = _role_token(u["token"], role)
    return u

o = user(OWNER, "Rakesh Malhotra", "gym_owner")
db("UPDATE gym_owner_profiles SET verification_status='verified' WHERE user_id=$1", uuid.UUID(o["id"]))
existing = db("SELECT id::text FROM gyms WHERE name='Iron Haus Fitness' LIMIT 1")
if existing:
    sys.exit(f"already seeded: {existing}")
with client(o["token"]) as c:
    gym = ok(c.post("/gym-owner/gyms", json={
        "name": "Iron Haus Fitness", "city": "Bengaluru", "state": "Karnataka", "max_capacity": 120,
        "description": "Strength floor, cardio deck and friendly coaches in Indiranagar.",
        "membership_plans": [
            {"name": "Monthly", "duration_type": "month", "duration_days": 30, "price": 1500},
            {"name": "Quarterly", "duration_type": "month", "duration_days": 90, "price": 4000},
            {"name": "Annual", "duration_type": "year", "duration_days": 365, "price": 12000}]}))
    gid = gym.get("id") or gym.get("gym", {}).get("id")
    plans = ok(c.get(f"/gym-owner/gyms/{gid}/plans"))
    plans = plans if isinstance(plans, list) else plans.get("plans", plans.get("items"))
db("UPDATE gyms SET is_verified=true, is_active=true WHERE id=$1", uuid.UUID(gid))
g = lambda p="": f"/gym-owner/gyms/{gid}{p}"

with client(o["token"]) as c:
    ok(c.patch(g("/billing/settings"), json={"gstin": "29ABCDE1234F1Z5", "gst_rate": 18, "invoice_prefix": "IHF", "upi_id": "ironhaus@okhdfc"}))
    for name, price, cat, qty in [("Whey protein scoop", 120, "supplement", 40), ("Protein bar", 90, "food", 6),
                                  ("Shaker bottle", 350, "merchandise", 15), ("Day pass", 300, "service", 999)]:
        ok(c.post(g("/products"), json={"name": name, "price": price, "category": cat, "stock_qty": qty, "low_stock_threshold": 8}))

members = []
for i, name in enumerate(NAMES):
    phone = MEMBER if i == 0 else f"+9198111001{i:02d}"
    m = user(phone, name)
    plan = plans[i % 3]
    with client(m["token"]) as c:
        ms = ok(c.post("/memberships/apply", json={"gym_id": gid, "plan_id": plan["id"], "payment_method": "cash"}))["id"]
    if i < 10:
        with client(o["token"]) as c:
            ok(c.post(g(f"/members/{ms}/accept")))
        with client(m["token"]) as c:
            try: ok(c.post("/memberships/qr-checkin", json={"qr_payload": f"gymmigo:checkin:{gid}"}))
            except AssertionError: pass
    members.append((m, ms, plan))

with client(o["token"]) as c:
    for i, (m, ms, plan) in enumerate(members[:9]):
        inv = ok(c.post(g("/invoices"), json={"member_id": m["id"], "membership_id": ms,
              "due_date": (TODAY + timedelta(days=3 - i)).isoformat(), "items": [{"description": f"{plan['name']} membership", "rate": plan["price"]}]}))
        total = inv.get("total") or inv.get("grand_total") or plan["price"] * 1.18
        if i % 3 == 0:
            ok(c.post(g(f"/invoices/{inv['id']}/payments"), json={"amount": round(float(total), 2), "method": "upi", "reference": f"UTR{9000+i}"}))
        elif i % 3 == 1:
            ok(c.post(g(f"/invoices/{inv['id']}/payments"), json={"amount": 1000, "method": "cash"}))
    prods = ok(c.get(g("/products")))
    prods = prods if isinstance(prods, list) else prods.get("items", prods.get("products", []))
    ok(c.post(g("/pos/sales"), json={"lines": [{"product_id": prods[0]["id"], "quantity": 2}], "member_id": members[1][0]["id"], "payment_method": "upi"}))
    try: ok(c.patch(g("/reminders/settings"), json={"expiry_days": [3, 1], "overdue_every_days": 3}))
    except AssertionError as e: print("reminders:", e)

t = user(TRAINER, "Arjun Menon", "trainer")
with client(t["token"]) as c:
    try: ok(c.post("/trainer/profile/create", json={"full_name": "Arjun Menon", "experience_years": 6, "single_session_charges": 900,
            "bio": "Strength and fat-loss coach. ACE certified.", "specializations": ["Strength", "Fat loss"]}))
    except AssertionError as e: print("trainer profile:", e)
db("UPDATE trainer_profiles SET verification_status='verified' WHERE user_id=$1", uuid.UUID(t["id"]))
with client(t["token"]) as c:
    for n, s, d, p in [("Kickstart x4", 4, 30, 3200), ("Lean x8", 8, 30, 6000), ("Transform x12", 12, 45, 8400)]:
        try: ok(c.post("/trainer/packages", json={"name": n, "package_type": "monthly", "total_sessions": s, "validity_days": d, "price": p}))
        except AssertionError as e: print("pkg:", e)

for i, (m, *_rest) in enumerate(members[:4]):
    with client(m["token"]) as c:
        for text in [["Hit a 100 kg deadlift today! #deadlift", "Morning 5K done before work"][i % 2]]:
            try: ok(c.post("/community/posts", json={"text": text}))
            except AssertionError as e: print("post:", e)
print("seeded gym", gid)

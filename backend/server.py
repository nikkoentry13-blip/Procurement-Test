from fastapi import FastAPI, APIRouter, HTTPException, UploadFile, File, Depends
from fastapi.responses import Response
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
from pymongo import ReturnDocument
import os
import io
import base64
import hashlib
import hmac
import secrets
import logging
import jwt
from PIL import Image
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone, timedelta


ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ['MONGO_URL']
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ['DB_NAME']]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# ---------------------------- Auth config ----------------------------

JWT_SECRET = os.environ.get("JWT_SECRET", "assistx-dev-secret")
JWT_ALG = "HS256"
TOKEN_TTL_HOURS = 24 * 7


# ---------------------------- Models ----------------------------

class LineItemIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    item_id: str = ""
    product: str
    description: str = ""
    qty: float
    unit: str = "Pcs"
    unit_price: float
    vat_percent: float = 0
    wht_percent: float = 0


class PurchaseInvoiceIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    request_date: str = ""
    due_date: str
    client_name: str = ""
    department: str = ""
    reference_no: str = ""
    detail_project: str = ""
    requester: str = ""
    level_of_urgency: str = ""
    term_of_payment: str = ""
    currency: str = "IDR - Indonesian Rupiah"
    price_include_vat: bool = False
    price_include_wht: bool = False
    line_items: List[LineItemIn]


ITEM_STATUSES = [
    "Baru",
    "Product Sourcing",
    "Negotiation",
    "Partially Delivered",
    "Awaiting Payment",
    "Awaiting Delivery",
    "Received by Procurement",
    "Completed",
]


class ItemStatusIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    status: str
    delivered_qty: float = 0


class PoDateIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    po_date: str = ""


class InvoiceEntryIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    invoice_no: str
    invoice_date: str
    amount: float


class InvoicePaymentIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    payment_date: str = ""


class ProductUpdate(BaseModel):
    model_config = ConfigDict(extra="ignore")

    name: str
    description: str = ""
    unit: str = "Pcs"
    unit_price: float = 0
    status: str = "Active"


class RegisterIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    full_name: str
    department: str
    password: str


class LoginIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    login_id: str
    password: str


class DepartmentIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    name: str


class ChangePasswordIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    old_password: str
    new_password: str


class ForgotPasswordIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    login_id: str


class BudgetIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    department: str
    amount: float = 0


class VendorIn(BaseModel):
    model_config = ConfigDict(extra="ignore")

    name: str
    contact_person: str = ""
    phone: str = ""
    email: str = ""
    address: str = ""


# ---------------------------- Seed data ----------------------------

SEED_DATA = {
    "master_clients": [
        "PT Maju Bersama",
        "PT Sinar Teknologi",
        "CV Karya Digital",
        "PT Nusantara Sejahtera",
        "PT Central Perk Indonesia",
    ],
    "master_projects": [
        "Website Development",
        "Mobile App Project",
        "AI Implementation",
        "Data Center Upgrade",
        "Office Renovation",
    ],
    "master_urgency": [
        "Low",
        "Medium",
        "High",
        "Critical",
    ],
    "master_departments": [
        "Operations",
        "AI",
        "PM & Delivery",
        "Marketing",
        "Finance",
        "Human Resources",
        "Legal",
        "Sales",
        "Pre-Sales",
        "Research and Development",
    ],
    "master_requesters": [
        "Christin Purnama Sari",
        "Budi Santoso",
        "Andi Wijaya",
        "Siti Rahma",
    ],
    "master_terms": [
        "Net 15",
        "Net 30",
        "Net 45",
        "Net 60",
        "Cash on Delivery",
    ],
    "master_currencies": [
        "IDR - Indonesian Rupiah",
        "USD - US Dollar",
        "SGD - Singapore Dollar",
        "EUR - Euro",
    ],
    "master_units": [
        "Pcs",
        "Box",
        "Unit",
        "Kg",
        "Set",
    ],
}

def _img(photo_id: str):
    url = f"https://images.unsplash.com/photo-{photo_id}?w=400&q=60"
    return [url] * 5


SEED_PRODUCTS = [
    {
        "name": "The Library-Go-Round", "sku": "SKU-0001", "unit_price": 4800000, "unit": "Pcs",
        "status": "Active",
        "description": "Experience effortless organization with The Library-Go-Round, a rotating bookshelf carousel crafted from premium hardwood. Its smooth-spinning design gives instant access to your favorite titles while saving valuable space in any room or office.",
        "images": _img("1512820790803-83ca734da794"),
    },
    {
        "name": "Copper Page Nib Bookends", "sku": "SKU-0002", "unit_price": 320000, "unit": "Pcs",
        "status": "Active",
        "description": "Keep your book collection standing tall with the Copper Page Nib Bookends. Precision-cast in solid copper with a brushed finish, this elegant pair adds a warm metallic accent to shelves, desks, and reading corners.",
        "images": _img("1524578271613-d550eacf6090"),
    },
    {
        "name": "Golden Quill Pen Set", "sku": "SKU-0003", "unit_price": 750000, "unit": "Set",
        "status": "Active",
        "description": "Write in style with the Golden Quill Pen Set. Each fountain pen is finished in 24k gold plating and paired with premium ink cartridges, presented in a luxurious gift box perfect for executives and stationery lovers.",
        "images": _img("1455390582262-044cdead277a"),
    },
    {
        "name": "Marble Desk Organizer", "sku": "SKU-0004", "unit_price": 450000, "unit": "Pcs",
        "status": "Active",
        "description": "Bring order to your workspace with the Marble Desk Organizer. Carved from genuine marble with brass detailing, it features compartments for pens, cards, and accessories while doubling as a sophisticated desk centerpiece.",
        "images": _img("1497032628192-86f99bcd76bc"),
    },
    {
        "name": "Leather Bound Journal", "sku": "SKU-0005", "unit_price": 280000, "unit": "Pcs",
        "status": "Active",
        "description": "Capture every idea in the Leather Bound Journal. Wrapped in full-grain leather with 240 acid-free pages, it ages beautifully with use and lies flat for comfortable writing wherever inspiration strikes.",
        "images": _img("1531346878377-a5be20888e57"),
    },
    {
        "name": "Vintage Brass Compass", "sku": "SKU-0006", "unit_price": 520000, "unit": "Pcs",
        "status": "Active",
        "description": "Navigate in timeless style with the Vintage Brass Compass. Hand-polished brass housing with an antiqued patina and a fully functional needle make it both a reliable instrument and a striking collector's piece.",
        "images": _img("1518186285589-2f7649de83e0"),
    },
    {
        "name": "Artisan Coffee Hamper", "sku": "SKU-0007", "unit_price": 350000, "unit": "Box",
        "status": "Active",
        "description": "Delight coffee lovers with the Artisan Coffee Hamper. Curated single-origin beans, handcrafted cookies, and a ceramic pour-over set come beautifully packaged - the perfect gift for clients and teams.",
        "images": _img("1495474472287-4d71bcdd2085"),
    },
    {
        "name": "Premium Tea Collection", "sku": "SKU-0008", "unit_price": 290000, "unit": "Box",
        "status": "Active",
        "description": "Savor moments of calm with the Premium Tea Collection. Twelve loose-leaf blends from renowned estates, packed in airtight tins with a bamboo presentation box for an elevated tea ritual.",
        "images": _img("1544787219-7f47ccb76574"),
    },
]

# Collections no longer used after the field renames
OBSOLETE_COLLECTIONS = ["master_vendors", "master_orders", "master_requests", "master_warehouses", "master_organizations"]


async def seed_master_data():
    """Idempotent seed of all master data collections."""
    for collection_name in OBSOLETE_COLLECTIONS:
        await db[collection_name].drop()

    for collection_name, names in SEED_DATA.items():
        for idx, name in enumerate(names):
            await db[collection_name].update_one(
                {"name": name},
                {"$set": {"name": name, "order": idx}},
                upsert=True,
            )
    for idx, product in enumerate(SEED_PRODUCTS):
        existing = await db.master_products.find_one({"sku": product["sku"]})
        if not existing:
            await db.master_products.insert_one({**product, "order": idx})
        else:
            # Only add fields that are missing - never overwrite user edits
            missing = {k: v for k, v in product.items() if k not in existing}
            if "order" not in existing:
                missing["order"] = idx
            if missing:
                await db.master_products.update_one({"sku": product["sku"]}, {"$set": missing})


async def next_pr_code() -> str:
    """Generate a unique, sequential PR Code (e.g. PR-2026-0001)."""
    year = datetime.now(timezone.utc).year
    counter = await db.counters.find_one_and_update(
        {"_id": f"purchase_invoice_{year}"},
        {"$inc": {"seq": 1}},
        upsert=True,
        return_document=ReturnDocument.AFTER,
    )
    return f"PR-{year}-{counter['seq']:04d}"


def compute_invoice(line_items: List[LineItemIn]):
    """Compute line amounts and invoice totals.

    Line Amount = (Qty x Unit price)
                  + (Qty x Unit price x VAT%)   [if VAT applied to the item]
                  - (Qty x Unit price x WHT%)   [if WHT applied to the item]
    Subtotal   = sum of (Qty x Unit price)
    Total VAT  = sum of (Qty x Unit price x VAT%)
    Total WHT  = sum of (Qty x Unit price x WHT%)
    Total      = Subtotal + Total VAT - Total WHT  (= sum of line Amounts)
    """
    computed_lines = []
    subtotal = 0.0
    vat_total = 0.0
    wht_total = 0.0

    for li in line_items:
        base = li.qty * li.unit_price
        vat_p = li.vat_percent or 0
        wht_p = li.wht_percent or 0

        vat_amount = base * vat_p / 100
        wht_amount = base * wht_p / 100
        amount = base + vat_amount - wht_amount

        subtotal += base
        vat_total += vat_amount
        wht_total += wht_amount

        computed_lines.append({
            **li.model_dump(),
            "amount": round(amount, 2),
            "vat_amount": round(vat_amount, 2),
            "wht_amount": round(wht_amount, 2),
        })

    total = subtotal + vat_total - wht_total
    return computed_lines, round(subtotal, 2), round(vat_total, 2), round(wht_total, 2), round(total, 2)


# ---------------------------- Auth helpers ----------------------------

def hash_password(password: str, salt: str = None):
    """PBKDF2-SHA256 password hashing. Returns (salt_hex, digest_hex)."""
    if salt is None:
        salt = secrets.token_hex(16)
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt), 100_000).hex()
    return salt, digest


def verify_password(password: str, salt: str, expected_digest: str) -> bool:
    digest = hashlib.pbkdf2_hmac("sha256", password.encode("utf-8"), bytes.fromhex(salt), 100_000).hex()
    return hmac.compare_digest(digest, expected_digest)


def public_user(user: dict) -> dict:
    return {
        "id": user.get("id"),
        "full_name": user.get("full_name"),
        "department": user.get("department"),
        "role": user.get("role"),
        "status": user.get("status"),
        "created_at": user.get("created_at"),
        "approved_at": user.get("approved_at"),
        "rejected_at": user.get("rejected_at"),
        "must_change_password": bool(user.get("must_change_password", False)),
        "reset_requested": bool(user.get("reset_requested", False)),
        "reset_requested_at": user.get("reset_requested_at"),
    }


TEMP_PASSWORD_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789"


def generate_temp_password(length: int = 10) -> str:
    return "".join(secrets.choice(TEMP_PASSWORD_ALPHABET) for _ in range(length))


def create_token(user: dict) -> str:
    payload = {
        "sub": user["id"],
        "name": user.get("full_name"),
        "role": user.get("role"),
        "exp": datetime.now(timezone.utc) + timedelta(hours=TOKEN_TTL_HOURS),
    }
    return jwt.encode(payload, JWT_SECRET, algorithm=JWT_ALG)


bearer_scheme = HTTPBearer(auto_error=False)


async def get_current_user(credentials: Optional[HTTPAuthorizationCredentials] = Depends(bearer_scheme)):
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=401, detail="Not authenticated")
    try:
        payload = jwt.decode(credentials.credentials, JWT_SECRET, algorithms=[JWT_ALG])
    except jwt.ExpiredSignatureError:
        raise HTTPException(status_code=401, detail="Session expired. Please log in again")
    except jwt.InvalidTokenError:
        raise HTTPException(status_code=401, detail="Invalid authentication token")

    user = await db.users.find_one({"id": payload.get("sub")}, {"_id": 0})
    if not user:
        raise HTTPException(status_code=401, detail="User account no longer exists")
    if user.get("status") != "Approved":
        raise HTTPException(status_code=403, detail="Account is not approved")
    return public_user(user)


async def require_admin(user=Depends(get_current_user)):
    if user.get("role") != "Admin":
        raise HTTPException(status_code=403, detail="Admin access required")
    return user


# Router for endpoints that require a logged-in (approved) user
secured = APIRouter(prefix="/api", dependencies=[Depends(get_current_user)])


async def seed_admin_user():
    existing = await db.users.find_one({"full_name_lower": "admin"})
    if not existing:
        salt, digest = hash_password("Admin123")
        await db.users.insert_one({
            "id": str(uuid.uuid4()),
            "full_name": "Admin",
            "full_name_lower": "admin",
            "department": "Administrator",
            "role": "Admin",
            "status": "Approved",
            "password_salt": salt,
            "password_hash": digest,
            "created_at": datetime.now(timezone.utc).isoformat(),
        })


def derive_urgency(due_date_str: str) -> str:
    """Level of Urgency dari selisih hari ini -> due date:
    0-7 hari = Critical, 8-14 = High, 15-21 = Medium, >=22 = Low."""
    try:
        due = datetime.strptime(str(due_date_str)[:10], "%Y-%m-%d").date()
    except (ValueError, TypeError):
        return "Low"
    days = (due - datetime.now(timezone.utc).date()).days
    if days <= 7:
        return "Critical"
    if days <= 14:
        return "High"
    if days <= 21:
        return "Medium"
    return "Low"


# ---------------------------- Routes ----------------------------

@api_router.get("/")
async def root():
    return {"message": "Purchase Invoice API is running"}


# ---------------------------- Auth endpoints ----------------------------

@api_router.post("/auth/register")
async def register_user(payload: RegisterIn):
    name = (payload.full_name or "").strip()
    if len(name) < 3:
        raise HTTPException(status_code=400, detail="Full name must be at least 3 characters")
    if not payload.department or not payload.department.strip():
        raise HTTPException(status_code=400, detail="Department is required")
    dept = await db.master_departments.find_one({"name": payload.department})
    if not dept:
        raise HTTPException(status_code=400, detail="Invalid department")
    if not payload.password or len(payload.password) < 6:
        raise HTTPException(status_code=400, detail="Password must be at least 6 characters")

    existing = await db.users.find_one({"full_name_lower": name.lower()})
    if existing:
        raise HTTPException(status_code=400, detail="This name is already registered")

    salt, digest = hash_password(payload.password)
    user = {
        "id": str(uuid.uuid4()),
        "full_name": name,
        "full_name_lower": name.lower(),
        "department": payload.department,
        "role": "User",
        "status": "Pending",
        "password_salt": salt,
        "password_hash": digest,
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.users.insert_one({**user})
    return {
        "message": "Registration submitted. Please wait for admin approval before logging in.",
        "user": public_user(user),
    }


@api_router.post("/auth/login")
async def login_user(payload: LoginIn):
    login_id = (payload.login_id or "").strip()
    if not login_id or not payload.password:
        raise HTTPException(status_code=400, detail="ID and password are required")

    user = await db.users.find_one({"full_name_lower": login_id.lower()})
    if not user or not verify_password(payload.password, user.get("password_salt", ""), user.get("password_hash", "")):
        raise HTTPException(status_code=401, detail="Invalid ID or password")

    status = user.get("status")
    if status == "Pending":
        raise HTTPException(status_code=403, detail="Your account is awaiting admin approval")
    if status == "Rejected":
        raise HTTPException(status_code=403, detail="Your registration was rejected. Please contact the administrator")

    return {"token": create_token(user), "user": public_user(user)}


@api_router.get("/auth/me")
async def get_me(user=Depends(get_current_user)):
    return user


@api_router.post("/auth/change-password")
async def change_password(payload: ChangePasswordIn, user=Depends(get_current_user)):
    doc = await db.users.find_one({"id": user["id"]})
    if not doc:
        raise HTTPException(status_code=401, detail="User account no longer exists")
    if not verify_password(payload.old_password or "", doc.get("password_salt", ""), doc.get("password_hash", "")):
        raise HTTPException(status_code=400, detail="Current password is incorrect")
    if not payload.new_password or len(payload.new_password) < 6:
        raise HTTPException(status_code=400, detail="New password must be at least 6 characters")
    if payload.new_password == payload.old_password:
        raise HTTPException(status_code=400, detail="New password must be different from the current password")

    salt, digest = hash_password(payload.new_password)
    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {
            "password_salt": salt,
            "password_hash": digest,
            "must_change_password": False,
            "password_changed_at": datetime.now(timezone.utc).isoformat(),
        }},
    )
    updated = await db.users.find_one({"id": user["id"]}, {"_id": 0})
    return {"message": "Password updated successfully", "user": public_user(updated)}


@api_router.post("/auth/forgot-password")
async def forgot_password(payload: ForgotPasswordIn):
    login_id = (payload.login_id or "").strip()
    if not login_id:
        raise HTTPException(status_code=400, detail="Please enter your ID (full name)")

    user = await db.users.find_one({"full_name_lower": login_id.lower()})
    if not user:
        raise HTTPException(status_code=404, detail="No account found with that name")
    if user.get("role") == "Admin":
        raise HTTPException(status_code=400, detail="Admin password cannot be reset from here")
    if user.get("status") == "Pending":
        raise HTTPException(status_code=400, detail="Your account is still awaiting admin approval")
    if user.get("status") == "Rejected":
        raise HTTPException(status_code=400, detail="Your registration was rejected. Please contact the administrator")
    if user.get("reset_requested"):
        raise HTTPException(status_code=400, detail="A reset request has already been submitted. Please contact your administrator")

    await db.users.update_one(
        {"id": user["id"]},
        {"$set": {
            "reset_requested": True,
            "reset_requested_at": datetime.now(timezone.utc).isoformat(),
        }},
    )
    return {"message": "Reset request submitted. Please contact your administrator to receive a temporary password."}


# ---------------------------- Departments ----------------------------

@api_router.get("/departments")
async def list_departments():
    docs = await db.master_departments.find({}, {"_id": 0}).sort("order", 1).to_list(200)
    return [d["name"] for d in docs]


@api_router.post("/departments")
async def add_department(payload: DepartmentIn, admin=Depends(require_admin)):
    name = (payload.name or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Department name is required")
    existing = await db.master_departments.find_one(
        {"name": {"$regex": f"^{name}$", "$options": "i"}}
    )
    if existing:
        raise HTTPException(status_code=400, detail="Department already exists")
    count = await db.master_departments.count_documents({})
    await db.master_departments.insert_one({"name": name, "order": count})
    docs = await db.master_departments.find({}, {"_id": 0}).sort("order", 1).to_list(200)
    return [d["name"] for d in docs]


# ---------------------------- User management (admin) ----------------------------

@api_router.get("/users")
async def list_users(admin=Depends(require_admin)):
    users = await db.users.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    return [public_user(u) for u in users]


@api_router.post("/users/{user_id}/approve")
async def approve_user(user_id: str, admin=Depends(require_admin)):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.get("role") == "Admin":
        raise HTTPException(status_code=400, detail="Admin account cannot be modified")
    if user.get("status") == "Approved":
        raise HTTPException(status_code=400, detail="User is already approved")
    await db.users.update_one(
        {"id": user_id},
        {"$set": {"status": "Approved", "approved_at": datetime.now(timezone.utc).isoformat()}},
    )
    updated = await db.users.find_one({"id": user_id}, {"_id": 0})
    return public_user(updated)


@api_router.post("/users/{user_id}/reject")
async def reject_user(user_id: str, admin=Depends(require_admin)):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.get("role") == "Admin":
        raise HTTPException(status_code=400, detail="Admin account cannot be modified")
    if user.get("status") == "Rejected":
        raise HTTPException(status_code=400, detail="User is already rejected")
    await db.users.update_one(
        {"id": user_id},
        {"$set": {"status": "Rejected", "rejected_at": datetime.now(timezone.utc).isoformat()}},
    )
    updated = await db.users.find_one({"id": user_id}, {"_id": 0})
    return public_user(updated)


@api_router.delete("/users/{user_id}")
async def remove_user(user_id: str, admin=Depends(require_admin)):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.get("role") == "Admin":
        raise HTTPException(status_code=400, detail="Admin account cannot be removed")
    await db.users.delete_one({"id": user_id})
    return {"message": f"User {user.get('full_name')} has been removed"}


@api_router.post("/users/{user_id}/reset-password")
async def reset_user_password(user_id: str, admin=Depends(require_admin)):
    user = await db.users.find_one({"id": user_id})
    if not user:
        raise HTTPException(status_code=404, detail="User not found")
    if user.get("role") == "Admin":
        raise HTTPException(status_code=400, detail="Admin account cannot be modified")

    temp_password = generate_temp_password()
    salt, digest = hash_password(temp_password)
    await db.users.update_one(
        {"id": user_id},
        {"$set": {
            "password_salt": salt,
            "password_hash": digest,
            "must_change_password": True,
            "reset_requested": False,
            "password_reset_at": datetime.now(timezone.utc).isoformat(),
        }},
    )
    updated = await db.users.find_one({"id": user_id}, {"_id": 0})
    return {
        "message": f"Temporary password generated for {user.get('full_name')}. Share it securely; the user must change it at next login.",
        "temp_password": temp_password,
        "user": public_user(updated),
    }


# ---------------------------- Budget per Department (admin) ----------------------------

@api_router.get("/budgets")
async def get_budgets(admin=Depends(require_admin)):
    depts = await db.master_departments.find({}, {"_id": 0}).sort("order", 1).to_list(200)
    budget_docs = await db.department_budgets.find({}, {"_id": 0}).to_list(500)
    budget_map = {b["department"]: b.get("amount", 0) for b in budget_docs}

    # Pemakaian = total PR berstatus Submitted per department
    pipeline = [
        {"$match": {"status": "Submitted"}},
        {"$group": {"_id": "$department", "used": {"$sum": "$total"}}},
    ]
    usage_map = {}
    async for row in db.purchase_invoices.aggregate(pipeline):
        usage_map[row["_id"] or ""] = row["used"]

    rows = []
    for d in depts:
        name = d["name"]
        budget = float(budget_map.get(name, 0))
        used = float(usage_map.get(name, 0))
        rows.append({
            "department": name,
            "budget": budget,
            "used": used,
            "remaining": budget - used,
        })
    return rows


@api_router.put("/budgets")
async def upsert_budget(payload: BudgetIn, admin=Depends(require_admin)):
    name = (payload.department or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Department is required")
    dept = await db.master_departments.find_one({"name": name})
    if not dept:
        raise HTTPException(status_code=400, detail="Invalid department")
    if payload.amount is None or payload.amount < 0:
        raise HTTPException(status_code=400, detail="Budget amount must be 0 or greater")

    await db.department_budgets.update_one(
        {"department": name},
        {"$set": {
            "department": name,
            "amount": float(payload.amount),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }},
        upsert=True,
    )
    return {"message": f"Budget for {name} saved", "department": name, "amount": float(payload.amount)}


# ---------------------------- Vendor database (admin) ----------------------------

def vendor_public(v: dict) -> dict:
    return {
        "id": v.get("id"),
        "name": v.get("name"),
        "contact_person": v.get("contact_person", ""),
        "phone": v.get("phone", ""),
        "email": v.get("email", ""),
        "address": v.get("address", ""),
        "created_at": v.get("created_at"),
        "updated_at": v.get("updated_at"),
    }


@api_router.get("/vendors")
async def list_vendors(admin=Depends(require_admin)):
    vendors = await db.vendors.find({}, {"_id": 0}).sort("name", 1).to_list(1000)
    return [vendor_public(v) for v in vendors]


@api_router.post("/vendors")
async def create_vendor(payload: VendorIn, admin=Depends(require_admin)):
    name = (payload.name or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Vendor name is required")
    existing = await db.vendors.find_one({"name": {"$regex": f"^{name}$", "$options": "i"}})
    if existing:
        raise HTTPException(status_code=400, detail="Vendor already exists")
    vendor = {
        "id": str(uuid.uuid4()),
        "name": name,
        "contact_person": (payload.contact_person or "").strip(),
        "phone": (payload.phone or "").strip(),
        "email": (payload.email or "").strip(),
        "address": (payload.address or "").strip(),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.vendors.insert_one({**vendor})
    return vendor_public(vendor)


@api_router.put("/vendors/{vendor_id}")
async def update_vendor(vendor_id: str, payload: VendorIn, admin=Depends(require_admin)):
    vendor = await db.vendors.find_one({"id": vendor_id})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    name = (payload.name or "").strip()
    if not name:
        raise HTTPException(status_code=400, detail="Vendor name is required")
    dup = await db.vendors.find_one({
        "name": {"$regex": f"^{name}$", "$options": "i"},
        "id": {"$ne": vendor_id},
    })
    if dup:
        raise HTTPException(status_code=400, detail="Vendor already exists")
    await db.vendors.update_one(
        {"id": vendor_id},
        {"$set": {
            "name": name,
            "contact_person": (payload.contact_person or "").strip(),
            "phone": (payload.phone or "").strip(),
            "email": (payload.email or "").strip(),
            "address": (payload.address or "").strip(),
            "updated_at": datetime.now(timezone.utc).isoformat(),
        }},
    )
    updated = await db.vendors.find_one({"id": vendor_id}, {"_id": 0})
    return vendor_public(updated)


@api_router.delete("/vendors/{vendor_id}")
async def delete_vendor(vendor_id: str, admin=Depends(require_admin)):
    vendor = await db.vendors.find_one({"id": vendor_id})
    if not vendor:
        raise HTTPException(status_code=404, detail="Vendor not found")
    await db.vendors.delete_one({"id": vendor_id})
    return {"message": f"Vendor {vendor.get('name')} has been removed"}


MASTER_LIST_KINDS = {"clients": "master_clients", "projects": "master_projects"}
MASTER_LIST_PR_FIELD = {"clients": "client_name", "projects": "detail_project"}


class MasterItemIn(BaseModel):
    name: str


class MasterItemRename(BaseModel):
    old_name: str
    new_name: str


def master_collection_for(kind: str) -> str:
    coll = MASTER_LIST_KINDS.get(kind)
    if not coll:
        raise HTTPException(status_code=404, detail="Unknown master list")
    return coll


@secured.get("/master-list/{kind}")
async def list_master_items(kind: str):
    coll = master_collection_for(kind)
    field = MASTER_LIST_PR_FIELD[kind]
    docs = await db[coll].find({}, {"_id": 0, "name": 1}).sort("order", 1).to_list(500)
    items = []
    for d in docs:
        used = await db.purchase_invoices.count_documents({field: d["name"]})
        items.append({"name": d["name"], "used_in_pr": used})
    return items


@secured.post("/master-list/{kind}")
async def add_master_item(kind: str, payload: MasterItemIn):
    coll = master_collection_for(kind)
    clean = (payload.name or "").strip()
    if not clean:
        raise HTTPException(status_code=400, detail="Name is required")
    docs = await db[coll].find({}, {"_id": 0, "name": 1, "order": 1}).to_list(500)
    if any((d.get("name") or "").strip().lower() == clean.lower() for d in docs):
        raise HTTPException(status_code=400, detail=f"'{clean}' already exists")
    next_order = max([d.get("order", 0) for d in docs], default=-1) + 1
    await db[coll].insert_one({"name": clean, "order": next_order})
    return {"message": f"'{clean}' has been added"}


@secured.put("/master-list/{kind}")
async def rename_master_item(kind: str, payload: MasterItemRename):
    coll = master_collection_for(kind)
    field = MASTER_LIST_PR_FIELD[kind]
    old = (payload.old_name or "").strip()
    new = (payload.new_name or "").strip()
    if not new:
        raise HTTPException(status_code=400, detail="New name is required")
    existing = await db[coll].find_one({"name": old})
    if not existing:
        raise HTTPException(status_code=404, detail="Item not found")
    if new.lower() != old.lower():
        docs = await db[coll].find({}, {"_id": 0, "name": 1}).to_list(500)
        if any((d.get("name") or "").strip().lower() == new.lower() for d in docs):
            raise HTTPException(status_code=400, detail=f"'{new}' already exists")
    await db[coll].update_one({"name": old}, {"$set": {"name": new}})
    # Nama pada PR yang sudah ada ikut diperbarui agar konsisten
    await db.purchase_invoices.update_many({field: old}, {"$set": {field: new}})
    return {"message": f"'{old}' renamed to '{new}'"}


@secured.delete("/master-list/{kind}")
async def delete_master_item(kind: str, name: str):
    # Aksi eksplisit user dengan konfirmasi di UI; hanya menghapus dari master list,
    # PR lama tetap menyimpan nama tersebut.
    coll = master_collection_for(kind)
    existing = await db[coll].find_one({"name": name})
    if not existing:
        raise HTTPException(status_code=404, detail="Item not found")
    await db[coll].delete_one({"name": name})
    return {"message": f"'{name}' has been removed"}


@secured.get("/master-data")
async def get_master_data():
    async def fetch(collection):
        docs = await db[collection].find({}, {"_id": 0}).sort("order", 1).to_list(200)
        return docs

    clients = [d["name"] for d in await fetch("master_clients")]
    projects = [d["name"] for d in await fetch("master_projects")]
    urgency_levels = [d["name"] for d in await fetch("master_urgency")]
    departments = [d["name"] for d in await fetch("master_departments")]
    requesters = [d["name"] for d in await fetch("master_requesters")]
    terms = [d["name"] for d in await fetch("master_terms")]
    currencies = [d["name"] for d in await fetch("master_currencies")]
    units = [d["name"] for d in await fetch("master_units")]
    products = await fetch("master_products")

    return {
        "clients": clients,
        "projects": projects,
        "urgency_levels": urgency_levels,
        "departments": departments,
        "requesters": requesters,
        "terms": terms,
        "currencies": currencies,
        "units": units,
        "products": products,
    }


@secured.get("/products/{sku}")
async def get_product(sku: str):
    product = await db.master_products.find_one({"sku": sku}, {"_id": 0})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")
    return product


async def _next_sku() -> str:
    docs = await db.master_products.find({}, {"sku": 1}).to_list(2000)
    max_n = 0
    for d in docs:
        sku = d.get("sku", "") or ""
        if sku.startswith("SKU-"):
            try:
                max_n = max(max_n, int(sku.split("-")[1]))
            except (ValueError, IndexError):
                pass
    return f"SKU-{max_n + 1:04d}"


@secured.post("/products")
async def create_product(payload: ProductUpdate):
    if not payload.name or not payload.name.strip():
        raise HTTPException(status_code=400, detail="Product name is required")
    if payload.unit_price is None or payload.unit_price < 0:
        raise HTTPException(status_code=400, detail="Unit price must be 0 or more")
    if payload.status not in ("Active", "Inactive"):
        raise HTTPException(status_code=400, detail="Status must be Active or Inactive")

    sku = await _next_sku()
    docs = await db.master_products.find({}, {"order": 1}).to_list(2000)
    next_order = max([d.get("order", 0) for d in docs], default=-1) + 1

    product = {
        "name": payload.name.strip(),
        "sku": sku,
        "description": payload.description,
        "unit": payload.unit or "Pcs",
        "unit_price": payload.unit_price,
        "status": payload.status,
        "images": [],
        "order": next_order,
    }
    await db.master_products.insert_one({**product})
    return product


@secured.delete("/products/{sku}")
async def delete_product(sku: str):
    result = await db.master_products.delete_one({"sku": sku})
    if result.deleted_count == 0:
        raise HTTPException(status_code=404, detail="Product not found")
    return {"deleted": True, "sku": sku}


MAX_IMAGES = 5
MAX_UPLOAD_BYTES = 5 * 1024 * 1024


@secured.post("/products/{sku}/images")
async def upload_product_image(sku: str, file: UploadFile = File(...)):
    product = await db.master_products.find_one({"sku": sku})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    images = product.get("images", []) or []
    if len(images) >= MAX_IMAGES:
        raise HTTPException(status_code=400, detail=f"Maximum {MAX_IMAGES} images per product")

    data = await file.read()
    if len(data) > MAX_UPLOAD_BYTES:
        raise HTTPException(status_code=400, detail="Image too large (max 5 MB)")

    try:
        img = Image.open(io.BytesIO(data))
        img = img.convert("RGB")
    except Exception:
        raise HTTPException(status_code=400, detail="Invalid image file")

    img.thumbnail((600, 600))
    buf = io.BytesIO()
    img.save(buf, format="JPEG", quality=82)
    data_url = f"data:image/jpeg;base64,{base64.b64encode(buf.getvalue()).decode()}"

    images.append(data_url)
    await db.master_products.update_one({"sku": sku}, {"$set": {"images": images}})
    updated = await db.master_products.find_one({"sku": sku}, {"_id": 0})
    return updated


@secured.delete("/products/{sku}/images/{index}")
async def delete_product_image(sku: str, index: int):
    product = await db.master_products.find_one({"sku": sku})
    if not product:
        raise HTTPException(status_code=404, detail="Product not found")

    images = product.get("images", []) or []
    if index < 0 or index >= len(images):
        raise HTTPException(status_code=400, detail="Invalid image index")

    images.pop(index)
    await db.master_products.update_one({"sku": sku}, {"$set": {"images": images}})
    updated = await db.master_products.find_one({"sku": sku}, {"_id": 0})
    return updated


@secured.put("/products/{sku}")
async def update_product(sku: str, payload: ProductUpdate):
    existing = await db.master_products.find_one({"sku": sku})
    if not existing:
        raise HTTPException(status_code=404, detail="Product not found")

    if not payload.name or not payload.name.strip():
        raise HTTPException(status_code=400, detail="Product name is required")
    if not payload.unit or not payload.unit.strip():
        raise HTTPException(status_code=400, detail="Unit is required")
    if payload.unit_price is None or payload.unit_price < 0:
        raise HTTPException(status_code=400, detail="Unit price must be 0 or more")
    if payload.status not in ("Active", "Inactive"):
        raise HTTPException(status_code=400, detail="Status must be Active or Inactive")

    await db.master_products.update_one(
        {"sku": sku},
        {"$set": {
            "name": payload.name.strip(),
            "description": payload.description,
            "unit": payload.unit,
            "unit_price": payload.unit_price,
            "status": payload.status,
        }},
    )
    updated = await db.master_products.find_one({"sku": sku}, {"_id": 0})
    return updated


def validate_invoice_payload(payload: PurchaseInvoiceIn):
    if not payload.request_date:
        raise HTTPException(status_code=400, detail="Request date is required")
    if not payload.due_date:
        raise HTTPException(status_code=400, detail="Due date is required")
    if not payload.line_items or len(payload.line_items) == 0:
        raise HTTPException(status_code=400, detail="At least one product line item is required")

    for i, li in enumerate(payload.line_items):
        if not li.product or not li.product.strip():
            raise HTTPException(status_code=400, detail=f"Line {i + 1}: product is required")
        if li.qty is None or li.qty <= 0:
            raise HTTPException(status_code=400, detail=f"Line {i + 1}: qty must be greater than 0")
        if li.unit_price is None or li.unit_price < 0:
            raise HTTPException(status_code=400, detail=f"Line {i + 1}: unit price must be 0 or more")
        if li.vat_percent is not None and not (0 <= li.vat_percent <= 100):
            raise HTTPException(status_code=400, detail=f"Line {i + 1}: VAT must be between 0 and 100")
        if li.wht_percent is not None and not (0 <= li.wht_percent <= 100):
            raise HTTPException(status_code=400, detail=f"Line {i + 1}: WHT must be between 0 and 100")


def invoice_fields_from_payload(payload: PurchaseInvoiceIn, computed):
    computed_lines, subtotal, vat_total, wht_total, total = computed
    return {
        "request_date": payload.request_date,
        "due_date": payload.due_date,
        "client_name": payload.client_name,
        "department": payload.department,
        "reference_no": payload.reference_no,
        "detail_project": payload.detail_project,
        "requester": payload.requester,
        "level_of_urgency": payload.level_of_urgency,
        "term_of_payment": payload.term_of_payment,
        "currency": payload.currency,
        "price_include_vat": payload.price_include_vat,
        "price_include_wht": payload.price_include_wht,
        "line_items": computed_lines,
        "subtotal": subtotal,
        "vat_total": vat_total,
        "wht_total": wht_total,
        "total": total,
    }


async def ensure_master_item(collection: str, name: str):
    """Jika nilai diketik manual dan belum ada di master list,
    tambahkan agar muncul di dropdown berikutnya (anti-duplikat, case-insensitive)."""
    clean = (name or "").strip()
    if not clean:
        return
    docs = await db[collection].find({}, {"_id": 0, "name": 1, "order": 1}).to_list(500)
    if any((d.get("name") or "").strip().lower() == clean.lower() for d in docs):
        return
    next_order = max([d.get("order", 0) for d in docs], default=-1) + 1
    await db[collection].insert_one({"name": clean, "order": next_order})


async def ensure_master_project(name: str):
    await ensure_master_item("master_projects", name)


async def ensure_master_client(name: str):
    await ensure_master_item("master_clients", name)


def new_item_tracking() -> dict:
    return {
        "item_id": str(uuid.uuid4()),
        "item_status": "Baru",
        "delivered_qty": 0,
        "delivery_log": [],
        "status_history": [],
        "po_date": "",
        "invoices": [],
    }


def merge_item_tracking(computed_lines, existing_lines=None):
    """Pertahankan status/history item saat PR diedit (match via item_id);
    item baru mendapat tracking default (status 'Baru')."""
    by_id = {li.get("item_id"): li for li in (existing_lines or []) if li.get("item_id")}
    for line in computed_lines:
        prev = by_id.get(line.get("item_id"))
        if prev:
            line["item_status"] = prev.get("item_status", "Baru")
            line["delivered_qty"] = prev.get("delivered_qty", 0)
            line["delivery_log"] = prev.get("delivery_log", [])
            line["status_history"] = prev.get("status_history", [])
            line["po_date"] = prev.get("po_date", "")
            line["invoices"] = prev.get("invoices", [])
        else:
            line.update(new_item_tracking())
    return computed_lines


def pr_progress_status(inv: dict) -> str:
    """Status PR turunan dari status item:
    'Baru' jika belum ada item diproses, 'In Progress' jika ada yang diubah admin,
    'Completed' jika semua item Completed."""
    if inv.get("status") == "Cancelled":
        return "Cancelled"
    statuses = [li.get("item_status", "Baru") for li in inv.get("line_items", [])]
    if statuses and all(s == "Completed" for s in statuses):
        return "Completed"
    if any(s != "Baru" for s in statuses):
        return "In Progress"
    return "Baru"


def with_live_urgency(inv: dict) -> dict:
    """Level of Urgency dihitung ulang setiap hari terhadap Due Date
    sehingga otomatis berubah semakin dekat ke due date (kecuali PR Cancelled).
    Sekaligus menambahkan progress_status turunan dari status item."""
    if inv and inv.get("status") != "Cancelled" and inv.get("due_date"):
        inv["level_of_urgency"] = derive_urgency(inv.get("due_date"))
    if inv is not None:
        inv["progress_status"] = pr_progress_status(inv)
    return inv


@secured.post("/purchase-invoices")
async def create_purchase_invoice(payload: PurchaseInvoiceIn, user=Depends(get_current_user)):
    # Request Date selalu otomatis = hari ini (tidak bisa diisi manual)
    payload.request_date = datetime.now(timezone.utc).date().isoformat()
    # Level of Urgency otomatis dari Due Date
    payload.level_of_urgency = derive_urgency(payload.due_date)
    # Department terkunci untuk non-Admin: selalu mengikuti department pendaftaran
    if user.get("role") != "Admin":
        payload.department = user.get("department") or ""
    # Requestor otomatis dari nama saat mendaftar (tidak bisa diganti dari client)
    payload.requester = user.get("full_name") or payload.requester or ""

    validate_invoice_payload(payload)
    # Project/Client baru yang diketik manual otomatis masuk ke master list
    await ensure_master_project(payload.detail_project)
    await ensure_master_client(payload.client_name)
    computed = compute_invoice(payload.line_items)
    # Item tracking: setiap barang mendapat item_id + status awal "Baru"
    merge_item_tracking(computed[0])
    pr_code = await next_pr_code()

    invoice = {
        "id": str(uuid.uuid4()),
        "pr_code": pr_code,
        "status": "Submitted",
        **invoice_fields_from_payload(payload, computed),
        "created_at": datetime.now(timezone.utc).isoformat(),
    }

    await db.purchase_invoices.insert_one({**invoice})
    return invoice


@secured.get("/purchase-invoices")
async def list_purchase_invoices():
    invoices = await db.purchase_invoices.find({}, {"_id": 0}).sort("created_at", -1).to_list(500)
    # Urgency otomatis berubah dari hari ke hari mendekati Due Date
    return [with_live_urgency(inv) for inv in invoices]


@secured.get("/purchase-invoices/{pr_code}")
async def get_purchase_invoice(pr_code: str):
    invoice = await db.purchase_invoices.find_one({"pr_code": pr_code}, {"_id": 0})
    if not invoice:
        raise HTTPException(status_code=404, detail="Purchase request not found")
    return with_live_urgency(invoice)


@secured.put("/purchase-invoices/{pr_code}")
async def update_purchase_invoice(pr_code: str, payload: PurchaseInvoiceIn, user=Depends(get_current_user)):
    existing = await db.purchase_invoices.find_one({"pr_code": pr_code})
    if not existing:
        raise HTTPException(status_code=404, detail="Purchase request not found")
    if existing.get("status") == "Cancelled":
        raise HTTPException(status_code=400, detail="Cancelled purchase request cannot be edited")

    # Department terkunci untuk non-Admin: selalu mengikuti department pendaftaran
    if user.get("role") != "Admin":
        payload.department = user.get("department") or ""

    # Request Date asli dipertahankan (tidak bisa diubah manual)
    payload.request_date = existing.get("request_date") or datetime.now(timezone.utc).date().isoformat()
    # Level of Urgency dihitung ulang dari Due Date terhadap hari ini
    payload.level_of_urgency = derive_urgency(payload.due_date)
    # Requestor asli dipertahankan (auto-filled dari nama pendaftaran pembuat PR)
    payload.requester = existing.get("requester") or user.get("full_name") or ""

    validate_invoice_payload(payload)
    # Project/Client baru yang diketik manual otomatis masuk ke master list
    await ensure_master_project(payload.detail_project)
    await ensure_master_client(payload.client_name)
    computed = compute_invoice(payload.line_items)
    # Pertahankan status/history pengadaan per item saat PR diedit
    merge_item_tracking(computed[0], existing.get("line_items", []))

    updates = {
        **invoice_fields_from_payload(payload, computed),
        "updated_at": datetime.now(timezone.utc).isoformat(),
    }
    await db.purchase_invoices.update_one({"pr_code": pr_code}, {"$set": updates})
    updated = await db.purchase_invoices.find_one({"pr_code": pr_code}, {"_id": 0})
    return with_live_urgency(updated)


@secured.post("/purchase-invoices/{pr_code}/cancel")
async def cancel_purchase_invoice(pr_code: str):
    existing = await db.purchase_invoices.find_one({"pr_code": pr_code})
    if not existing:
        raise HTTPException(status_code=404, detail="Purchase request not found")
    if existing.get("status") == "Cancelled":
        raise HTTPException(status_code=400, detail="Purchase request is already cancelled")

    await db.purchase_invoices.update_one(
        {"pr_code": pr_code},
        {"$set": {"status": "Cancelled", "cancelled_at": datetime.now(timezone.utc).isoformat()}},
    )
    updated = await db.purchase_invoices.find_one({"pr_code": pr_code}, {"_id": 0})
    return updated


@secured.put("/purchase-invoices/{pr_code}/items/{item_id}/status")
async def update_item_status(pr_code: str, item_id: str, payload: ItemStatusIn, admin=Depends(require_admin)):
    """Update status pengadaan per barang — hanya Admin.
    'Partially Delivered' wajib menyertakan delivered_qty dan dicatat
    beserta timestamp sebagai bukti history."""
    status = (payload.status or "").strip()
    if status not in ITEM_STATUSES:
        raise HTTPException(status_code=400, detail=f"Invalid status. Allowed: {', '.join(ITEM_STATUSES)}")

    invoice = await db.purchase_invoices.find_one({"pr_code": pr_code})
    if not invoice:
        raise HTTPException(status_code=404, detail="Purchase request not found")
    if invoice.get("status") == "Cancelled":
        raise HTTPException(status_code=400, detail="Cancelled purchase request items cannot be updated")

    lines = invoice.get("line_items", [])
    idx = next((i for i, li in enumerate(lines) if li.get("item_id") == item_id), None)
    if idx is None:
        raise HTTPException(status_code=404, detail="Item not found in this purchase request")

    item = lines[idx]
    now_iso = datetime.now(timezone.utc).isoformat()
    admin_name = admin.get("full_name") or "Admin"

    delivered_entry = None
    if status == "Partially Delivered":
        qty = payload.delivered_qty or 0
        if qty <= 0:
            raise HTTPException(status_code=400, detail="Delivered quantity is required for Partially Delivered")
        already = sum(e.get("qty", 0) for e in item.get("delivery_log", []))
        if already + qty > (item.get("qty") or 0):
            raise HTTPException(
                status_code=400,
                detail=f"Total delivered ({already + qty:g}) exceeds item quantity ({item.get('qty'):g})",
            )
        delivered_entry = {"qty": qty, "timestamp": now_iso, "by": admin_name}
        item.setdefault("delivery_log", []).append(delivered_entry)
        item["delivered_qty"] = already + qty

    item["item_status"] = status
    history_entry = {"status": status, "timestamp": now_iso, "by": admin_name}
    if delivered_entry:
        history_entry["delivered_qty"] = delivered_entry["qty"]
    item.setdefault("status_history", []).append(history_entry)

    await db.purchase_invoices.update_one({"pr_code": pr_code}, {"$set": {"line_items": lines}})
    updated = await db.purchase_invoices.find_one({"pr_code": pr_code}, {"_id": 0})
    return with_live_urgency(updated)


async def _find_invoice_item(pr_code: str, item_id: str):
    """Ambil invoice PR (non-cancelled) + index item; error jika tidak ditemukan."""
    invoice = await db.purchase_invoices.find_one({"pr_code": pr_code})
    if not invoice:
        raise HTTPException(status_code=404, detail="Purchase request not found")
    if invoice.get("status") == "Cancelled":
        raise HTTPException(status_code=400, detail="Cancelled purchase request cannot be updated")
    lines = invoice.get("line_items", [])
    idx = next((i for i, li in enumerate(lines) if li.get("item_id") == item_id), None)
    if idx is None:
        raise HTTPException(status_code=404, detail="Item not found in this purchase request")
    return invoice, lines, idx


@secured.put("/purchase-invoices/{pr_code}/items/{item_id}/po-date")
async def set_item_po_date(pr_code: str, item_id: str, payload: PoDateIn, admin=Depends(require_admin)):
    """Set tanggal terbit PO per barang — hanya Admin."""
    _, lines, idx = await _find_invoice_item(pr_code, item_id)
    lines[idx]["po_date"] = (payload.po_date or "").strip()
    await db.purchase_invoices.update_one({"pr_code": pr_code}, {"$set": {"line_items": lines}})
    updated = await db.purchase_invoices.find_one({"pr_code": pr_code}, {"_id": 0})
    return with_live_urgency(updated)


@secured.post("/purchase-invoices/{pr_code}/items/{item_id}/invoices")
async def add_item_invoice(pr_code: str, item_id: str, payload: InvoiceEntryIn, admin=Depends(require_admin)):
    """Catat invoice vendor per barang (bisa lebih dari satu: DP s/d pelunasan) — hanya Admin."""
    inv_no = (payload.invoice_no or "").strip()
    inv_date = (payload.invoice_date or "").strip()
    if not inv_no:
        raise HTTPException(status_code=400, detail="Invoice number is required")
    if not inv_date:
        raise HTTPException(status_code=400, detail="Invoice date is required")
    if (payload.amount or 0) <= 0:
        raise HTTPException(status_code=400, detail="Invoice amount must be greater than 0")

    _, lines, idx = await _find_invoice_item(pr_code, item_id)
    entry = {
        "invoice_id": str(uuid.uuid4()),
        "invoice_no": inv_no,
        "invoice_date": inv_date,
        "amount": payload.amount,
        "payment_date": "",
        "created_at": datetime.now(timezone.utc).isoformat(),
        "by": admin.get("full_name") or "Admin",
    }
    lines[idx].setdefault("invoices", []).append(entry)
    await db.purchase_invoices.update_one({"pr_code": pr_code}, {"$set": {"line_items": lines}})
    updated = await db.purchase_invoices.find_one({"pr_code": pr_code}, {"_id": 0})
    return with_live_urgency(updated)


@secured.put("/purchase-invoices/{pr_code}/items/{item_id}/invoices/{invoice_id}/payment")
async def set_invoice_payment(
    pr_code: str, item_id: str, invoice_id: str, payload: InvoicePaymentIn, admin=Depends(require_admin)
):
    """Catat tanggal pembayaran invoice (kosongkan untuk membatalkan tanda bayar) — hanya Admin."""
    _, lines, idx = await _find_invoice_item(pr_code, item_id)
    entries = lines[idx].get("invoices", [])
    entry = next((e for e in entries if e.get("invoice_id") == invoice_id), None)
    if entry is None:
        raise HTTPException(status_code=404, detail="Invoice not found for this item")
    entry["payment_date"] = (payload.payment_date or "").strip()
    await db.purchase_invoices.update_one({"pr_code": pr_code}, {"$set": {"line_items": lines}})
    updated = await db.purchase_invoices.find_one({"pr_code": pr_code}, {"_id": 0})
    return with_live_urgency(updated)


@secured.delete("/purchase-invoices/{pr_code}/items/{item_id}/invoices/{invoice_id}")
async def delete_item_invoice(pr_code: str, item_id: str, invoice_id: str, admin=Depends(require_admin)):
    """Hapus satu entri invoice (aksi eksplisit Admin dengan konfirmasi di UI,
    untuk koreksi salah input). Filter sempit per invoice_id."""
    _, lines, idx = await _find_invoice_item(pr_code, item_id)
    entries = lines[idx].get("invoices", [])
    if not any(e.get("invoice_id") == invoice_id for e in entries):
        raise HTTPException(status_code=404, detail="Invoice not found for this item")
    lines[idx]["invoices"] = [e for e in entries if e.get("invoice_id") != invoice_id]
    await db.purchase_invoices.update_one({"pr_code": pr_code}, {"$set": {"line_items": lines}})
    updated = await db.purchase_invoices.find_one({"pr_code": pr_code}, {"_id": 0})
    return with_live_urgency(updated)


@secured.get("/payment-list")
async def payment_list():
    """Semua invoice vendor yang sudah diterima, lintas PR (non-cancelled),
    satu baris per invoice (1 barang bisa punya banyak invoice: DP s/d pelunasan)."""
    invoices = await db.purchase_invoices.find(
        {"status": {"$ne": "Cancelled"}}, {"_id": 0}
    ).sort("created_at", -1).to_list(500)
    rows = []
    for inv in invoices:
        for li in inv.get("line_items", []):
            for e in li.get("invoices", []):
                rows.append({
                    "pr_code": inv.get("pr_code"),
                    "requester": inv.get("requester"),
                    "department": inv.get("department"),
                    "currency": inv.get("currency"),
                    "item_id": li.get("item_id"),
                    "product": li.get("product"),
                    "po_date": li.get("po_date", ""),
                    "invoice_id": e.get("invoice_id"),
                    "invoice_no": e.get("invoice_no"),
                    "invoice_date": e.get("invoice_date"),
                    "amount": e.get("amount", 0),
                    "payment_date": e.get("payment_date", ""),
                })
    rows.sort(key=lambda r: r.get("invoice_date") or "", reverse=True)
    return rows


MONTH_LABELS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"]


def _month_key(date_str: str):
    s = (date_str or "").strip()[:7]  # YYYY-MM
    if len(s) == 7 and s[4] == "-":
        return s
    return None


@secured.get("/expense-chart")
async def expense_chart():
    """Total expense per bulan untuk line chart.
    - cash_flow: jumlah invoice yang BENAR-BENAR dibayar di bulan tsb (basis payment_date)
    - income_statement: PO sudah terbit DAN invoice vendor diterima di bulan tsb (basis invoice_date, syarat po_date terisi)
    """
    invoices = await db.purchase_invoices.find(
        {"status": {"$ne": "Cancelled"}}, {"_id": 0, "line_items": 1}
    ).to_list(500)
    cash, income = {}, {}
    for inv in invoices:
        for li in inv.get("line_items", []):
            for e in li.get("invoices", []):
                amt = e.get("amount", 0) or 0
                pk = _month_key(e.get("payment_date"))
                if pk:
                    cash[pk] = cash.get(pk, 0) + amt
                ik = _month_key(e.get("invoice_date"))
                if ik and (li.get("po_date") or "").strip():
                    income[ik] = income.get(ik, 0) + amt
    months = sorted(set(cash) | set(income))
    data = []
    for m in months:
        year, mon = m.split("-")
        label = f"{MONTH_LABELS[int(mon) - 1]} {year[2:]}"
        data.append({
            "month": m,
            "label": label,
            "cash_flow": round(cash.get(m, 0), 2),
            "income_statement": round(income.get(m, 0), 2),
        })
    return data


@secured.get("/procurement-items")
async def list_procurement_items():
    """List semua request barang lintas PR (tanpa pengelompokan per PR)
    untuk halaman Monitoring Pengadaan Perangkat. PR Cancelled dikecualikan."""
    invoices = await db.purchase_invoices.find(
        {"status": {"$ne": "Cancelled"}}, {"_id": 0}
    ).sort("created_at", -1).to_list(500)
    items = []
    for inv in invoices:
        for li in inv.get("line_items", []):
            items.append({
                "pr_code": inv.get("pr_code"),
                "request_date": inv.get("request_date"),
                "due_date": inv.get("due_date"),
                "requester": inv.get("requester"),
                "department": inv.get("department"),
                "currency": inv.get("currency"),
                "item_id": li.get("item_id"),
                "product": li.get("product"),
                "description": li.get("description", ""),
                "qty": li.get("qty", 0),
                "unit": li.get("unit", ""),
                "amount": li.get("amount", 0),
                "item_status": li.get("item_status", "Baru"),
                "delivered_qty": li.get("delivered_qty", 0),
                "delivery_log": li.get("delivery_log", []),
            })
    return items


# ---------------------------- Export: PDF & Excel ----------------------------

def fmt_id(n) -> str:
    try:
        return f"{float(n):,.0f}".replace(",", ".")
    except (TypeError, ValueError):
        return "0"


def _pct(v) -> str:
    if not v:
        return "-"
    s = f"{float(v):g}"
    return f"{s}%"


def build_pr_pdf(inv: dict) -> bytes:
    from reportlab.lib.pagesizes import A4
    from reportlab.lib import colors
    from reportlab.lib.styles import getSampleStyleSheet, ParagraphStyle
    from reportlab.lib.units import mm
    from reportlab.platypus import SimpleDocTemplate, Paragraph, Spacer, Table, TableStyle

    buf = io.BytesIO()
    doc = SimpleDocTemplate(
        buf, pagesize=A4,
        leftMargin=16 * mm, rightMargin=16 * mm, topMargin=16 * mm, bottomMargin=16 * mm,
        title=f"Purchase Request {inv.get('pr_code', '')}",
    )
    styles = getSampleStyleSheet()
    title_style = ParagraphStyle("t", parent=styles["Title"], fontSize=17, spaceAfter=2, alignment=0)
    sub_style = ParagraphStyle("s", parent=styles["Normal"], fontSize=9.5, textColor=colors.HexColor("#667085"))
    h2_style = ParagraphStyle("h2", parent=styles["Heading2"], fontSize=12, spaceBefore=12, spaceAfter=6)
    cell_style = ParagraphStyle("c", parent=styles["Normal"], fontSize=8.5)

    story = []
    story.append(Paragraph("AssistX Enterprise — Procurement", sub_style))
    story.append(Paragraph(f"Purchase Request {inv.get('pr_code', '')}", title_style))
    story.append(Paragraph(f"Status: {inv.get('status', 'Submitted')}", sub_style))
    story.append(Spacer(1, 10))

    info_pairs = [
        ("PR Code", inv.get("pr_code", "-")),
        ("Request Date", inv.get("request_date", "-")),
        ("Due Date", inv.get("due_date", "-")),
        ("Client Name", inv.get("client_name") or "-"),
        ("Department", inv.get("department") or "-"),
        ("Notes", inv.get("reference_no") or "-"),
        ("Detail Project", inv.get("detail_project") or "-"),
        ("Requestor", inv.get("requester") or "-"),
        ("Level of Urgency", inv.get("level_of_urgency") or "-"),
        ("Term of Payment", inv.get("term_of_payment") or "-"),
        ("Currency", inv.get("currency") or "-"),
        ("Submitted At", (inv.get("created_at") or "-")[:16].replace("T", " ")),
    ]
    info_rows = []
    for a in range(0, len(info_pairs), 2):
        left = info_pairs[a]
        right = info_pairs[a + 1] if a + 1 < len(info_pairs) else ("", "")
        info_rows.append([left[0], left[1], right[0], right[1]])
    info_table = Table(info_rows, colWidths=[35 * mm, 55 * mm, 35 * mm, 55 * mm])
    info_table.setStyle(TableStyle([
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("TEXTCOLOR", (0, 0), (0, -1), colors.HexColor("#667085")),
        ("TEXTCOLOR", (2, 0), (2, -1), colors.HexColor("#667085")),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(info_table)

    story.append(Paragraph("Products", h2_style))
    header = ["Product", "Description", "Qty", "Unit", "Unit Price", "VAT", "WHT", "Amount"]
    rows = [header]
    for li in inv.get("line_items", []):
        rows.append([
            Paragraph(str(li.get("product", "-")), cell_style),
            Paragraph(str(li.get("description") or "-"), cell_style),
            fmt_id(li.get("qty", 0)),
            li.get("unit") or "-",
            fmt_id(li.get("unit_price", 0)),
            _pct(li.get("vat_percent")),
            _pct(li.get("wht_percent")),
            fmt_id(li.get("amount", 0)),
        ])
    items_table = Table(rows, colWidths=[36 * mm, 38 * mm, 12 * mm, 12 * mm, 24 * mm, 12 * mm, 12 * mm, 28 * mm], repeatRows=1)
    items_table.setStyle(TableStyle([
        ("BACKGROUND", (0, 0), (-1, 0), colors.HexColor("#F2F4F7")),
        ("FONTSIZE", (0, 0), (-1, -1), 8.5),
        ("FONTNAME", (0, 0), (-1, 0), "Helvetica-Bold"),
        ("GRID", (0, 0), (-1, -1), 0.5, colors.HexColor("#D0D5DD")),
        ("ALIGN", (2, 1), (-1, -1), "RIGHT"),
        ("VALIGN", (0, 0), (-1, -1), "TOP"),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 5),
        ("TOPPADDING", (0, 0), (-1, -1), 5),
    ]))
    story.append(items_table)

    story.append(Spacer(1, 10))
    totals_rows = [
        ["Subtotal", fmt_id(inv.get("subtotal", 0))],
        ["Total VAT", fmt_id(inv.get("vat_total", 0))],
        ["Total WHT", f"-{fmt_id(inv.get('wht_total', 0))}"],
        ["Total", fmt_id(inv.get("total", 0))],
    ]
    totals_table = Table(totals_rows, colWidths=[40 * mm, 40 * mm], hAlign="RIGHT")
    totals_table.setStyle(TableStyle([
        ("FONTSIZE", (0, 0), (-1, -1), 9),
        ("ALIGN", (1, 0), (1, -1), "RIGHT"),
        ("FONTNAME", (0, 3), (-1, 3), "Helvetica-Bold"),
        ("LINEABOVE", (0, 3), (-1, 3), 0.7, colors.HexColor("#98A1B0")),
        ("BOTTOMPADDING", (0, 0), (-1, -1), 4),
        ("TOPPADDING", (0, 0), (-1, -1), 4),
    ]))
    story.append(totals_table)

    doc.build(story)
    return buf.getvalue()


def build_pr_excel(inv: dict) -> bytes:
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill, Alignment, Border, Side

    wb = Workbook()
    ws = wb.active
    ws.title = "Purchase Request"

    bold = Font(bold=True)
    header_fill = PatternFill(start_color="F2F4F7", end_color="F2F4F7", fill_type="solid")
    thin = Side(style="thin", color="D0D5DD")
    border = Border(left=thin, right=thin, top=thin, bottom=thin)

    ws["A1"] = "AssistX Enterprise — Procurement"
    ws["A1"].font = Font(size=10, color="667085")
    ws["A2"] = f"Purchase Request {inv.get('pr_code', '')}"
    ws["A2"].font = Font(size=15, bold=True)
    ws["A3"] = f"Status: {inv.get('status', 'Submitted')}"
    ws["A3"].font = Font(size=10, color="667085")

    info_pairs = [
        ("PR Code", inv.get("pr_code", "-")),
        ("Request Date", inv.get("request_date", "-")),
        ("Due Date", inv.get("due_date", "-")),
        ("Client Name", inv.get("client_name") or "-"),
        ("Department", inv.get("department") or "-"),
        ("Notes", inv.get("reference_no") or "-"),
        ("Detail Project", inv.get("detail_project") or "-"),
        ("Requestor", inv.get("requester") or "-"),
        ("Level of Urgency", inv.get("level_of_urgency") or "-"),
        ("Term of Payment", inv.get("term_of_payment") or "-"),
        ("Currency", inv.get("currency") or "-"),
        ("Submitted At", (inv.get("created_at") or "-")[:16].replace("T", " ")),
    ]
    row = 5
    for label, value in info_pairs:
        ws.cell(row=row, column=1, value=label).font = Font(color="667085")
        ws.cell(row=row, column=2, value=value)
        row += 1

    row += 1
    headers = ["Product", "Description", "Qty", "Unit", "Unit Price", "VAT %", "WHT %", "Amount"]
    for col, h in enumerate(headers, start=1):
        c = ws.cell(row=row, column=col, value=h)
        c.font = bold
        c.fill = header_fill
        c.border = border
    row += 1
    for li in inv.get("line_items", []):
        values = [
            li.get("product", "-"),
            li.get("description") or "-",
            li.get("qty", 0),
            li.get("unit") or "-",
            li.get("unit_price", 0),
            li.get("vat_percent") or 0,
            li.get("wht_percent") or 0,
            li.get("amount", 0),
        ]
        for col, v in enumerate(values, start=1):
            c = ws.cell(row=row, column=col, value=v)
            c.border = border
            if col in (3, 5, 6, 7, 8):
                c.alignment = Alignment(horizontal="right")
                if col in (5, 8):
                    c.number_format = "#,##0"
        row += 1

    row += 1
    totals = [
        ("Subtotal", inv.get("subtotal", 0)),
        ("Total VAT", inv.get("vat_total", 0)),
        ("Total WHT", -(inv.get("wht_total", 0) or 0)),
        ("Total", inv.get("total", 0)),
    ]
    for label, value in totals:
        lc = ws.cell(row=row, column=7, value=label)
        vc = ws.cell(row=row, column=8, value=value)
        vc.number_format = "#,##0"
        vc.alignment = Alignment(horizontal="right")
        if label == "Total":
            lc.font = bold
            vc.font = bold
        row += 1

    widths = [28, 32, 8, 8, 14, 8, 8, 16]
    for i, w in enumerate(widths, start=1):
        ws.column_dimensions[chr(64 + i)].width = w

    buf = io.BytesIO()
    wb.save(buf)
    return buf.getvalue()


@secured.get("/purchase-invoices/{pr_code}/pdf")
async def export_pr_pdf(pr_code: str):
    invoice = await db.purchase_invoices.find_one({"pr_code": pr_code}, {"_id": 0})
    if not invoice:
        raise HTTPException(status_code=404, detail="Purchase request not found")
    if invoice.get("status") == "Cancelled":
        raise HTTPException(status_code=400, detail="Cancelled purchase request cannot be exported")
    pdf_bytes = build_pr_pdf(with_live_urgency(invoice))
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{pr_code}.pdf"'},
    )


@secured.get("/purchase-invoices/{pr_code}/excel")
async def export_pr_excel(pr_code: str):
    invoice = await db.purchase_invoices.find_one({"pr_code": pr_code}, {"_id": 0})
    if not invoice:
        raise HTTPException(status_code=404, detail="Purchase request not found")
    if invoice.get("status") == "Cancelled":
        raise HTTPException(status_code=400, detail="Cancelled purchase request cannot be exported")
    xlsx_bytes = build_pr_excel(with_live_urgency(invoice))
    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{pr_code}.xlsx"'},
    )


# Include the routers in the main app
app.include_router(api_router)
app.include_router(secured)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)


@app.on_event("startup")
async def startup_seed():
    await seed_master_data()
    await seed_admin_user()
    # Migrate old records: transaction_no -> pr_code
    await db.purchase_invoices.update_many(
        {"transaction_no": {"$exists": True}},
        {"$rename": {"transaction_no": "pr_code"}},
    )
    # Migrate old records: add default status
    await db.purchase_invoices.update_many(
        {"status": {"$exists": False}},
        {"$set": {"status": "Submitted"}},
    )
    # Migrate old records: organization -> department
    await db.purchase_invoices.update_many(
        {"organization": {"$exists": True}},
        {"$rename": {"organization": "department"}},
    )
    # Backfill item tracking (item_id/status/po_date/invoices) untuk PR lama
    async for doc in db.purchase_invoices.find(
        {"$or": [
            {"line_items": {"$elemMatch": {"item_id": {"$exists": False}}}},
            {"line_items": {"$elemMatch": {"invoices": {"$exists": False}}}},
        ]},
        {"_id": 1, "line_items": 1},
    ):
        lines = doc.get("line_items", [])
        for li in lines:
            if not li.get("item_id"):
                li.update(new_item_tracking())
            li.setdefault("po_date", "")
            li.setdefault("invoices", [])
        await db.purchase_invoices.update_one({"_id": doc["_id"]}, {"$set": {"line_items": lines}})
    logger.info("Master data seeded")


@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()

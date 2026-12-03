import requests
import sys
from datetime import datetime, timedelta

BACKEND_URL = "https://placement-builder-1.preview.emergentagent.com/api"

class AuthAndNewFeaturesTester:
    def __init__(self):
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        self.admin_token = None
        self.test_user_token = None
        self.test_user_id = None

    def log_test(self, name, passed, message=""):
        self.tests_run += 1
        if passed:
            self.tests_passed += 1
            print(f"✅ PASS: {name}")
        else:
            print(f"❌ FAIL: {name}")
            if message:
                print(f"   → {message}")
        self.test_results.append({"name": name, "passed": passed, "message": message})

    # ==================== AUTH TESTS ====================
    
    def test_admin_login(self):
        """Test POST /api/auth/login with Admin/Admin123"""
        try:
            payload = {"login_id": "Admin", "password": "Admin123"}
            response = requests.post(f"{BACKEND_URL}/auth/login", json=payload, timeout=10)
            
            if response.status_code != 200:
                self.log_test("POST /api/auth/login - Admin login", False, 
                             f"Status: {response.status_code}, Response: {response.text}")
                return False
            
            data = response.json()
            if "token" not in data or "user" not in data:
                self.log_test("POST /api/auth/login - Admin login", False, 
                             "Missing token or user in response")
                return False
            
            if data["user"].get("role") != "Admin":
                self.log_test("POST /api/auth/login - Admin login", False, 
                             f"User role is not Admin: {data['user'].get('role')}")
                return False
            
            self.admin_token = data["token"]
            self.log_test("POST /api/auth/login - Admin login", True, 
                         f"Admin logged in successfully, role: {data['user']['role']}")
            return True
        except Exception as e:
            self.log_test("POST /api/auth/login - Admin login", False, str(e))
            return False
    
    def test_admin_login_wrong_password(self):
        """Test POST /api/auth/login with wrong password returns 401"""
        try:
            payload = {"login_id": "Admin", "password": "WrongPassword"}
            response = requests.post(f"{BACKEND_URL}/auth/login", json=payload, timeout=10)
            
            passed = response.status_code == 401
            self.log_test("POST /api/auth/login - Wrong password", passed, 
                         f"Status: {response.status_code}, Detail: {response.json().get('detail', '')}")
            return passed
        except Exception as e:
            self.log_test("POST /api/auth/login - Wrong password", False, str(e))
            return False
    
    def test_register_user(self):
        """Test POST /api/auth/register creates Pending user"""
        try:
            timestamp = datetime.now().strftime("%H%M%S")
            payload = {
                "full_name": f"Test User QA {timestamp}",
                "department": "AI",
                "password": "test123"
            }
            response = requests.post(f"{BACKEND_URL}/auth/register", json=payload, timeout=10)
            
            if response.status_code != 200:
                self.log_test("POST /api/auth/register - Create Pending user", False, 
                             f"Status: {response.status_code}, Response: {response.text}")
                return False
            
            data = response.json()
            if "user" not in data:
                self.log_test("POST /api/auth/register - Create Pending user", False, 
                             "Missing user in response")
                return False
            
            user = data["user"]
            if user.get("status") != "Pending":
                self.log_test("POST /api/auth/register - Create Pending user", False, 
                             f"User status is not Pending: {user.get('status')}")
                return False
            
            if user.get("role") != "User":
                self.log_test("POST /api/auth/register - Create Pending user", False, 
                             f"User role is not User: {user.get('role')}")
                return False
            
            self.test_user_id = user.get("id")
            self.log_test("POST /api/auth/register - Create Pending user", True, 
                         f"User registered: {user['full_name']}, status: {user['status']}, department: {user['department']}")
            return True
        except Exception as e:
            self.log_test("POST /api/auth/register - Create Pending user", False, str(e))
            return False
    
    def test_login_pending_user_403(self):
        """Test POST /api/auth/login while Pending returns 403 'awaiting admin approval'"""
        try:
            timestamp = datetime.now().strftime("%H%M%S")
            full_name = f"Test User QA {timestamp}"
            
            # First register
            register_payload = {
                "full_name": full_name,
                "department": "AI",
                "password": "test123"
            }
            register_response = requests.post(f"{BACKEND_URL}/auth/register", json=register_payload, timeout=10)
            if register_response.status_code != 200:
                self.log_test("POST /api/auth/login - Pending user 403", False, 
                             f"Registration failed: {register_response.status_code}")
                return False
            
            # Try to login
            login_payload = {"login_id": full_name, "password": "test123"}
            login_response = requests.post(f"{BACKEND_URL}/auth/login", json=login_payload, timeout=10)
            
            if login_response.status_code != 403:
                self.log_test("POST /api/auth/login - Pending user 403", False, 
                             f"Expected 403, got {login_response.status_code}")
                return False
            
            detail = login_response.json().get("detail", "").lower()
            if "awaiting" not in detail and "approval" not in detail:
                self.log_test("POST /api/auth/login - Pending user 403", False, 
                             f"Detail message doesn't mention awaiting approval: {detail}")
                return False
            
            self.log_test("POST /api/auth/login - Pending user 403", True, 
                         f"Pending user cannot login: {detail}")
            return True
        except Exception as e:
            self.log_test("POST /api/auth/login - Pending user 403", False, str(e))
            return False
    
    def test_approve_user(self):
        """Test POST /api/users/{id}/approve (admin token) approves user"""
        try:
            if not self.admin_token or not self.test_user_id:
                self.log_test("POST /api/users/{id}/approve - Approve user", False, 
                             "Admin token or test user ID not available")
                return False
            
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            response = requests.post(f"{BACKEND_URL}/users/{self.test_user_id}/approve", 
                                    headers=headers, timeout=10)
            
            if response.status_code != 200:
                self.log_test("POST /api/users/{id}/approve - Approve user", False, 
                             f"Status: {response.status_code}, Response: {response.text}")
                return False
            
            user = response.json()
            if user.get("status") != "Approved":
                self.log_test("POST /api/users/{id}/approve - Approve user", False, 
                             f"User status is not Approved: {user.get('status')}")
                return False
            
            self.log_test("POST /api/users/{id}/approve - Approve user", True, 
                         f"User approved: {user['full_name']}, status: {user['status']}")
            return True
        except Exception as e:
            self.log_test("POST /api/users/{id}/approve - Approve user", False, str(e))
            return False
    
    def test_login_approved_user(self):
        """Test POST /api/auth/login after approval succeeds"""
        try:
            # Use the test user we just approved
            timestamp = datetime.now().strftime("%H%M%S")
            full_name = f"Test User QA {timestamp}"
            
            # Register and approve a new user
            register_payload = {
                "full_name": full_name,
                "department": "Marketing",
                "password": "test123"
            }
            register_response = requests.post(f"{BACKEND_URL}/auth/register", json=register_payload, timeout=10)
            if register_response.status_code != 200:
                self.log_test("POST /api/auth/login - Approved user login", False, 
                             f"Registration failed: {register_response.status_code}")
                return False
            
            user_id = register_response.json()["user"]["id"]
            
            # Approve
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            approve_response = requests.post(f"{BACKEND_URL}/users/{user_id}/approve", 
                                            headers=headers, timeout=10)
            if approve_response.status_code != 200:
                self.log_test("POST /api/auth/login - Approved user login", False, 
                             f"Approval failed: {approve_response.status_code}")
                return False
            
            # Now login
            login_payload = {"login_id": full_name, "password": "test123"}
            login_response = requests.post(f"{BACKEND_URL}/auth/login", json=login_payload, timeout=10)
            
            if login_response.status_code != 200:
                self.log_test("POST /api/auth/login - Approved user login", False, 
                             f"Login failed: {login_response.status_code}, {login_response.text}")
                return False
            
            data = login_response.json()
            if "token" not in data:
                self.log_test("POST /api/auth/login - Approved user login", False, 
                             "Token not in response")
                return False
            
            self.test_user_token = data["token"]
            self.log_test("POST /api/auth/login - Approved user login", True, 
                         f"Approved user logged in successfully: {data['user']['full_name']}")
            return True
        except Exception as e:
            self.log_test("POST /api/auth/login - Approved user login", False, str(e))
            return False
    
    def test_reject_user(self):
        """Test POST /api/users/{id}/reject blocks login with 'rejected' message"""
        try:
            timestamp = datetime.now().strftime("%H%M%S")
            full_name = f"Test User Reject {timestamp}"
            
            # Register
            register_payload = {
                "full_name": full_name,
                "department": "Finance",
                "password": "test123"
            }
            register_response = requests.post(f"{BACKEND_URL}/auth/register", json=register_payload, timeout=10)
            if register_response.status_code != 200:
                self.log_test("POST /api/users/{id}/reject - Reject user", False, 
                             f"Registration failed: {register_response.status_code}")
                return False
            
            user_id = register_response.json()["user"]["id"]
            
            # Reject
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            reject_response = requests.post(f"{BACKEND_URL}/users/{user_id}/reject", 
                                           headers=headers, timeout=10)
            if reject_response.status_code != 200:
                self.log_test("POST /api/users/{id}/reject - Reject user", False, 
                             f"Rejection failed: {reject_response.status_code}")
                return False
            
            # Try to login
            login_payload = {"login_id": full_name, "password": "test123"}
            login_response = requests.post(f"{BACKEND_URL}/auth/login", json=login_payload, timeout=10)
            
            if login_response.status_code != 403:
                self.log_test("POST /api/users/{id}/reject - Reject user", False, 
                             f"Expected 403, got {login_response.status_code}")
                return False
            
            detail = login_response.json().get("detail", "").lower()
            if "reject" not in detail:
                self.log_test("POST /api/users/{id}/reject - Reject user", False, 
                             f"Detail message doesn't mention rejection: {detail}")
                return False
            
            self.log_test("POST /api/users/{id}/reject - Reject user", True, 
                         f"Rejected user cannot login: {detail}")
            return True
        except Exception as e:
            self.log_test("POST /api/users/{id}/reject - Reject user", False, str(e))
            return False
    
    def test_delete_user(self):
        """Test DELETE /api/users/{id} removes user and token becomes 401"""
        try:
            timestamp = datetime.now().strftime("%H%M%S")
            full_name = f"Test User Delete {timestamp}"
            
            # Register and approve
            register_payload = {
                "full_name": full_name,
                "department": "Legal",
                "password": "test123"
            }
            register_response = requests.post(f"{BACKEND_URL}/auth/register", json=register_payload, timeout=10)
            if register_response.status_code != 200:
                self.log_test("DELETE /api/users/{id} - Remove user", False, 
                             f"Registration failed: {register_response.status_code}")
                return False
            
            user_id = register_response.json()["user"]["id"]
            
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            approve_response = requests.post(f"{BACKEND_URL}/users/{user_id}/approve", 
                                            headers=headers, timeout=10)
            if approve_response.status_code != 200:
                self.log_test("DELETE /api/users/{id} - Remove user", False, 
                             f"Approval failed: {approve_response.status_code}")
                return False
            
            # Login to get token
            login_payload = {"login_id": full_name, "password": "test123"}
            login_response = requests.post(f"{BACKEND_URL}/auth/login", json=login_payload, timeout=10)
            if login_response.status_code != 200:
                self.log_test("DELETE /api/users/{id} - Remove user", False, 
                             f"Login failed: {login_response.status_code}")
                return False
            
            user_token = login_response.json()["token"]
            
            # Delete user
            delete_response = requests.delete(f"{BACKEND_URL}/users/{user_id}", 
                                             headers=headers, timeout=10)
            if delete_response.status_code != 200:
                self.log_test("DELETE /api/users/{id} - Remove user", False, 
                             f"Delete failed: {delete_response.status_code}, {delete_response.text}")
                return False
            
            # Try to use old token
            user_headers = {"Authorization": f"Bearer {user_token}"}
            me_response = requests.get(f"{BACKEND_URL}/auth/me", headers=user_headers, timeout=10)
            
            if me_response.status_code != 401:
                self.log_test("DELETE /api/users/{id} - Remove user", False, 
                             f"Expected 401 for deleted user token, got {me_response.status_code}")
                return False
            
            self.log_test("DELETE /api/users/{id} - Remove user", True, 
                         f"User deleted and token invalidated")
            return True
        except Exception as e:
            self.log_test("DELETE /api/users/{id} - Remove user", False, str(e))
            return False
    
    def test_admin_endpoints_403_for_regular_user(self):
        """Test admin endpoints return 403 for regular user token"""
        try:
            if not self.test_user_token:
                self.log_test("Admin endpoints - 403 for regular user", False, 
                             "Test user token not available")
                return False
            
            headers = {"Authorization": f"Bearer {self.test_user_token}"}
            
            # Try to access /api/users
            users_response = requests.get(f"{BACKEND_URL}/users", headers=headers, timeout=10)
            if users_response.status_code != 403:
                self.log_test("Admin endpoints - 403 for regular user", False, 
                             f"GET /api/users expected 403, got {users_response.status_code}")
                return False
            
            # Try to approve a user
            approve_response = requests.post(f"{BACKEND_URL}/users/dummy-id/approve", 
                                            headers=headers, timeout=10)
            if approve_response.status_code != 403:
                self.log_test("Admin endpoints - 403 for regular user", False, 
                             f"POST /api/users/{{id}}/approve expected 403, got {approve_response.status_code}")
                return False
            
            self.log_test("Admin endpoints - 403 for regular user", True, 
                         "Regular user cannot access admin endpoints")
            return True
        except Exception as e:
            self.log_test("Admin endpoints - 403 for regular user", False, str(e))
            return False
    
    def test_departments_public(self):
        """Test GET /api/departments is PUBLIC (no token) and returns 10 departments"""
        try:
            response = requests.get(f"{BACKEND_URL}/departments", timeout=10)
            
            if response.status_code != 200:
                self.log_test("GET /api/departments - Public access", False, 
                             f"Status: {response.status_code}")
                return False
            
            departments = response.json()
            if not isinstance(departments, list):
                self.log_test("GET /api/departments - Public access", False, 
                             "Response is not a list")
                return False
            
            expected_departments = [
                "Operations", "AI", "PM & Delivery", "Marketing", "Finance",
                "Human Resources", "Legal", "Sales", "Pre-Sales", "Research and Development"
            ]
            
            if len(departments) != 10:
                self.log_test("GET /api/departments - Public access", False, 
                             f"Expected 10 departments, got {len(departments)}")
                return False
            
            missing = [d for d in expected_departments if d not in departments]
            if missing:
                self.log_test("GET /api/departments - Public access", False, 
                             f"Missing departments: {missing}")
                return False
            
            self.log_test("GET /api/departments - Public access", True, 
                         f"Public access works, {len(departments)} departments returned")
            return True
        except Exception as e:
            self.log_test("GET /api/departments - Public access", False, str(e))
            return False
    
    # ==================== PROTECTED ENDPOINTS TESTS ====================
    
    def test_protected_endpoints_401_without_token(self):
        """Test /api/master-data, /api/products*, /api/purchase-invoices* return 401 without token"""
        try:
            endpoints = [
                "/master-data",
                "/products/SKU-0001",
                "/purchase-invoices"
            ]
            
            for endpoint in endpoints:
                response = requests.get(f"{BACKEND_URL}{endpoint}", timeout=10)
                if response.status_code != 401:
                    self.log_test("Protected endpoints - 401 without token", False, 
                                 f"GET {endpoint} expected 401, got {response.status_code}")
                    return False
            
            # Test POST without token
            post_response = requests.post(f"{BACKEND_URL}/purchase-invoices", 
                                         json={"test": "data"}, timeout=10)
            if post_response.status_code != 401:
                self.log_test("Protected endpoints - 401 without token", False, 
                             f"POST /purchase-invoices expected 401, got {post_response.status_code}")
                return False
            
            self.log_test("Protected endpoints - 401 without token", True, 
                         "All protected endpoints return 401 without token")
            return True
        except Exception as e:
            self.log_test("Protected endpoints - 401 without token", False, str(e))
            return False
    
    def test_protected_endpoints_work_with_token(self):
        """Test protected endpoints work with valid token"""
        try:
            if not self.admin_token:
                self.log_test("Protected endpoints - Work with token", False, 
                             "Admin token not available")
                return False
            
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            
            # Test /api/master-data
            master_response = requests.get(f"{BACKEND_URL}/master-data", headers=headers, timeout=10)
            if master_response.status_code != 200:
                self.log_test("Protected endpoints - Work with token", False, 
                             f"GET /master-data failed: {master_response.status_code}")
                return False
            
            # Test /api/products/SKU-0001
            product_response = requests.get(f"{BACKEND_URL}/products/SKU-0001", headers=headers, timeout=10)
            if product_response.status_code != 200:
                self.log_test("Protected endpoints - Work with token", False, 
                             f"GET /products/SKU-0001 failed: {product_response.status_code}")
                return False
            
            # Test /api/purchase-invoices
            invoices_response = requests.get(f"{BACKEND_URL}/purchase-invoices", headers=headers, timeout=10)
            if invoices_response.status_code != 200:
                self.log_test("Protected endpoints - Work with token", False, 
                             f"GET /purchase-invoices failed: {invoices_response.status_code}")
                return False
            
            self.log_test("Protected endpoints - Work with token", True, 
                         "All protected endpoints work with valid token")
            return True
        except Exception as e:
            self.log_test("Protected endpoints - Work with token", False, str(e))
            return False
    
    # ==================== PR RULES TESTS ====================
    
    def test_pr_request_date_auto_today(self):
        """Test POST /api/purchase-invoices ignores client-sent request_date (always set to today UTC)"""
        try:
            if not self.admin_token:
                self.log_test("POST /api/purchase-invoices - Request date auto today", False, 
                             "Admin token not available")
                return False
            
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            
            # Send request_date as 2020-01-01 (should be ignored)
            payload = {
                "request_date": "2020-01-01",
                "due_date": (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d"),
                "department": "AI",
                "line_items": [
                    {
                        "product": "The Library-Go-Round",
                        "qty": 1,
                        "unit": "Pcs",
                        "unit_price": 1000,
                        "vat_percent": 0,
                        "wht_percent": 0
                    }
                ]
            }
            
            response = requests.post(f"{BACKEND_URL}/purchase-invoices", 
                                    json=payload, headers=headers, timeout=10)
            
            if response.status_code != 200:
                self.log_test("POST /api/purchase-invoices - Request date auto today", False, 
                             f"Status: {response.status_code}, Response: {response.text}")
                return False
            
            data = response.json()
            today = datetime.now().strftime("%Y-%m-%d")
            
            if data.get("request_date") != today:
                self.log_test("POST /api/purchase-invoices - Request date auto today", False, 
                             f"Request date should be {today}, got {data.get('request_date')}")
                return False
            
            self.log_test("POST /api/purchase-invoices - Request date auto today", True, 
                         f"Request date auto-set to today: {data['request_date']}")
            return True
        except Exception as e:
            self.log_test("POST /api/purchase-invoices - Request date auto today", False, str(e))
            return False
    
    def test_pr_urgency_auto_computed(self):
        """Test POST /api/purchase-invoices auto-computes level_of_urgency from due_date"""
        try:
            if not self.admin_token:
                self.log_test("POST /api/purchase-invoices - Urgency auto-computed", False, 
                             "Admin token not available")
                return False
            
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            
            # Test Critical (0-7 days)
            due_date_critical = (datetime.now() + timedelta(days=5)).strftime("%Y-%m-%d")
            payload_critical = {
                "request_date": "2025-01-01",  # Will be ignored
                "due_date": due_date_critical,
                "level_of_urgency": "Low",  # Will be overridden
                "department": "Marketing",
                "line_items": [
                    {
                        "product": "The Library-Go-Round",
                        "qty": 1,
                        "unit": "Pcs",
                        "unit_price": 1000,
                        "vat_percent": 0,
                        "wht_percent": 0
                    }
                ]
            }
            
            response_critical = requests.post(f"{BACKEND_URL}/purchase-invoices", 
                                             json=payload_critical, headers=headers, timeout=10)
            if response_critical.status_code != 200:
                self.log_test("POST /api/purchase-invoices - Urgency auto-computed", False, 
                             f"Critical test failed: {response_critical.status_code}")
                return False
            
            data_critical = response_critical.json()
            if data_critical.get("level_of_urgency") != "Critical":
                self.log_test("POST /api/purchase-invoices - Urgency auto-computed", False, 
                             f"Due date +5 days should be Critical, got {data_critical.get('level_of_urgency')}")
                return False
            
            # Test High (8-14 days)
            due_date_high = (datetime.now() + timedelta(days=10)).strftime("%Y-%m-%d")
            payload_high = {
                "request_date": "2025-01-01",
                "due_date": due_date_high,
                "level_of_urgency": "Low",
                "department": "Finance",
                "line_items": [
                    {
                        "product": "The Library-Go-Round",
                        "qty": 1,
                        "unit": "Pcs",
                        "unit_price": 1000,
                        "vat_percent": 0,
                        "wht_percent": 0
                    }
                ]
            }
            
            response_high = requests.post(f"{BACKEND_URL}/purchase-invoices", 
                                         json=payload_high, headers=headers, timeout=10)
            if response_high.status_code != 200:
                self.log_test("POST /api/purchase-invoices - Urgency auto-computed", False, 
                             f"High test failed: {response_high.status_code}")
                return False
            
            data_high = response_high.json()
            if data_high.get("level_of_urgency") != "High":
                self.log_test("POST /api/purchase-invoices - Urgency auto-computed", False, 
                             f"Due date +10 days should be High, got {data_high.get('level_of_urgency')}")
                return False
            
            # Test Medium (15-21 days)
            due_date_medium = (datetime.now() + timedelta(days=18)).strftime("%Y-%m-%d")
            payload_medium = {
                "request_date": "2025-01-01",
                "due_date": due_date_medium,
                "level_of_urgency": "Critical",
                "department": "Operations",
                "line_items": [
                    {
                        "product": "The Library-Go-Round",
                        "qty": 1,
                        "unit": "Pcs",
                        "unit_price": 1000,
                        "vat_percent": 0,
                        "wht_percent": 0
                    }
                ]
            }
            
            response_medium = requests.post(f"{BACKEND_URL}/purchase-invoices", 
                                           json=payload_medium, headers=headers, timeout=10)
            if response_medium.status_code != 200:
                self.log_test("POST /api/purchase-invoices - Urgency auto-computed", False, 
                             f"Medium test failed: {response_medium.status_code}")
                return False
            
            data_medium = response_medium.json()
            if data_medium.get("level_of_urgency") != "Medium":
                self.log_test("POST /api/purchase-invoices - Urgency auto-computed", False, 
                             f"Due date +18 days should be Medium, got {data_medium.get('level_of_urgency')}")
                return False
            
            # Test Low (22+ days)
            due_date_low = (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d")
            payload_low = {
                "request_date": "2025-01-01",
                "due_date": due_date_low,
                "level_of_urgency": "Critical",
                "department": "Sales",
                "line_items": [
                    {
                        "product": "The Library-Go-Round",
                        "qty": 1,
                        "unit": "Pcs",
                        "unit_price": 1000,
                        "vat_percent": 0,
                        "wht_percent": 0
                    }
                ]
            }
            
            response_low = requests.post(f"{BACKEND_URL}/purchase-invoices", 
                                        json=payload_low, headers=headers, timeout=10)
            if response_low.status_code != 200:
                self.log_test("POST /api/purchase-invoices - Urgency auto-computed", False, 
                             f"Low test failed: {response_low.status_code}")
                return False
            
            data_low = response_low.json()
            if data_low.get("level_of_urgency") != "Low":
                self.log_test("POST /api/purchase-invoices - Urgency auto-computed", False, 
                             f"Due date +30 days should be Low, got {data_low.get('level_of_urgency')}")
                return False
            
            self.log_test("POST /api/purchase-invoices - Urgency auto-computed", True, 
                         f"Urgency auto-computed correctly: +5d=Critical, +10d=High, +18d=Medium, +30d=Low")
            return True
        except Exception as e:
            self.log_test("POST /api/purchase-invoices - Urgency auto-computed", False, str(e))
            return False
    
    def test_pr_department_stored(self):
        """Test POST /api/purchase-invoices stores department field"""
        try:
            if not self.admin_token:
                self.log_test("POST /api/purchase-invoices - Department stored", False, 
                             "Admin token not available")
                return False
            
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            
            payload = {
                "request_date": "2025-01-01",
                "due_date": (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d"),
                "department": "Human Resources",
                "line_items": [
                    {
                        "product": "The Library-Go-Round",
                        "qty": 1,
                        "unit": "Pcs",
                        "unit_price": 1000,
                        "vat_percent": 0,
                        "wht_percent": 0
                    }
                ]
            }
            
            response = requests.post(f"{BACKEND_URL}/purchase-invoices", 
                                    json=payload, headers=headers, timeout=10)
            
            if response.status_code != 200:
                self.log_test("POST /api/purchase-invoices - Department stored", False, 
                             f"Status: {response.status_code}, Response: {response.text}")
                return False
            
            data = response.json()
            if data.get("department") != "Human Resources":
                self.log_test("POST /api/purchase-invoices - Department stored", False, 
                             f"Department should be 'Human Resources', got {data.get('department')}")
                return False
            
            self.log_test("POST /api/purchase-invoices - Department stored", True, 
                         f"Department stored: {data['department']}")
            return True
        except Exception as e:
            self.log_test("POST /api/purchase-invoices - Department stored", False, str(e))
            return False
    
    def test_pr_put_preserves_request_date_recomputes_urgency(self):
        """Test PUT /api/purchase-invoices/{pr_code} preserves original request_date and recomputes urgency"""
        try:
            if not self.admin_token:
                self.log_test("PUT /api/purchase-invoices - Preserve request_date, recompute urgency", False, 
                             "Admin token not available")
                return False
            
            headers = {"Authorization": f"Bearer {self.admin_token}"}
            
            # Create a PR
            create_payload = {
                "request_date": "2020-01-01",  # Will be set to today
                "due_date": (datetime.now() + timedelta(days=30)).strftime("%Y-%m-%d"),
                "department": "Legal",
                "line_items": [
                    {
                        "product": "The Library-Go-Round",
                        "qty": 1,
                        "unit": "Pcs",
                        "unit_price": 1000,
                        "vat_percent": 0,
                        "wht_percent": 0
                    }
                ]
            }
            
            create_response = requests.post(f"{BACKEND_URL}/purchase-invoices", 
                                           json=create_payload, headers=headers, timeout=10)
            if create_response.status_code != 200:
                self.log_test("PUT /api/purchase-invoices - Preserve request_date, recompute urgency", False, 
                             f"Create failed: {create_response.status_code}")
                return False
            
            created_data = create_response.json()
            pr_code = created_data["pr_code"]
            original_request_date = created_data["request_date"]
            
            # Update with new due_date (5 days from now -> Critical)
            update_payload = {
                "request_date": "2030-12-31",  # Should be ignored
                "due_date": (datetime.now() + timedelta(days=5)).strftime("%Y-%m-%d"),
                "department": "Pre-Sales",
                "level_of_urgency": "Low",  # Should be overridden
                "line_items": [
                    {
                        "product": "The Library-Go-Round",
                        "qty": 2,
                        "unit": "Pcs",
                        "unit_price": 1000,
                        "vat_percent": 0,
                        "wht_percent": 0
                    }
                ]
            }
            
            update_response = requests.put(f"{BACKEND_URL}/purchase-invoices/{pr_code}", 
                                          json=update_payload, headers=headers, timeout=10)
            if update_response.status_code != 200:
                self.log_test("PUT /api/purchase-invoices - Preserve request_date, recompute urgency", False, 
                             f"Update failed: {update_response.status_code}, {update_response.text}")
                return False
            
            updated_data = update_response.json()
            
            # Check request_date is preserved
            if updated_data.get("request_date") != original_request_date:
                self.log_test("PUT /api/purchase-invoices - Preserve request_date, recompute urgency", False, 
                             f"Request date changed: original={original_request_date}, updated={updated_data.get('request_date')}")
                return False
            
            # Check urgency is recomputed to Critical
            if updated_data.get("level_of_urgency") != "Critical":
                self.log_test("PUT /api/purchase-invoices - Preserve request_date, recompute urgency", False, 
                             f"Urgency should be Critical (due +5 days), got {updated_data.get('level_of_urgency')}")
                return False
            
            self.log_test("PUT /api/purchase-invoices - Preserve request_date, recompute urgency", True, 
                         f"Request date preserved: {original_request_date}, urgency recomputed: {updated_data['level_of_urgency']}")
            return True
        except Exception as e:
            self.log_test("PUT /api/purchase-invoices - Preserve request_date, recompute urgency", False, str(e))
            return False
    
    def print_summary(self):
        print(f"\n{'='*60}")
        print(f"BACKEND AUTH & NEW FEATURES TEST SUMMARY")
        print(f"{'='*60}")
        print(f"Tests Run: {self.tests_run}")
        print(f"Tests Passed: {self.tests_passed}")
        print(f"Tests Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed / self.tests_run * 100):.1f}%")
        print(f"{'='*60}\n")
        
        if self.tests_passed == self.tests_run:
            print("✅ ALL TESTS PASSED!")
            return 0
        else:
            print("❌ SOME TESTS FAILED")
            print("\nFailed tests:")
            for result in self.test_results:
                if not result["passed"]:
                    print(f"  - {result['name']}")
                    if result["message"]:
                        print(f"    {result['message']}")
            return 1

def main():
    tester = AuthAndNewFeaturesTester()
    
    print("="*60)
    print("BACKEND AUTH & NEW FEATURES TESTS")
    print("="*60)
    print()
    
    # Auth tests
    print("--- AUTH TESTS ---")
    tester.test_admin_login()
    tester.test_admin_login_wrong_password()
    tester.test_register_user()
    tester.test_login_pending_user_403()
    tester.test_approve_user()
    tester.test_login_approved_user()
    tester.test_reject_user()
    tester.test_delete_user()
    tester.test_admin_endpoints_403_for_regular_user()
    tester.test_departments_public()
    
    # Protected endpoints tests
    print("\n--- PROTECTED ENDPOINTS TESTS ---")
    tester.test_protected_endpoints_401_without_token()
    tester.test_protected_endpoints_work_with_token()
    
    # PR rules tests
    print("\n--- PR RULES TESTS ---")
    tester.test_pr_request_date_auto_today()
    tester.test_pr_urgency_auto_computed()
    tester.test_pr_department_stored()
    tester.test_pr_put_preserves_request_date_recomputes_urgency()
    
    return tester.print_summary()

if __name__ == "__main__":
    sys.exit(main())

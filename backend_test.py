import requests
import sys
from datetime import datetime, timedelta

class ProcurementAPITester:
    def __init__(self, base_url="https://placement-builder-1.preview.emergentagent.com"):
        self.base_url = base_url
        self.api = f"{base_url}/api"
        self.admin_token = None
        self.user_token = None
        self.tests_run = 0
        self.tests_passed = 0
        self.test_results = []
        self.temp_data = {
            "users": [],
            "prs": [],
            "vendors": [],
        }

    def log_result(self, name, passed, message=""):
        self.tests_run += 1
        if passed:
            self.tests_passed += 1
            print(f"✅ {name}")
        else:
            print(f"❌ {name}: {message}")
        self.test_results.append({"test": name, "passed": passed, "message": message})

    def run_test(self, name, method, endpoint, expected_status, data=None, token=None, check_response=None):
        """Run a single API test"""
        url = f"{self.api}/{endpoint}"
        headers = {'Content-Type': 'application/json'}
        if token:
            headers['Authorization'] = f'Bearer {token}'

        try:
            if method == 'GET':
                response = requests.get(url, headers=headers)
            elif method == 'POST':
                response = requests.post(url, json=data, headers=headers)
            elif method == 'PUT':
                response = requests.put(url, json=data, headers=headers)
            elif method == 'DELETE':
                response = requests.delete(url, headers=headers)

            success = response.status_code == expected_status
            if success and check_response:
                try:
                    response_data = response.json() if response.text else {}
                    success = check_response(response_data)
                except Exception as e:
                    success = False
                    self.log_result(name, False, f"Response check failed: {str(e)}")
                    return False, {}

            if success:
                self.log_result(name, True)
            else:
                self.log_result(name, False, f"Expected {expected_status}, got {response.status_code}")

            return success, response.json() if response.text else {}

        except Exception as e:
            self.log_result(name, False, f"Error: {str(e)}")
            return False, {}

    def test_admin_login(self):
        """Test admin login"""
        print("\n🔐 Testing Admin Login...")
        success, response = self.run_test(
            "Admin Login",
            "POST",
            "auth/login",
            200,
            data={"login_id": "Admin", "password": "Admin123"}
        )
        if success and 'token' in response:
            self.admin_token = response['token']
            return True
        return False

    def test_create_temp_user(self):
        """Create a temporary test user"""
        print("\n👤 Creating Temporary Test User...")
        timestamp = datetime.now().strftime('%H%M%S')
        test_user = {
            "full_name": f"TEST_User_{timestamp}",
            "department": "Operations",
            "password": "TestPass123!"
        }
        
        success, response = self.run_test(
            "Register Test User",
            "POST",
            "auth/register",
            200,
            data=test_user
        )
        
        if success and response.get('user'):
            user_id = response['user']['id']
            self.temp_data['users'].append(user_id)
            
            # Approve the user
            success, _ = self.run_test(
                "Approve Test User",
                "POST",
                f"users/{user_id}/approve",
                200,
                token=self.admin_token
            )
            
            if success:
                # Login as the test user
                success, login_response = self.run_test(
                    "Test User Login",
                    "POST",
                    "auth/login",
                    200,
                    data={"login_id": test_user["full_name"], "password": test_user["password"]}
                )
                if success and 'token' in login_response:
                    self.user_token = login_response['token']
                    return True
        return False

    def test_budgets_auth(self):
        """Test budget endpoints authentication"""
        print("\n💰 Testing Budget Endpoints Authentication...")
        
        # Test without token (401)
        self.run_test(
            "GET /api/budgets without token (401)",
            "GET",
            "budgets",
            401
        )
        
        # Test with regular user token (403)
        self.run_test(
            "GET /api/budgets with regular user token (403)",
            "GET",
            "budgets",
            403,
            token=self.user_token
        )
        
        # Test with admin token (200)
        success, response = self.run_test(
            "GET /api/budgets with admin token (200)",
            "GET",
            "budgets",
            200,
            token=self.admin_token,
            check_response=lambda r: isinstance(r, list) and len(r) == 10
        )
        
        return success

    def test_budgets_validation(self):
        """Test budget validation"""
        print("\n✅ Testing Budget Validation...")
        
        # Test invalid department
        self.run_test(
            "PUT /api/budgets with invalid department (400)",
            "PUT",
            "budgets",
            400,
            data={"department": "InvalidDept", "amount": 1000000},
            token=self.admin_token
        )
        
        # Test negative amount
        self.run_test(
            "PUT /api/budgets with negative amount (400)",
            "PUT",
            "budgets",
            400,
            data={"department": "Operations", "amount": -1000},
            token=self.admin_token
        )
        
        # Test valid upsert
        self.run_test(
            "PUT /api/budgets with valid data (200)",
            "PUT",
            "budgets",
            200,
            data={"department": "Operations", "amount": 50000000},
            token=self.admin_token
        )

    def test_budgets_used_calculation(self):
        """Test that budget 'used' equals sum of Submitted PR totals per department"""
        print("\n📊 Testing Budget 'Used' Calculation...")
        
        # Get current budgets
        success, budgets_before = self.run_test(
            "GET /api/budgets before PR creation",
            "GET",
            "budgets",
            200,
            token=self.admin_token
        )
        
        if not success:
            return False
        
        # Find Operations department budget
        ops_budget = next((b for b in budgets_before if b['department'] == 'Operations'), None)
        if not ops_budget:
            self.log_result("Budget 'used' calculation test", False, "Operations budget not found")
            return False
        
        used_before = ops_budget['used']
        
        # Create a temporary PR with Operations department
        due_date = (datetime.now() + timedelta(days=10)).date().isoformat()
        pr_data = {
            "due_date": due_date,
            "client_name": "TEST_Client",
            "department": "Operations",
            "reference_no": "TEST_REF",
            "detail_project": "TEST_Project",
            "requester": "Budi Santoso",
            "term_of_payment": "Net 30",
            "currency": "IDR - Indonesian Rupiah",
            "line_items": [
                {
                    "product": "TEST_Product",
                    "description": "Test item",
                    "qty": 2,
                    "unit": "Pcs",
                    "unit_price": 1000000,
                    "vat_percent": 0,
                    "wht_percent": 0
                }
            ]
        }
        
        success, pr_response = self.run_test(
            "Create temporary PR for budget test",
            "POST",
            "purchase-invoices",
            200,
            data=pr_data,
            token=self.admin_token
        )
        
        if not success or 'pr_code' not in pr_response:
            self.log_result("Budget 'used' calculation test", False, "Failed to create temp PR")
            return False
        
        pr_code = pr_response['pr_code']
        pr_total = pr_response['total']
        self.temp_data['prs'].append(pr_code)
        
        # Get budgets after PR creation
        success, budgets_after = self.run_test(
            "GET /api/budgets after PR creation",
            "GET",
            "budgets",
            200,
            token=self.admin_token
        )
        
        if not success:
            return False
        
        ops_budget_after = next((b for b in budgets_after if b['department'] == 'Operations'), None)
        if not ops_budget_after:
            self.log_result("Budget 'used' calculation test", False, "Operations budget not found after PR")
            return False
        
        used_after = ops_budget_after['used']
        expected_used = used_before + pr_total
        
        # Check if used increased by PR total
        if abs(used_after - expected_used) < 0.01:  # Allow small floating point difference
            self.log_result("Budget 'used' reflects PR total", True)
            return True
        else:
            self.log_result(
                "Budget 'used' reflects PR total",
                False,
                f"Expected used={expected_used}, got {used_after}"
            )
            return False

    def test_vendors_auth(self):
        """Test vendors endpoints authentication"""
        print("\n🏢 Testing Vendors Endpoints Authentication...")
        
        # Test GET with regular user (403)
        self.run_test(
            "GET /api/vendors with regular user token (403)",
            "GET",
            "vendors",
            403,
            token=self.user_token
        )
        
        # Test GET with admin (200)
        self.run_test(
            "GET /api/vendors with admin token (200)",
            "GET",
            "vendors",
            200,
            token=self.admin_token
        )
        
        # Test POST with regular user (403)
        self.run_test(
            "POST /api/vendors with regular user token (403)",
            "POST",
            "vendors",
            403,
            data={"name": "TEST_Vendor"},
            token=self.user_token
        )

    def test_vendors_crud(self):
        """Test vendors CRUD operations"""
        print("\n📝 Testing Vendors CRUD Operations...")
        
        timestamp = datetime.now().strftime('%H%M%S')
        vendor_name = f"TEST_Vendor_{timestamp}"
        
        # Test POST - create vendor
        success, vendor = self.run_test(
            "POST /api/vendors - create vendor",
            "POST",
            "vendors",
            200,
            data={
                "name": vendor_name,
                "contact_person": "Test Contact",
                "phone": "08123456789",
                "email": "test@vendor.com",
                "address": "Test Address"
            },
            token=self.admin_token
        )
        
        if not success or 'id' not in vendor:
            return False
        
        vendor_id = vendor['id']
        
        # Test duplicate name (case-insensitive)
        self.run_test(
            "POST /api/vendors - duplicate name (400)",
            "POST",
            "vendors",
            400,
            data={"name": vendor_name.upper()},  # Different case
            token=self.admin_token
        )
        
        # Test PUT - update vendor
        updated_name = f"{vendor_name}_Updated"
        success, _ = self.run_test(
            "PUT /api/vendors/{id} - update vendor",
            "PUT",
            f"vendors/{vendor_id}",
            200,
            data={
                "name": updated_name,
                "contact_person": "Updated Contact",
                "phone": "08987654321",
                "email": "updated@vendor.com",
                "address": "Updated Address"
            },
            token=self.admin_token
        )
        
        # Test GET - verify vendor in list
        success, vendors = self.run_test(
            "GET /api/vendors - verify vendor in list",
            "GET",
            "vendors",
            200,
            token=self.admin_token
        )
        
        if success:
            vendor_found = any(v['id'] == vendor_id for v in vendors)
            if vendor_found:
                self.log_result("Vendor found in list", True)
            else:
                self.log_result("Vendor found in list", False, "Vendor not in list")
        
        # Test DELETE - remove vendor
        self.run_test(
            "DELETE /api/vendors/{id} - remove vendor",
            "DELETE",
            f"vendors/{vendor_id}",
            200,
            token=self.admin_token
        )
        
        # Verify vendor is deleted
        success, vendors_after = self.run_test(
            "GET /api/vendors - verify vendor deleted",
            "GET",
            "vendors",
            200,
            token=self.admin_token
        )
        
        if success:
            vendor_exists = any(v['id'] == vendor_id for v in vendors_after)
            if not vendor_exists:
                self.log_result("Vendor successfully deleted", True)
            else:
                self.log_result("Vendor successfully deleted", False, "Vendor still exists")

    def test_vendors_name_validation(self):
        """Test vendor name validation"""
        print("\n🔍 Testing Vendor Name Validation...")
        
        # Test empty name
        self.run_test(
            "POST /api/vendors - empty name (400)",
            "POST",
            "vendors",
            400,
            data={"name": ""},
            token=self.admin_token
        )

    def cleanup(self):
        """Clean up temporary test data"""
        print("\n🧹 Cleaning up temporary test data...")
        
        # Delete temp PRs
        for pr_code in self.temp_data['prs']:
            try:
                # Cancel PR first
                requests.post(
                    f"{self.api}/purchase-invoices/{pr_code}/cancel",
                    headers={'Authorization': f'Bearer {self.admin_token}'}
                )
                print(f"  Cancelled temp PR: {pr_code}")
            except Exception as e:
                print(f"  Failed to cancel PR {pr_code}: {e}")
        
        # Delete temp users
        for user_id in self.temp_data['users']:
            try:
                requests.delete(
                    f"{self.api}/users/{user_id}",
                    headers={'Authorization': f'Bearer {self.admin_token}'}
                )
                print(f"  Deleted temp user: {user_id}")
            except Exception as e:
                print(f"  Failed to delete user {user_id}: {e}")

    def print_summary(self):
        """Print test summary"""
        print("\n" + "="*60)
        print(f"📊 TEST SUMMARY")
        print("="*60)
        print(f"Total Tests: {self.tests_run}")
        print(f"Passed: {self.tests_passed}")
        print(f"Failed: {self.tests_run - self.tests_passed}")
        print(f"Success Rate: {(self.tests_passed/self.tests_run*100):.1f}%")
        print("="*60)
        
        if self.tests_run - self.tests_passed > 0:
            print("\n❌ Failed Tests:")
            for result in self.test_results:
                if not result['passed']:
                    print(f"  - {result['test']}: {result['message']}")

def main():
    tester = ProcurementAPITester()
    
    try:
        # Setup
        if not tester.test_admin_login():
            print("❌ Admin login failed, stopping tests")
            return 1
        
        if not tester.test_create_temp_user():
            print("❌ Failed to create test user, stopping tests")
            return 1
        
        # Run tests
        tester.test_budgets_auth()
        tester.test_budgets_validation()
        tester.test_budgets_used_calculation()
        tester.test_vendors_auth()
        tester.test_vendors_crud()
        tester.test_vendors_name_validation()
        
    finally:
        # Cleanup
        tester.cleanup()
        tester.print_summary()
    
    return 0 if tester.tests_passed == tester.tests_run else 1

if __name__ == "__main__":
    sys.exit(main())

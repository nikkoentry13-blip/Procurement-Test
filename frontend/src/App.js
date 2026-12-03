import "@/App.css";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Toaster } from "sonner";
import { AuthProvider } from "@/context/AuthContext";
import { ProtectedRoute, AdminRoute } from "@/components/ProtectedRoute";
import CreatePurchaseInvoice from "@/pages/CreatePurchaseInvoice";
import ListSKU from "@/pages/ListSKU";
import ProductDetail from "@/pages/ProductDetail";
import SubmittedPR from "@/pages/SubmittedPR";
import PRDetail from "@/pages/PRDetail";
import Login from "@/pages/Login";
import Register from "@/pages/Register";
import UserManagement from "@/pages/UserManagement";
import Analytics from "@/pages/Analytics";
import BudgetDept from "@/pages/BudgetDept";
import Vendors from "@/pages/Vendors";
import MasterList from "@/pages/MasterList";
import ProcurementItems from "@/pages/ProcurementItems";
import PaymentList from "@/pages/PaymentList";

function App() {
  return (
    <div className="App">
      <BrowserRouter>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route path="/register" element={<Register />} />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <CreatePurchaseInvoice />
                </ProtectedRoute>
              }
            />
            <Route
              path="/sku"
              element={
                <ProtectedRoute>
                  <ListSKU />
                </ProtectedRoute>
              }
            />
            <Route
              path="/sku/:sku"
              element={
                <ProtectedRoute>
                  <ProductDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/submitted"
              element={
                <ProtectedRoute>
                  <SubmittedPR />
                </ProtectedRoute>
              }
            />
            <Route
              path="/submitted/:prCode"
              element={
                <ProtectedRoute>
                  <PRDetail />
                </ProtectedRoute>
              }
            />
            <Route
              path="/analytics"
              element={
                <ProtectedRoute>
                  <Analytics />
                </ProtectedRoute>
              }
            />
            <Route
              path="/items"
              element={
                <ProtectedRoute>
                  <ProcurementItems />
                </ProtectedRoute>
              }
            />
            <Route
              path="/payments"
              element={
                <ProtectedRoute>
                  <PaymentList />
                </ProtectedRoute>
              }
            />
            <Route
              path="/clients"
              element={
                <ProtectedRoute>
                  <MasterList kind="clients" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/projects"
              element={
                <ProtectedRoute>
                  <MasterList kind="projects" />
                </ProtectedRoute>
              }
            />
            <Route
              path="/budget"
              element={
                <AdminRoute>
                  <BudgetDept />
                </AdminRoute>
              }
            />
            <Route
              path="/vendors"
              element={
                <AdminRoute>
                  <Vendors />
                </AdminRoute>
              }
            />
            <Route
              path="/users"
              element={
                <AdminRoute>
                  <UserManagement />
                </AdminRoute>
              }
            />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
      <Toaster position="top-right" richColors closeButton />
    </div>
  );
}

export default App;

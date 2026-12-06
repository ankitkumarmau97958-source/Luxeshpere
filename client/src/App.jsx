import { lazy, Suspense } from 'react';
import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { AuthProvider } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { WishlistProvider } from './context/WishlistContext';
import StoreLayout from './components/StoreLayout';
import RequireAuth from './components/RequireAuth';
import Spinner from './components/Spinner';
import Home from './pages/Home';
import Shop from './pages/Shop';
import ProductPage from './pages/ProductPage';
import Cart from './pages/Cart';
import Login from './pages/Login';
import Register from './pages/Register';
import NotFound from './pages/NotFound';

// Account & admin areas are code-split so shoppers download less.
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));
const Checkout = lazy(() => import('./pages/Checkout'));
const Wishlist = lazy(() => import('./pages/Wishlist'));
const AccountLayout = lazy(() => import('./pages/account/AccountLayout'));
const MyOrders = lazy(() => import('./pages/account/MyOrders'));
const OrderDetail = lazy(() => import('./pages/account/OrderDetail'));
const Profile = lazy(() => import('./pages/account/Profile'));
const AdminLayout = lazy(() => import('./components/AdminLayout'));
const Dashboard = lazy(() => import('./pages/admin/Dashboard'));
const AdminProducts = lazy(() => import('./pages/admin/Products'));
const ProductForm = lazy(() => import('./pages/admin/ProductForm'));
const Categories = lazy(() => import('./pages/admin/Categories'));
const AdminOrders = lazy(() => import('./pages/admin/Orders'));
const AdminOrderDetail = lazy(() => import('./pages/admin/AdminOrderDetail'));
const Users = lazy(() => import('./pages/admin/Users'));
const Coupons = lazy(() => import('./pages/admin/Coupons'));
const Questions = lazy(() => import('./pages/admin/Questions'));

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <WishlistProvider>
                <Suspense fallback={<Spinner />}>
                  <Routes>
                    <Route path="/login" element={<Login />} />
                    <Route path="/register" element={<Register />} />
                    <Route path="/forgot-password" element={<ForgotPassword />} />
                    <Route path="/reset-password/:token" element={<ResetPassword />} />

                    <Route element={<StoreLayout />}>
                      <Route index element={<Home />} />
                      <Route path="shop" element={<Shop />} />
                      <Route path="product/:slug" element={<ProductPage />} />
                      <Route path="cart" element={<Cart />} />
                      <Route path="checkout" element={<RequireAuth><Checkout /></RequireAuth>} />
                      <Route path="wishlist" element={<RequireAuth><Wishlist /></RequireAuth>} />
                      <Route path="account" element={<RequireAuth><AccountLayout /></RequireAuth>}>
                        <Route index element={<MyOrders />} />
                        <Route path="orders" element={<MyOrders />} />
                        <Route path="orders/:id" element={<OrderDetail />} />
                        <Route path="profile" element={<Profile />} />
                      </Route>
                      <Route path="*" element={<NotFound />} />
                    </Route>

                    <Route path="/admin" element={<RequireAuth admin><AdminLayout /></RequireAuth>}>
                      <Route index element={<Dashboard />} />
                      <Route path="products" element={<AdminProducts />} />
                      <Route path="products/new" element={<ProductForm />} />
                      <Route path="products/:id/edit" element={<ProductForm />} />
                      <Route path="categories" element={<Categories />} />
                      <Route path="orders" element={<AdminOrders />} />
                      <Route path="orders/:id" element={<AdminOrderDetail />} />
                      <Route path="users" element={<Users />} />
                      <Route path="coupons" element={<Coupons />} />
                      <Route path="questions" element={<Questions />} />
                    </Route>
                  </Routes>
                </Suspense>
              </WishlistProvider>
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

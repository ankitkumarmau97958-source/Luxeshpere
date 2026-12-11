import { Suspense } from 'react';
import { BrowserRouter, Route, Routes, useLocation } from 'react-router-dom';
import lazyPage from './utils/lazyPage';
import ErrorBoundary from './components/ErrorBoundary';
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
const ForgotPassword = lazyPage(() => import('./pages/ForgotPassword'));
const ResetPassword = lazyPage(() => import('./pages/ResetPassword'));
const Checkout = lazyPage(() => import('./pages/Checkout'));
const Wishlist = lazyPage(() => import('./pages/Wishlist'));
const AccountLayout = lazyPage(() => import('./pages/account/AccountLayout'));
const MyOrders = lazyPage(() => import('./pages/account/MyOrders'));
const OrderDetail = lazyPage(() => import('./pages/account/OrderDetail'));
const Profile = lazyPage(() => import('./pages/account/Profile'));
const AdminLayout = lazyPage(() => import('./components/AdminLayout'));
const Dashboard = lazyPage(() => import('./pages/admin/Dashboard'));
const AdminProducts = lazyPage(() => import('./pages/admin/Products'));
const ProductForm = lazyPage(() => import('./pages/admin/ProductForm'));
const Categories = lazyPage(() => import('./pages/admin/Categories'));
const AdminOrders = lazyPage(() => import('./pages/admin/Orders'));
const AdminOrderDetail = lazyPage(() => import('./pages/admin/AdminOrderDetail'));
const Users = lazyPage(() => import('./pages/admin/Users'));
const Coupons = lazyPage(() => import('./pages/admin/Coupons'));
const Questions = lazyPage(() => import('./pages/admin/Questions'));

// Resets the error screen when the user navigates to another page.
function PageErrorBoundary({ children }) {
  const { pathname } = useLocation();
  return <ErrorBoundary resetKey={pathname}>{children}</ErrorBoundary>;
}

export default function App() {
  return (
    <BrowserRouter>
      <ThemeProvider>
        <ToastProvider>
          <AuthProvider>
            <CartProvider>
              <WishlistProvider>
                <PageErrorBoundary>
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
                </PageErrorBoundary>
              </WishlistProvider>
            </CartProvider>
          </AuthProvider>
        </ToastProvider>
      </ThemeProvider>
    </BrowserRouter>
  );
}

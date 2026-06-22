import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { Routes, Route } from 'react-router-dom';
import { CustomerDashboard } from './pages/CustomerDashboard';
import { RetailerDashboard } from './pages/RetailerDashboard';
import { WholesalerDashboard } from './pages/WholesalerDashboard';
import { Login } from './pages/Login';
import { Register } from './pages/Register';
import { ForgotPassword } from './pages/ForgotPassword';
import { GoogleRoleSelection } from './pages/GoogleRoleSelection';
import { NotFound } from './pages/NotFound';
import { Navbar } from './components/Navbar';
import { Cart } from './pages/Cart';
import { Account } from './pages/Account';
import { Orders } from './pages/Orders';
import { Payment } from './pages/Payment';
import { ProductReviews } from './pages/ProductReviews';
import { ProtectedRoute } from './components/ProtectedRoute';
import { HomeRedirect } from './components/HomeRedirect';
import { ThemeProvider } from './contexts/ThemeContext';
import { Chatbot } from './components/Chatbot';
export function App() {
    return (_jsx(ThemeProvider, { children: _jsxs("div", { children: [_jsx(Navbar, {}), _jsx("div", { className: "container-wide", children: _jsxs(Routes, { children: [_jsx(Route, { path: "/", element: _jsx(HomeRedirect, {}) }), _jsx(Route, { path: "/login", element: _jsx(Login, {}) }), _jsx(Route, { path: "/register", element: _jsx(Register, {}) }), _jsx(Route, { path: "/forgot-password", element: _jsx(ForgotPassword, {}) }), _jsx(Route, { path: "/google-role-selection", element: _jsx(GoogleRoleSelection, {}) }), _jsx(Route, { path: "/customer", element: _jsx(ProtectedRoute, { allowedRoles: ['customer'], children: _jsx(CustomerDashboard, {}) }) }), _jsx(Route, { path: "/retailer", element: _jsx(ProtectedRoute, { allowedRoles: ['retailer'], children: _jsx(RetailerDashboard, {}) }) }), _jsx(Route, { path: "/wholesaler", element: _jsx(ProtectedRoute, { allowedRoles: ['wholesaler'], children: _jsx(WholesalerDashboard, {}) }) }), _jsx(Route, { path: "/cart", element: _jsx(ProtectedRoute, { children: _jsx(Cart, {}) }) }), _jsx(Route, { path: "/account", element: _jsx(ProtectedRoute, { children: _jsx(Account, {}) }) }), _jsx(Route, { path: "/orders", element: _jsx(ProtectedRoute, { children: _jsx(Orders, {}) }) }), _jsx(Route, { path: "/payment/:transactionId", element: _jsx(ProtectedRoute, { children: _jsx(Payment, {}) }) }), _jsx(Route, { path: "/reviews/:itemId", element: _jsx(ProductReviews, {}) }), _jsx(Route, { path: "*", element: _jsx(NotFound, {}) })] }) }), _jsx(Chatbot, {})] }) }));
}

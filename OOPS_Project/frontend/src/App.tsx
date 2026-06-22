import { Routes, Route, Navigate } from 'react-router-dom';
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
	return (
		<ThemeProvider>
			<div>
				<Navbar />
				<div className="container-wide">
					<Routes>
						<Route path="/" element={<HomeRedirect />} />
						<Route path="/login" element={<Login />} />
						<Route path="/register" element={<Register />} />
						<Route path="/forgot-password" element={<ForgotPassword />} />
						<Route path="/google-role-selection" element={<GoogleRoleSelection />} />
						<Route path="/customer" element={<ProtectedRoute allowedRoles={['customer']}><CustomerDashboard /></ProtectedRoute>} />
						<Route path="/retailer" element={<ProtectedRoute allowedRoles={['retailer']}><RetailerDashboard /></ProtectedRoute>} />
						<Route path="/wholesaler" element={<ProtectedRoute allowedRoles={['wholesaler']}><WholesalerDashboard /></ProtectedRoute>} />
						<Route path="/cart" element={<ProtectedRoute><Cart /></ProtectedRoute>} />
						<Route path="/account" element={<ProtectedRoute><Account /></ProtectedRoute>} />
						<Route path="/orders" element={<ProtectedRoute><Orders /></ProtectedRoute>} />
						<Route path="/payment/:transactionId" element={<ProtectedRoute><Payment /></ProtectedRoute>} />
						<Route path="/reviews/:itemId" element={<ProductReviews />} />
						<Route path="*" element={<NotFound />} />
					</Routes>
				</div>
				<Chatbot />
			</div>
		</ThemeProvider>
	);
}

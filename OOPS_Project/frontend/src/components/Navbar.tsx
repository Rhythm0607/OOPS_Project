import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState, useRef } from 'react';
import { api } from '../shared/api';
import { useTheme } from '../contexts/ThemeContext';

const SEARCH_HISTORY_KEY = 'shophub_search_history';
const MAX_HISTORY_ITEMS = 10;

export function Navbar() {
	const [user, setUser] = useState<{ name: string; role: string } | null>(null);
	const [cartCount, setCartCount] = useState(0);
	const [searchQuery, setSearchQuery] = useState('');
	const [searchHistory, setSearchHistory] = useState<string[]>([]);
	const [showHistory, setShowHistory] = useState(false);
	const searchRef = useRef<HTMLDivElement>(null);
	const navigate = useNavigate();
	const location = useLocation();
	const { isDarkMode, toggleDarkMode } = useTheme();

	function loadUser() {
		const token = localStorage.getItem('token');
		if (token) {
			if (token === 'MASTER') {
				const role = localStorage.getItem('masterRole') || 'wholesaler';
				setUser({ name: 'Master', role });
				return;
			}
			api.get('/users/me').then((r) => setUser(r.data)).catch(() => setUser(null));
		} else {
			setUser(null);
		}
	}

	async function loadCartCount() {
		const token = localStorage.getItem('token');
		if (!token || token === 'MASTER') return;
		
		try {
			const r = await api.get('/cart');
			const totalItems = (r.data.lines || []).reduce((sum: number, line: any) => sum + (line.qty || 0), 0);
			setCartCount(totalItems);
		} catch (e) {
			setCartCount(0);
		}
	}

	// Listen for cart updates
	useEffect(() => {
		const handleCartUpdate = () => {
			loadCartCount();
		};
		window.addEventListener('cartUpdated', handleCartUpdate);
		return () => window.removeEventListener('cartUpdated', handleCartUpdate);
	}, []);

	useEffect(() => {
		loadUser();
		loadCartCount();
		const handleStorageChange = () => {
			loadUser();
			loadCartCount();
		};
		window.addEventListener('storage', handleStorageChange);
		const interval = setInterval(() => {
			loadUser();
			loadCartCount();
		}, 2000);
		return () => {
			window.removeEventListener('storage', handleStorageChange);
			clearInterval(interval);
		};
	}, []);

	useEffect(() => {
		loadCartCount();
	}, [location.pathname]);

	// Load search history from localStorage
	useEffect(() => {
		try {
			const history = localStorage.getItem(SEARCH_HISTORY_KEY);
			if (history) {
				try {
					const parsed = JSON.parse(history);
					if (Array.isArray(parsed)) {
						setSearchHistory(parsed);
					}
				} catch (e) {
					setSearchHistory([]);
				}
			}
		} catch (error) {
			setSearchHistory([]);
		}
	}, []);

	// Sync search query with URL
	useEffect(() => {
		const params = new URLSearchParams(location.search);
		const searchParam = params.get('search');
		if (searchParam) {
			const decoded = decodeURIComponent(searchParam);
			if (decoded !== searchQuery) {
				setSearchQuery(decoded);
			}
		}
	}, [location.search]);

	// Close history dropdown when clicking outside
	useEffect(() => {
		const handleClickOutside = (event: MouseEvent) => {
			if (searchRef.current && !searchRef.current.contains(event.target as Node)) {
				setShowHistory(false);
			}
		};
		document.addEventListener('mousedown', handleClickOutside);
		return () => {
			document.removeEventListener('mousedown', handleClickOutside);
		};
	}, []);

	// Listen for search history updates
	useEffect(() => {
		const handleHistoryUpdate = (e: CustomEvent) => {
			if (e.detail?.history && Array.isArray(e.detail.history)) {
				setSearchHistory(e.detail.history);
			} else {
				try {
					const history = localStorage.getItem(SEARCH_HISTORY_KEY);
					if (history) {
						const parsed = JSON.parse(history);
						if (Array.isArray(parsed)) {
							setSearchHistory(parsed);
						}
					}
				} catch (e) {
					// Ignore
				}
			}
		};
		window.addEventListener('searchHistoryUpdated' as any, handleHistoryUpdate as EventListener);
		return () => {
			window.removeEventListener('searchHistoryUpdated' as any, handleHistoryUpdate as EventListener);
		};
	}, []);

	function logout() {
		localStorage.removeItem('token');
		localStorage.removeItem('masterRole');
		setUser(null);
		setCartCount(0);
		navigate('/login');
	}

	function saveToHistory(query: string) {
		const trimmed = query.trim();
		if (!trimmed) return;

		try {
			const currentHistoryStr = localStorage.getItem(SEARCH_HISTORY_KEY);
			let currentHistory: string[] = [];
			
			if (currentHistoryStr) {
				try {
					const parsed = JSON.parse(currentHistoryStr);
					currentHistory = Array.isArray(parsed) ? parsed : [];
				} catch (e) {
					currentHistory = [];
				}
			}

			const filteredHistory = currentHistory.filter(
				(term) => term && typeof term === 'string' && term.toLowerCase() !== trimmed.toLowerCase()
			);

			const updatedHistory = [trimmed, ...filteredHistory].slice(0, MAX_HISTORY_ITEMS);
			localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(updatedHistory));
			setSearchHistory(updatedHistory);
			window.dispatchEvent(new CustomEvent('searchHistoryUpdated', { detail: { history: updatedHistory } }));
		} catch (error) {
			console.error('Error saving search history:', error);
		}
	}

	function handleSearch(e: React.FormEvent) {
		e.preventDefault();
		const query = searchQuery.trim();
		if (query) {
			saveToHistory(query);
			setShowHistory(false);
			navigate(`/customer?search=${encodeURIComponent(query)}`);
		}
	}

	function handleHistoryClick(term: string) {
		setSearchQuery(term);
		saveToHistory(term);
		setShowHistory(false);
		navigate(`/customer?search=${encodeURIComponent(term)}`);
	}

	function clearHistory() {
		setSearchHistory([]);
		localStorage.removeItem(SEARCH_HISTORY_KEY);
		window.dispatchEvent(new CustomEvent('searchHistoryUpdated', { detail: { history: [] } }));
	}

	const isActive = (path: string) => location.pathname === path;

	return (
		<header className="navbar">
			<div className="navbar-inner">
				<Link to="/" className="navbar-brand">
					🛒 LiveMart
				</Link>
				
				{user && (
					<div className="navbar-search" ref={searchRef}>
						<form onSubmit={handleSearch}>
							<input
								type="text"
								placeholder="Search products..."
								value={searchQuery}
								onChange={(e) => {
									setSearchQuery(e.target.value);
									setShowHistory(false);
								}}
								onFocus={() => {
									if (searchHistory.length > 0) {
										setShowHistory(true);
									}
								}}
								autoComplete="off"
							/>
							<button type="submit">🔍</button>
						</form>
						{showHistory && searchHistory.length > 0 && (
							<div className="search-suggestions">
								<div className="suggestions-header">
									<span>Recent Searches</span>
									<button
										type="button"
										className="clear-history-btn"
										onClick={clearHistory}
										title="Clear history"
									>
										Clear
									</button>
								</div>
								{searchHistory.map((term, index) => (
									<button
										key={`history-${term}-${index}`}
										type="button"
										className="suggestion-item"
										onClick={() => handleHistoryClick(term)}
									>
										<span className="suggestion-icon">🕒</span>
										<span className="suggestion-text">{term}</span>
									</button>
								))}
							</div>
						)}
					</div>
				)}

				<div className="navbar-actions">
					{/* Dark Mode Toggle */}
					<button
						onClick={toggleDarkMode}
						className="nav-link"
						style={{
							padding: '8px 12px',
							border: 'none',
							background: 'transparent',
							cursor: 'pointer',
							fontSize: '1.2rem',
							display: 'flex',
							alignItems: 'center',
							justifyContent: 'center',
						}}
						title={isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
					>
						{isDarkMode ? '☀️' : '🌙'}
					</button>

					{user ? (
						<>
							{user.role === 'customer' && (
								<Link to="/customer" className={`nav-link ${isActive('/customer') ? 'active' : ''}`}>
									Home
								</Link>
							)}
							{user.role === 'retailer' && (
								<Link to="/retailer" className={`nav-link ${isActive('/retailer') ? 'active' : ''}`}>
									Dashboard
								</Link>
							)}
							{user.role === 'wholesaler' && (
								<Link to="/wholesaler" className={`nav-link ${isActive('/wholesaler') ? 'active' : ''}`}>
									Dashboard
								</Link>
							)}
							
							{(user.role === 'customer' || user.role === 'retailer') && (
								<Link to="/cart" className={`nav-link cart-icon ${isActive('/cart') ? 'active' : ''}`}>
									🛒 Cart
									{cartCount > 0 && <span className="cart-badge">{cartCount}</span>}
								</Link>
							)}
							
							<Link to="/orders" className={`nav-link ${isActive('/orders') ? 'active' : ''}`}>
								Orders
							</Link>
							
							<div style={{ display: 'flex', alignItems: 'center', gap: '8px', paddingLeft: '16px', borderLeft: '1px solid var(--border)' }}>
								<span style={{ fontSize: '0.875rem', color: 'var(--muted)' }}>
									{user.name}
								</span>
								<Link to="/account" className="nav-link" style={{ padding: '6px 12px' }}>
									Account
								</Link>
								<a href="#" className="nav-link" onClick={(e) => { e.preventDefault(); logout(); }} style={{ padding: '6px 12px' }}>
									Logout
								</a>
							</div>
						</>
					) : (
						<>
							<Link to="/login" className="nav-link">Login</Link>
							<Link to="/register" className="nav-link button button-primary" style={{ padding: '10px 20px', color: 'white', textDecoration: 'none' }}>
								Sign Up
							</Link>
						</>
					)}
				</div>
			</div>
		</header>
	);
}

import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { Link, useNavigate, useLocation } from 'react-router-dom';
import { useEffect, useState, useRef } from 'react';
import { api } from '../shared/api';
import { useTheme } from '../contexts/ThemeContext';
const SEARCH_HISTORY_KEY = 'shophub_search_history';
const MAX_HISTORY_ITEMS = 10;
export function Navbar() {
    const [user, setUser] = useState(null);
    const [cartCount, setCartCount] = useState(0);
    const [searchQuery, setSearchQuery] = useState('');
    const [searchHistory, setSearchHistory] = useState([]);
    const [showHistory, setShowHistory] = useState(false);
    const searchRef = useRef(null);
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
        }
        else {
            setUser(null);
        }
    }
    async function loadCartCount() {
        const token = localStorage.getItem('token');
        if (!token || token === 'MASTER')
            return;
        try {
            const r = await api.get('/cart');
            const totalItems = (r.data.lines || []).reduce((sum, line) => sum + (line.qty || 0), 0);
            setCartCount(totalItems);
        }
        catch (e) {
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
                }
                catch (e) {
                    setSearchHistory([]);
                }
            }
        }
        catch (error) {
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
        const handleClickOutside = (event) => {
            if (searchRef.current && !searchRef.current.contains(event.target)) {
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
        const handleHistoryUpdate = (e) => {
            if (e.detail?.history && Array.isArray(e.detail.history)) {
                setSearchHistory(e.detail.history);
            }
            else {
                try {
                    const history = localStorage.getItem(SEARCH_HISTORY_KEY);
                    if (history) {
                        const parsed = JSON.parse(history);
                        if (Array.isArray(parsed)) {
                            setSearchHistory(parsed);
                        }
                    }
                }
                catch (e) {
                    // Ignore
                }
            }
        };
        window.addEventListener('searchHistoryUpdated', handleHistoryUpdate);
        return () => {
            window.removeEventListener('searchHistoryUpdated', handleHistoryUpdate);
        };
    }, []);
    function logout() {
        localStorage.removeItem('token');
        localStorage.removeItem('masterRole');
        setUser(null);
        setCartCount(0);
        navigate('/login');
    }
    function saveToHistory(query) {
        const trimmed = query.trim();
        if (!trimmed)
            return;
        try {
            const currentHistoryStr = localStorage.getItem(SEARCH_HISTORY_KEY);
            let currentHistory = [];
            if (currentHistoryStr) {
                try {
                    const parsed = JSON.parse(currentHistoryStr);
                    currentHistory = Array.isArray(parsed) ? parsed : [];
                }
                catch (e) {
                    currentHistory = [];
                }
            }
            const filteredHistory = currentHistory.filter((term) => term && typeof term === 'string' && term.toLowerCase() !== trimmed.toLowerCase());
            const updatedHistory = [trimmed, ...filteredHistory].slice(0, MAX_HISTORY_ITEMS);
            localStorage.setItem(SEARCH_HISTORY_KEY, JSON.stringify(updatedHistory));
            setSearchHistory(updatedHistory);
            window.dispatchEvent(new CustomEvent('searchHistoryUpdated', { detail: { history: updatedHistory } }));
        }
        catch (error) {
            console.error('Error saving search history:', error);
        }
    }
    function handleSearch(e) {
        e.preventDefault();
        const query = searchQuery.trim();
        if (query) {
            saveToHistory(query);
            setShowHistory(false);
            navigate(`/customer?search=${encodeURIComponent(query)}`);
        }
    }
    function handleHistoryClick(term) {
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
    const isActive = (path) => location.pathname === path;
    return (_jsx("header", { className: "navbar", children: _jsxs("div", { className: "navbar-inner", children: [_jsx(Link, { to: "/", className: "navbar-brand", children: "\uD83D\uDED2 LiveMart" }), user && (_jsxs("div", { className: "navbar-search", ref: searchRef, children: [_jsxs("form", { onSubmit: handleSearch, children: [_jsx("input", { type: "text", placeholder: "Search products...", value: searchQuery, onChange: (e) => {
                                        setSearchQuery(e.target.value);
                                        setShowHistory(false);
                                    }, onFocus: () => {
                                        if (searchHistory.length > 0) {
                                            setShowHistory(true);
                                        }
                                    }, autoComplete: "off" }), _jsx("button", { type: "submit", children: "\uD83D\uDD0D" })] }), showHistory && searchHistory.length > 0 && (_jsxs("div", { className: "search-suggestions", children: [_jsxs("div", { className: "suggestions-header", children: [_jsx("span", { children: "Recent Searches" }), _jsx("button", { type: "button", className: "clear-history-btn", onClick: clearHistory, title: "Clear history", children: "Clear" })] }), searchHistory.map((term, index) => (_jsxs("button", { type: "button", className: "suggestion-item", onClick: () => handleHistoryClick(term), children: [_jsx("span", { className: "suggestion-icon", children: "\uD83D\uDD52" }), _jsx("span", { className: "suggestion-text", children: term })] }, `history-${term}-${index}`)))] }))] })), _jsxs("div", { className: "navbar-actions", children: [_jsx("button", { onClick: toggleDarkMode, className: "nav-link", style: {
                                padding: '8px 12px',
                                border: 'none',
                                background: 'transparent',
                                cursor: 'pointer',
                                fontSize: '1.2rem',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                            }, title: isDarkMode ? 'Switch to Light Mode' : 'Switch to Dark Mode', children: isDarkMode ? '☀️' : '🌙' }), user ? (_jsxs(_Fragment, { children: [user.role === 'customer' && (_jsx(Link, { to: "/customer", className: `nav-link ${isActive('/customer') ? 'active' : ''}`, children: "Home" })), user.role === 'retailer' && (_jsx(Link, { to: "/retailer", className: `nav-link ${isActive('/retailer') ? 'active' : ''}`, children: "Dashboard" })), user.role === 'wholesaler' && (_jsx(Link, { to: "/wholesaler", className: `nav-link ${isActive('/wholesaler') ? 'active' : ''}`, children: "Dashboard" })), (user.role === 'customer' || user.role === 'retailer') && (_jsxs(Link, { to: "/cart", className: `nav-link cart-icon ${isActive('/cart') ? 'active' : ''}`, children: ["\uD83D\uDED2 Cart", cartCount > 0 && _jsx("span", { className: "cart-badge", children: cartCount })] })), _jsx(Link, { to: "/orders", className: `nav-link ${isActive('/orders') ? 'active' : ''}`, children: "Orders" }), _jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: '8px', paddingLeft: '16px', borderLeft: '1px solid var(--border)' }, children: [_jsx("span", { style: { fontSize: '0.875rem', color: 'var(--muted)' }, children: user.name }), _jsx(Link, { to: "/account", className: "nav-link", style: { padding: '6px 12px' }, children: "Account" }), _jsx("a", { href: "#", className: "nav-link", onClick: (e) => { e.preventDefault(); logout(); }, style: { padding: '6px 12px' }, children: "Logout" })] })] })) : (_jsxs(_Fragment, { children: [_jsx(Link, { to: "/login", className: "nav-link", children: "Login" }), _jsx(Link, { to: "/register", className: "nav-link button button-primary", style: { padding: '10px 20px', color: 'white', textDecoration: 'none' }, children: "Sign Up" })] }))] })] }) }));
}

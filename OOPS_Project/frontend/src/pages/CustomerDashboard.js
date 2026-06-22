import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useMemo, useRef, useState } from 'react';
import { api, resolveAssetUrl } from '../shared/api';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
import { Link, useNavigate } from 'react-router-dom';
export function CustomerDashboard() {
    const navigate = useNavigate();
    const [items, setItems] = useState([]);
    const [totalItems, setTotalItems] = useState(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState();
    const [message, setMessage] = useState();
    const [shops, setShops] = useState([]);
    const [loadingShops, setLoadingShops] = useState(false);
    const [shopError, setShopError] = useState();
    const [productFeedbacks, setProductFeedbacks] = useState(new Map());
    // Product details dialog
    const [selectedProduct, setSelectedProduct] = useState(null);
    const [productReviews, setProductReviews] = useState(null);
    const [loadingReviews, setLoadingReviews] = useState(false);
    const [productQty, setProductQty] = useState(1);
    const reviewsSectionRef = useRef(null);
    const [currentImageIndex, setCurrentImageIndex] = useState(0);
    const [touchStart, setTouchStart] = useState(null);
    const [touchEnd, setTouchEnd] = useState(null);
    // Buy now modal
    const [showBuyNowModal, setShowBuyNowModal] = useState(false);
    const [buyNowProduct, setBuyNowProduct] = useState(null);
    const [buyNowQty, setBuyNowQty] = useState(1);
    const [paymentMethod, setPaymentMethod] = useState('cod');
    const [deliveryType, setDeliveryType] = useState('home');
    const [pickupDate, setPickupDate] = useState('');
    const [retailerAddress, setRetailerAddress] = useState(null);
    const [processingPayment, setProcessingPayment] = useState(false);
    const [savedAddresses, setSavedAddresses] = useState([]);
    const [selectedAddressId, setSelectedAddressId] = useState(null);
    const [useNewAddress, setUseNewAddress] = useState(false);
    const [deliveryAddress, setDeliveryAddress] = useState({
        street: '',
        city: '',
        state: '',
        zipCode: '',
        country: 'India',
    });
    const [userRole, setUserRole] = useState('');
    const [addingToCart, setAddingToCart] = useState(null);
    const [cartSuccessMessage, setCartSuccessMessage] = useState(null);
    // Filter states
    const [searchQuery, setSearchQuery] = useState('');
    const [minPrice, setMinPrice] = useState('');
    const [maxPrice, setMaxPrice] = useState('');
    const [minStock, setMinStock] = useState('');
    const [includeOutOfStock, setIncludeOutOfStock] = useState(true);
    const [category, setCategory] = useState('');
    const [showFilters, setShowFilters] = useState(false);
    const [minOrderQty, setMinOrderQty] = useState('');
    // Location filters
    const [useLocation, setUseLocation] = useState(false);
    const [userLat, setUserLat] = useState('');
    const [userLng, setUserLng] = useState('');
    const [radiusKm, setRadiusKm] = useState(10);
    const [userLocation, setUserLocation] = useState(null);
    const getCurrentLocation = () => {
        if (!navigator.geolocation) {
            setMessage('Geolocation is not supported in this browser.');
            return;
        }
        setMessage(undefined);
        navigator.geolocation.getCurrentPosition((position) => {
            setUserLat(position.coords.latitude);
            setUserLng(position.coords.longitude);
            setUserLocation({ lat: position.coords.latitude, lng: position.coords.longitude });
            setUseLocation(true);
        }, (err) => {
            console.error('Geolocation error', err);
            setMessage('Unable to access your current location. Please enter coordinates manually.');
        });
    };
    // Load items from backend with filters applied server-side
    useEffect(() => {
        let cancelled = false;
        setLoading(true);
        setError(undefined);
        const params = new URLSearchParams();
        if (searchQuery)
            params.append('search', searchQuery);
        if (minPrice !== '')
            params.append('minPrice', String(minPrice));
        if (maxPrice !== '')
            params.append('maxPrice', String(maxPrice));
        if (minStock !== '')
            params.append('minStock', String(minStock));
        if (minOrderQty !== '')
            params.append('minQty', String(minOrderQty));
        if (!includeOutOfStock)
            params.append('inStock', 'true');
        if (category)
            params.append('category', category);
        const hasLocation = useLocation && userLocation;
        const endpoint = hasLocation || searchQuery ? '/search' : '/items';
        if (hasLocation && endpoint === '/search') {
            params.append('near', `${userLocation.lat},${userLocation.lng}`);
            params.append('radius', String(radiusKm));
        }
        const url = params.toString() ? `${endpoint}?${params.toString()}` : endpoint;
        api.get(url)
            .then((r) => {
            if (cancelled)
                return;
            const result = r.data?.items || [];
            setItems(result);
            setTotalItems(r.data?.count ?? result.length);
        })
            .catch((e) => {
            if (cancelled)
                return;
            setError(e?.response?.data?.error || e?.message || 'Failed to load products');
        })
            .finally(() => {
            if (cancelled)
                return;
            setLoading(false);
        });
        return () => {
            cancelled = true;
        };
    }, [searchQuery, minPrice, maxPrice, minStock, includeOutOfStock, category, minOrderQty, useLocation, userLocation?.lat, userLocation?.lng, radiusKm]);
    // Fetch nearby shops when location filter is active
    useEffect(() => {
        if (!useLocation || !userLocation) {
            setShops([]);
            setShopError(undefined);
            return;
        }
        let cancelled = false;
        setLoadingShops(true);
        setShopError(undefined);
        const params = new URLSearchParams({
            lat: String(userLocation.lat),
            lng: String(userLocation.lng),
            radius: String(radiusKm),
        });
        api.get(`/shops/nearby?${params.toString()}`)
            .then((r) => {
            if (cancelled)
                return;
            setShops(r.data?.shops || []);
        })
            .catch((e) => {
            if (cancelled)
                return;
            setShopError(e?.response?.data?.error || e?.message || 'Failed to load nearby shops');
        })
            .finally(() => {
            if (cancelled)
                return;
            setLoadingShops(false);
        });
        return () => {
            cancelled = true;
        };
    }, [useLocation, userLocation?.lat, userLocation?.lng, radiusKm]);
    // Load feedback for products
    useEffect(() => {
        if (items.length > 0) {
            loadProductFeedbacks();
        }
    }, [items]);
    // Keyboard navigation for image carousel
    useEffect(() => {
        if (!selectedProduct || !selectedProduct.images || selectedProduct.images.length <= 1) {
            return;
        }
        const handleKeyDown = (e) => {
            if (!selectedProduct.images)
                return;
            if (e.key === 'ArrowLeft' && currentImageIndex > 0) {
                e.preventDefault();
                setCurrentImageIndex(currentImageIndex - 1);
            }
            else if (e.key === 'ArrowRight' && currentImageIndex < selectedProduct.images.length - 1) {
                e.preventDefault();
                setCurrentImageIndex(currentImageIndex + 1);
            }
        };
        window.addEventListener('keydown', handleKeyDown);
        return () => {
            window.removeEventListener('keydown', handleKeyDown);
        };
    }, [selectedProduct, currentImageIndex]);
    async function loadProductFeedbacks() {
        try {
            const feedbackMap = new Map();
            for (const item of items) {
                try {
                    const res = await api.get(`/feedback/item/${item.id}`);
                    if (res.data.totalReviews > 0) {
                        feedbackMap.set(item.id, {
                            averageRating: res.data.averageRating,
                            totalReviews: res.data.totalReviews,
                        });
                    }
                }
                catch (e) {
                    // Ignore errors for items without feedback
                }
            }
            setProductFeedbacks(feedbackMap);
        }
        catch (e) {
            console.error('Failed to load product feedbacks', e);
        }
    }
    // With server-side filtering, we can use items directly
    const filteredItems = useMemo(() => items, [items]);
    const retailerProducts = useMemo(() => filteredItems.filter((item) => !item.isWholesale), [filteredItems]);
    const wholesalerProducts = useMemo(() => filteredItems.filter((item) => item.isWholesale), [filteredItems]);
    const openBuyNow = async (item) => {
        setBuyNowProduct(item);
        setBuyNowQty(item.moq || 1);
        setPaymentMethod('cod');
        setDeliveryType('home');
        setPickupDate('');
        setRetailerAddress(null);
        // Load retailer address if item has ownerId
        if (item.ownerId) {
            try {
                const retailerRes = await api.get(`/users/${item.ownerId}`);
                if (retailerRes.data?.address) {
                    setRetailerAddress(retailerRes.data.address);
                }
            }
            catch (e) {
                console.error('Failed to load retailer address', e);
            }
        }
        // Load user info and saved addresses
        try {
            const token = localStorage.getItem('token');
            if (token && token !== 'MASTER') {
                const userRes = await api.get('/users/me');
                setUserRole(userRes.data.role || '');
                setSavedAddresses(userRes.data.savedAddresses || []);
                // Pre-fill with first saved address if available, otherwise use current address
                if (userRes.data.savedAddresses && userRes.data.savedAddresses.length > 0) {
                    const firstAddress = userRes.data.savedAddresses[0];
                    setSelectedAddressId(firstAddress.id);
                    setUseNewAddress(false);
                    setDeliveryAddress({
                        street: firstAddress.street || '',
                        city: firstAddress.city || '',
                        state: firstAddress.state || '',
                        zipCode: firstAddress.zipCode || '',
                        country: firstAddress.country || 'India',
                    });
                }
                else if (userRes.data.address) {
                    setSelectedAddressId(null);
                    setUseNewAddress(false);
                    setDeliveryAddress({
                        street: userRes.data.address.street || '',
                        city: userRes.data.address.city || '',
                        state: userRes.data.address.state || '',
                        zipCode: userRes.data.address.zipCode || '',
                        country: userRes.data.address.country || 'India',
                    });
                }
                else {
                    setSelectedAddressId(null);
                    setUseNewAddress(true);
                    setDeliveryAddress({ street: '', city: '', state: '', zipCode: '', country: 'India' });
                }
            }
            else {
                setSelectedAddressId(null);
                setUseNewAddress(true);
                setDeliveryAddress({ street: '', city: '', state: '', zipCode: '', country: 'India' });
            }
        }
        catch (e) {
            console.error('Failed to load user info', e);
            setSelectedAddressId(null);
            setUseNewAddress(true);
            setDeliveryAddress({ street: '', city: '', state: '', zipCode: '', country: 'India' });
        }
        setShowBuyNowModal(true);
    };
    const buyNowCheckout = async () => {
        if (!buyNowProduct)
            return;
        try {
            setProcessingPayment(true);
            setMessage(undefined);
            // Validate quantity
            if (buyNowQty < 1) {
                setMessage('Quantity must be at least 1');
                setProcessingPayment(false);
                return;
            }
            // Check MOQ
            if (buyNowProduct.moq && buyNowQty < buyNowProduct.moq) {
                setMessage(`Minimum Order Quantity (MOQ) is ${buyNowProduct.moq} units. Please order at least ${buyNowProduct.moq} units.`);
                setProcessingPayment(false);
                return;
            }
            // Check stock
            if (buyNowQty > buyNowProduct.stockQty) {
                setMessage(`Insufficient stock. Available: ${buyNowProduct.stockQty}, Requested: ${buyNowQty}`);
                setProcessingPayment(false);
                return;
            }
            const unitPrice = buyNowProduct.discountPrice ?? buyNowProduct.price;
            if (unitPrice === null || unitPrice === undefined) {
                setMessage('Price not available for this product. Please contact the seller.');
                setProcessingPayment(false);
                return;
            }
            // Validate based on delivery type
            if (deliveryType === 'home') {
                if (!deliveryAddress.street || !deliveryAddress.city || !deliveryAddress.state || !deliveryAddress.zipCode) {
                    setMessage('Please provide a complete delivery address (street, city, state, and zip code are required).');
                    setProcessingPayment(false);
                    return;
                }
            }
            else if (deliveryType === 'pickup') {
                if (!pickupDate) {
                    setMessage('Please select a pickup date.');
                    setProcessingPayment(false);
                    return;
                }
                // Note: Retailer shop address will be automatically fetched by the backend when creating the order
                // No need to fetch it here - backend will use the retailer's shopAddress from their account
            }
            const orderData = {
                lines: [{ itemId: buyNowProduct.id, qty: buyNowQty, unitPrice }],
                payment: {
                    method: paymentMethod,
                    status: paymentMethod === 'online' ? 'pending' : 'pending'
                },
                deliveryType,
            };
            // Add delivery address for home delivery
            if (deliveryType === 'home') {
                orderData.delivery = {
                    address: deliveryAddress,
                };
            }
            else if (deliveryType === 'pickup') {
                // For pickup, backend will automatically use retailer's shopAddress
                // We don't need to send address here - backend will fetch it from retailer's account
                orderData.delivery = {
                    isPickup: true,
                };
                // Set time to 10 AM on the pickup date
                const pickupDateTime = new Date(pickupDate);
                pickupDateTime.setHours(10, 0, 0, 0);
                orderData.scheduledDate = pickupDateTime.toISOString();
                orderData.pickupDate = pickupDate; // Also include the date as a separate field
            }
            const res = await api.post('/orders', orderData);
            // Handle online payment - redirect to payment page
            if (paymentMethod === 'online' && res.data.payment?.transactionId) {
                setShowBuyNowModal(false);
                // Redirect to payment page
                window.location.href = `/payment/${res.data.payment.transactionId}`;
                return;
            }
            else {
                // For pickup orders with pickup date, offer calendar download and Google Calendar link
                if (deliveryType === 'pickup' && pickupDate && res.data.id) {
                    try {
                        const calendarRes = await api.get(`/orders/${res.data.id}/calendar`);
                        if (calendarRes.data) {
                            // Auto-download .ics file
                            if (calendarRes.data.data) {
                                const blob = new Blob([calendarRes.data.data], { type: 'text/calendar' });
                                const url = window.URL.createObjectURL(blob);
                                const link = document.createElement('a');
                                link.href = url;
                                link.download = calendarRes.data.filename || 'order-pickup.ics';
                                document.body.appendChild(link);
                                link.click();
                                document.body.removeChild(link);
                                window.URL.revokeObjectURL(url);
                            }
                            // Show Google Calendar link in message
                            if (calendarRes.data.googleCalendarUrl) {
                                setMessage(`Order #${res.data.id} placed successfully! 📅 ` +
                                    `<a href="${calendarRes.data.googleCalendarUrl}" target="_blank" style="color: var(--primary); text-decoration: underline;">Add to Google Calendar</a> ` +
                                    `or download .ics file above.`);
                            }
                            else {
                                setMessage(`Order #${res.data.id} placed successfully! Calendar file downloaded.`);
                            }
                        }
                    }
                    catch (e) {
                        console.error('Failed to download calendar', e);
                        setMessage(`Order #${res.data.id} placed successfully!`);
                    }
                }
                else {
                    setMessage(`Order #${res.data.id} placed successfully!`);
                }
                setShowBuyNowModal(false);
                setBuyNowQty(1);
                setBuyNowProduct(null);
                setPickupDate('');
            }
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Failed to place order');
        }
        finally {
            setProcessingPayment(false);
        }
    };
    async function addToCart(item, qty) {
        try {
            setMessage(undefined);
            setCartSuccessMessage(null);
            setAddingToCart(item.id);
            // Validate quantity
            if (qty < 1) {
                setMessage('Quantity must be at least 1');
                setAddingToCart(null);
                return;
            }
            // Check MOQ
            if (item.moq && qty < item.moq) {
                setMessage(`Minimum Order Quantity (MOQ) is ${item.moq} units. Please add at least ${item.moq} units.`);
                setAddingToCart(null);
                return;
            }
            // Check stock
            if (qty > item.stockQty) {
                setMessage(`Insufficient stock. Available: ${item.stockQty}, Requested: ${qty}`);
                setAddingToCart(null);
                return;
            }
            await api.post('/cart/lines', { itemId: item.id, qty });
            // Show success message
            const successMsg = `✅ ${item.title} added to cart (${qty} ${qty === 1 ? 'unit' : 'units'})`;
            setCartSuccessMessage(successMsg);
            setMessage(successMsg);
            // Trigger cart count update by dispatching a custom event
            window.dispatchEvent(new Event('cartUpdated'));
            // Auto-hide success message after 3 seconds
            setTimeout(() => {
                setCartSuccessMessage(null);
            }, 3000);
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Failed to add to cart');
            setCartSuccessMessage(null);
        }
        finally {
            setAddingToCart(null);
        }
    }
    const clearFilters = () => {
        setSearchQuery('');
        setMinPrice('');
        setMaxPrice('');
        setMinStock('');
        setIncludeOutOfStock(true);
        setCategory('');
        setMinOrderQty('');
        setUseLocation(false);
        setUserLat('');
        setUserLng('');
        setUserLocation(null);
        setRadiusKm(10);
        setShops([]);
        setShopError(undefined);
        setMessage(undefined);
    };
    const openProductDetails = async (item) => {
        setSelectedProduct(item);
        setProductQty(item.moq || 1); // Set initial quantity to MOQ
        setCurrentImageIndex(0); // Reset to first image
        setLoadingReviews(true);
        setProductReviews(null);
        try {
            // Fetch full product details including description
            const itemRes = await api.get(`/items/${item.id}`);
            const fullItem = itemRes.data;
            setSelectedProduct({ ...item, ...fullItem });
            setProductQty(fullItem.moq || item.moq || 1); // Update quantity based on fetched MOQ
            // Fetch reviews
            try {
                const reviewRes = await api.get(`/feedback/item/${item.id}`);
                setProductReviews({
                    feedbacks: reviewRes.data.feedbacks || [],
                    averageRating: reviewRes.data.averageRating || 0,
                    totalReviews: reviewRes.data.totalReviews || 0,
                });
            }
            catch (e) {
                // Reviews might not exist yet, that's okay
                setProductReviews({
                    feedbacks: [],
                    averageRating: 0,
                    totalReviews: 0,
                });
            }
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Failed to load product details');
        }
        finally {
            setLoadingReviews(false);
        }
    };
    const closeProductDetails = () => {
        setSelectedProduct(null);
        setProductReviews(null);
        setProductQty(1);
        setCurrentImageIndex(0);
    };
    // Swipe handlers for image carousel
    const minSwipeDistance = 50;
    const onTouchStart = (e) => {
        setTouchEnd(null);
        setTouchStart(e.targetTouches[0].clientX);
    };
    const onTouchMove = (e) => {
        setTouchEnd(e.targetTouches[0].clientX);
    };
    const onTouchEnd = () => {
        if (!touchStart || !touchEnd)
            return;
        const distance = touchStart - touchEnd;
        const isLeftSwipe = distance > minSwipeDistance;
        const isRightSwipe = distance < -minSwipeDistance;
        if (selectedProduct?.images && selectedProduct.images.length > 0) {
            if (isLeftSwipe && currentImageIndex < selectedProduct.images.length - 1) {
                setCurrentImageIndex(currentImageIndex + 1);
            }
            if (isRightSwipe && currentImageIndex > 0) {
                setCurrentImageIndex(currentImageIndex - 1);
            }
        }
    };
    const goToPreviousImage = () => {
        if (selectedProduct?.images && currentImageIndex > 0) {
            setCurrentImageIndex(currentImageIndex - 1);
        }
    };
    const goToNextImage = () => {
        if (selectedProduct?.images && currentImageIndex < selectedProduct.images.length - 1) {
            setCurrentImageIndex(currentImageIndex + 1);
        }
    };
    return (_jsxs("div", { className: "grid", style: { gap: 16 }, children: [cartSuccessMessage && (_jsxs("div", { style: {
                    position: 'fixed',
                    top: '80px',
                    right: '20px',
                    padding: '16px 20px',
                    borderRadius: '8px',
                    backgroundColor: '#10b981',
                    color: 'white',
                    border: '1px solid #059669',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    fontWeight: 600,
                    zIndex: 3000,
                    boxShadow: '0 4px 12px rgba(0,0,0,0.15)',
                    animation: 'slideIn 0.3s ease-out',
                    minWidth: '300px',
                }, children: [_jsx("span", { style: { fontSize: '24px' }, children: "\u2705" }), _jsx("span", { children: cartSuccessMessage.replace('✅ ', '') }), _jsx("button", { onClick: () => setCartSuccessMessage(null), style: {
                            background: 'transparent',
                            border: 'none',
                            color: 'white',
                            cursor: 'pointer',
                            fontSize: '20px',
                            marginLeft: 'auto',
                            padding: '0 4px',
                        }, children: "\u00D7" })] })), _jsx("h1", { style: { margin: 0 }, children: "Customer" }), loading && _jsx("p", { children: "Loading..." }), error && (_jsxs("div", { style: {
                    padding: '12px 16px',
                    borderRadius: '8px',
                    backgroundColor: '#fee2e2',
                    color: '#991b1b',
                    border: '1px solid #ef4444',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontWeight: 500,
                }, children: ["\u274C ", error] })), message && !cartSuccessMessage && (_jsx("div", { style: {
                    padding: '12px 16px',
                    borderRadius: '8px',
                    backgroundColor: '#fee2e2',
                    color: '#991b1b',
                    border: '1px solid #ef4444',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    fontWeight: 500,
                }, children: message })), _jsxs("div", { className: "row", style: { justifyContent: 'space-between', alignItems: 'center' }, children: [_jsx(Link, { className: "nav-link", to: "/cart", children: "Go to Cart \u2192" }), _jsx(Button, { variant: "secondary", onClick: () => setShowFilters(!showFilters), children: showFilters ? 'Hide Filters' : 'Show Filters' })] }), _jsx(Card, { children: _jsx(Input, { label: "Search Products", type: "text", placeholder: "Search by name or description...", value: searchQuery, onChange: (e) => setSearchQuery(e.target.value) }) }), showFilters && (_jsxs(Card, { children: [_jsx("h3", { style: { marginTop: 0 }, children: "Filter Products" }), _jsxs("div", { className: "grid", style: { gap: 12 }, children: [_jsxs("div", { className: "row", children: [_jsx(Input, { label: "Min Price ($)", type: "number", placeholder: "0", value: minPrice, onChange: (e) => setMinPrice(e.target.value === '' ? '' : Number(e.target.value)) }), _jsx(Input, { label: "Max Price ($)", type: "number", placeholder: "No limit", value: maxPrice, onChange: (e) => setMaxPrice(e.target.value === '' ? '' : Number(e.target.value)) }), _jsx(Input, { label: "Min Stock Quantity", type: "number", placeholder: "0", value: minStock, onChange: (e) => setMinStock(e.target.value === '' ? '' : Number(e.target.value)) })] }), _jsxs("div", { className: "row", children: [_jsx(Input, { label: "Max MOQ (Minimum Order Quantity)", type: "number", placeholder: "No limit", value: minOrderQty, onChange: (e) => setMinOrderQty(e.target.value === '' ? '' : Number(e.target.value)) }), _jsx(Input, { label: "Category", type: "text", placeholder: "Category name", value: category, onChange: (e) => setCategory(e.target.value) })] }), _jsxs("div", { style: { borderTop: '1px solid var(--border)', paddingTop: 12 }, children: [_jsx("h4", { style: { marginTop: 0 }, children: "Location Filter" }), _jsxs("div", { className: "row", style: { alignItems: 'center', gap: 12 }, children: [_jsxs("label", { style: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }, children: [_jsx("input", { type: "checkbox", checked: useLocation, onChange: (e) => {
                                                            const enabled = e.target.checked;
                                                            setUseLocation(enabled);
                                                            if (enabled && !userLocation) {
                                                                getCurrentLocation();
                                                            }
                                                        } }), _jsx("span", { children: "Show products and shops near me" })] }), _jsx(Button, { variant: "secondary", onClick: getCurrentLocation, children: "Use Current Location" })] }), useLocation && (_jsxs("div", { className: "row", style: { gap: 12, marginTop: 12 }, children: [_jsx(Input, { label: "Latitude", type: "number", placeholder: "e.g. 19.0760", value: userLat, onChange: (e) => {
                                                    const val = e.target.value === '' ? '' : Number(e.target.value);
                                                    setUserLat(val);
                                                    if (val !== '' && userLng !== '') {
                                                        setUserLocation({ lat: Number(val), lng: Number(userLng) });
                                                    }
                                                } }), _jsx(Input, { label: "Longitude", type: "number", placeholder: "e.g. 72.8777", value: userLng, onChange: (e) => {
                                                    const val = e.target.value === '' ? '' : Number(e.target.value);
                                                    setUserLng(val);
                                                    if (val !== '' && userLat !== '') {
                                                        setUserLocation({ lat: Number(userLat), lng: Number(val) });
                                                    }
                                                } }), _jsx(Input, { label: "Radius (km)", type: "number", placeholder: "10", value: radiusKm, onChange: (e) => setRadiusKm(e.target.value === '' ? 10 : Math.max(1, Number(e.target.value))) })] })), useLocation && userLocation && (_jsxs("p", { className: "subtitle", style: { marginTop: 8 }, children: ["Filtering items and shops within ", radiusKm, " km of (", userLocation.lat.toFixed(4), ", ", userLocation.lng.toFixed(4), ")"] }))] }), _jsxs("div", { className: "row", style: { alignItems: 'center' }, children: [_jsxs("label", { style: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }, children: [_jsx("input", { type: "checkbox", checked: includeOutOfStock, onChange: (e) => setIncludeOutOfStock(e.target.checked) }), _jsx("span", { children: "Include out of stock items" })] }), _jsx(Button, { variant: "secondary", onClick: clearFilters, children: "Clear Filters" })] }), _jsxs("p", { className: "subtitle", style: { margin: 0 }, children: ["Showing ", filteredItems.length, " of ", totalItems, " products (", retailerProducts.length, " retailer, ", wholesalerProducts.length, " wholesaler)"] })] })] })), filteredItems.length === 0 && !loading && (_jsx("p", { className: "subtitle", children: "No products match your filters. Try adjusting your criteria." })), useLocation && (_jsxs(Card, { children: [_jsx("h2", { style: { marginTop: 0 }, children: "Nearby Shops" }), loadingShops && _jsx("p", { children: "Loading nearby shops\u2026" }), shopError && _jsx("p", { style: { color: 'salmon' }, children: shopError }), !loadingShops && shops.length === 0 && !shopError && (_jsxs("p", { className: "subtitle", children: ["No shops found within ", radiusKm, " km."] })), _jsx("div", { className: "grid", style: { gap: 12 }, children: shops.map((shop) => (_jsxs(Card, { children: [_jsx("h3", { style: { marginTop: 0 }, children: shop.name }), _jsx("p", { className: "subtitle", style: { marginBottom: 4, textTransform: 'capitalize' }, children: shop.role }), shop.distanceKm !== undefined && (_jsxs("p", { className: "subtitle", style: { marginBottom: 4 }, children: ["\uD83D\uDCCD ", shop.distanceKm, " km away"] })), shop.email && (_jsxs("p", { style: { marginBottom: 4 }, children: [_jsx("strong", { children: "Email:" }), " ", shop.email] })), shop.phone && (_jsxs("p", { style: { marginBottom: 0 }, children: [_jsx("strong", { children: "Phone:" }), " ", shop.phone] }))] }, shop.id))) })] })), retailerProducts.length > 0 && (_jsxs("div", { children: [_jsx("h2", { style: { marginTop: 24, marginBottom: 16 }, children: "Retailer Products" }), _jsx("div", { className: "grid grid-3", children: retailerProducts.map((i) => (_jsxs(Card, { style: {
                                cursor: 'pointer',
                                transition: 'transform 0.2s, box-shadow 0.2s',
                                position: 'relative',
                            }, onMouseEnter: (e) => {
                                e.currentTarget.style.transform = 'translateY(-2px)';
                                e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
                            }, onMouseLeave: (e) => {
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = '';
                            }, children: [_jsx("div", { onClick: () => openProductDetails(i), style: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, pointerEvents: 'auto', cursor: 'pointer' } }), _jsxs("div", { style: { position: 'relative', zIndex: 11, pointerEvents: 'none' }, children: [i.images && i.images.length > 0 && (_jsx("div", { style: { marginBottom: 12 }, children: _jsx("img", { src: resolveAssetUrl(i.images[0]), alt: i.title, style: { width: '100%', height: 200, objectFit: 'cover', borderRadius: 8 }, onError: (e) => { e.target.style.display = 'none'; } }) })), _jsx("h3", { children: i.title }), _jsx("p", { className: "subtitle", children: i.category ?? 'general' }), productFeedbacks.get(i.id) && (() => {
                                            const fb = productFeedbacks.get(i.id);
                                            return (_jsxs("div", { style: { marginBottom: 8, fontSize: '0.9em' }, children: [_jsxs("span", { style: { color: '#fbbf24' }, children: ['★'.repeat(Math.round(fb.averageRating)), '☆'.repeat(5 - Math.round(fb.averageRating))] }), _jsxs("span", { style: { marginLeft: 8, color: '#666' }, children: [_jsx("strong", { children: fb.averageRating.toFixed(1) }), " (", fb.totalReviews, " ", fb.totalReviews === 1 ? 'review' : 'reviews', ")"] })] }));
                                        })(), !productFeedbacks.get(i.id) && (_jsx("div", { style: { marginBottom: 8, fontSize: '0.9em', color: '#999' }, children: "No reviews yet" })), _jsx("div", { children: i.discountPrice ? (_jsxs("div", { children: [_jsxs("span", { style: { textDecoration: 'line-through', opacity: 0.6, marginRight: 8 }, children: ["\u20B9", i.price] }), _jsxs("span", { className: "price", style: { color: 'green', fontWeight: 'bold' }, children: ["\u20B9", i.discountPrice] })] })) : (_jsxs("p", { className: "price", children: ["\u20B9", i.price] })) })] }), _jsx("div", { style: { height: 8 } }), _jsxs("div", { style: { position: 'relative', zIndex: 11, pointerEvents: 'none' }, children: [_jsx("p", { className: "stock-left", style: {
                                                color: i.stockQty === 0 ? '#ef4444' : i.stockQty < 10 ? '#f59e0b' : 'var(--muted)',
                                                fontWeight: i.stockQty === 0 ? 'bold' : 'normal'
                                            }, children: i.stockQty === 0 ? 'Out of Stock' : `Stock left: ${i.stockQty}` }), i.distanceKm !== undefined && (_jsxs("p", { className: "subtitle", style: { fontSize: '0.85em', marginTop: 4 }, children: ["\uD83D\uDCCD ", i.distanceKm, " km away"] }))] })] }, i.id))) })] })), wholesalerProducts.length > 0 && (_jsxs("div", { children: [_jsx("h2", { style: { marginTop: 24, marginBottom: 16 }, children: "Wholesaler Products" }), _jsx("div", { className: "grid grid-3", children: wholesalerProducts.map((i) => (_jsxs(Card, { style: {
                                cursor: 'pointer',
                                transition: 'transform 0.2s, box-shadow 0.2s',
                                position: 'relative',
                            }, onMouseEnter: (e) => {
                                e.currentTarget.style.transform = 'translateY(-2px)';
                                e.currentTarget.style.boxShadow = '0 4px 12px rgba(0,0,0,0.15)';
                            }, onMouseLeave: (e) => {
                                e.currentTarget.style.transform = 'translateY(0)';
                                e.currentTarget.style.boxShadow = '';
                            }, children: [_jsx("div", { onClick: () => openProductDetails(i), style: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, zIndex: 10, pointerEvents: 'auto', cursor: 'pointer' } }), _jsxs("div", { style: { position: 'relative', zIndex: 11, pointerEvents: 'none' }, children: [i.images && i.images.length > 0 && (_jsx("div", { style: { marginBottom: 12 }, children: _jsx("img", { src: resolveAssetUrl(i.images[0]), alt: i.title, style: { width: '100%', height: 200, objectFit: 'cover', borderRadius: 8 }, onError: (e) => { e.target.style.display = 'none'; } }) })), _jsx("h3", { children: i.title }), _jsx("p", { className: "subtitle", children: i.category ?? 'general' }), productFeedbacks.get(i.id) && (() => {
                                            const fb = productFeedbacks.get(i.id);
                                            return (_jsxs("div", { style: { marginBottom: 8, fontSize: '0.9em' }, children: [_jsxs("span", { style: { color: '#fbbf24' }, children: ['★'.repeat(Math.round(fb.averageRating)), '☆'.repeat(5 - Math.round(fb.averageRating))] }), _jsxs("span", { style: { marginLeft: 8, color: '#666' }, children: [fb.averageRating.toFixed(1), " (", fb.totalReviews, " ", fb.totalReviews === 1 ? 'review' : 'reviews', ")"] })] }));
                                        })(), _jsxs("div", { children: [i.price !== null && i.price !== undefined ? (_jsxs("p", { className: "price", children: ["$", i.price] })) : (_jsx("p", { className: "subtitle", style: { fontStyle: 'italic' }, children: "Price available on request (wholesale only)" })), i.moq && i.moq > 1 && (_jsxs("p", { className: "subtitle", style: { fontSize: '0.9em', marginTop: 4 }, children: ["Minimum Order Quantity: ", i.moq, " units"] }))] })] }), _jsx("div", { style: { height: 8 } }), _jsxs("div", { style: { position: 'relative', zIndex: 11, pointerEvents: 'none' }, children: [_jsx("p", { className: "stock-left", style: {
                                                color: i.stockQty === 0 ? '#ef4444' : i.stockQty < 10 ? '#f59e0b' : 'var(--muted)',
                                                fontWeight: i.stockQty === 0 ? 'bold' : 'normal'
                                            }, children: i.stockQty === 0 ? 'Out of Stock' : `Stock left: ${i.stockQty}` }), i.distanceKm !== undefined && (_jsxs("p", { className: "subtitle", style: { fontSize: '0.85em', marginTop: 4 }, children: ["\uD83D\uDCCD ", i.distanceKm, " km away"] }))] })] }, i.id))) })] })), selectedProduct && (_jsx("div", { style: {
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    background: 'rgba(0, 0, 0, 0.7)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 2000,
                    padding: 20,
                    overflowY: 'auto',
                }, onClick: closeProductDetails, children: _jsxs(Card, { style: {
                        maxWidth: 900,
                        width: '100%',
                        maxHeight: '90vh',
                        overflowY: 'auto',
                        position: 'relative',
                    }, onClick: (e) => e.stopPropagation(), children: [_jsx("button", { onClick: closeProductDetails, style: {
                                position: 'absolute',
                                top: 16,
                                right: 16,
                                background: 'transparent',
                                border: 'none',
                                fontSize: '28px',
                                cursor: 'pointer',
                                color: 'var(--muted)',
                                width: 32,
                                height: 32,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                borderRadius: '50%',
                                transition: 'background 0.2s',
                            }, onMouseEnter: (e) => {
                                e.currentTarget.style.background = 'rgba(0,0,0,0.1)';
                            }, onMouseLeave: (e) => {
                                e.currentTarget.style.background = 'transparent';
                            }, children: "\u00D7" }), _jsxs("div", { style: { display: 'flex', gap: 24, flexWrap: 'wrap' }, children: [_jsx("div", { style: { flex: '1 1 300px', minWidth: 300, position: 'relative' }, children: selectedProduct.images && selectedProduct.images.length > 0 ? (_jsxs("div", { style: {
                                            position: 'relative',
                                            width: '100%',
                                            backgroundColor: '#f5f5f5',
                                            borderRadius: 8,
                                            overflow: 'hidden',
                                        }, onTouchStart: onTouchStart, onTouchMove: onTouchMove, onTouchEnd: onTouchEnd, children: [_jsx("img", { src: resolveAssetUrl(selectedProduct.images[currentImageIndex]), alt: `${selectedProduct.title} - Image ${currentImageIndex + 1}`, style: {
                                                    width: '100%',
                                                    maxHeight: 500,
                                                    objectFit: 'contain',
                                                    display: 'block',
                                                }, onError: (e) => {
                                                    e.target.style.display = 'none';
                                                } }), selectedProduct.images.length > 1 && (_jsxs(_Fragment, { children: [currentImageIndex > 0 && (_jsx("button", { onClick: goToPreviousImage, style: {
                                                            position: 'absolute',
                                                            left: 10,
                                                            top: '50%',
                                                            transform: 'translateY(-50%)',
                                                            background: 'rgba(0, 0, 0, 0.5)',
                                                            color: 'white',
                                                            border: 'none',
                                                            borderRadius: '50%',
                                                            width: 40,
                                                            height: 40,
                                                            cursor: 'pointer',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            fontSize: '20px',
                                                            zIndex: 10,
                                                            transition: 'background 0.2s',
                                                        }, onMouseEnter: (e) => {
                                                            e.currentTarget.style.background = 'rgba(0, 0, 0, 0.7)';
                                                        }, onMouseLeave: (e) => {
                                                            e.currentTarget.style.background = 'rgba(0, 0, 0, 0.5)';
                                                        }, children: "\u2039" })), currentImageIndex < selectedProduct.images.length - 1 && (_jsx("button", { onClick: goToNextImage, style: {
                                                            position: 'absolute',
                                                            right: 10,
                                                            top: '50%',
                                                            transform: 'translateY(-50%)',
                                                            background: 'rgba(0, 0, 0, 0.5)',
                                                            color: 'white',
                                                            border: 'none',
                                                            borderRadius: '50%',
                                                            width: 40,
                                                            height: 40,
                                                            cursor: 'pointer',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'center',
                                                            fontSize: '20px',
                                                            zIndex: 10,
                                                            transition: 'background 0.2s',
                                                        }, onMouseEnter: (e) => {
                                                            e.currentTarget.style.background = 'rgba(0, 0, 0, 0.7)';
                                                        }, onMouseLeave: (e) => {
                                                            e.currentTarget.style.background = 'rgba(0, 0, 0, 0.5)';
                                                        }, children: "\u203A" })), _jsx("div", { style: {
                                                            position: 'absolute',
                                                            bottom: 10,
                                                            left: '50%',
                                                            transform: 'translateX(-50%)',
                                                            display: 'flex',
                                                            gap: 8,
                                                            zIndex: 10,
                                                        }, children: selectedProduct.images.map((_, index) => (_jsx("button", { onClick: () => setCurrentImageIndex(index), style: {
                                                                width: currentImageIndex === index ? 24 : 8,
                                                                height: 8,
                                                                borderRadius: 4,
                                                                border: 'none',
                                                                background: currentImageIndex === index ? 'white' : 'rgba(255, 255, 255, 0.5)',
                                                                cursor: 'pointer',
                                                                transition: 'all 0.2s',
                                                                padding: 0,
                                                            } }, index))) }), _jsxs("div", { style: {
                                                            position: 'absolute',
                                                            top: 10,
                                                            right: 10,
                                                            background: 'rgba(0, 0, 0, 0.5)',
                                                            color: 'white',
                                                            padding: '4px 12px',
                                                            borderRadius: 12,
                                                            fontSize: '0.85em',
                                                            zIndex: 10,
                                                        }, children: [currentImageIndex + 1, " / ", selectedProduct.images.length] })] }))] })) : (_jsx("div", { style: {
                                            width: '100%',
                                            height: 400,
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center',
                                            backgroundColor: '#f5f5f5',
                                            borderRadius: 8,
                                            color: 'var(--muted)',
                                        }, children: "No Image Available" })) }), _jsxs("div", { style: { flex: '1 1 400px', minWidth: 300 }, children: [_jsx("h1", { style: { marginTop: 0, marginBottom: 8 }, children: selectedProduct.title }), _jsx("p", { className: "subtitle", style: { marginBottom: 16, fontSize: '1.1em' }, children: selectedProduct.category ?? 'General' }), _jsxs("div", { style: { marginBottom: 16 }, children: [selectedProduct.price !== null && selectedProduct.price !== undefined && (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' }, children: (() => {
                                                                // Show discount price as main if available, otherwise show regular price
                                                                // discountPrice is the discounted/sale price (should be lower than price)
                                                                const hasDiscount = selectedProduct.discountPrice != null && selectedProduct.discountPrice !== undefined && selectedProduct.discountPrice > 0;
                                                                const displayPrice = hasDiscount ? selectedProduct.discountPrice : selectedProduct.price;
                                                                const originalPrice = hasDiscount ? selectedProduct.price : null;
                                                                return [
                                                                    _jsxs("span", { style: { fontSize: '1.8em', fontWeight: 'bold', color: 'var(--primary)' }, children: ["\u20B9", displayPrice] }),
                                                                    originalPrice && _jsxs("span", { style: {
                                                                        fontSize: '1.3em',
                                                                        textDecoration: 'line-through',
                                                                        color: 'var(--muted)'
                                                                    }, children: ["\u20B9", originalPrice] }),
                                                                    _jsx("span", { className: "subtitle", children: "per unit" })
                                                                ];
                                                            })() })), selectedProduct.price === null || selectedProduct.price === undefined ? (_jsx("p", { className: "subtitle", style: { fontStyle: 'italic' }, children: "Price available on request" })) : null] }), _jsxs("div", { style: { marginBottom: 24 }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 12, marginBottom: 12, flexWrap: 'wrap' }, children: [_jsxs("label", { style: { display: 'flex', alignItems: 'center', gap: 8, fontWeight: 'bold' }, children: ["Quantity:", _jsx("input", { type: "text", value: productQty || '', onChange: (e) => {
                                                                        const inputValue = e.target.value;
                                                                        // Allow empty string for typing
                                                                        if (inputValue === '') {
                                                                            setProductQty(0);
                                                                            return;
                                                                        }
                                                                        // Only allow numbers
                                                                        if (!/^\d+$/.test(inputValue)) {
                                                                            return;
                                                                        }
                                                                        const numValue = parseInt(inputValue);
                                                                        if (!isNaN(numValue)) {
                                                                            // Allow any number while typing, validation happens on blur/submit
                                                                            setProductQty(numValue);
                                                                        }
                                                                    }, onBlur: (e) => {
                                                                        // Ensure value is within bounds when user leaves the field
                                                                        const numValue = parseInt(e.target.value) || 0;
                                                                        if (numValue > 0) {
                                                                            const val = Math.max(selectedProduct.moq || 1, Math.min(selectedProduct.stockQty, numValue));
                                                                            setProductQty(val);
                                                                        }
                                                                    }, placeholder: `Min: ${selectedProduct.moq || 1}`, style: {
                                                                        width: 100,
                                                                        padding: '8px',
                                                                        border: '1px solid var(--border)',
                                                                        borderRadius: '4px',
                                                                        fontFamily: 'inherit',
                                                                        fontSize: 'inherit'
                                                                    } })] }), _jsxs("span", { className: "subtitle", style: { fontSize: '0.9em' }, children: ["Available: ", selectedProduct.stockQty, " units"] })] }), selectedProduct.moq && selectedProduct.moq > 1 && (_jsxs("div", { style: {
                                                        marginBottom: 12,
                                                        padding: 8,
                                                        backgroundColor: productQty < selectedProduct.moq ? '#fef3c7' : '#d1fae5',
                                                        borderRadius: 4,
                                                        border: `1px solid ${productQty < selectedProduct.moq ? '#f59e0b' : '#10b981'}`
                                                    }, children: [_jsxs("strong", { style: { color: productQty < selectedProduct.moq ? '#f59e0b' : '#10b981' }, children: [productQty < selectedProduct.moq ? '⚠️' : '✓', " Minimum Order Quantity (MOQ): ", selectedProduct.moq, " units"] }), productQty < selectedProduct.moq && (_jsxs("p", { style: { margin: '4px 0 0 0', fontSize: '0.85em', color: '#92400e' }, children: ["Please increase quantity to at least ", selectedProduct.moq, " units to proceed."] }))] })), productQty >= (selectedProduct.moq || 1) && selectedProduct.price !== null && selectedProduct.price !== undefined && (_jsxs("div", { style: { marginBottom: 12, fontSize: '0.9em', color: '#666' }, children: ["Total Price: $", ((selectedProduct.discountPrice ?? selectedProduct.price) * productQty).toFixed(2)] }))] }), _jsxs("div", { className: "row", style: { gap: 12, marginBottom: 24 }, children: [_jsx(Button, { onClick: () => addToCart(selectedProduct, productQty), variant: "secondary", disabled: selectedProduct.stockQty === 0 ||
                                                        selectedProduct.price === null ||
                                                        selectedProduct.price === undefined ||
                                                        productQty < (selectedProduct.moq || 1) ||
                                                        productQty > selectedProduct.stockQty ||
                                                        addingToCart === selectedProduct.id, style: { flex: 1 }, children: addingToCart === selectedProduct.id ? (_jsx(_Fragment, { children: "\u23F3 Adding..." })) : (_jsx(_Fragment, { children: "\uD83D\uDED2 Add to Cart" })) }), _jsx(Button, { onClick: () => {
                                                        openBuyNow(selectedProduct);
                                                        closeProductDetails();
                                                    }, disabled: selectedProduct.stockQty === 0 ||
                                                        selectedProduct.price === null ||
                                                        selectedProduct.price === undefined, style: { flex: 1 }, children: "Buy Now" }), _jsx(Button, { variant: "secondary", style: { flex: 1 }, onClick: () => {
                                                        reviewsSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                                                    }, children: "\u2B50 View Reviews" })] }), selectedProduct.description && (_jsxs("div", { style: { marginBottom: 24 }, children: [_jsx("h3", { style: { marginBottom: 8 }, children: "Description" }), _jsx("p", { style: { lineHeight: 1.6, color: 'var(--text)', whiteSpace: 'pre-wrap' }, children: selectedProduct.description })] })), _jsxs("div", { style: { marginBottom: 24, padding: 16, backgroundColor: '#f9f9f9', borderRadius: 8 }, children: [_jsxs("p", { style: { margin: '4px 0' }, children: [_jsx("strong", { children: "MOQ:" }), " ", selectedProduct.moq, " units"] }), _jsxs("p", { style: { margin: '4px 0' }, children: [_jsx("strong", { children: "Stock:" }), " ", selectedProduct.stockQty, " units"] }), selectedProduct.bulkDiscounts && selectedProduct.bulkDiscounts.length > 0 && (_jsxs("div", { style: { marginTop: 8 }, children: [_jsx("strong", { children: "Bulk Discounts:" }), selectedProduct.bulkDiscounts
                                                            .sort((a, b) => a.minQty - b.minQty)
                                                            .map((tier, idx) => (_jsxs("div", { style: { marginLeft: 16, color: '#666', marginTop: 4 }, children: [tier.minQty, "+ units: $", tier.pricePerUnit, "/unit"] }, idx)))] })), selectedProduct.distanceKm !== undefined && (_jsxs("p", { style: { margin: '4px 0' }, children: [_jsx("strong", { children: "Distance:" }), " ", selectedProduct.distanceKm.toFixed(1), " km away"] }))] })] })] }), _jsxs("div", { ref: reviewsSectionRef, style: { marginTop: 32, borderTop: '1px solid var(--border)', paddingTop: 24 }, children: [_jsx("h2", { style: { marginTop: 0, marginBottom: 16 }, children: "Reviews" }), loadingReviews ? (_jsx("p", { className: "subtitle", children: "Loading reviews..." })) : productReviews && productReviews.totalReviews > 0 ? (_jsxs(_Fragment, { children: [_jsx("div", { style: {
                                                display: 'flex',
                                                gap: 16,
                                                alignItems: 'center',
                                                marginBottom: 24,
                                                padding: 16,
                                                backgroundColor: '#fff7ed',
                                                borderRadius: 8,
                                            }, children: _jsxs("div", { style: { textAlign: 'center' }, children: [_jsx("div", { style: { fontSize: '2.5em', fontWeight: 'bold', color: '#fbbf24' }, children: productReviews.averageRating.toFixed(1) }), _jsxs("div", { style: { fontSize: '1.2em', color: '#fbbf24', marginTop: 4 }, children: ['★'.repeat(Math.round(productReviews.averageRating)), '☆'.repeat(5 - Math.round(productReviews.averageRating))] }), _jsxs("p", { className: "subtitle", style: { marginTop: 8, marginBottom: 0 }, children: [productReviews.totalReviews, " ", productReviews.totalReviews === 1 ? 'review' : 'reviews'] })] }) }), _jsx("div", { style: { display: 'flex', flexDirection: 'column', gap: 16 }, children: productReviews.feedbacks.map((review) => (_jsxs(Card, { style: { padding: 16 }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }, children: [_jsxs("div", { style: { fontSize: '1.2em', color: '#fbbf24' }, children: ['★'.repeat(review.rating), '☆'.repeat(5 - review.rating)] }), _jsx("strong", { children: review.userName || 'Anonymous' }), _jsx("span", { className: "subtitle", style: { fontSize: '0.85em' }, children: new Date(review.createdAt).toLocaleDateString() })] }), review.comment && (_jsx("p", { style: { margin: 0, lineHeight: 1.6 }, children: review.comment })), !review.comment && (_jsx("p", { className: "subtitle", style: { fontStyle: 'italic', margin: 0 }, children: "No comment provided" }))] }, review.id))) })] })) : (_jsx("p", { className: "subtitle", children: "No reviews yet. Be the first to review this product!" }))] })] }) })), showBuyNowModal && buyNowProduct && (_jsx("div", { style: {
                    position: 'fixed',
                    top: 0,
                    left: 0,
                    right: 0,
                    bottom: 0,
                    backgroundColor: 'rgba(0, 0, 0, 0.5)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    zIndex: 1000,
                }, onClick: () => !processingPayment && setShowBuyNowModal(false), children: _jsxs(Card, { style: {
                        maxWidth: 600,
                        width: '90%',
                        maxHeight: '90vh',
                        overflow: 'auto',
                    }, onClick: (e) => e.stopPropagation(), children: [_jsxs("h2", { style: { marginTop: 0 }, children: ["Buy Now - ", buyNowProduct.title] }), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Quantity:" }), _jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 12 }, children: [_jsx("input", { type: "text", value: buyNowQty || '', onChange: (e) => {
                                                const inputValue = e.target.value;
                                                if (inputValue === '') {
                                                    setBuyNowQty(0);
                                                    return;
                                                }
                                                if (!/^\d+$/.test(inputValue)) {
                                                    return;
                                                }
                                                const numValue = parseInt(inputValue);
                                                if (!isNaN(numValue)) {
                                                    setBuyNowQty(numValue);
                                                }
                                            }, onBlur: (e) => {
                                                const numValue = parseInt(e.target.value) || 0;
                                                if (numValue > 0) {
                                                    const val = Math.max(buyNowProduct.moq || 1, Math.min(buyNowProduct.stockQty, numValue));
                                                    setBuyNowQty(val);
                                                }
                                            }, disabled: processingPayment, placeholder: `Min: ${buyNowProduct.moq || 1}`, style: {
                                                width: 100,
                                                padding: '8px',
                                                border: '1px solid var(--border)',
                                                borderRadius: '4px',
                                                fontFamily: 'inherit',
                                                fontSize: 'inherit'
                                            } }), _jsxs("span", { className: "subtitle", style: { fontSize: '0.9em' }, children: ["Available: ", buyNowProduct.stockQty, " units"] })] }), buyNowProduct.moq && buyNowProduct.moq > 1 && (_jsxs("div", { style: {
                                        marginTop: 8,
                                        padding: 8,
                                        backgroundColor: buyNowQty < buyNowProduct.moq ? '#fef3c7' : '#d1fae5',
                                        borderRadius: 4,
                                        border: `1px solid ${buyNowQty < buyNowProduct.moq ? '#f59e0b' : '#10b981'}`
                                    }, children: [_jsxs("strong", { style: { color: buyNowQty < buyNowProduct.moq ? '#f59e0b' : '#10b981' }, children: [buyNowQty < buyNowProduct.moq ? '⚠️' : '✓', " Minimum Order Quantity (MOQ): ", buyNowProduct.moq, " units"] }), buyNowQty < buyNowProduct.moq && (_jsxs("p", { style: { margin: '4px 0 0 0', fontSize: '0.85em', color: '#92400e' }, children: ["Please increase quantity to at least ", buyNowProduct.moq, " units to proceed."] }))] })), buyNowQty >= (buyNowProduct.moq || 1) && (_jsxs("div", { style: { marginTop: 8, fontSize: '0.9em', color: '#666' }, children: ["Price: \u20B9", ((buyNowProduct.discountPrice ?? buyNowProduct.price ?? 0) * buyNowQty).toFixed(2)] }))] }), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Delivery Option:" }), _jsxs("div", { style: { display: 'flex', gap: 12 }, children: [_jsxs("label", { style: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }, children: [_jsx("input", { type: "radio", name: "deliveryType", value: "home", checked: deliveryType === 'home', onChange: (e) => setDeliveryType(e.target.value), disabled: processingPayment }), _jsx("span", { children: "\uD83C\uDFE0 Home Delivery" })] }), _jsxs("label", { style: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }, children: [_jsx("input", { type: "radio", name: "deliveryType", value: "pickup", checked: deliveryType === 'pickup', onChange: (e) => setDeliveryType(e.target.value), disabled: processingPayment }), _jsx("span", { children: "\uD83C\uDFEA Pickup" })] })] })] }), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Payment Method:" }), _jsxs("div", { style: { display: 'flex', gap: 12 }, children: [_jsxs("label", { style: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }, children: [_jsx("input", { type: "radio", name: "paymentMethod", value: "cod", checked: paymentMethod === 'cod', onChange: (e) => setPaymentMethod(e.target.value), disabled: processingPayment }), _jsx("span", { children: "Cash on Delivery (COD)" })] }), _jsxs("label", { style: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }, children: [_jsx("input", { type: "radio", name: "paymentMethod", value: "online", checked: paymentMethod === 'online', onChange: (e) => setPaymentMethod(e.target.value), disabled: processingPayment }), _jsx("span", { children: "Online Payment" })] })] })] }), deliveryType === 'pickup' && (_jsxs("div", { style: { marginBottom: 20 }, children: [_jsxs("strong", { style: { display: 'block', marginBottom: 8 }, children: ["Pickup Date ", _jsx("span", { style: { color: 'red' }, children: "*" }), ":"] }), _jsx("input", { type: "date", value: pickupDate, onChange: (e) => setPickupDate(e.target.value), min: new Date().toISOString().split('T')[0], disabled: processingPayment, required: true, style: {
                                        width: '100%',
                                        padding: '10px',
                                        border: '1px solid var(--border)',
                                        borderRadius: '4px',
                                        fontSize: 'inherit',
                                        fontFamily: 'inherit',
                                    } }), _jsx("p", { className: "subtitle", style: { marginTop: 4, fontSize: '0.85em' }, children: "\uD83D\uDCC5 A calendar reminder will be added to your Google Calendar" })] })), deliveryType === 'pickup' && retailerAddress && (_jsxs("div", { style: { marginBottom: 20, padding: 12, backgroundColor: '#f0f9ff', borderRadius: 8, border: '1px solid #3b82f6' }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "\uD83D\uDCCD Pickup Location:" }), _jsxs("p", { style: { margin: 0, lineHeight: 1.6 }, children: [retailerAddress.street && `${retailerAddress.street}, `, retailerAddress.city && `${retailerAddress.city}, `, retailerAddress.state && `${retailerAddress.state} `, retailerAddress.zipCode && `${retailerAddress.zipCode}`, retailerAddress.country && `, ${retailerAddress.country}`] })] })), deliveryType === 'home' && (_jsxs("div", { style: { marginBottom: 20 }, children: [_jsxs("strong", { style: { display: 'block', marginBottom: 8 }, children: ["Delivery Address ", _jsx("span", { style: { color: 'red' }, children: "*" }), " (Required):"] }), userRole === 'customer' && savedAddresses.length > 0 && (_jsxs("div", { style: { marginBottom: 12 }, children: [_jsx("label", { style: { display: 'block', marginBottom: 8, fontWeight: 500 }, children: "Select Saved Address:" }), _jsxs("select", { value: useNewAddress ? 'new' : (selectedAddressId || ''), onChange: (e) => {
                                                if (e.target.value === 'new') {
                                                    setUseNewAddress(true);
                                                    setSelectedAddressId(null);
                                                    setDeliveryAddress({ street: '', city: '', state: '', zipCode: '', country: 'India' });
                                                }
                                                else {
                                                    setUseNewAddress(false);
                                                    const addr = savedAddresses.find(a => a.id === e.target.value);
                                                    if (addr) {
                                                        setSelectedAddressId(addr.id);
                                                        setDeliveryAddress({
                                                            street: addr.street,
                                                            city: addr.city,
                                                            state: addr.state,
                                                            zipCode: addr.zipCode,
                                                            country: addr.country || 'India',
                                                        });
                                                    }
                                                }
                                            }, disabled: processingPayment, style: { width: '100%', padding: '8px', borderRadius: 4, border: '1px solid #ddd' }, children: [savedAddresses.map(addr => (_jsxs("option", { value: addr.id, children: [addr.label ? `${addr.label} - ` : '', addr.street, ", ", addr.city, ", ", addr.state, " ", addr.zipCode] }, addr.id))), _jsx("option", { value: "new", children: "+ Add New Address" })] })] })), _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: 8 }, children: [_jsx(Input, { label: "Street Address *", placeholder: "Street Address", value: deliveryAddress.street, onChange: (e) => setDeliveryAddress({ ...deliveryAddress, street: e.target.value }), disabled: processingPayment, required: true }), _jsxs("div", { style: { display: 'flex', gap: 8 }, children: [_jsx(Input, { label: "City *", placeholder: "City", value: deliveryAddress.city, onChange: (e) => setDeliveryAddress({ ...deliveryAddress, city: e.target.value }), disabled: processingPayment, style: { flex: 1 }, required: true }), _jsx(Input, { label: "State *", placeholder: "State", value: deliveryAddress.state, onChange: (e) => setDeliveryAddress({ ...deliveryAddress, state: e.target.value }), disabled: processingPayment, style: { flex: 1 }, required: true })] }), _jsxs("div", { style: { display: 'flex', gap: 8 }, children: [_jsx(Input, { label: "ZIP Code *", placeholder: "ZIP Code", value: deliveryAddress.zipCode, onChange: (e) => setDeliveryAddress({ ...deliveryAddress, zipCode: e.target.value }), disabled: processingPayment, style: { flex: 1 }, required: true }), _jsx(Input, { label: "Country", placeholder: "Country", value: deliveryAddress.country, onChange: (e) => setDeliveryAddress({ ...deliveryAddress, country: e.target.value }), disabled: processingPayment, style: { flex: 1 } })] })] })] })), _jsxs("div", { style: {
                                marginBottom: 20,
                                padding: 12,
                                backgroundColor: '#f9fafb',
                                borderRadius: 8
                            }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Order Summary:" }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginTop: 4 }, children: [_jsx("span", { children: "Total:" }), _jsxs("strong", { children: ["\u20B9", ((buyNowProduct.discountPrice ?? buyNowProduct.price ?? 0) * buyNowQty).toFixed(2)] })] }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginTop: 4 }, children: [_jsx("span", { children: "Payment Method:" }), _jsx("strong", { children: paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment' })] })] }), paymentMethod === 'online' && (_jsxs("div", { style: {
                                marginBottom: 20,
                                padding: 12,
                                backgroundColor: '#f0f9ff',
                                borderRadius: 8,
                                border: '1px solid #3b82f6'
                            }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 4 }, children: "\uD83D\uDCB3 Online Payment" }), _jsx("p", { className: "subtitle", style: { margin: 0, fontSize: '0.9em' }, children: "You will be redirected to the payment gateway after placing the order. Payment verification will be required in your orders page." })] })), _jsxs("div", { style: { display: 'flex', gap: 8, justifyContent: 'flex-end' }, children: [_jsx(Button, { variant: "secondary", onClick: () => setShowBuyNowModal(false), disabled: processingPayment, children: "Cancel" }), _jsx(Button, { className: "button-primary", onClick: buyNowCheckout, disabled: processingPayment ||
                                        buyNowQty < (buyNowProduct.moq || 1) ||
                                        buyNowQty > buyNowProduct.stockQty ||
                                        (deliveryType === 'home' && (!deliveryAddress.street || !deliveryAddress.city || !deliveryAddress.state || !deliveryAddress.zipCode)) ||
                                        (deliveryType === 'pickup' && !pickupDate), children: processingPayment ? 'Processing...' : paymentMethod === 'online' ? 'Pay Now' : 'Place Order' })] })] }) }))] }));
}

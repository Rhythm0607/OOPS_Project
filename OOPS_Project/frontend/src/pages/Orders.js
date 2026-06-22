import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState, useMemo } from 'react';
import { api } from '../shared/api';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { useNavigate } from 'react-router-dom';
export function Orders() {
    const [orders, setOrders] = useState([]);
    const [items, setItems] = useState([]);
    const [loading, setLoading] = useState(true);
    const [message, setMessage] = useState();
    const [userRole, setUserRole] = useState(null);
    const [currentUserId, setCurrentUserId] = useState(null);
    const [showFeedbackModal, setShowFeedbackModal] = useState(false);
    const [selectedOrder, setSelectedOrder] = useState(null);
    const [selectedItem, setSelectedItem] = useState(null);
    const [rating, setRating] = useState(5);
    const [comment, setComment] = useState('');
    const [existingFeedbacks, setExistingFeedbacks] = useState(new Map());
    const [showReplacementModal, setShowReplacementModal] = useState(false);
    const [replacementOrder, setReplacementOrder] = useState(null);
    const [replacementReason, setReplacementReason] = useState('');
    const [selectedReplacementItems, setSelectedReplacementItems] = useState(new Map());
    const [replacementRequests, setReplacementRequests] = useState([]);
    const [showReplacementActionModal, setShowReplacementActionModal] = useState(false);
    const [selectedReplacementOrder, setSelectedReplacementOrder] = useState(null);
    const [replacementAction, setReplacementAction] = useState('approved');
    const [replacementNote, setReplacementNote] = useState('');
    const navigate = useNavigate();
    // Filter and sort states
    const [sortBy, setSortBy] = useState('newest');
    const [statusFilter, setStatusFilter] = useState('all'); // 'all', 'placed', 'confirmed', 'shipped', 'delivered', 'cancelled'
    const [showFilters, setShowFilters] = useState(false);
    useEffect(() => {
        loadUserInfo().then(() => {
            loadOrders();
            loadItems();
            if (userRole === 'retailer' || userRole === 'wholesaler') {
                loadReplacementRequests();
            }
        });
    }, []);
    useEffect(() => {
        if (userRole === 'retailer' || userRole === 'wholesaler') {
            loadReplacementRequests();
        }
    }, [userRole]);
    // Load existing feedbacks for delivered orders
    useEffect(() => {
        if (orders.length > 0 && currentUserId) {
            loadFeedbacks();
        }
    }, [orders, currentUserId]);
    async function loadFeedbacks() {
        try {
            const feedbackMap = new Map();
            for (const order of orders) {
                if (order.status === 'delivered' && order.lines) {
                    for (const line of order.lines) {
                        try {
                            const res = await api.get(`/feedback/order/${order.id}`);
                            const feedbacks = res.data.feedbacks || [];
                            const feedback = feedbacks.find((f) => f.itemId === line.itemId);
                            if (feedback) {
                                feedbackMap.set(`${order.id}-${line.itemId}`, feedback);
                            }
                        }
                        catch (e) {
                            // Ignore errors for orders without feedback
                        }
                    }
                }
            }
            setExistingFeedbacks(feedbackMap);
        }
        catch (e) {
            console.error('Failed to load feedbacks', e);
        }
    }
    const loadUserInfo = async () => {
        try {
            const token = localStorage.getItem('token');
            if (token === 'MASTER') {
                const role = localStorage.getItem('masterRole') || 'customer';
                setUserRole(role);
                setCurrentUserId('master');
                return;
            }
            const res = await api.get('/users/me');
            setUserRole(res.data.role);
            setCurrentUserId(res.data.id);
        }
        catch (e) {
            console.error('Failed to load user info:', e);
        }
    };
    async function loadOrders() {
        try {
            const r = await api.get('/orders');
            setOrders(r.data.orders || []);
        }
        catch (e) {
            if (e?.response?.status === 401) {
                setMessage('Not logged in. Redirecting...');
                setTimeout(() => navigate('/login'), 1500);
            }
            else {
                setMessage(e?.response?.data?.error || 'Failed to load orders');
            }
        }
        finally {
            setLoading(false);
        }
    }
    async function loadItems() {
        try {
            const r = await api.get('/items');
            setItems(r.data.items || []);
        }
        catch (e) {
            console.error('Failed to load items:', e);
        }
    }
    async function loadReplacementRequests() {
        try {
            const r = await api.get('/orders/replacements');
            setReplacementRequests(r.data.orders || []);
        }
        catch (e) {
            console.error('Failed to load replacement requests:', e);
        }
    }
    const updateReplacementStatus = async (orderId, status, note) => {
        try {
            await api.patch(`/orders/${orderId}/replacement`, { status, note });
            setMessage(`Replacement request ${status} successfully`);
            setShowReplacementActionModal(false);
            setSelectedReplacementOrder(null);
            setReplacementNote('');
            loadReplacementRequests();
            loadOrders();
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Failed to update replacement status');
        }
    };
    const updateOrderStatus = async (orderId, status, note) => {
        try {
            // Find the order to check if it's a pickup order
            const order = orders.find(o => o.id === orderId);
            // Check multiple indicators: delivery.isPickup, deliveryType, or presence of scheduledDate
            const isPickup = order?.delivery?.isPickup === true
                || order?.deliveryType === 'pickup'
                || (order?.scheduledDate && order?.delivery?.isPickup !== false);
            // For retailers/wholesalers: STRICTLY prevent any status update except confirmed/cancelled for pickup orders
            if (isPickup && (userRole === 'retailer' || userRole === 'wholesaler')) {
                if (status !== 'confirmed' && status !== 'cancelled') {
                    setMessage('Pickup orders can only be confirmed or cancelled. Status changes to shipped or delivered are not allowed and will happen automatically on the scheduled pickup date.');
                    return;
                }
            }
            // Prevent frontend from even attempting to update pickup orders to shipped/delivered
            if (isPickup && (status === 'shipped' || status === 'delivered')) {
                setMessage('Pickup orders cannot be manually marked as shipped or delivered. They will be automatically marked as delivered on the scheduled pickup date.');
                return;
            }
            await api.patch(`/orders/${orderId}/status`, { status, note });
            setMessage(`Order status updated to ${status}`);
            loadOrders();
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Failed to update order status');
        }
    };
    const updateDelivery = async (orderId, trackingNumber, carrier, eta) => {
        try {
            await api.patch(`/orders/${orderId}/delivery`, { trackingNumber, carrier, eta });
            setMessage('Delivery information updated');
            loadOrders();
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Failed to update delivery');
        }
    };
    const getStatusColor = (status) => {
        switch (status) {
            case 'delivered': return '#10b981';
            case 'shipped': return '#3b82f6';
            case 'confirmed': return '#f59e0b';
            case 'cancelled': return '#ef4444';
            default: return '#6b7280';
        }
    };
    // Helper function to calculate order total
    const getOrderTotal = (order) => {
        return order.lines?.reduce((sum, line) => sum + line.qty * line.unitPrice, 0) || 0;
    };
    // Helper function to filter and sort orders
    const filterAndSortOrders = (orderList) => {
        // Apply status filter
        let filtered = orderList;
        if (statusFilter !== 'all') {
            filtered = orderList.filter((order) => order.status === statusFilter);
        }
        // Apply sorting
        const sorted = [...filtered].sort((a, b) => {
            switch (sortBy) {
                case 'newest':
                    return new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime();
                case 'oldest':
                    return new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime();
                case 'price-high':
                    return getOrderTotal(b) - getOrderTotal(a);
                case 'price-low':
                    return getOrderTotal(a) - getOrderTotal(b);
                default:
                    return 0;
            }
        });
        return sorted;
    };
    // For retailers: separate orders into received and placed
    const ordersReceived = useMemo(() => {
        if (userRole !== 'retailer' || !currentUserId)
            return [];
        const filtered = orders.filter((order) => {
            return order.lines?.some((line) => line.sellerId === currentUserId) || false;
        });
        return filterAndSortOrders(filtered);
    }, [orders, currentUserId, userRole, sortBy, statusFilter]);
    const ordersPlaced = useMemo(() => {
        if (userRole !== 'retailer' || !currentUserId)
            return [];
        const filtered = orders.filter((order) => {
            if (order.userId !== currentUserId)
                return false;
            const isSeller = order.lines?.some((line) => line.sellerId === currentUserId) || false;
            return !isSeller;
        });
        return filterAndSortOrders(filtered);
    }, [orders, currentUserId, userRole, sortBy, statusFilter]);
    // For wholesalers: filter orders for their products
    const wholesalerOrders = useMemo(() => {
        if (userRole !== 'wholesaler' || !currentUserId)
            return [];
        const filtered = orders.filter((order) => {
            return order.lines?.some((line) => {
                if (line.sellerId === currentUserId)
                    return true;
                const item = items.find(i => i.id === line.itemId);
                return item && item.ownerId === currentUserId;
            }) || false;
        });
        return filterAndSortOrders(filtered);
    }, [orders, currentUserId, userRole, items, sortBy, statusFilter]);
    // For customers: filter and sort all orders
    const customerOrders = useMemo(() => {
        return filterAndSortOrders(orders);
    }, [orders, sortBy, statusFilter]);
    if (loading)
        return _jsx("div", { children: "Loading..." });
    // Filter UI Component
    const FilterUI = () => (_jsxs(Card, { children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }, children: [_jsx("h3", { style: { margin: 0 }, children: "Filters & Sort" }), _jsx(Button, { variant: "secondary", onClick: () => setShowFilters(!showFilters), children: showFilters ? 'Hide Filters' : 'Show Filters' })] }), showFilters && (_jsx("div", { className: "grid", style: { gap: 12 }, children: _jsxs("div", { className: "row", children: [_jsxs("label", { className: "field", style: { minWidth: 200 }, children: [_jsx("span", { className: "label", children: "Sort By:" }), _jsxs("select", { className: "input", value: sortBy, onChange: (e) => setSortBy(e.target.value), children: [_jsx("option", { value: "newest", children: "Newest First" }), _jsx("option", { value: "oldest", children: "Oldest First" }), _jsx("option", { value: "price-high", children: "Price: High to Low" }), _jsx("option", { value: "price-low", children: "Price: Low to High" })] })] }), _jsxs("label", { className: "field", style: { minWidth: 200 }, children: [_jsx("span", { className: "label", children: "Status Filter:" }), _jsxs("select", { className: "input", value: statusFilter, onChange: (e) => setStatusFilter(e.target.value), children: [_jsx("option", { value: "all", children: "All Statuses" }), _jsx("option", { value: "placed", children: "Placed" }), _jsx("option", { value: "confirmed", children: "Confirmed" }), _jsx("option", { value: "shipped", children: "Shipped" }), _jsx("option", { value: "delivered", children: "Delivered" }), _jsx("option", { value: "cancelled", children: "Cancelled" })] })] })] }) }))] }));
    // Retailer view: Show both received and placed orders
    if (userRole === 'retailer') {
        return (_jsxs("div", { className: "grid", style: { gap: 16 }, children: [_jsx("h1", { style: { margin: 0 }, children: "Orders" }), message && _jsx("p", { className: "subtitle", children: message }), _jsx(FilterUI, {}), _jsxs(Card, { children: [_jsx("h2", { style: { marginTop: 0 }, children: "Replacement Requests" }), _jsx("p", { className: "subtitle", style: { marginBottom: 16 }, children: "Customer replacement requests for your products will appear here. You'll also receive email notifications when new requests are submitted." }), replacementRequests.length === 0 ? (_jsx("p", { className: "subtitle", children: "No replacement requests at this time." })) : (_jsx("div", { className: "grid", style: { gap: 16, marginTop: 16 }, children: replacementRequests.map((order) => {
                                if (!order.replacementRequest)
                                    return null;
                                const myReplacementItems = order.replacementRequest.items.filter((item) => {
                                    const line = order.lines[item.lineIndex];
                                    return line.sellerId === currentUserId;
                                });
                                if (myReplacementItems.length === 0)
                                    return null;
                                return (_jsx(Card, { style: { border: '2px solid #f59e0b', backgroundColor: '#fef3c7' }, children: _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }, children: [_jsxs("div", { style: { flex: 1 }, children: [_jsxs("h3", { children: ["Replacement Request - Order #", order.id] }), _jsxs("p", { className: "subtitle", children: ["Requested: ", new Date(order.replacementRequest.requestedAt).toLocaleString()] }), _jsxs("p", { style: { marginTop: 8, marginBottom: 8 }, children: ["Status: ", _jsx("span", { style: {
                                                                    fontWeight: 'bold',
                                                                    color: order.replacementRequest.status === 'approved' ? '#10b981' :
                                                                        order.replacementRequest.status === 'rejected' ? '#ef4444' :
                                                                            order.replacementRequest.status === 'completed' ? '#10b981' :
                                                                                '#f59e0b'
                                                                }, children: order.replacementRequest.status.toUpperCase() })] }), _jsxs("div", { style: { marginTop: 12, padding: 12, backgroundColor: '#fff', borderRadius: 8 }, children: [_jsx("strong", { children: "Reason:" }), _jsx("p", { style: { margin: '4px 0', fontSize: '0.9em' }, children: order.replacementRequest.reason })] }), _jsxs("div", { style: { marginTop: 12 }, children: [_jsx("strong", { children: "Items Requested for Replacement:" }), myReplacementItems.map((item, idx) => {
                                                                const line = order.lines[item.lineIndex];
                                                                const product = items.find(i => i.id === line.itemId);
                                                                return (_jsxs("div", { style: { marginLeft: 8, marginTop: 4, fontSize: '0.9em' }, children: [product?.title || 'Unknown Item', " - Qty: ", item.qty, " (Original: ", line.qty, ")"] }, idx));
                                                            })] }), order.replacementRequest.note && (_jsxs("div", { style: { marginTop: 12, padding: 12, backgroundColor: '#fff', borderRadius: 8 }, children: [_jsx("strong", { children: "Your Note:" }), _jsx("p", { style: { margin: '4px 0', fontSize: '0.9em' }, children: order.replacementRequest.note })] })), order.replacementRequest.replacementOrderId && (_jsxs("p", { style: { marginTop: 8, fontSize: '0.9em' }, children: [_jsx("strong", { children: "Replacement Order:" }), " #", order.replacementRequest.replacementOrderId] }))] }), _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: 8 }, children: [order.replacementRequest.status === 'pending' && (_jsxs(_Fragment, { children: [_jsx(Button, { onClick: () => {
                                                                    setSelectedReplacementOrder(order);
                                                                    setReplacementAction('approved');
                                                                    setReplacementNote('');
                                                                    setShowReplacementActionModal(true);
                                                                }, style: { backgroundColor: '#10b981', color: 'white' }, children: "Approve & Dispatch" }), _jsx(Button, { variant: "secondary", onClick: () => {
                                                                    setSelectedReplacementOrder(order);
                                                                    setReplacementAction('rejected');
                                                                    setReplacementNote('');
                                                                    setShowReplacementActionModal(true);
                                                                }, style: { backgroundColor: '#fee', color: '#c00', borderColor: '#c00' }, children: "Reject" })] })), order.replacementRequest.status === 'approved' && (_jsx(Button, { onClick: () => updateReplacementStatus(order.id, 'dispatched'), children: "Mark as Dispatched" })), order.replacementRequest.status === 'dispatched' && (_jsx(Button, { onClick: () => updateReplacementStatus(order.id, 'completed'), children: "Mark as Completed" }))] })] }) }, order.id));
                            }) }))] }), _jsxs(Card, { children: [_jsx("h2", { style: { marginTop: 0 }, children: "Orders Received from Customers" }), ordersReceived.length === 0 ? (_jsx("p", { className: "subtitle", children: "No orders yet for your products." })) : (_jsx("div", { className: "grid", style: { gap: 16, marginTop: 16 }, children: ordersReceived.map((order) => {
                                const myOrderLines = order.lines?.filter((line) => {
                                    return line.sellerId === currentUserId;
                                }) || [];
                                if (myOrderLines.length === 0)
                                    return null;
                                const total = myOrderLines.reduce((sum, line) => sum + line.qty * line.unitPrice, 0);
                                return (_jsx(Card, { children: _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }, children: [_jsxs("div", { style: { flex: 1 }, children: [_jsxs("h3", { children: ["Order #", order.id] }), _jsxs("p", { className: "subtitle", children: ["Date: ", new Date(order.createdAt).toLocaleString()] }), _jsxs("p", { className: "subtitle", children: ["Status: ", _jsx("span", { style: {
                                                                    fontWeight: 'bold',
                                                                    color: getStatusColor(order.status)
                                                                }, children: order.status })] }), _jsxs("div", { style: { marginTop: 12 }, children: [_jsx("strong", { children: "Items:" }), myOrderLines.map((line, idx) => {
                                                                const item = items.find(i => i.id === line.itemId);
                                                                return (_jsxs("div", { style: { marginLeft: 8, marginTop: 4 }, children: [item?.title || 'Unknown Item', " - Qty: ", line.qty, " \u00D7 \u20B9", line.unitPrice, " = \u20B9", (line.qty * line.unitPrice).toFixed(2)] }, idx));
                                                            })] }), _jsxs("p", { style: { marginTop: 8, fontSize: '1.1em', fontWeight: 'bold' }, children: ["Total: \u20B9", total.toFixed(2)] })] }), _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: 8 }, children: [order.status === 'placed' && (_jsx(Button, { onClick: () => updateOrderStatus(order.id, 'confirmed'), children: "Confirm Order" })), order.status === 'confirmed' && !(order.delivery?.isPickup || order.deliveryType === 'pickup' || (order.scheduledDate && order.delivery?.isPickup !== false)) && (_jsx(Button, { onClick: () => updateOrderStatus(order.id, 'shipped'), children: "Mark as Shipped" })), order.status === 'shipped' && !(order.delivery?.isPickup || order.deliveryType === 'pickup' || (order.scheduledDate && order.delivery?.isPickup !== false)) && (_jsx(Button, { onClick: () => updateOrderStatus(order.id, 'delivered'), children: "Mark as Delivered" })), (order.delivery?.isPickup || order.deliveryType === 'pickup' || (order.scheduledDate && order.delivery?.isPickup !== false)) && order.status !== 'delivered' && order.status !== 'cancelled' && (_jsx("p", { style: { fontSize: '0.85em', color: '#666', margin: 0, fontStyle: 'italic' }, children: "Pickup order - will be automatically marked as delivered on scheduled date" })), (order.status === 'placed' || order.status === 'confirmed') && (_jsx(Button, { variant: "secondary", onClick: () => updateOrderStatus(order.id, 'cancelled'), children: "Cancel Order" }))] })] }) }, order.id));
                            }) }))] }), _jsxs(Card, { children: [_jsx("h2", { style: { marginTop: 0 }, children: "Orders Placed to Wholesalers" }), ordersPlaced.length === 0 ? (_jsx("p", { className: "subtitle", children: "No orders placed to wholesalers yet." })) : (_jsx("div", { className: "grid", style: { gap: 16, marginTop: 16 }, children: ordersPlaced.map((order) => {
                                const total = order.lines?.reduce((sum, line) => sum + line.qty * line.unitPrice, 0) || 0;
                                return (_jsx(Card, { children: _jsx("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }, children: _jsxs("div", { style: { flex: 1 }, children: [_jsxs("h3", { children: ["Order #", order.id] }), _jsxs("p", { className: "subtitle", children: ["Date: ", new Date(order.createdAt).toLocaleString()] }), _jsxs("p", { className: "subtitle", children: ["Status: ", _jsx("span", { style: {
                                                                fontWeight: 'bold',
                                                                color: getStatusColor(order.status)
                                                            }, children: order.status })] }), _jsxs("div", { style: { marginTop: 12 }, children: [_jsx("strong", { children: "Items:" }), order.lines?.map((line, idx) => {
                                                            const item = items.find(i => i.id === line.itemId);
                                                            return (_jsxs("div", { style: { marginLeft: 8, marginTop: 4 }, children: [item?.title || 'Unknown Item', " - Qty: ", line.qty, " \u00D7 \u20B9", line.unitPrice, " = \u20B9", (line.qty * line.unitPrice).toFixed(2)] }, idx));
                                                        })] }), _jsxs("p", { style: { marginTop: 8, fontSize: '1.1em', fontWeight: 'bold' }, children: ["Total: \u20B9", total.toFixed(2)] }), _jsxs("p", { className: "subtitle", style: { marginTop: 8 }, children: ["Payment: ", order.payment?.method?.toUpperCase() || 'N/A', " - ", order.payment?.status?.toUpperCase() || 'PENDING'] })] }) }) }, order.id));
                            }) }))] })] }));
    }
    // Wholesaler view: Show orders for their products
    if (userRole === 'wholesaler') {
        return (_jsxs("div", { className: "grid", style: { gap: 16 }, children: [_jsx("h1", { style: { margin: 0 }, children: "Orders" }), message && _jsx("p", { className: "subtitle", children: message }), _jsx(FilterUI, {}), _jsxs(Card, { children: [_jsx("h2", { style: { marginTop: 0 }, children: "Replacement Requests" }), _jsx("p", { className: "subtitle", style: { marginBottom: 16 }, children: "Customer replacement requests for your products will appear here. You'll also receive email notifications when new requests are submitted." }), replacementRequests.length === 0 ? (_jsx("p", { className: "subtitle", children: "No replacement requests at this time." })) : (_jsx("div", { className: "grid", style: { gap: 16, marginTop: 16 }, children: replacementRequests.map((order) => {
                                if (!order.replacementRequest)
                                    return null;
                                const myReplacementItems = order.replacementRequest.items.filter((item) => {
                                    const line = order.lines[item.lineIndex];
                                    const itemData = items.find(i => i.id === line.itemId);
                                    return itemData && itemData.ownerId === currentUserId;
                                });
                                if (myReplacementItems.length === 0)
                                    return null;
                                return (_jsx(Card, { style: { border: '2px solid #f59e0b', backgroundColor: '#fef3c7' }, children: _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }, children: [_jsxs("div", { style: { flex: 1 }, children: [_jsxs("h3", { children: ["Replacement Request - Order #", order.id] }), _jsxs("p", { className: "subtitle", children: ["Requested: ", new Date(order.replacementRequest.requestedAt).toLocaleString()] }), _jsxs("p", { style: { marginTop: 8, marginBottom: 8 }, children: ["Status: ", _jsx("span", { style: {
                                                                    fontWeight: 'bold',
                                                                    color: order.replacementRequest.status === 'approved' ? '#10b981' :
                                                                        order.replacementRequest.status === 'rejected' ? '#ef4444' :
                                                                            order.replacementRequest.status === 'completed' ? '#10b981' :
                                                                                '#f59e0b'
                                                                }, children: order.replacementRequest.status.toUpperCase() })] }), _jsxs("div", { style: { marginTop: 12, padding: 12, backgroundColor: '#fff', borderRadius: 8 }, children: [_jsx("strong", { children: "Reason:" }), _jsx("p", { style: { margin: '4px 0', fontSize: '0.9em' }, children: order.replacementRequest.reason })] }), _jsxs("div", { style: { marginTop: 12 }, children: [_jsx("strong", { children: "Items Requested for Replacement:" }), myReplacementItems.map((item, idx) => {
                                                                const line = order.lines[item.lineIndex];
                                                                const product = items.find(i => i.id === line.itemId);
                                                                return (_jsxs("div", { style: { marginLeft: 8, marginTop: 4, fontSize: '0.9em' }, children: [product?.title || 'Unknown Item', " - Qty: ", item.qty, " (Original: ", line.qty, ")"] }, idx));
                                                            })] }), order.replacementRequest.note && (_jsxs("div", { style: { marginTop: 12, padding: 12, backgroundColor: '#fff', borderRadius: 8 }, children: [_jsx("strong", { children: "Your Note:" }), _jsx("p", { style: { margin: '4px 0', fontSize: '0.9em' }, children: order.replacementRequest.note })] })), order.replacementRequest.replacementOrderId && (_jsxs("p", { style: { marginTop: 8, fontSize: '0.9em' }, children: [_jsx("strong", { children: "Replacement Order:" }), " #", order.replacementRequest.replacementOrderId] }))] }), _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: 8 }, children: [order.replacementRequest.status === 'pending' && (_jsxs(_Fragment, { children: [_jsx(Button, { onClick: () => {
                                                                    setSelectedReplacementOrder(order);
                                                                    setReplacementAction('approved');
                                                                    setReplacementNote('');
                                                                    setShowReplacementActionModal(true);
                                                                }, style: { backgroundColor: '#10b981', color: 'white' }, children: "Approve & Dispatch" }), _jsx(Button, { variant: "secondary", onClick: () => {
                                                                    setSelectedReplacementOrder(order);
                                                                    setReplacementAction('rejected');
                                                                    setReplacementNote('');
                                                                    setShowReplacementActionModal(true);
                                                                }, style: { backgroundColor: '#fee', color: '#c00', borderColor: '#c00' }, children: "Reject" })] })), order.replacementRequest.status === 'approved' && (_jsx(Button, { onClick: () => updateReplacementStatus(order.id, 'dispatched'), children: "Mark as Dispatched" })), order.replacementRequest.status === 'dispatched' && (_jsx(Button, { onClick: () => updateReplacementStatus(order.id, 'completed'), children: "Mark as Completed" }))] })] }) }, order.id));
                            }) }))] }), _jsxs(Card, { children: [_jsx("h2", { style: { marginTop: 0 }, children: "Orders for My Products" }), wholesalerOrders.length === 0 ? (_jsx("p", { className: "subtitle", children: "No orders yet for your products." })) : (_jsx("div", { className: "grid", style: { gap: 16, marginTop: 16 }, children: wholesalerOrders.map((order) => {
                                const myOrderLines = order.lines?.filter((line) => {
                                    if (line.sellerId === currentUserId)
                                        return true;
                                    const item = items.find(i => i.id === line.itemId);
                                    return item && item.ownerId === currentUserId;
                                }) || [];
                                if (myOrderLines.length === 0)
                                    return null;
                                const total = myOrderLines.reduce((sum, line) => sum + line.qty * line.unitPrice, 0);
                                return (_jsx(Card, { children: _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }, children: [_jsxs("div", { style: { flex: 1 }, children: [_jsxs("h3", { children: ["Order #", order.id] }), _jsxs("p", { className: "subtitle", children: ["Date: ", new Date(order.createdAt).toLocaleString()] }), _jsxs("p", { className: "subtitle", children: ["Status: ", _jsx("span", { style: {
                                                                    fontWeight: 'bold',
                                                                    color: getStatusColor(order.status)
                                                                }, children: order.status })] }), _jsxs("div", { style: { marginTop: 12 }, children: [_jsx("strong", { children: "Items:" }), myOrderLines.map((line, idx) => {
                                                                const item = items.find(i => i.id === line.itemId);
                                                                return (_jsxs("div", { style: { marginLeft: 8, marginTop: 4 }, children: [item?.title || 'Unknown Item', " - Qty: ", line.qty, " \u00D7 \u20B9", line.unitPrice, " = \u20B9", (line.qty * line.unitPrice).toFixed(2)] }, idx));
                                                            })] }), _jsxs("p", { style: { marginTop: 8, fontSize: '1.1em', fontWeight: 'bold' }, children: ["Total: \u20B9", total.toFixed(2)] })] }), _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: 8 }, children: [order.status === 'placed' && (_jsx(Button, { onClick: () => updateOrderStatus(order.id, 'confirmed'), children: "Confirm Order" })), order.status === 'confirmed' && !(order.delivery?.isPickup || order.deliveryType === 'pickup' || (order.scheduledDate && order.delivery?.isPickup !== false)) && (_jsx(Button, { onClick: () => updateOrderStatus(order.id, 'shipped'), children: "Mark as Shipped" })), order.status === 'shipped' && !(order.delivery?.isPickup || order.deliveryType === 'pickup' || (order.scheduledDate && order.delivery?.isPickup !== false)) && (_jsx(Button, { onClick: () => updateOrderStatus(order.id, 'delivered'), children: "Mark as Delivered" })), (order.delivery?.isPickup || order.deliveryType === 'pickup' || (order.scheduledDate && order.delivery?.isPickup !== false)) && order.status !== 'delivered' && order.status !== 'cancelled' && (_jsx("p", { style: { fontSize: '0.85em', color: '#666', margin: 0, fontStyle: 'italic' }, children: "Pickup order - will be automatically marked as delivered on scheduled date" })), (order.status === 'placed' || order.status === 'confirmed') && (_jsx(Button, { variant: "secondary", onClick: () => updateOrderStatus(order.id, 'cancelled'), children: "Cancel Order" }))] })] }) }, order.id));
                            }) }))] })] }));
    }
    // Customer view: Enhanced list with tracking, payment, and calendar
    const openFeedbackModal = (order, line) => {
        const existingFeedback = existingFeedbacks.get(`${order.id}-${line.itemId}`);
        setSelectedOrder(order);
        setSelectedItem({ itemId: line.itemId, ...line }); // Ensure itemId is set
        if (existingFeedback) {
            setRating(existingFeedback.rating);
            setComment(existingFeedback.comment || '');
        }
        else {
            setRating(5);
            setComment('');
        }
        setShowFeedbackModal(true);
    };
    const submitFeedback = async () => {
        if (!selectedOrder || !selectedItem)
            return;
        try {
            const existingFeedback = existingFeedbacks.get(`${selectedOrder.id}-${selectedItem.itemId}`);
            if (existingFeedback) {
                // Update existing feedback
                await api.patch(`/feedback/${existingFeedback.id}`, {
                    rating,
                    comment: comment || undefined,
                });
                setMessage('Feedback updated successfully!');
            }
            else {
                // Create new feedback
                await api.post('/feedback', {
                    itemId: selectedItem.itemId,
                    orderId: selectedOrder.id,
                    rating,
                    comment: comment || undefined,
                });
                setMessage('Thank you for your feedback!');
            }
            setShowFeedbackModal(false);
            loadFeedbacks();
            loadOrders();
        }
        catch (e) {
            setMessage(e?.response?.data?.error || 'Failed to submit feedback');
        }
    };
    const isWithin7DaysOfDelivery = (order) => {
        if (order.status !== 'delivered')
            return false;
        const deliveredHistory = order.history?.find((h) => h.status === 'delivered');
        if (!deliveredHistory)
            return false;
        const deliveredDate = new Date(deliveredHistory.timestamp);
        const daysSinceDelivery = (Date.now() - deliveredDate.getTime()) / (1000 * 60 * 60 * 24);
        return daysSinceDelivery <= 7;
    };
    const openReplacementModal = (order) => {
        setReplacementOrder(order);
        setReplacementReason('');
        setSelectedReplacementItems(new Map());
        setShowReplacementModal(true);
    };
    const submitReplacementRequest = async () => {
        if (!replacementOrder)
            return;
        if (!replacementReason.trim()) {
            setMessage('Please provide a reason for replacement');
            return;
        }
        if (selectedReplacementItems.size === 0) {
            setMessage('Please select at least one item to replace');
            return;
        }
        try {
            const items = Array.from(selectedReplacementItems.entries()).map(([lineIndex, qty]) => ({
                lineIndex,
                qty,
            }));
            await api.post(`/orders/${replacementOrder.id}/replacement`, {
                reason: replacementReason.trim(),
                items,
            });
            setMessage('Replacement request submitted successfully! The retailer will be notified.');
            setShowReplacementModal(false);
            loadOrders();
        }
        catch (e) {
            setMessage(e?.response?.data?.error || 'Failed to submit replacement request');
        }
    };
    return (_jsxs("div", { className: "grid", style: { gap: 16 }, children: [_jsx("h1", { style: { margin: 0 }, children: "My Orders" }), message && _jsx("p", { className: "subtitle", children: message }), _jsx(FilterUI, {}), customerOrders.length === 0 ? (_jsx(Card, { children: _jsxs("p", { className: "subtitle", children: ["No orders found. ", orders.length === 0 ? 'Start shopping!' : 'Try adjusting your filters.'] }) })) : (_jsx("div", { className: "grid", children: customerOrders.map((o) => {
                    const total = o.lines?.reduce((sum, l) => sum + l.qty * l.unitPrice, 0) || 0;
                    const downloadCalendar = async () => {
                        try {
                            const response = await api.get(`/orders/${o.id}/calendar`, {
                                responseType: 'blob',
                            });
                            const url = window.URL.createObjectURL(new Blob([response.data]));
                            const link = document.createElement('a');
                            link.href = url;
                            link.setAttribute('download', `order-${o.id}.ics`);
                            document.body.appendChild(link);
                            link.click();
                            link.remove();
                            window.URL.revokeObjectURL(url);
                        }
                        catch (e) {
                            setMessage(e?.response?.data?.error || 'Failed to download calendar');
                        }
                    };
                    return (_jsx(Card, { children: _jsx("div", { style: { display: 'flex', flexDirection: 'column', gap: 16 }, children: _jsx("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }, children: _jsxs("div", { style: { flex: 1 }, children: [_jsxs("h3", { children: ["Order #", o.id] }), _jsxs("p", { className: "subtitle", children: ["Placed: ", new Date(o.createdAt).toLocaleString()] }), _jsxs("p", { style: { marginTop: 8, marginBottom: 8 }, children: ["Status: ", _jsx("span", { style: {
                                                        fontWeight: 'bold',
                                                        color: getStatusColor(o.status)
                                                    }, children: o.status.toUpperCase() })] }), o.history && o.history.length > 0 && (_jsxs("div", { style: { marginTop: 12, padding: 12, backgroundColor: '#f9fafb', borderRadius: 8 }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Order Timeline:" }), o.history.map((h, idx) => (_jsxs("div", { style: { marginLeft: 8, marginTop: 4, fontSize: '0.9em' }, children: [_jsx("span", { style: { color: '#6b7280' }, children: new Date(h.timestamp).toLocaleString() }), ' - ', _jsx("span", { style: { fontWeight: 'bold', color: getStatusColor(h.status) }, children: h.status.toUpperCase() }), h.note && _jsxs("span", { style: { color: '#6b7280' }, children: [": ", h.note] })] }, idx)))] })), _jsxs("div", { style: { marginTop: 12 }, children: [_jsx("strong", { children: "Items:" }), o.lines?.map((line, idx) => {
                                                    const item = items.find(i => i.id === line.itemId);
                                                    const existingFeedback = existingFeedbacks.get(`${o.id}-${line.itemId}`);
                                                    return (_jsx("div", { style: { marginLeft: 8, marginTop: 8, padding: 8, backgroundColor: '#f9fafb', borderRadius: 4 }, children: _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' }, children: [_jsxs("div", { children: [_jsx("strong", { children: item?.title || 'Unknown Item' }), _jsxs("div", { style: { fontSize: '0.9em', color: '#666', marginTop: 2 }, children: ["Qty: ", line.qty, " \u00D7 \u20B9", line.unitPrice, " = \u20B9", (line.qty * line.unitPrice).toFixed(2)] }), existingFeedback && (_jsxs("div", { style: { marginTop: 4, fontSize: '0.85em' }, children: [_jsxs("span", { style: { color: '#10b981' }, children: ['⭐'.repeat(existingFeedback.rating), '☆'.repeat(5 - existingFeedback.rating)] }), existingFeedback.comment && (_jsxs("span", { style: { marginLeft: 8, color: '#666' }, children: ["\"", existingFeedback.comment, "\""] }))] }))] }), o.status === 'delivered' && (_jsx(Button, { variant: existingFeedback ? "secondary" : "primary", onClick: () => openFeedbackModal(o, line), style: { fontSize: '0.9em', padding: '6px 12px' }, children: existingFeedback ? 'Edit Review' : 'Leave Review' }))] }) }, idx));
                                                })] }), _jsxs("p", { style: { marginTop: 12, fontSize: '1.1em', fontWeight: 'bold' }, children: ["Total: $", total.toFixed(2)] }), _jsxs("div", { style: { marginTop: 12, padding: 12, backgroundColor: '#f0f9ff', borderRadius: 8 }, children: [_jsx("strong", { children: "Payment:" }), _jsxs("div", { style: { marginLeft: 8, marginTop: 4 }, children: ["Method: ", o.payment?.method?.toUpperCase() || 'N/A'] }), _jsxs("div", { style: { marginLeft: 8, marginTop: 4 }, children: ["Status: ", _jsx("span", { style: {
                                                                fontWeight: 'bold',
                                                                color: o.payment?.status === 'paid' ? '#10b981' : '#f59e0b'
                                                            }, children: o.payment?.status?.toUpperCase() || 'PENDING' })] }), o.payment?.transactionId && (_jsxs("div", { style: { marginLeft: 8, marginTop: 4, fontSize: '0.9em', color: '#6b7280' }, children: ["Transaction: ", o.payment.transactionId] })), o.payment?.method === 'online' && o.payment?.status === 'pending' && o.payment?.transactionId && (_jsx(Button, { onClick: () => window.location.href = `/payment/${o.payment.transactionId}`, style: { marginTop: 8 }, children: "Complete Payment" }))] }), o.delivery && (_jsxs("div", { style: { marginTop: 12, padding: 12, backgroundColor: '#f0fdf4', borderRadius: 8 }, children: [_jsx("strong", { children: o.delivery.isPickup || o.deliveryType === 'pickup' ? 'Pickup Information:' : 'Delivery Information:' }), o.delivery.trackingNumber && (_jsxs("div", { style: { marginLeft: 8, marginTop: 4 }, children: [_jsx("strong", { children: "Tracking:" }), " ", o.delivery.trackingNumber, o.delivery.carrier && _jsxs("span", { children: [" (", o.delivery.carrier, ")"] })] })), o.delivery.eta && (_jsxs("div", { style: { marginLeft: 8, marginTop: 4 }, children: [_jsx("strong", { children: "ETA:" }), " ", new Date(o.delivery.eta).toLocaleString()] })), o.delivery.address && (_jsxs("div", { style: { marginLeft: 8, marginTop: 4 }, children: [_jsx("strong", { children: o.delivery.isPickup || o.deliveryType === 'pickup' ? 'Pickup Address:' : 'Address:' }), _jsxs("div", { style: { marginLeft: 8, marginTop: 2 }, children: [o.delivery.address.street && _jsx("div", { children: o.delivery.address.street }), o.delivery.address.city && o.delivery.address.state && (_jsxs("div", { children: [o.delivery.address.city, ", ", o.delivery.address.state, " ", o.delivery.address.zipCode] })), o.delivery.address.country && _jsx("div", { children: o.delivery.address.country })] })] }))] })), o.scheduledDate && o.payment?.method === 'cod' && (_jsxs("div", { style: { marginTop: 12 }, children: [_jsx(Button, { variant: "secondary", onClick: downloadCalendar, children: "\uD83D\uDCC5 Add to Calendar" }), _jsxs("p", { className: "subtitle", style: { marginTop: 4, fontSize: '0.85em' }, children: ["Scheduled: ", new Date(o.scheduledDate).toLocaleString()] })] })), o.status === 'delivered' && (_jsx("div", { style: { marginTop: 12, padding: 12, backgroundColor: '#fef3c7', borderRadius: 8, border: '1px solid #f59e0b' }, children: o.replacementRequest ? (_jsxs("div", { children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Replacement Request Status:" }), _jsx("p", { style: { margin: '4px 0', fontWeight: 'bold', color: o.replacementRequest.status === 'approved' ? '#10b981' :
                                                                o.replacementRequest.status === 'rejected' ? '#ef4444' :
                                                                    o.replacementRequest.status === 'completed' ? '#10b981' :
                                                                        '#f59e0b'
                                                        }, children: o.replacementRequest.status.toUpperCase() }), _jsxs("p", { style: { margin: '4px 0', fontSize: '0.9em' }, children: [_jsx("strong", { children: "Reason:" }), " ", o.replacementRequest.reason] }), o.replacementRequest.note && (_jsxs("p", { style: { margin: '4px 0', fontSize: '0.9em' }, children: [_jsx("strong", { children: "Note:" }), " ", o.replacementRequest.note] })), o.replacementRequest.replacementOrderId && (_jsxs("p", { style: { margin: '4px 0', fontSize: '0.9em' }, children: [_jsx("strong", { children: "Replacement Order:" }), " #", o.replacementRequest.replacementOrderId] })), _jsxs("p", { className: "subtitle", style: { marginTop: 4, fontSize: '0.85em' }, children: ["Requested: ", new Date(o.replacementRequest.requestedAt).toLocaleString()] })] })) : isWithin7DaysOfDelivery(o) ? (_jsxs("div", { children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Need a Replacement?" }), _jsx("p", { className: "subtitle", style: { marginBottom: 8, fontSize: '0.9em' }, children: "You can request a replacement within 7 days of delivery" }), _jsx(Button, { variant: "secondary", onClick: () => openReplacementModal(o), style: { backgroundColor: '#fef3c7', color: '#92400e', borderColor: '#f59e0b' }, children: "Request Replacement" })] })) : (_jsx("p", { className: "subtitle", style: { fontSize: '0.9em', color: '#6b7280' }, children: "Replacement window has expired (7 days from delivery)" })) })), o.status !== 'delivered' && o.status !== 'cancelled' && (_jsxs("div", { style: { marginTop: 12 }, children: [_jsx(Button, { variant: "secondary", onClick: () => {
                                                        if (confirm(`Are you sure you want to cancel Order #${o.id}? This action cannot be undone.`)) {
                                                            updateOrderStatus(o.id, 'cancelled', 'Cancelled by customer');
                                                        }
                                                    }, style: {
                                                        backgroundColor: '#fee',
                                                        color: '#c00',
                                                        borderColor: '#c00'
                                                    }, children: "Cancel Order" }), _jsx("p", { className: "subtitle", style: { marginTop: 4, fontSize: '0.85em' }, children: "You can cancel this order as long as it hasn't been delivered" })] }))] }) }) }) }, o.id));
                }) })), showReplacementActionModal && selectedReplacementOrder && (_jsx("div", { style: {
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
                }, onClick: () => setShowReplacementActionModal(false), children: _jsxs(Card, { style: {
                        maxWidth: 500,
                        width: '90%',
                        maxHeight: '90vh',
                        overflow: 'auto',
                    }, onClick: (e) => e.stopPropagation(), children: [_jsxs("h2", { style: { marginTop: 0 }, children: [replacementAction === 'approved' ? 'Approve' : 'Reject', " Replacement Request"] }), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("strong", { children: "Order:" }), " #", selectedReplacementOrder.id] }), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("strong", { children: "Customer Reason:" }), _jsx("p", { style: { margin: '4px 0', padding: 12, backgroundColor: '#f9fafb', borderRadius: 8 }, children: selectedReplacementOrder.replacementRequest?.reason })] }), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("strong", { children: "Items Requested for Replacement:" }), selectedReplacementOrder.replacementRequest?.items.map((item, idx) => {
                                    const line = selectedReplacementOrder.lines[item.lineIndex];
                                    const product = items.find(i => i.id === line.itemId);
                                    return (_jsxs("div", { style: { marginLeft: 8, marginTop: 4, fontSize: '0.9em' }, children: [product?.title || 'Unknown Item', " - Qty: ", item.qty, " (Original: ", line.qty, ")"] }, idx));
                                })] }), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsxs("label", { className: "label", style: { display: 'block', marginBottom: 8, fontWeight: 'bold' }, children: ["Note ", replacementAction === 'rejected' ? '(Required)' : '(Optional)', ":"] }), _jsx("textarea", { value: replacementNote, onChange: (e) => setReplacementNote(e.target.value), placeholder: replacementAction === 'approved' ? 'Add any notes about the replacement...' : 'Please provide a reason for rejection...', style: {
                                        width: '100%',
                                        minHeight: 100,
                                        padding: 12,
                                        border: '1px solid var(--border)',
                                        borderRadius: 8,
                                        fontFamily: 'inherit',
                                        fontSize: '0.9em',
                                        resize: 'vertical',
                                    }, required: replacementAction === 'rejected' })] }), replacementAction === 'approved' && (_jsxs("div", { style: {
                                marginBottom: 20,
                                padding: 12,
                                backgroundColor: '#d1fae5',
                                borderRadius: 8,
                                border: '1px solid #10b981'
                            }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 4 }, children: "\u2713 Approval Action:" }), _jsx("p", { className: "subtitle", style: { margin: 0, fontSize: '0.9em' }, children: "A replacement order will be automatically created and you can dispatch it." })] })), _jsxs("div", { style: { display: 'flex', gap: 8, justifyContent: 'flex-end' }, children: [_jsx(Button, { variant: "secondary", onClick: () => {
                                        setShowReplacementActionModal(false);
                                        setSelectedReplacementOrder(null);
                                        setReplacementNote('');
                                    }, children: "Cancel" }), _jsx(Button, { onClick: () => updateReplacementStatus(selectedReplacementOrder.id, replacementAction, replacementNote || undefined), disabled: replacementAction === 'rejected' && !replacementNote.trim(), style: replacementAction === 'rejected' ? { backgroundColor: '#fee', color: '#c00', borderColor: '#c00' } : {}, children: replacementAction === 'approved' ? 'Approve & Create Replacement Order' : 'Reject Request' })] })] }) })), showReplacementModal && replacementOrder && (_jsx("div", { style: {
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
                }, onClick: () => setShowReplacementModal(false), children: _jsxs(Card, { style: {
                        maxWidth: 600,
                        width: '90%',
                        maxHeight: '90vh',
                        overflow: 'auto',
                        position: 'relative',
                        zIndex: 1001,
                    }, onClick: (e) => e.stopPropagation(), children: [_jsxs("h2", { style: { marginTop: 0 }, children: ["Request Replacement - Order #", replacementOrder.id] }), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Select Items to Replace:" }), replacementOrder.lines?.map((line, idx) => {
                                    const item = items.find(i => i.id === line.itemId);
                                    const selectedQty = selectedReplacementItems.get(idx) || 0;
                                    return (_jsxs("div", { style: {
                                            marginBottom: 12,
                                            padding: 12,
                                            backgroundColor: selectedQty > 0 ? '#fef3c7' : '#f9fafb',
                                            borderRadius: 8,
                                            border: selectedQty > 0 ? '2px solid var(--primary)' : '1px solid var(--border)',
                                            cursor: 'pointer',
                                            userSelect: 'none'
                                        }, onClick: (e) => {
                                            e.preventDefault();
                                            e.stopPropagation();
                                            setSelectedReplacementItems(prev => {
                                                const newMap = new Map(prev);
                                                const currentQty = newMap.get(idx) || 0;
                                                if (currentQty > 0) {
                                                    newMap.delete(idx);
                                                }
                                                else {
                                                    newMap.set(idx, line.qty);
                                                }
                                                return newMap;
                                            });
                                        }, onMouseDown: (e) => {
                                            // Prevent text selection but allow clicks
                                            if (e.detail > 1) {
                                                e.preventDefault();
                                            }
                                        }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }, children: [_jsxs("div", { style: { flex: 1 }, children: [_jsx("strong", { children: item?.title || 'Unknown Item' }), _jsxs("p", { className: "subtitle", style: { margin: '4px 0', fontSize: '0.9em' }, children: ["Original Qty: ", line.qty, " \u00D7 \u20B9", line.unitPrice] })] }), selectedQty > 0 ? (_jsx("span", { style: { color: 'var(--primary)', fontWeight: 'bold', marginLeft: 12 }, children: "\u2713 Selected" })) : (_jsx("span", { style: { color: '#6b7280', fontSize: '0.9em', marginLeft: 12 }, children: "Click to select" }))] }), selectedQty > 0 && (_jsxs("div", { style: { marginTop: 8 }, onClick: (e) => e.stopPropagation(), children: [_jsx("label", { className: "label", style: { fontSize: '0.9em' }, children: "Replacement Quantity:" }), _jsx("input", { type: "text", value: selectedQty || '', onChange: (e) => {
                                                            const inputValue = e.target.value;
                                                            if (inputValue === '') {
                                                                const newMap = new Map(selectedReplacementItems);
                                                                newMap.set(idx, 0);
                                                                setSelectedReplacementItems(newMap);
                                                                return;
                                                            }
                                                            if (!/^\d+$/.test(inputValue)) {
                                                                return;
                                                            }
                                                            const numValue = parseInt(inputValue);
                                                            if (!isNaN(numValue)) {
                                                                const newMap = new Map(selectedReplacementItems);
                                                                newMap.set(idx, numValue);
                                                                setSelectedReplacementItems(newMap);
                                                            }
                                                        }, onBlur: (e) => {
                                                            const numValue = parseInt(e.target.value) || 1;
                                                            const qty = Math.max(1, Math.min(line.qty, numValue));
                                                            const newMap = new Map(selectedReplacementItems);
                                                            newMap.set(idx, qty);
                                                            setSelectedReplacementItems(newMap);
                                                        }, style: {
                                                            width: 100,
                                                            padding: '8px',
                                                            border: '1px solid var(--border)',
                                                            borderRadius: '4px',
                                                            fontFamily: 'inherit',
                                                            fontSize: 'inherit'
                                                        } }), _jsxs("p", { className: "subtitle", style: { marginTop: 4, fontSize: '0.85em' }, children: ["Maximum: ", line.qty, " units"] })] }))] }, idx));
                                })] }), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsxs("label", { className: "label", style: { display: 'block', marginBottom: 8, fontWeight: 'bold' }, children: ["Reason for Replacement ", _jsx("span", { style: { color: 'red' }, children: "*" }), ":"] }), _jsx("textarea", { value: replacementReason, onChange: (e) => setReplacementReason(e.target.value), placeholder: "Please describe why you need a replacement (e.g., damaged item, wrong item received, defective product)...", style: {
                                        width: '100%',
                                        minHeight: 120,
                                        padding: 12,
                                        border: '1px solid var(--border)',
                                        borderRadius: 8,
                                        fontFamily: 'inherit',
                                        fontSize: '0.9em',
                                        resize: 'vertical',
                                    }, maxLength: 500, required: true }), _jsxs("p", { className: "subtitle", style: { marginTop: 4, fontSize: '0.85em' }, children: [replacementReason.length, "/500 characters"] })] }), _jsxs("div", { style: {
                                marginBottom: 20,
                                padding: 12,
                                backgroundColor: '#fef3c7',
                                borderRadius: 8,
                                border: '1px solid #f59e0b'
                            }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 4 }, children: "\u26A0\uFE0F Important:" }), _jsxs("p", { className: "subtitle", style: { margin: 0, fontSize: '0.9em' }, children: ["\u2022 Replacement requests must be made within 7 days of delivery", _jsx("br", {}), "\u2022 The retailer will review your request and notify you of the decision", _jsx("br", {}), "\u2022 If approved, a replacement order will be created and dispatched"] })] }), _jsxs("div", { style: { display: 'flex', gap: 8, justifyContent: 'flex-end', flexWrap: 'wrap' }, children: [_jsx(Button, { variant: "secondary", onClick: () => setShowReplacementModal(false), children: "Cancel" }), _jsx(Button, { onClick: (e) => {
                                        e.preventDefault();
                                        e.stopPropagation();
                                        submitReplacementRequest();
                                    }, disabled: !replacementReason.trim() || selectedReplacementItems.size === 0, style: {
                                        position: 'relative',
                                        zIndex: 10,
                                        cursor: (!replacementReason.trim() || selectedReplacementItems.size === 0) ? 'not-allowed' : 'pointer'
                                    }, children: "Submit Replacement Request" })] }), (!replacementReason.trim() || selectedReplacementItems.size === 0) && (_jsx("p", { className: "subtitle", style: { marginTop: 8, fontSize: '0.85em', color: '#ef4444', textAlign: 'right' }, children: !replacementReason.trim() && selectedReplacementItems.size === 0
                                ? 'Please provide a reason and select at least one item'
                                : !replacementReason.trim()
                                    ? 'Please provide a reason for replacement'
                                    : 'Please select at least one item to replace' }))] }) })), showFeedbackModal && selectedOrder && selectedItem && (_jsx("div", { style: {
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
                }, onClick: () => setShowFeedbackModal(false), children: _jsxs(Card, { style: {
                        maxWidth: 500,
                        width: '90%',
                        maxHeight: '90vh',
                        overflow: 'auto',
                    }, onClick: (e) => e.stopPropagation(), children: [_jsx("h2", { style: { marginTop: 0 }, children: "Leave a Review" }), selectedItem && selectedItem.itemId ? (() => {
                            const item = items.find(i => i.id === selectedItem.itemId);
                            return (_jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("strong", { children: item?.title || 'Product' }), _jsxs("p", { className: "subtitle", style: { margin: '4px 0 0 0' }, children: ["Order #", selectedOrder.id, " \u2022 Delivered"] })] }));
                        })() : (_jsx("div", { style: { marginBottom: 20, padding: 12, backgroundColor: '#fee', borderRadius: 8 }, children: _jsx("p", { style: { margin: 0, color: '#ef4444' }, children: "Error: Product information not available" }) })), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Rating:" }), _jsx("div", { style: { display: 'flex', gap: 8, fontSize: '2em', cursor: 'pointer' }, children: [1, 2, 3, 4, 5].map((star) => (_jsx("span", { onClick: () => setRating(star), style: {
                                            color: star <= rating ? '#fbbf24' : '#d1d5db',
                                            cursor: 'pointer',
                                            transition: 'color 0.2s',
                                        }, children: "\u2605" }, star))) }), _jsxs("p", { className: "subtitle", style: { marginTop: 4, fontSize: '0.9em' }, children: [rating === 5 && 'Excellent', rating === 4 && 'Good', rating === 3 && 'Average', rating === 2 && 'Poor', rating === 1 && 'Very Poor'] })] }), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("label", { style: { display: 'block', marginBottom: 8, fontWeight: 'bold' }, children: "Review (Optional):" }), _jsx("textarea", { value: comment, onChange: (e) => setComment(e.target.value), placeholder: "Share your experience with this product...", style: {
                                        width: '100%',
                                        minHeight: 100,
                                        padding: 8,
                                        border: '1px solid #d1d5db',
                                        borderRadius: 4,
                                        fontFamily: 'inherit',
                                        fontSize: '0.9em',
                                        resize: 'vertical',
                                    }, maxLength: 1000 }), _jsxs("p", { className: "subtitle", style: { marginTop: 4, fontSize: '0.85em' }, children: [comment.length, "/1000 characters"] })] }), _jsxs("div", { style: { display: 'flex', gap: 8, justifyContent: 'flex-end' }, children: [_jsx(Button, { variant: "secondary", onClick: () => setShowFeedbackModal(false), children: "Cancel" }), _jsx(Button, { onClick: submitFeedback, disabled: !selectedItem || !selectedItem.itemId, children: selectedItem && selectedItem.itemId && existingFeedbacks.get(`${selectedOrder.id}-${selectedItem.itemId}`) ? 'Update Review' : 'Submit Review' })] })] }) }))] }));
}

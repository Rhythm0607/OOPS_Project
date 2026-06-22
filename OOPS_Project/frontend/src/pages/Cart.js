import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { api } from '../shared/api';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
export function Cart() {
    const [lines, setLines] = useState([]);
    const [wholesalerGroups, setWholesalerGroups] = useState([]);
    const [sellerGroups, setSellerGroups] = useState([]);
    const [message, setMessage] = useState();
    const [showCheckoutModal, setShowCheckoutModal] = useState(false);
    const [paymentMethod, setPaymentMethod] = useState('cod');
    const [deliveryType, setDeliveryType] = useState('home');
    const [deliveryAddress, setDeliveryAddress] = useState({
        street: '',
        city: '',
        state: '',
        zipCode: '',
        country: '',
    });
    const [pickupDate, setPickupDate] = useState('');
    const [retailerAddress, setRetailerAddress] = useState(null);
    const [processingPayment, setProcessingPayment] = useState(false);
    const [userRole, setUserRole] = useState('');
    const [savedAddresses, setSavedAddresses] = useState([]);
    const [selectedAddressId, setSelectedAddressId] = useState(null);
    const [useNewAddress, setUseNewAddress] = useState(false);
    async function load() {
        const r = await api.get('/cart');
        setLines(r.data.lines || []);
        // Use groupedBySeller if available, otherwise fall back to groupedByWholesaler
        const groups = r.data.groupedBySeller || r.data.groupedByWholesaler || [];
        setSellerGroups(groups);
        setWholesalerGroups(groups); // Keep for backward compatibility
    }
    useEffect(() => { load(); }, []);
    async function updateQty(idx, qty) {
        try {
            await api.patch(`/cart/lines/${idx}`, { qty });
            load();
        }
        catch (e) {
            setMessage(e?.response?.data?.error || e?.message || 'Failed to update quantity');
        }
    }
    async function removeLine(idx) {
        await api.delete(`/cart/lines/${idx}`);
        load();
    }
    async function openCheckout() {
        setShowCheckoutModal(true);
        setPaymentMethod('cod');
        setDeliveryType('home');
        setPickupDate('');
        setRetailerAddress(null);
        // Load seller address if cart has items from a seller (for pickup orders)
        if (sellerGroups.length > 0 && sellerGroups[0].items.length > 0) {
            const firstItem = sellerGroups[0].items[0];
            if (firstItem.ownerId) {
                try {
                    const sellerRes = await api.get(`/users/${firstItem.ownerId}`);
                    if (sellerRes.data?.shopAddress) {
                        setRetailerAddress(sellerRes.data.shopAddress);
                    }
                    else if (sellerRes.data?.address) {
                        setRetailerAddress(sellerRes.data.address);
                    }
                }
                catch (e) {
                    console.error('Failed to load seller address', e);
                }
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
    }
    async function checkout() {
        try {
            setProcessingPayment(true);
            setMessage(undefined);
            // Validate based on delivery type
            if (userRole === 'customer') {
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
                    // Try to load retailer address if not available
                    if (!retailerAddress && lines.length > 0 && lines[0].ownerId) {
                        try {
                            const retailerRes = await api.get(`/users/${lines[0].ownerId}`);
                            if (retailerRes.data?.address) {
                                setRetailerAddress(retailerRes.data.address);
                            }
                        }
                        catch (e) {
                            console.warn('Could not load retailer address, proceeding with pickup order', e);
                        }
                    }
                }
            }
            const checkoutData = {
                paymentMethod,
                deliveryType,
            };
            // Add delivery address based on delivery type
            if (deliveryType === 'home') {
                if (deliveryAddress.street || deliveryAddress.city || userRole === 'customer') {
                    checkoutData.delivery = {
                        address: deliveryAddress,
                    };
                }
            }
            else if (deliveryType === 'pickup') {
                // For pickup, use retailer's address (or default) and add pickup date
                const pickupAddress = retailerAddress || (lines.length > 0 && lines[0].ownerId ? {
                    street: 'Pickup Location',
                    city: 'Retailer Location',
                    state: 'N/A',
                    zipCode: 'N/A',
                    country: 'India'
                } : {
                    street: 'Store Location',
                    city: 'Pickup Location',
                    state: 'N/A',
                    zipCode: 'N/A',
                    country: 'India'
                });
                checkoutData.delivery = {
                    address: pickupAddress,
                    isPickup: true,
                };
                // Set time to 10 AM on the pickup date
                const pickupDateTime = new Date(pickupDate);
                pickupDateTime.setHours(10, 0, 0, 0);
                checkoutData.scheduledDate = pickupDateTime.toISOString();
                checkoutData.pickupDate = pickupDate; // Also include the date as a separate field
            }
            const r = await api.post('/cart/checkout', checkoutData);
            // Handle online payment - redirect to payment page
            if (paymentMethod === 'online' && r.data.payment?.transactionId) {
                setShowCheckoutModal(false);
                // Redirect to payment page
                window.location.href = `/payment/${r.data.payment.transactionId}`;
                return;
            }
            else {
                // For pickup orders with pickup date, offer calendar download and Google Calendar link
                if (deliveryType === 'pickup' && pickupDate && r.data.id) {
                    try {
                        const calendarRes = await api.get(`/orders/${r.data.id}/calendar`);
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
                                setMessage(`Order #${r.data.id} placed successfully! 📅 ` +
                                    `<a href="${calendarRes.data.googleCalendarUrl}" target="_blank" style="color: var(--primary); text-decoration: underline;">Add to Google Calendar</a> ` +
                                    `or download .ics file above.`);
                            }
                            else {
                                setMessage(`Order #${r.data.id} placed successfully! Calendar file downloaded.`);
                            }
                        }
                    }
                    catch (e) {
                        console.error('Failed to download calendar', e);
                        setMessage(`Order #${r.data.id} placed successfully!`);
                    }
                }
                else {
                    setMessage(`Order #${r.data.id} placed successfully!`);
                }
                setShowCheckoutModal(false);
                load();
            }
        }
        catch (e) {
            const errorMsg = e?.response?.data?.error || e?.message || 'Checkout failed';
            setMessage(errorMsg);
            if (e?.response?.data?.wholesalerCount > 1) {
                setMessage(`${errorMsg} Please checkout each wholesaler separately.`);
            }
        }
        finally {
            setProcessingPayment(false);
        }
    }
    const total = lines.reduce((s, l) => s + (l.price ?? 0) * l.qty, 0);
    // Allow checkout if: no items, OR (only retailers), OR (one wholesaler with any retailers)
    const wholesalerCount = sellerGroups.filter(g => g.isWholesale).length;
    const canCheckout = lines.length > 0 && wholesalerCount <= 1;
    const totalSavings = lines.reduce((s, l) => {
        if (l.discountPrice && l.originalPrice) {
            return s + ((l.originalPrice - l.discountPrice) * l.qty);
        }
        return s;
    }, 0);
    return (_jsxs("div", { style: { padding: 'var(--spacing-lg) 0' }, children: [_jsx("h1", { style: { fontSize: 'var(--font-size-3xl)', marginBottom: 'var(--spacing-lg)', fontWeight: 700 }, children: "Shopping Cart" }), message && (_jsx("div", { style: {
                    padding: 'var(--spacing-md)',
                    background: message.includes('failed') || message.includes('Failed') ? 'rgba(220, 53, 69, 0.1)' : 'rgba(40, 167, 69, 0.1)',
                    borderRadius: 'var(--radius)',
                    marginBottom: 'var(--spacing-md)',
                    color: message.includes('failed') || message.includes('Failed') ? 'var(--error)' : 'var(--success)',
                    fontWeight: 500
                }, children: message })), wholesalerCount > 1 && (_jsxs("div", { className: "card", style: { background: 'rgba(255, 193, 7, 0.1)', border: '1px solid var(--warning)', marginBottom: 'var(--spacing-lg)' }, children: [_jsx("strong", { style: { color: '#856404' }, children: "\u26A0\uFE0F Multiple Wholesalers Detected" }), _jsxs("p", { style: { margin: 'var(--spacing-sm) 0 0 0', color: '#856404' }, children: ["Your cart contains items from ", wholesalerCount, " different wholesalers. You can only checkout items from one wholesaler at a time. Please remove items from other wholesalers or checkout separately."] })] })), lines.length === 0 ? (_jsxs("div", { className: "empty-state", children: [_jsx("div", { className: "empty-state-icon", children: "\uD83D\uDED2" }), _jsx("h3", { children: "Your cart is empty" }), _jsx("p", { className: "subtitle", children: "Add some products to get started!" }), _jsx(Link, { to: "/customer", children: _jsx(Button, { className: "button-primary", children: "Continue Shopping" }) })] })) : (_jsxs("div", { style: { display: 'grid', gridTemplateColumns: '1fr 350px', gap: 'var(--spacing-lg)' }, children: [_jsx("div", { children: _jsxs("div", { className: "card", children: [_jsxs("h2", { style: { marginTop: 0, marginBottom: 'var(--spacing-lg)' }, children: ["Cart Items (", lines.length, ")"] }), sellerGroups.map((group, gIdx) => {
                                    const groupKey = group.sellerId || group.wholesalerId || `seller-${gIdx}`;
                                    return (_jsxs("div", { style: { marginBottom: gIdx < sellerGroups.length - 1 ? 'var(--spacing-xl)' : 0 }, children: [sellerGroups.length > 1 && (_jsxs("h3", { style: { marginBottom: 'var(--spacing-md)', color: 'var(--muted)', fontSize: 'var(--font-size-lg)' }, children: [group.isWholesale ? 'Wholesaler' : 'Retailer', " ", gIdx + 1, group.sellerName && ` - ${group.sellerName}`] })), sellerGroups.length === 1 && group.sellerName && (_jsxs("h3", { style: { marginBottom: 'var(--spacing-md)', color: 'var(--muted)', fontSize: 'var(--font-size-lg)' }, children: [group.isWholesale ? 'Wholesaler' : 'Retailer', ": ", group.sellerName] })), group.items.map((l) => (_jsxs("div", { style: {
                                                    display: 'flex',
                                                    gap: 'var(--spacing-md)',
                                                    padding: 'var(--spacing-md)',
                                                    borderBottom: '1px solid var(--border-light)',
                                                    marginBottom: 'var(--spacing-md)'
                                                }, children: [_jsxs("div", { style: { flex: 1 }, children: [_jsx("strong", { style: { fontSize: 'var(--font-size-lg)', display: 'block', marginBottom: 'var(--spacing-xs)' }, children: l.title ?? `Item ${l.itemId}` }), l.moq && _jsxs("div", { style: { fontSize: 'var(--font-size-sm)', color: 'var(--muted)', marginBottom: 'var(--spacing-xs)' }, children: ["MOQ: ", l.moq, " units"] }), _jsx("div", { style: { marginTop: 'var(--spacing-xs)', marginBottom: 'var(--spacing-xs)' }, children: l.discountPrice ? (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 'var(--spacing-sm)' }, children: [_jsxs("span", { style: { textDecoration: 'line-through', opacity: 0.6, color: 'var(--muted)' }, children: ["\u20B9", l.originalPrice ?? 0] }), _jsxs("span", { className: "price-current", children: ["\u20B9", l.discountPrice] }), _jsxs("span", { className: "price-discount", children: [Math.round(((l.originalPrice - l.discountPrice) / l.originalPrice) * 100), "% off"] })] })) : (_jsxs("div", { className: "price-current", children: ["\u20B9", l.price ?? 0, "/unit"] })) }), _jsxs("div", { style: { fontSize: 'var(--font-size-sm)', color: 'var(--muted)', marginTop: 'var(--spacing-xs)' }, children: ["Subtotal: ", _jsxs("strong", { style: { color: 'var(--text)' }, children: ["\u20B9", ((l.price ?? 0) * l.qty).toFixed(2)] })] })] }), _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: 'var(--spacing-sm)', alignItems: 'flex-end' }, children: [_jsx("input", { type: "text", value: l.qty || '', onChange: (e) => {
                                                                    const inputValue = e.target.value;
                                                                    if (inputValue === '') {
                                                                        return;
                                                                    }
                                                                    if (!/^\d+$/.test(inputValue)) {
                                                                        return;
                                                                    }
                                                                    const numValue = parseInt(inputValue);
                                                                    if (!isNaN(numValue)) {
                                                                        updateQty(l.index, numValue);
                                                                    }
                                                                }, onBlur: (e) => {
                                                                    const numValue = parseInt(e.target.value) || l.moq || 1;
                                                                    const val = Math.max(l.moq || 1, numValue);
                                                                    updateQty(l.index, val);
                                                                }, style: {
                                                                    width: 80,
                                                                    padding: '8px',
                                                                    border: '1px solid var(--border)',
                                                                    borderRadius: '4px',
                                                                    fontFamily: 'inherit',
                                                                    fontSize: 'inherit'
                                                                } }), _jsx(Button, { variant: "secondary", className: "button-sm", onClick: () => removeLine(l.index), children: "Remove" })] })] }, l.index)))] }, groupKey));
                                })] }) }), _jsxs("div", { className: "card", style: { position: 'sticky', top: '100px', height: 'fit-content' }, children: [_jsx("h2", { style: { marginTop: 0, marginBottom: 'var(--spacing-lg)' }, children: "Order Summary" }), _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: 'var(--spacing-sm)', marginBottom: 'var(--spacing-md)' }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between' }, children: [_jsxs("span", { children: ["Subtotal (", lines.length, " items)"] }), _jsxs("strong", { children: ["\u20B9", total.toFixed(2)] })] }), totalSavings > 0 && (_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', color: 'var(--success)' }, children: [_jsx("span", { children: "You Save" }), _jsxs("strong", { children: ["\u20B9", totalSavings.toFixed(2)] })] })), _jsx("div", { style: { borderTop: '1px solid var(--border-light)', paddingTop: 'var(--spacing-sm)', marginTop: 'var(--spacing-sm)' }, children: _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', fontSize: 'var(--font-size-lg)', fontWeight: 700 }, children: [_jsx("span", { children: "Total" }), _jsxs("span", { className: "price-large", children: ["\u20B9", total.toFixed(2)] })] }) })] }), _jsx(Button, { onClick: openCheckout, disabled: !canCheckout, className: "button-primary button-full", children: canCheckout ? 'Proceed to Checkout' : `Cannot checkout (${wholesalerCount} wholesaler${wholesalerCount !== 1 ? 's' : ''})` })] })] })), showCheckoutModal && (_jsx("div", { className: "modal-overlay", onClick: () => !processingPayment && setShowCheckoutModal(false), children: _jsxs("div", { className: "modal", onClick: (e) => e.stopPropagation(), children: [_jsxs("div", { className: "modal-header", children: [_jsx("h2", { style: { margin: 0 }, children: "Checkout" }), _jsx(Button, { variant: "secondary", className: "button-sm", onClick: () => setShowCheckoutModal(false), disabled: processingPayment, children: "\u2715" })] }), _jsxs("div", { className: "modal-body", children: [_jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Delivery Option:" }), _jsxs("div", { style: { display: 'flex', gap: 12 }, children: [_jsxs("label", { style: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }, children: [_jsx("input", { type: "radio", name: "deliveryType", value: "home", checked: deliveryType === 'home', onChange: (e) => setDeliveryType(e.target.value), disabled: processingPayment }), _jsx("span", { children: "\uD83C\uDFE0 Home Delivery" })] }), _jsxs("label", { style: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }, children: [_jsx("input", { type: "radio", name: "deliveryType", value: "pickup", checked: deliveryType === 'pickup', onChange: (e) => setDeliveryType(e.target.value), disabled: processingPayment }), _jsx("span", { children: "\uD83C\uDFEA Pickup" })] })] })] }), _jsxs("div", { style: { marginBottom: 20 }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Payment Method:" }), _jsxs("div", { style: { display: 'flex', gap: 12 }, children: [_jsxs("label", { style: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }, children: [_jsx("input", { type: "radio", name: "paymentMethod", value: "cod", checked: paymentMethod === 'cod', onChange: (e) => setPaymentMethod(e.target.value), disabled: processingPayment }), _jsx("span", { children: "Cash on Delivery (COD)" })] }), _jsxs("label", { style: { display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }, children: [_jsx("input", { type: "radio", name: "paymentMethod", value: "online", checked: paymentMethod === 'online', onChange: (e) => setPaymentMethod(e.target.value), disabled: processingPayment }), _jsx("span", { children: "Online Payment" })] })] })] }), deliveryType === 'pickup' && (_jsxs("div", { style: { marginBottom: 20 }, children: [_jsxs("strong", { style: { display: 'block', marginBottom: 8 }, children: ["Pickup Date ", _jsx("span", { style: { color: 'red' }, children: "*" }), ":"] }), _jsx("input", { type: "date", value: pickupDate, onChange: (e) => setPickupDate(e.target.value), min: new Date().toISOString().split('T')[0], disabled: processingPayment, required: true, style: {
                                                width: '100%',
                                                padding: '10px',
                                                border: '1px solid var(--border)',
                                                borderRadius: '4px',
                                                fontSize: 'inherit',
                                                fontFamily: 'inherit',
                                            } }), _jsx("p", { className: "subtitle", style: { marginTop: 4, fontSize: '0.85em' }, children: "\uD83D\uDCC5 A calendar reminder will be added to your Google Calendar" })] })), deliveryType === 'pickup' && retailerAddress && (_jsxs("div", { style: { marginBottom: 20, padding: 12, backgroundColor: '#f0f9ff', borderRadius: 8, border: '1px solid #3b82f6' }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "\uD83D\uDCCD Pickup Location:" }), _jsxs("p", { style: { margin: 0, lineHeight: 1.6 }, children: [retailerAddress.street && `${retailerAddress.street}, `, retailerAddress.city && `${retailerAddress.city}, `, retailerAddress.state && `${retailerAddress.state} `, retailerAddress.zipCode && `${retailerAddress.zipCode}`, retailerAddress.country && `, ${retailerAddress.country}`] })] })), deliveryType === 'home' && (_jsxs("div", { style: { marginBottom: 20 }, children: [_jsxs("strong", { style: { display: 'block', marginBottom: 8 }, children: ["Delivery Address ", userRole === 'customer' && _jsx("span", { style: { color: 'red' }, children: "*" }), userRole === 'customer' ? ' (Required)' : ' (Optional)', ":"] }), userRole === 'customer' && (_jsx("p", { style: { fontSize: '0.9em', color: '#666', marginBottom: 8 }, children: "Address will be saved for future orders" })), userRole === 'customer' && savedAddresses.length > 0 && (_jsxs("div", { style: { marginBottom: 12 }, children: [_jsx("label", { style: { display: 'block', marginBottom: 8, fontWeight: 500 }, children: "Select Saved Address:" }), _jsxs("select", { value: useNewAddress ? 'new' : (selectedAddressId || ''), onChange: (e) => {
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
                                                    }, disabled: processingPayment, style: { width: '100%', padding: '8px', borderRadius: 4, border: '1px solid #ddd' }, children: [savedAddresses.map(addr => (_jsxs("option", { value: addr.id, children: [addr.label ? `${addr.label} - ` : '', addr.street, ", ", addr.city, ", ", addr.state, " ", addr.zipCode] }, addr.id))), _jsx("option", { value: "new", children: "+ Add New Address" })] })] })), _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: 8 }, children: [_jsx(Input, { label: userRole === 'customer' ? 'Street Address *' : 'Street Address', placeholder: "Street Address", value: deliveryAddress.street, onChange: (e) => setDeliveryAddress({ ...deliveryAddress, street: e.target.value }), disabled: processingPayment, required: userRole === 'customer' }), _jsxs("div", { style: { display: 'flex', gap: 8 }, children: [_jsx(Input, { label: userRole === 'customer' ? 'City *' : 'City', placeholder: "City", value: deliveryAddress.city, onChange: (e) => setDeliveryAddress({ ...deliveryAddress, city: e.target.value }), disabled: processingPayment, style: { flex: 1 }, required: userRole === 'customer' }), _jsx(Input, { label: userRole === 'customer' ? 'State *' : 'State', placeholder: "State", value: deliveryAddress.state, onChange: (e) => setDeliveryAddress({ ...deliveryAddress, state: e.target.value }), disabled: processingPayment, style: { flex: 1 }, required: userRole === 'customer' })] }), _jsxs("div", { style: { display: 'flex', gap: 8 }, children: [_jsx(Input, { label: userRole === 'customer' ? 'ZIP Code *' : 'ZIP Code', placeholder: "ZIP Code", value: deliveryAddress.zipCode, onChange: (e) => setDeliveryAddress({ ...deliveryAddress, zipCode: e.target.value }), disabled: processingPayment, style: { flex: 1 }, required: userRole === 'customer' }), _jsx(Input, { label: "Country", placeholder: "Country", value: deliveryAddress.country, onChange: (e) => setDeliveryAddress({ ...deliveryAddress, country: e.target.value }), disabled: processingPayment, style: { flex: 1 } })] })] })] })), paymentMethod === 'online' && (_jsxs("div", { style: {
                                        marginBottom: 20,
                                        padding: 12,
                                        backgroundColor: '#f0f9ff',
                                        borderRadius: 8,
                                        border: '1px solid #3b82f6'
                                    }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 4 }, children: "\uD83D\uDCB3 Online Payment" }), _jsx("p", { className: "subtitle", style: { margin: 0, fontSize: '0.9em' }, children: "You will be redirected to the payment gateway after placing the order. Payment verification will be required in your orders page." })] })), _jsxs("div", { style: {
                                        marginBottom: 20,
                                        padding: 12,
                                        backgroundColor: '#f9fafb',
                                        borderRadius: 8
                                    }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Order Summary:" }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginTop: 4 }, children: [_jsx("span", { children: "Total:" }), _jsxs("strong", { children: ["\u20B9", total.toFixed(2)] })] }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginTop: 4 }, children: [_jsx("span", { children: "Payment Method:" }), _jsx("strong", { children: paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online Payment' })] })] })] }), _jsxs("div", { className: "modal-footer", children: [_jsx(Button, { variant: "secondary", onClick: () => setShowCheckoutModal(false), disabled: processingPayment, children: "Cancel" }), _jsx(Button, { className: "button-primary", onClick: checkout, disabled: processingPayment ||
                                        (userRole === 'customer' && deliveryType === 'home' && (!deliveryAddress.street || !deliveryAddress.city || !deliveryAddress.state || !deliveryAddress.zipCode)) ||
                                        (userRole === 'customer' && deliveryType === 'pickup' && !pickupDate), children: processingPayment ? 'Processing...' : paymentMethod === 'online' ? 'Pay Now' : 'Place Order' })] })] }) }))] }));
}

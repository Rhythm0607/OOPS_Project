import { jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { api } from '../shared/api';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { useNavigate } from 'react-router-dom';
export function Account() {
    const [user, setUser] = useState(null);
    const [loading, setLoading] = useState(true);
    const [editing, setEditing] = useState(false);
    const [name, setName] = useState('');
    const [phone, setPhone] = useState('');
    const [email, setEmail] = useState('');
    const [message, setMessage] = useState();
    // Location management
    const [editingLocation, setEditingLocation] = useState(false);
    const [lat, setLat] = useState('');
    const [lng, setLng] = useState('');
    const [locationMessage, setLocationMessage] = useState();
    // Address management (for customers)
    const [savedAddresses, setSavedAddresses] = useState([]);
    const [editingAddress, setEditingAddress] = useState(null);
    const [editingAddressData, setEditingAddressData] = useState(null);
    const [addressMessage, setAddressMessage] = useState();
    // Shop address management (for retailers/wholesalers)
    const [shopAddress, setShopAddress] = useState(null);
    const [editingShopAddress, setEditingShopAddress] = useState(false);
    const [editingShopAddressData, setEditingShopAddressData] = useState(null);
    const [shopAddressMessage, setShopAddressMessage] = useState();
    const navigate = useNavigate();
    useEffect(() => {
        loadProfile();
    }, []);
    async function loadProfile() {
        try {
            const token = localStorage.getItem('token');
            if (token === 'MASTER') {
                const role = localStorage.getItem('masterRole') || 'wholesaler';
                const synthetic = { id: 'master', name: 'Master', role };
                setUser(synthetic);
                setName(synthetic.name);
                setPhone('');
                setEmail('');
                setEditing(false);
                return;
            }
            const r = await api.get('/users/me');
            setUser(r.data);
            setName(r.data.name);
            setPhone(r.data.phone || '');
            setEmail(r.data.email || '');
            setSavedAddresses(r.data.savedAddresses || []);
            setShopAddress(r.data.shopAddress || null);
            if (r.data.location?.coordinates) {
                setLat(r.data.location.coordinates.lat);
                setLng(r.data.location.coordinates.lng);
            }
        }
        catch (e) {
            if (e?.response?.status === 401) {
                setMessage('Not logged in. Redirecting...');
                setTimeout(() => navigate('/login'), 1500);
            }
            else {
                setMessage(e?.response?.data?.error || 'Failed to load profile');
            }
        }
        finally {
            setLoading(false);
        }
    }
    async function saveProfile() {
        try {
            const token = localStorage.getItem('token');
            if (token === 'MASTER') {
                setMessage('Profile is read-only for master login');
                return;
            }
            const r = await api.patch('/users/me', { name, phone: phone || undefined, email: email || undefined, savedAddresses });
            setUser(r.data);
            setSavedAddresses(r.data.savedAddresses || []);
            setEditing(false);
            setMessage('Profile updated!');
        }
        catch (e) {
            setMessage(e?.response?.data?.error || 'Failed to update');
        }
    }
    async function saveLocation() {
        try {
            if (lat === '' || lng === '') {
                setLocationMessage('Please enter both latitude and longitude');
                return;
            }
            const latNum = Number(lat);
            const lngNum = Number(lng);
            if (isNaN(latNum) || isNaN(lngNum)) {
                setLocationMessage('Invalid coordinates');
                return;
            }
            if (latNum < -90 || latNum > 90 || lngNum < -180 || lngNum > 180) {
                setLocationMessage('Latitude must be between -90 and 90, Longitude between -180 and 180');
                return;
            }
            await api.patch('/users/me/location', { lat: latNum, lng: lngNum });
            setLocationMessage('Location updated successfully!');
            setEditingLocation(false);
            loadProfile(); // Reload to get updated location
        }
        catch (e) {
            setLocationMessage(e?.response?.data?.error || 'Failed to update location');
        }
    }
    async function saveLocationAndAddress() {
        try {
            const token = localStorage.getItem('token');
            if (token === 'MASTER') {
                setLocationMessage('Shop location and address are read-only for master login');
                return;
            }
            // Validate shop address - it's required
            if (!editingShopAddressData) {
                setLocationMessage('Please fill in the shop address fields');
                return;
            }
            if (!editingShopAddressData.street || !editingShopAddressData.city || !editingShopAddressData.state || !editingShopAddressData.zipCode) {
                setLocationMessage('Please fill in all required address fields (street, city, state, zip code)');
                return;
            }
            // Prepare shop address data (remove id field as it's not needed for shopAddress)
            const shopAddressData = {
                street: editingShopAddressData.street,
                city: editingShopAddressData.city,
                state: editingShopAddressData.state,
                zipCode: editingShopAddressData.zipCode,
                country: editingShopAddressData.country || 'India',
            };
            // Save shop address first
            await api.patch('/users/me', { shopAddress: shopAddressData });
            // Save location coordinates if provided (coordinates are optional)
            if (lat !== '' && lng !== '') {
                const latNum = Number(lat);
                const lngNum = Number(lng);
                if (isNaN(latNum) || isNaN(lngNum)) {
                    setLocationMessage('Invalid coordinates');
                    return;
                }
                if (latNum < -90 || latNum > 90 || lngNum < -180 || lngNum > 180) {
                    setLocationMessage('Latitude must be between -90 and 90, Longitude between -180 and 180');
                    return;
                }
                // Save location coordinates
                await api.patch('/users/me/location', { lat: latNum, lng: lngNum });
            }
            setLocationMessage('Shop location and address updated successfully!');
            setEditingLocation(false);
            loadProfile(); // Reload to get updated data
        }
        catch (e) {
            console.error('Error saving shop address:', e);
            const errorMsg = e?.response?.data?.error || e?.message || 'Failed to update shop location and address';
            setLocationMessage(errorMsg);
        }
    }
    function getCurrentLocation() {
        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition((position) => {
                setLat(position.coords.latitude);
                setLng(position.coords.longitude);
                setLocationMessage('Location detected! Click Save to update.');
            }, (error) => {
                setLocationMessage('Unable to get your location. Please enter coordinates manually.');
            });
        }
        else {
            setLocationMessage('Geolocation is not supported by your browser.');
        }
    }
    async function saveAddresses() {
        try {
            const token = localStorage.getItem('token');
            if (token === 'MASTER') {
                setAddressMessage('Addresses are read-only for master login');
                return;
            }
            const r = await api.patch('/users/me', { savedAddresses });
            setUser(r.data);
            setSavedAddresses(r.data.savedAddresses || []);
            setEditingAddress(null);
            setEditingAddressData(null);
            setAddressMessage('Addresses updated!');
        }
        catch (e) {
            setAddressMessage(e?.response?.data?.error || 'Failed to update addresses');
        }
    }
    function startEditAddress(address) {
        setEditingAddress(address.id);
        setEditingAddressData({ ...address });
        setAddressMessage(undefined);
    }
    function cancelEditAddress() {
        setEditingAddress(null);
        setEditingAddressData(null);
        setAddressMessage(undefined);
    }
    function updateEditingAddress(field, value) {
        if (editingAddressData) {
            setEditingAddressData({ ...editingAddressData, [field]: value });
        }
    }
    function saveEditingAddress() {
        if (!editingAddressData || !editingAddress)
            return;
        // Validate required fields
        if (!editingAddressData.street || !editingAddressData.city || !editingAddressData.state || !editingAddressData.zipCode) {
            setAddressMessage('Please fill in all required fields (street, city, state, zip code)');
            return;
        }
        // Update the address in the array
        const updated = savedAddresses.map(addr => addr.id === editingAddress ? editingAddressData : addr);
        setSavedAddresses(updated);
        saveAddresses();
    }
    function deleteAddress(addressId) {
        if (!confirm('Are you sure you want to delete this address?'))
            return;
        const updated = savedAddresses.filter(addr => addr.id !== addressId);
        setSavedAddresses(updated);
        saveAddresses();
    }
    // Shop address management functions
    async function saveShopAddress() {
        try {
            const token = localStorage.getItem('token');
            if (token === 'MASTER') {
                setShopAddressMessage('Shop address is read-only for master login');
                return;
            }
            if (!editingShopAddressData)
                return;
            // Validate required fields
            if (!editingShopAddressData.street || !editingShopAddressData.city || !editingShopAddressData.state || !editingShopAddressData.zipCode) {
                setShopAddressMessage('Please fill in all required fields (street, city, state, zip code)');
                return;
            }
            const r = await api.patch('/users/me', { shopAddress: editingShopAddressData });
            setUser(r.data);
            setShopAddress(r.data.shopAddress || null);
            setEditingShopAddress(false);
            setEditingShopAddressData(null);
            setShopAddressMessage('Shop address updated!');
        }
        catch (e) {
            setShopAddressMessage(e?.response?.data?.error || 'Failed to update shop address');
        }
    }
    function startEditShopAddress() {
        if (shopAddress) {
            setEditingShopAddressData({ ...shopAddress });
        }
        else {
            setEditingShopAddressData({ id: '', street: '', city: '', state: '', zipCode: '', country: 'India' });
        }
        setEditingShopAddress(true);
        setShopAddressMessage(undefined);
    }
    function cancelEditShopAddress() {
        setEditingShopAddress(false);
        setEditingShopAddressData(null);
        setShopAddressMessage(undefined);
    }
    function updateEditingShopAddress(field, value) {
        if (editingShopAddressData) {
            setEditingShopAddressData({ ...editingShopAddressData, [field]: value });
        }
    }
    function logout() {
        localStorage.removeItem('token');
        localStorage.removeItem('masterRole');
        navigate('/login');
    }
    if (loading)
        return _jsx("div", { children: "Loading..." });
    if (!user)
        return _jsx("div", { children: message || 'Not logged in' });
    const isMaster = localStorage.getItem('token') === 'MASTER';
    return (_jsxs("div", { className: "grid", style: { gap: 16 }, children: [_jsx("h1", { style: { margin: 0 }, children: "My Account" }), _jsx(Card, { children: _jsxs("div", { className: "grid", style: { gap: 12 }, children: [_jsxs("div", { className: "row", children: [_jsx("strong", { children: "Role:" }), " ", _jsxs("span", { children: [user.role, isMaster ? ' (master)' : ''] })] }), editing ? (_jsxs(_Fragment, { children: [_jsx(Input, { label: "Name", value: name, onChange: (e) => setName(e.target.value) }), _jsx(Input, { label: "Phone", value: phone, onChange: (e) => setPhone(e.target.value) }), _jsx(Input, { label: "Email", value: email, onChange: (e) => setEmail(e.target.value) }), _jsxs("div", { className: "row", children: [_jsx(Button, { onClick: saveProfile, disabled: isMaster, children: "Save" }), _jsx(Button, { variant: "secondary", onClick: () => { setEditing(false); loadProfile(); }, children: "Cancel" })] })] })) : (_jsxs(_Fragment, { children: [_jsxs("div", { className: "row", children: [_jsx("strong", { children: "Name:" }), " ", _jsx("span", { children: user.name })] }), user.phone && (_jsxs("div", { className: "row", children: [_jsx("strong", { children: "Phone:" }), " ", _jsx("span", { children: user.phone })] })), user.email && (_jsxs("div", { className: "row", children: [_jsx("strong", { children: "Email:" }), " ", _jsx("span", { children: user.email })] })), _jsxs("div", { className: "row", children: [!isMaster && _jsx(Button, { onClick: () => setEditing(true), children: "Edit Profile" }), _jsx(Button, { variant: "secondary", onClick: logout, children: "Logout" })] })] })), message && _jsx("span", { className: "subtitle", children: message })] }) }), (user.role === 'retailer' || user.role === 'wholesaler') && (_jsxs(Card, { children: [_jsx("h3", { style: { marginTop: 0 }, children: "Shop Location & Address" }), _jsx("p", { className: "subtitle", style: { marginTop: 0, marginBottom: 12 }, children: "Add your shop address and location coordinates. The address will be used as the pickup location for offline pickup orders, and coordinates help customers find you in nearby searches." }), editingLocation ? (_jsxs("div", { className: "grid", style: { gap: 12 }, children: [_jsxs("div", { style: { padding: 12, backgroundColor: '#f9fafb', borderRadius: 8, border: '1px solid #ddd' }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Shop Address (for Pickup Orders):" }), _jsx(Input, { label: "Street Address *", value: editingShopAddressData?.street || '', onChange: (e) => {
                                            if (editingShopAddressData) {
                                                updateEditingShopAddress('street', e.target.value);
                                            }
                                            else {
                                                setEditingShopAddressData({ id: '', street: e.target.value, city: '', state: '', zipCode: '', country: 'India' });
                                            }
                                        }, required: true }), _jsxs("div", { style: { display: 'flex', gap: 8, marginTop: 8 }, children: [_jsx(Input, { label: "City *", value: editingShopAddressData?.city || '', onChange: (e) => {
                                                    if (editingShopAddressData) {
                                                        updateEditingShopAddress('city', e.target.value);
                                                    }
                                                    else {
                                                        setEditingShopAddressData({ id: '', street: '', city: e.target.value, state: '', zipCode: '', country: 'India' });
                                                    }
                                                }, style: { flex: 1 }, required: true }), _jsx(Input, { label: "State *", value: editingShopAddressData?.state || '', onChange: (e) => {
                                                    if (editingShopAddressData) {
                                                        updateEditingShopAddress('state', e.target.value);
                                                    }
                                                    else {
                                                        setEditingShopAddressData({ id: '', street: '', city: '', state: e.target.value, zipCode: '', country: 'India' });
                                                    }
                                                }, style: { flex: 1 }, required: true })] }), _jsxs("div", { style: { display: 'flex', gap: 8, marginTop: 8 }, children: [_jsx(Input, { label: "ZIP Code *", value: editingShopAddressData?.zipCode || '', onChange: (e) => {
                                                    if (editingShopAddressData) {
                                                        updateEditingShopAddress('zipCode', e.target.value);
                                                    }
                                                    else {
                                                        setEditingShopAddressData({ id: '', street: '', city: '', state: '', zipCode: e.target.value, country: 'India' });
                                                    }
                                                }, style: { flex: 1 }, required: true }), _jsx(Input, { label: "Country", value: editingShopAddressData?.country || 'India', onChange: (e) => {
                                                    if (editingShopAddressData) {
                                                        updateEditingShopAddress('country', e.target.value);
                                                    }
                                                    else {
                                                        setEditingShopAddressData({ id: '', street: '', city: '', state: '', zipCode: '', country: e.target.value });
                                                    }
                                                }, style: { flex: 1 } })] })] }), _jsxs("div", { style: { padding: 12, backgroundColor: '#f0f9ff', borderRadius: 8, border: '1px solid #bae6fd' }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Location Coordinates (for Nearby Search):" }), _jsxs("div", { className: "row", style: { gap: 8 }, children: [_jsx(Input, { label: "Latitude", type: "number", step: "any", placeholder: "e.g., 19.0760", value: lat, onChange: (e) => setLat(e.target.value === '' ? '' : Number(e.target.value)) }), _jsx(Input, { label: "Longitude", type: "number", step: "any", placeholder: "e.g., 72.8777", value: lng, onChange: (e) => setLng(e.target.value === '' ? '' : Number(e.target.value)) })] }), _jsx(Button, { variant: "secondary", onClick: getCurrentLocation, style: { marginTop: 8 }, children: "Use My Location" }), _jsx("p", { className: "subtitle", style: { fontSize: '0.85em', marginTop: 8, marginBottom: 0 }, children: "\uD83D\uDCA1 Tip: You can find coordinates on Google Maps by right-clicking a location and copying the coordinates." })] }), _jsxs("div", { className: "row", style: { gap: 8 }, children: [_jsx(Button, { onClick: saveLocationAndAddress, children: "Save Shop Location & Address" }), _jsx(Button, { variant: "secondary", onClick: () => {
                                            setEditingLocation(false);
                                            setLocationMessage(undefined);
                                            if (user.location?.coordinates) {
                                                setLat(user.location.coordinates.lat);
                                                setLng(user.location.coordinates.lng);
                                            }
                                            else {
                                                setLat('');
                                                setLng('');
                                            }
                                            if (shopAddress) {
                                                setEditingShopAddressData({ ...shopAddress });
                                            }
                                            else {
                                                setEditingShopAddressData(null);
                                            }
                                        }, children: "Cancel" })] }), locationMessage && (_jsx("p", { className: "subtitle", style: { color: locationMessage.includes('successfully') ? 'green' : 'inherit' }, children: locationMessage }))] })) : (_jsxs("div", { className: "grid", style: { gap: 12 }, children: [shopAddress ? (_jsxs("div", { style: { padding: 12, border: '1px solid #ddd', borderRadius: 8, backgroundColor: '#f9fafb' }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Shop Address:" }), _jsxs("div", { style: { fontSize: '0.9em', lineHeight: 1.6 }, children: [shopAddress.street, _jsx("br", {}), shopAddress.city, ", ", shopAddress.state, " ", shopAddress.zipCode, _jsx("br", {}), shopAddress.country || 'India'] })] })) : (_jsxs("div", { style: { padding: 12, border: '1px dashed #ddd', borderRadius: 8, backgroundColor: '#fef3c7' }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 4 }, children: "Shop Address:" }), _jsx("p", { className: "subtitle", style: { margin: 0, fontSize: '0.9em' }, children: "No shop address set. Click \"Add/Update Shop Location & Address\" below to add your shop address for pickup orders." })] })), user.location?.coordinates ? (_jsxs("div", { style: { padding: 12, border: '1px solid #ddd', borderRadius: 8, backgroundColor: '#f0f9ff' }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 8 }, children: "Location Coordinates (for nearby search):" }), _jsxs("div", { className: "row", children: [_jsx("strong", { children: "Latitude:" }), " ", _jsx("span", { children: user.location.coordinates.lat })] }), _jsxs("div", { className: "row", children: [_jsx("strong", { children: "Longitude:" }), " ", _jsx("span", { children: user.location.coordinates.lng })] })] })) : (_jsxs("div", { style: { padding: 12, border: '1px dashed #ddd', borderRadius: 8, backgroundColor: '#f0f9ff' }, children: [_jsx("strong", { style: { display: 'block', marginBottom: 4 }, children: "Location Coordinates:" }), _jsx("p", { className: "subtitle", style: { margin: 0, fontSize: '0.9em' }, children: "No coordinates set. Coordinates are optional and help customers find you in nearby searches." })] })), _jsx("div", { className: "row", style: { gap: 8 }, children: _jsx(Button, { onClick: () => {
                                        setEditingLocation(true);
                                        if (user.location?.coordinates) {
                                            setLat(user.location.coordinates.lat);
                                            setLng(user.location.coordinates.lng);
                                        }
                                        else {
                                            setLat('');
                                            setLng('');
                                        }
                                        if (shopAddress) {
                                            setEditingShopAddressData({ ...shopAddress });
                                        }
                                        else {
                                            setEditingShopAddressData({ id: '', street: '', city: '', state: '', zipCode: '', country: 'India' });
                                        }
                                    }, children: shopAddress || user.location?.coordinates ? 'Update Shop Location & Address' : 'Add Shop Location & Address' }) })] }))] })), (user.role === 'customer' || user.role === 'retailer') && (_jsxs(Card, { children: [_jsx("h3", { style: { marginTop: 0 }, children: "Saved Addresses" }), _jsx("p", { className: "subtitle", style: { marginTop: 0, marginBottom: 12 }, children: "Manage your saved delivery addresses for faster checkout." }), savedAddresses.length === 0 ? (_jsx("p", { className: "subtitle", style: { margin: 0 }, children: "No saved addresses yet. Addresses will be saved automatically when you place an order." })) : (_jsx("div", { className: "grid", style: { gap: 12 }, children: savedAddresses.map((address) => (_jsx("div", { style: {
                                padding: 12,
                                border: '1px solid #ddd',
                                borderRadius: 8,
                                background: editingAddress === address.id ? '#f9fafb' : 'white'
                            }, children: editingAddress === address.id && editingAddressData ? (_jsxs("div", { className: "grid", style: { gap: 8 }, children: [_jsx(Input, { label: "Label (optional)", placeholder: "e.g., Home, Work", value: editingAddressData.label || '', onChange: (e) => updateEditingAddress('label', e.target.value) }), _jsx(Input, { label: "Street Address *", value: editingAddressData.street, onChange: (e) => updateEditingAddress('street', e.target.value), required: true }), _jsxs("div", { style: { display: 'flex', gap: 8 }, children: [_jsx(Input, { label: "City *", value: editingAddressData.city, onChange: (e) => updateEditingAddress('city', e.target.value), style: { flex: 1 }, required: true }), _jsx(Input, { label: "State *", value: editingAddressData.state, onChange: (e) => updateEditingAddress('state', e.target.value), style: { flex: 1 }, required: true })] }), _jsxs("div", { style: { display: 'flex', gap: 8 }, children: [_jsx(Input, { label: "ZIP Code *", value: editingAddressData.zipCode, onChange: (e) => updateEditingAddress('zipCode', e.target.value), style: { flex: 1 }, required: true }), _jsx(Input, { label: "Country", value: editingAddressData.country || '', onChange: (e) => updateEditingAddress('country', e.target.value), style: { flex: 1 } })] }), _jsxs("div", { className: "row", style: { gap: 8 }, children: [_jsx(Button, { onClick: saveEditingAddress, children: "Save" }), _jsx(Button, { variant: "secondary", onClick: cancelEditAddress, children: "Cancel" })] })] })) : (_jsxs(_Fragment, { children: [_jsxs("div", { style: { marginBottom: 8 }, children: [address.label && (_jsx("strong", { style: { display: 'block', marginBottom: 4 }, children: address.label })), _jsxs("div", { style: { fontSize: '0.9em', lineHeight: 1.6 }, children: [address.street, _jsx("br", {}), address.city, ", ", address.state, " ", address.zipCode, _jsx("br", {}), address.country || 'India'] })] }), _jsxs("div", { className: "row", style: { gap: 8 }, children: [_jsx(Button, { variant: "secondary", onClick: () => startEditAddress(address), style: { fontSize: '0.9em', padding: '6px 12px' }, children: "Edit" }), _jsx(Button, { variant: "secondary", onClick: () => deleteAddress(address.id), style: { fontSize: '0.9em', padding: '6px 12px' }, children: "Delete" })] })] })) }, address.id))) })), addressMessage && (_jsx("p", { className: "subtitle", style: {
                            marginTop: 12,
                            color: addressMessage.includes('successfully') || addressMessage.includes('updated') ? 'green' : 'inherit'
                        }, children: addressMessage }))] }))] }));
}

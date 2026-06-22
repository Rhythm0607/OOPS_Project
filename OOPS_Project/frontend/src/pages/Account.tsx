import { useEffect, useState } from 'react';
import { api } from '../shared/api';
import { Card } from '../components/Card';
import { Input } from '../components/Input';
import { Button } from '../components/Button';
import { useNavigate } from 'react-router-dom';

interface SavedAddress {
	id: string;
	street: string;
	city: string;
	state: string;
	zipCode: string;
	country?: string;
	label?: string;
}

export function Account() {
	const [user, setUser] = useState<{ id: string; name: string; phone?: string; email?: string; role: string; location?: { coordinates: { lat: number; lng: number } }; savedAddresses?: SavedAddress[]; shopAddress?: SavedAddress } | null>(null);
	const [loading, setLoading] = useState(true);
	const [editing, setEditing] = useState(false);
	const [name, setName] = useState('');
	const [phone, setPhone] = useState('');
	const [email, setEmail] = useState('');
	const [message, setMessage] = useState<string | undefined>();
	
	// Location management
	const [editingLocation, setEditingLocation] = useState(false);
	const [lat, setLat] = useState<number | ''>('');
	const [lng, setLng] = useState<number | ''>('');
	const [locationMessage, setLocationMessage] = useState<string | undefined>();
	
	// Address management (for customers)
	const [savedAddresses, setSavedAddresses] = useState<SavedAddress[]>([]);
	const [editingAddress, setEditingAddress] = useState<string | null>(null);
	const [editingAddressData, setEditingAddressData] = useState<SavedAddress | null>(null);
	const [addressMessage, setAddressMessage] = useState<string | undefined>();
	
	// Shop address management (for retailers/wholesalers)
	const [shopAddress, setShopAddress] = useState<SavedAddress | null>(null);
	const [editingShopAddress, setEditingShopAddress] = useState(false);
	const [editingShopAddressData, setEditingShopAddressData] = useState<SavedAddress | null>(null);
	const [shopAddressMessage, setShopAddressMessage] = useState<string | undefined>();
	
	const navigate = useNavigate();

	useEffect(() => {
		loadProfile();
	}, []);

	async function loadProfile() {
		try {
			const token = localStorage.getItem('token');
			if (token === 'MASTER') {
				const role = localStorage.getItem('masterRole') || 'wholesaler';
				const synthetic = { id: 'master', name: 'Master', role } as any;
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
		} catch (e: any) {
			if (e?.response?.status === 401) {
				setMessage('Not logged in. Redirecting...');
				setTimeout(() => navigate('/login'), 1500);
			} else {
				setMessage(e?.response?.data?.error || 'Failed to load profile');
			}
		} finally {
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
		} catch (e: any) {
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
		} catch (e: any) {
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
		} catch (e: any) {
			console.error('Error saving shop address:', e);
			const errorMsg = e?.response?.data?.error || e?.message || 'Failed to update shop location and address';
			setLocationMessage(errorMsg);
		}
	}

	function getCurrentLocation() {
		if (navigator.geolocation) {
			navigator.geolocation.getCurrentPosition(
				(position) => {
					setLat(position.coords.latitude);
					setLng(position.coords.longitude);
					setLocationMessage('Location detected! Click Save to update.');
				},
				(error) => {
					setLocationMessage('Unable to get your location. Please enter coordinates manually.');
				}
			);
		} else {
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
		} catch (e: any) {
			setAddressMessage(e?.response?.data?.error || 'Failed to update addresses');
		}
	}

	function startEditAddress(address: SavedAddress) {
		setEditingAddress(address.id);
		setEditingAddressData({ ...address });
		setAddressMessage(undefined);
	}

	function cancelEditAddress() {
		setEditingAddress(null);
		setEditingAddressData(null);
		setAddressMessage(undefined);
	}

	function updateEditingAddress(field: keyof SavedAddress, value: string) {
		if (editingAddressData) {
			setEditingAddressData({ ...editingAddressData, [field]: value });
		}
	}

	function saveEditingAddress() {
		if (!editingAddressData || !editingAddress) return;
		
		// Validate required fields
		if (!editingAddressData.street || !editingAddressData.city || !editingAddressData.state || !editingAddressData.zipCode) {
			setAddressMessage('Please fill in all required fields (street, city, state, zip code)');
			return;
		}

		// Update the address in the array
		const updated = savedAddresses.map(addr => 
			addr.id === editingAddress ? editingAddressData : addr
		);
		setSavedAddresses(updated);
		saveAddresses();
	}

	function deleteAddress(addressId: string) {
		if (!confirm('Are you sure you want to delete this address?')) return;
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
			if (!editingShopAddressData) return;
			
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
		} catch (e: any) {
			setShopAddressMessage(e?.response?.data?.error || 'Failed to update shop address');
		}
	}

	function startEditShopAddress() {
		if (shopAddress) {
			setEditingShopAddressData({ ...shopAddress });
		} else {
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

	function updateEditingShopAddress(field: keyof SavedAddress, value: string) {
		if (editingShopAddressData) {
			setEditingShopAddressData({ ...editingShopAddressData, [field]: value });
		}
	}

	function logout() {
		localStorage.removeItem('token');
		localStorage.removeItem('masterRole');
		navigate('/login');
	}

	if (loading) return <div>Loading...</div>;
	if (!user) return <div>{message || 'Not logged in'}</div>;

	const isMaster = localStorage.getItem('token') === 'MASTER';

	return (
		<div className="grid" style={{ gap: 16 }}>
			<h1 style={{ margin: 0 }}>My Account</h1>
			<Card>
				<div className="grid" style={{ gap: 12 }}>
					<div className="row">
						<strong>Role:</strong> <span>{user.role}{isMaster ? ' (master)' : ''}</span>
					</div>
					{editing ? (
						<>
							<Input label="Name" value={name} onChange={(e) => setName(e.target.value)} />
							<Input label="Phone" value={phone} onChange={(e) => setPhone(e.target.value)} />
							<Input label="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
							<div className="row">
								<Button onClick={saveProfile} disabled={isMaster}>Save</Button>
								<Button variant="secondary" onClick={() => { setEditing(false); loadProfile(); }}>Cancel</Button>
							</div>
						</>
					) : (
						<>
							<div className="row">
								<strong>Name:</strong> <span>{user.name}</span>
							</div>
							{user.phone && (
								<div className="row">
									<strong>Phone:</strong> <span>{user.phone}</span>
								</div>
							)}
							{user.email && (
								<div className="row">
									<strong>Email:</strong> <span>{user.email}</span>
								</div>
							)}
							<div className="row">
								{!isMaster && <Button onClick={() => setEditing(true)}>Edit Profile</Button>}
								<Button variant="secondary" onClick={logout}>Logout</Button>
							</div>
						</>
					)}
					{message && <span className="subtitle">{message}</span>}
				</div>
			</Card>

			{/* Location Management for Retailers and Wholesalers */}
			{(user.role === 'retailer' || user.role === 'wholesaler') && (
				<Card>
					<h3 style={{ marginTop: 0 }}>Shop Location & Address</h3>
					<p className="subtitle" style={{ marginTop: 0, marginBottom: 12 }}>
						Add your shop address and location coordinates. The address will be used as the pickup location for offline pickup orders, and coordinates help customers find you in nearby searches.
					</p>
					{editingLocation ? (
						<div className="grid" style={{ gap: 12 }}>
							{/* Shop Address Fields */}
							<div style={{ padding: 12, backgroundColor: '#f9fafb', borderRadius: 8, border: '1px solid #ddd' }}>
								<strong style={{ display: 'block', marginBottom: 8 }}>Shop Address (for Pickup Orders):</strong>
								<Input
									label="Street Address *"
									value={editingShopAddressData?.street || ''}
									onChange={(e) => {
										if (editingShopAddressData) {
											updateEditingShopAddress('street', e.target.value);
										} else {
											setEditingShopAddressData({ id: '', street: e.target.value, city: '', state: '', zipCode: '', country: 'India' });
										}
									}}
									required
								/>
								<div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
									<Input
										label="City *"
										value={editingShopAddressData?.city || ''}
										onChange={(e) => {
											if (editingShopAddressData) {
												updateEditingShopAddress('city', e.target.value);
											} else {
												setEditingShopAddressData({ id: '', street: '', city: e.target.value, state: '', zipCode: '', country: 'India' });
											}
										}}
										style={{ flex: 1 }}
										required
									/>
									<Input
										label="State *"
										value={editingShopAddressData?.state || ''}
										onChange={(e) => {
											if (editingShopAddressData) {
												updateEditingShopAddress('state', e.target.value);
											} else {
												setEditingShopAddressData({ id: '', street: '', city: '', state: e.target.value, zipCode: '', country: 'India' });
											}
										}}
										style={{ flex: 1 }}
										required
									/>
								</div>
								<div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
									<Input
										label="ZIP Code *"
										value={editingShopAddressData?.zipCode || ''}
										onChange={(e) => {
											if (editingShopAddressData) {
												updateEditingShopAddress('zipCode', e.target.value);
											} else {
												setEditingShopAddressData({ id: '', street: '', city: '', state: '', zipCode: e.target.value, country: 'India' });
											}
										}}
										style={{ flex: 1 }}
										required
									/>
									<Input
										label="Country"
										value={editingShopAddressData?.country || 'India'}
										onChange={(e) => {
											if (editingShopAddressData) {
												updateEditingShopAddress('country', e.target.value);
											} else {
												setEditingShopAddressData({ id: '', street: '', city: '', state: '', zipCode: '', country: e.target.value });
											}
										}}
										style={{ flex: 1 }}
									/>
								</div>
							</div>
							
							{/* Location Coordinates */}
							<div style={{ padding: 12, backgroundColor: '#f0f9ff', borderRadius: 8, border: '1px solid #bae6fd' }}>
								<strong style={{ display: 'block', marginBottom: 8 }}>Location Coordinates (for Nearby Search):</strong>
								<div className="row" style={{ gap: 8 }}>
									<Input
										label="Latitude"
										type="number"
										step="any"
										placeholder="e.g., 19.0760"
										value={lat}
										onChange={(e) => setLat(e.target.value === '' ? '' : Number(e.target.value))}
									/>
									<Input
										label="Longitude"
										type="number"
										step="any"
										placeholder="e.g., 72.8777"
										value={lng}
										onChange={(e) => setLng(e.target.value === '' ? '' : Number(e.target.value))}
									/>
								</div>
								<Button variant="secondary" onClick={getCurrentLocation} style={{ marginTop: 8 }}>
									Use My Location
								</Button>
								<p className="subtitle" style={{ fontSize: '0.85em', marginTop: 8, marginBottom: 0 }}>
									💡 Tip: You can find coordinates on Google Maps by right-clicking a location and copying the coordinates.
								</p>
							</div>
							
							<div className="row" style={{ gap: 8 }}>
								<Button onClick={saveLocationAndAddress}>Save Shop Location & Address</Button>
								<Button variant="secondary" onClick={() => {
									setEditingLocation(false);
									setLocationMessage(undefined);
									if (user.location?.coordinates) {
										setLat(user.location.coordinates.lat);
										setLng(user.location.coordinates.lng);
									} else {
										setLat('');
										setLng('');
									}
									if (shopAddress) {
										setEditingShopAddressData({ ...shopAddress });
									} else {
										setEditingShopAddressData(null);
									}
								}}>
									Cancel
								</Button>
							</div>
							{locationMessage && (
								<p className="subtitle" style={{ color: locationMessage.includes('successfully') ? 'green' : 'inherit' }}>
									{locationMessage}
								</p>
							)}
						</div>
					) : (
						<div className="grid" style={{ gap: 12 }}>
							{/* Display Shop Address */}
							{shopAddress ? (
								<div style={{ padding: 12, border: '1px solid #ddd', borderRadius: 8, backgroundColor: '#f9fafb' }}>
									<strong style={{ display: 'block', marginBottom: 8 }}>Shop Address:</strong>
									<div style={{ fontSize: '0.9em', lineHeight: 1.6 }}>
										{shopAddress.street}<br />
										{shopAddress.city}, {shopAddress.state} {shopAddress.zipCode}<br />
										{shopAddress.country || 'India'}
									</div>
								</div>
							) : (
								<div style={{ padding: 12, border: '1px dashed #ddd', borderRadius: 8, backgroundColor: '#fef3c7' }}>
									<strong style={{ display: 'block', marginBottom: 4 }}>Shop Address:</strong>
									<p className="subtitle" style={{ margin: 0, fontSize: '0.9em' }}>
										No shop address set. Click "Add/Update Shop Location & Address" below to add your shop address for pickup orders.
									</p>
								</div>
							)}
							
							{/* Display Location Coordinates */}
							{user.location?.coordinates ? (
								<div style={{ padding: 12, border: '1px solid #ddd', borderRadius: 8, backgroundColor: '#f0f9ff' }}>
									<strong style={{ display: 'block', marginBottom: 8 }}>Location Coordinates (for nearby search):</strong>
									<div className="row">
										<strong>Latitude:</strong> <span>{user.location.coordinates.lat}</span>
									</div>
									<div className="row">
										<strong>Longitude:</strong> <span>{user.location.coordinates.lng}</span>
									</div>
								</div>
							) : (
								<div style={{ padding: 12, border: '1px dashed #ddd', borderRadius: 8, backgroundColor: '#f0f9ff' }}>
									<strong style={{ display: 'block', marginBottom: 4 }}>Location Coordinates:</strong>
									<p className="subtitle" style={{ margin: 0, fontSize: '0.9em' }}>
										No coordinates set. Coordinates are optional and help customers find you in nearby searches.
									</p>
								</div>
							)}
							
							<div className="row" style={{ gap: 8 }}>
								<Button onClick={() => {
									setEditingLocation(true);
									if (user.location?.coordinates) {
										setLat(user.location.coordinates.lat);
										setLng(user.location.coordinates.lng);
									} else {
										setLat('');
										setLng('');
									}
									if (shopAddress) {
										setEditingShopAddressData({ ...shopAddress });
									} else {
										setEditingShopAddressData({ id: '', street: '', city: '', state: '', zipCode: '', country: 'India' });
									}
								}}>
									{shopAddress || user.location?.coordinates ? 'Update Shop Location & Address' : 'Add Shop Location & Address'}
								</Button>
							</div>
						</div>
					)}
				</Card>
			)}


			{/* Saved Addresses Management for Customers and Retailers */}
			{(user.role === 'customer' || user.role === 'retailer') && (
				<Card>
					<h3 style={{ marginTop: 0 }}>Saved Addresses</h3>
					<p className="subtitle" style={{ marginTop: 0, marginBottom: 12 }}>
						Manage your saved delivery addresses for faster checkout.
					</p>
					
					{savedAddresses.length === 0 ? (
						<p className="subtitle" style={{ margin: 0 }}>
							No saved addresses yet. Addresses will be saved automatically when you place an order.
						</p>
					) : (
						<div className="grid" style={{ gap: 12 }}>
							{savedAddresses.map((address) => (
								<div key={address.id} style={{ 
									padding: 12, 
									border: '1px solid #ddd', 
									borderRadius: 8,
									background: editingAddress === address.id ? '#f9fafb' : 'white'
								}}>
									{editingAddress === address.id && editingAddressData ? (
										<div className="grid" style={{ gap: 8 }}>
											<Input
												label="Label (optional)"
												placeholder="e.g., Home, Work"
												value={editingAddressData.label || ''}
												onChange={(e) => updateEditingAddress('label', e.target.value)}
											/>
											<Input
												label="Street Address *"
												value={editingAddressData.street}
												onChange={(e) => updateEditingAddress('street', e.target.value)}
												required
											/>
											<div style={{ display: 'flex', gap: 8 }}>
												<Input
													label="City *"
													value={editingAddressData.city}
													onChange={(e) => updateEditingAddress('city', e.target.value)}
													style={{ flex: 1 }}
													required
												/>
												<Input
													label="State *"
													value={editingAddressData.state}
													onChange={(e) => updateEditingAddress('state', e.target.value)}
													style={{ flex: 1 }}
													required
												/>
											</div>
											<div style={{ display: 'flex', gap: 8 }}>
												<Input
													label="ZIP Code *"
													value={editingAddressData.zipCode}
													onChange={(e) => updateEditingAddress('zipCode', e.target.value)}
													style={{ flex: 1 }}
													required
												/>
												<Input
													label="Country"
													value={editingAddressData.country || ''}
													onChange={(e) => updateEditingAddress('country', e.target.value)}
													style={{ flex: 1 }}
												/>
											</div>
											<div className="row" style={{ gap: 8 }}>
												<Button onClick={saveEditingAddress}>Save</Button>
												<Button variant="secondary" onClick={cancelEditAddress}>Cancel</Button>
											</div>
										</div>
									) : (
										<>
											<div style={{ marginBottom: 8 }}>
												{address.label && (
													<strong style={{ display: 'block', marginBottom: 4 }}>{address.label}</strong>
												)}
												<div style={{ fontSize: '0.9em', lineHeight: 1.6 }}>
													{address.street}<br />
													{address.city}, {address.state} {address.zipCode}<br />
													{address.country || 'India'}
												</div>
											</div>
											<div className="row" style={{ gap: 8 }}>
												<Button variant="secondary" onClick={() => startEditAddress(address)} style={{ fontSize: '0.9em', padding: '6px 12px' }}>
													Edit
												</Button>
												<Button variant="secondary" onClick={() => deleteAddress(address.id)} style={{ fontSize: '0.9em', padding: '6px 12px' }}>
													Delete
												</Button>
											</div>
										</>
									)}
								</div>
							))}
						</div>
					)}
					
					{addressMessage && (
						<p className="subtitle" style={{ 
							marginTop: 12, 
							color: addressMessage.includes('successfully') || addressMessage.includes('updated') ? 'green' : 'inherit' 
						}}>
							{addressMessage}
						</p>
					)}
				</Card>
			)}
		</div>
	);
}

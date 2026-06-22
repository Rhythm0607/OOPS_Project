import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { api } from '../shared/api';
import { Card } from '../components/Card';
import { Button } from '../components/Button';
import { Input } from '../components/Input';
export function Payment() {
    const { transactionId } = useParams();
    const navigate = useNavigate();
    const [loading, setLoading] = useState(true);
    const [processing, setProcessing] = useState(false);
    const [paymentData, setPaymentData] = useState(null);
    const [error, setError] = useState();
    const [success, setSuccess] = useState(false);
    const [cardNumber, setCardNumber] = useState('');
    const [cardHolder, setCardHolder] = useState('');
    const [expiryDate, setExpiryDate] = useState('');
    const [cvv, setCvv] = useState('');
    useEffect(() => {
        if (!transactionId) {
            setError('Invalid payment session');
            setLoading(false);
            return;
        }
        loadPaymentSession();
    }, [transactionId]);
    async function loadPaymentSession() {
        try {
            const res = await api.get(`/payment/${transactionId}`);
            setPaymentData(res.data);
            if (res.data.status === 'paid') {
                setSuccess(true);
            }
        }
        catch (e) {
            setError(e?.response?.data?.error || 'Failed to load payment session');
        }
        finally {
            setLoading(false);
        }
    }
    function formatCardNumber(value) {
        // Remove all non-digits
        const digits = value.replace(/\D/g, '');
        // Add spaces every 4 digits
        return digits.match(/.{1,4}/g)?.join(' ') || digits;
    }
    function handleCardNumberChange(e) {
        const formatted = formatCardNumber(e.target.value);
        if (formatted.replace(/\s/g, '').length <= 19) {
            setCardNumber(formatted);
        }
    }
    function handleExpiryChange(e) {
        let value = e.target.value.replace(/\D/g, '');
        if (value.length >= 2) {
            value = value.substring(0, 2) + '/' + value.substring(2, 4);
        }
        if (value.length <= 5) {
            setExpiryDate(value);
        }
    }
    async function handlePayment() {
        if (!cardNumber || !cardHolder || !expiryDate || !cvv) {
            setError('Please fill in all fields');
            return;
        }
        const cardNumberDigits = cardNumber.replace(/\s/g, '');
        if (cardNumberDigits.length < 13 || cardNumberDigits.length > 19) {
            setError('Invalid card number');
            return;
        }
        if (!/^\d{2}\/\d{2}$/.test(expiryDate)) {
            setError('Invalid expiry date (use MM/YY format)');
            return;
        }
        if (!/^\d{3,4}$/.test(cvv)) {
            setError('Invalid CVV');
            return;
        }
        setProcessing(true);
        setError(undefined);
        try {
            const res = await api.post(`/payment/${transactionId}/process`, {
                cardNumber: cardNumberDigits,
                cardHolder,
                expiryDate,
                cvv,
            });
            if (res.data.success) {
                // Update order payment status
                try {
                    // Find order by transaction ID and update payment status
                    const ordersRes = await api.get('/orders');
                    const orders = ordersRes.data.orders || [];
                    const order = orders.find((o) => o.payment?.transactionId === transactionId);
                    if (order) {
                        await api.post(`/orders/${order.id}/payment/complete`, {
                            transactionId,
                        });
                    }
                }
                catch (e) {
                    console.error('Failed to update order payment status', e);
                }
                setSuccess(true);
                // Redirect to orders page after 2 seconds
                setTimeout(() => {
                    navigate('/orders');
                }, 2000);
            }
            else {
                setError(res.data.message || 'Payment failed. Please try again.');
            }
        }
        catch (e) {
            setError(e?.response?.data?.error || e?.response?.data?.message || 'Payment failed. Please try again.');
        }
        finally {
            setProcessing(false);
        }
    }
    if (loading) {
        return (_jsx("div", { className: "grid", style: { gap: 16, maxWidth: 600, margin: '0 auto' }, children: _jsx(Card, { children: _jsx("p", { children: "Loading payment session..." }) }) }));
    }
    if (error && !paymentData) {
        return (_jsx("div", { className: "grid", style: { gap: 16, maxWidth: 600, margin: '0 auto' }, children: _jsxs(Card, { children: [_jsx("h2", { style: { marginTop: 0, color: '#ef4444' }, children: "Payment Error" }), _jsx("p", { children: error }), _jsx(Button, { onClick: () => navigate('/orders'), children: "Go to Orders" })] }) }));
    }
    if (success) {
        return (_jsx("div", { className: "grid", style: { gap: 16, maxWidth: 600, margin: '0 auto' }, children: _jsxs(Card, { style: { textAlign: 'center' }, children: [_jsx("div", { style: { fontSize: '4em', marginBottom: 16 }, children: "\u2705" }), _jsx("h2", { style: { marginTop: 0, color: '#10b981' }, children: "Payment Successful!" }), _jsx("p", { children: "Your payment has been processed successfully." }), _jsxs("p", { className: "subtitle", children: ["Transaction ID: ", transactionId] }), _jsx("p", { className: "subtitle", children: "Redirecting to orders..." })] }) }));
    }
    return (_jsx("div", { className: "grid", style: { gap: 16, maxWidth: 600, margin: '0 auto' }, children: _jsxs(Card, { children: [_jsx("h2", { style: { marginTop: 0 }, children: "Complete Payment" }), paymentData && (_jsxs("div", { style: {
                        marginBottom: 24,
                        padding: 16,
                        backgroundColor: '#f9fafb',
                        borderRadius: 8
                    }, children: [_jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 8 }, children: [_jsx("span", { children: "Order ID:" }), _jsx("strong", { children: paymentData.orderId })] }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between', marginBottom: 8 }, children: [_jsx("span", { children: "Amount:" }), _jsxs("strong", { children: ["\u20B9", paymentData.amount.toFixed(2)] })] }), _jsxs("div", { style: { display: 'flex', justifyContent: 'space-between' }, children: [_jsx("span", { children: "Status:" }), _jsx("strong", { style: { color: paymentData.status === 'paid' ? '#10b981' : '#f59e0b' }, children: paymentData.status.toUpperCase() })] })] })), error && (_jsx("div", { style: {
                        marginBottom: 16,
                        padding: 12,
                        backgroundColor: '#fee',
                        borderRadius: 8,
                        color: '#ef4444'
                    }, children: error })), _jsxs("div", { style: { display: 'flex', flexDirection: 'column', gap: 16 }, children: [_jsxs("div", { children: [_jsx("label", { style: { display: 'block', marginBottom: 4, fontWeight: 'bold' }, children: "Card Number" }), _jsx(Input, { type: "text", placeholder: "1234 5678 9012 3456", value: cardNumber, onChange: handleCardNumberChange, maxLength: 19, disabled: processing })] }), _jsxs("div", { children: [_jsx("label", { style: { display: 'block', marginBottom: 4, fontWeight: 'bold' }, children: "Card Holder Name" }), _jsx(Input, { type: "text", placeholder: "John Doe", value: cardHolder, onChange: (e) => setCardHolder(e.target.value.toUpperCase()), disabled: processing })] }), _jsxs("div", { style: { display: 'flex', gap: 12 }, children: [_jsxs("div", { style: { flex: 1 }, children: [_jsx("label", { style: { display: 'block', marginBottom: 4, fontWeight: 'bold' }, children: "Expiry Date" }), _jsx(Input, { type: "text", placeholder: "MM/YY", value: expiryDate, onChange: handleExpiryChange, maxLength: 5, disabled: processing })] }), _jsxs("div", { style: { flex: 1 }, children: [_jsx("label", { style: { display: 'block', marginBottom: 4, fontWeight: 'bold' }, children: "CVV" }), _jsx(Input, { type: "text", placeholder: "123", value: cvv, onChange: (e) => {
                                                const value = e.target.value.replace(/\D/g, '');
                                                if (value.length <= 4)
                                                    setCvv(value);
                                            }, maxLength: 4, disabled: processing })] })] }), _jsxs("div", { style: {
                                marginTop: 8,
                                padding: 12,
                                backgroundColor: '#f0f9ff',
                                borderRadius: 8,
                                fontSize: '0.85em'
                            }, children: [_jsx("strong", { children: "\uD83D\uDD12 Secure Payment" }), _jsx("p", { style: { margin: '4px 0 0 0' }, children: "This is a demo payment gateway. Your card details are not stored or processed by a real payment provider." })] }), _jsxs("div", { style: { display: 'flex', gap: 8, marginTop: 8 }, children: [_jsx(Button, { variant: "secondary", onClick: () => navigate('/orders'), disabled: processing, style: { flex: 1 }, children: "Cancel" }), _jsx(Button, { onClick: handlePayment, disabled: processing, style: { flex: 2 }, children: processing ? 'Processing...' : `Pay ₹${paymentData?.amount.toFixed(2) || '0.00'}` })] })] })] }) }));
}

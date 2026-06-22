import { jsx as _jsx, jsxs as _jsxs } from "react/jsx-runtime";
import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../shared/api';
import { Card } from '../components/Card';
export function ProductReviews() {
    const { itemId } = useParams();
    const [feedbacks, setFeedbacks] = useState([]);
    const [item, setItem] = useState(null);
    const [loading, setLoading] = useState(true);
    const [averageRating, setAverageRating] = useState(0);
    const [totalReviews, setTotalReviews] = useState(0);
    useEffect(() => {
        if (itemId) {
            loadItem();
            loadFeedbacks();
        }
    }, [itemId]);
    async function loadItem() {
        try {
            const res = await api.get(`/items/${itemId}`);
            setItem(res.data);
        }
        catch (e) {
            console.error('Failed to load item', e);
        }
    }
    async function loadFeedbacks() {
        try {
            setLoading(true);
            const res = await api.get(`/feedback/item/${itemId}`);
            setFeedbacks(res.data.feedbacks || []);
            setAverageRating(res.data.averageRating || 0);
            setTotalReviews(res.data.totalReviews || 0);
        }
        catch (e) {
            console.error('Failed to load feedbacks', e);
        }
        finally {
            setLoading(false);
        }
    }
    const getRatingDistribution = () => {
        const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
        feedbacks.forEach(f => {
            distribution[f.rating]++;
        });
        return distribution;
    };
    const distribution = getRatingDistribution();
    if (loading) {
        return (_jsx("div", { className: "grid", style: { gap: 16 }, children: _jsx(Card, { children: _jsx("p", { children: "Loading reviews..." }) }) }));
    }
    return (_jsxs("div", { className: "grid", style: { gap: 16 }, children: [_jsx("h1", { style: { margin: 0 }, children: item?.title || 'Product Reviews' }), _jsx(Card, { children: _jsxs("div", { style: { display: 'flex', gap: 32, alignItems: 'center', flexWrap: 'wrap' }, children: [_jsxs("div", { style: { textAlign: 'center' }, children: [_jsx("div", { style: { fontSize: '3em', fontWeight: 'bold', color: '#fbbf24' }, children: averageRating > 0 ? averageRating.toFixed(1) : '0.0' }), _jsxs("div", { style: { fontSize: '1.5em', color: '#fbbf24', marginTop: 4 }, children: ['★'.repeat(Math.round(averageRating)), '☆'.repeat(5 - Math.round(averageRating))] }), _jsxs("p", { className: "subtitle", style: { marginTop: 8 }, children: [totalReviews, " ", totalReviews === 1 ? 'review' : 'reviews'] })] }), _jsx("div", { style: { flex: 1, minWidth: 200 }, children: [5, 4, 3, 2, 1].map((star) => {
                                const count = distribution[star];
                                const percentage = totalReviews > 0 ? (count / totalReviews) * 100 : 0;
                                return (_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }, children: [_jsxs("span", { style: { minWidth: 60, fontSize: '0.9em' }, children: [star, " \u2605"] }), _jsx("div", { style: { flex: 1, height: 8, backgroundColor: '#e5e7eb', borderRadius: 4, overflow: 'hidden' }, children: _jsx("div", { style: {
                                                    width: `${percentage}%`,
                                                    height: '100%',
                                                    backgroundColor: '#fbbf24',
                                                    transition: 'width 0.3s',
                                                } }) }), _jsx("span", { style: { minWidth: 40, fontSize: '0.9em', color: '#666', textAlign: 'right' }, children: count })] }, star));
                            }) })] }) }), feedbacks.length === 0 ? (_jsx(Card, { children: _jsx("p", { className: "subtitle", children: "No reviews yet. Be the first to review this product!" }) })) : (_jsxs("div", { className: "grid", style: { gap: 16 }, children: [_jsx("h2", { style: { margin: 0 }, children: "All Reviews" }), feedbacks.map((feedback) => (_jsx(Card, { children: _jsx("div", { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }, children: _jsxs("div", { style: { flex: 1 }, children: [_jsxs("div", { style: { display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }, children: [_jsxs("div", { style: { fontSize: '1.2em', color: '#fbbf24' }, children: ['★'.repeat(feedback.rating), '☆'.repeat(5 - feedback.rating)] }), _jsx("strong", { children: feedback.userName || 'Anonymous' }), _jsx("span", { className: "subtitle", style: { fontSize: '0.85em' }, children: new Date(feedback.createdAt).toLocaleDateString() })] }), feedback.comment && (_jsx("p", { style: { margin: 0, lineHeight: 1.6 }, children: feedback.comment })), !feedback.comment && (_jsx("p", { className: "subtitle", style: { fontStyle: 'italic', margin: 0 }, children: "No comment provided" }))] }) }) }, feedback.id)))] }))] }));
}

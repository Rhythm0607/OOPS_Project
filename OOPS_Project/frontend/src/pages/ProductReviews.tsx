import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { api } from '../shared/api';
import { Card } from '../components/Card';
import { Button } from '../components/Button';

export function ProductReviews() {
	const { itemId } = useParams<{ itemId: string }>();
	const [feedbacks, setFeedbacks] = useState<Array<any>>([]);
	const [item, setItem] = useState<any>(null);
	const [loading, setLoading] = useState(true);
	const [averageRating, setAverageRating] = useState<number>(0);
	const [totalReviews, setTotalReviews] = useState<number>(0);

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
		} catch (e: any) {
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
		} catch (e: any) {
			console.error('Failed to load feedbacks', e);
		} finally {
			setLoading(false);
		}
	}

	const getRatingDistribution = () => {
		const distribution = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
		feedbacks.forEach(f => {
			distribution[f.rating as keyof typeof distribution]++;
		});
		return distribution;
	};

	const distribution = getRatingDistribution();

	if (loading) {
		return (
			<div className="grid" style={{ gap: 16 }}>
				<Card>
					<p>Loading reviews...</p>
				</Card>
			</div>
		);
	}

	return (
		<div className="grid" style={{ gap: 16 }}>
			<h1 style={{ margin: 0 }}>{item?.title || 'Product Reviews'}</h1>

			{/* Rating Summary */}
			<Card>
				<div style={{ display: 'flex', gap: 32, alignItems: 'center', flexWrap: 'wrap' }}>
					<div style={{ textAlign: 'center' }}>
						<div style={{ fontSize: '3em', fontWeight: 'bold', color: '#fbbf24' }}>
							{averageRating > 0 ? averageRating.toFixed(1) : '0.0'}
						</div>
						<div style={{ fontSize: '1.5em', color: '#fbbf24', marginTop: 4 }}>
							{'★'.repeat(Math.round(averageRating))}{'☆'.repeat(5 - Math.round(averageRating))}
						</div>
						<p className="subtitle" style={{ marginTop: 8 }}>
							{totalReviews} {totalReviews === 1 ? 'review' : 'reviews'}
						</p>
					</div>

					<div style={{ flex: 1, minWidth: 200 }}>
						{[5, 4, 3, 2, 1].map((star) => {
							const count = distribution[star as keyof typeof distribution];
							const percentage = totalReviews > 0 ? (count / totalReviews) * 100 : 0;
							return (
								<div key={star} style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8 }}>
									<span style={{ minWidth: 60, fontSize: '0.9em' }}>
										{star} ★
									</span>
									<div style={{ flex: 1, height: 8, backgroundColor: '#e5e7eb', borderRadius: 4, overflow: 'hidden' }}>
										<div
											style={{
												width: `${percentage}%`,
												height: '100%',
												backgroundColor: '#fbbf24',
												transition: 'width 0.3s',
											}}
										/>
									</div>
									<span style={{ minWidth: 40, fontSize: '0.9em', color: '#666', textAlign: 'right' }}>
										{count}
									</span>
								</div>
							);
						})}
					</div>
				</div>
			</Card>

			{/* Reviews List */}
			{feedbacks.length === 0 ? (
				<Card>
					<p className="subtitle">No reviews yet. Be the first to review this product!</p>
				</Card>
			) : (
				<div className="grid" style={{ gap: 16 }}>
					<h2 style={{ margin: 0 }}>All Reviews</h2>
					{feedbacks.map((feedback) => (
						<Card key={feedback.id}>
							<div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 16 }}>
								<div style={{ flex: 1 }}>
									<div style={{ display: 'flex', alignItems: 'center', gap: 12, marginBottom: 8 }}>
										<div style={{ fontSize: '1.2em', color: '#fbbf24' }}>
											{'★'.repeat(feedback.rating)}{'☆'.repeat(5 - feedback.rating)}
										</div>
										<strong>{feedback.userName || 'Anonymous'}</strong>
										<span className="subtitle" style={{ fontSize: '0.85em' }}>
											{new Date(feedback.createdAt).toLocaleDateString()}
										</span>
									</div>
									{feedback.comment && (
										<p style={{ margin: 0, lineHeight: 1.6 }}>{feedback.comment}</p>
									)}
									{!feedback.comment && (
										<p className="subtitle" style={{ fontStyle: 'italic', margin: 0 }}>
											No comment provided
										</p>
									)}
								</div>
							</div>
						</Card>
					))}
				</div>
			)}
		</div>
	);
}


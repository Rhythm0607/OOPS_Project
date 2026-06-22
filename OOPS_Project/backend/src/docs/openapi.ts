export const openapiSpec = {
	openapi: '3.0.3',
	info: {
		title: 'OOPS Backend API',
		version: '0.1.0',
		description: 'Customers, Retailers, Wholesalers API (MVP)'
	},
	servers: [{ url: 'http://localhost:4000' }],
	paths: {
		'/health': { get: { summary: 'Health check', responses: { '200': { description: 'OK' } } } },
		'/api/items': {
			get: { summary: 'List items', responses: { '200': { description: 'OK' } } },
			post: { summary: 'Create item', requestBody: { required: true, content: { 'application/json': {} } }, responses: { '201': { description: 'Created' } } }
		},
		'/api/items/{id}': {
			get: { summary: 'Get item', parameters: [{ name: 'id', in: 'path', required: true }], responses: { '200': { description: 'OK' }, '404': { description: 'Not found' } } },
			patch: { summary: 'Update item', parameters: [{ name: 'id', in: 'path', required: true }], requestBody: { required: true, content: { 'application/json': {} } }, responses: { '200': { description: 'OK' } } },
			delete: { summary: 'Delete item', parameters: [{ name: 'id', in: 'path', required: true }], responses: { '200': { description: 'Deleted' }, '404': { description: 'Not found' } } }
		},
		'/api/orders': {
			get: { summary: 'List orders', responses: { '200': { description: 'OK' } } },
			post: { summary: 'Create order', requestBody: { required: true, content: { 'application/json': {} } }, responses: { '201': { description: 'Created' } } }
		},
		'/api/orders/{id}': {
			get: { summary: 'Get order', parameters: [{ name: 'id', in: 'path', required: true }], responses: { '200': { description: 'OK' }, '404': { description: 'Not found' } } },
			patch: { summary: 'Update status', requestBody: { required: true, content: { 'application/json': {} } }, responses: { '200': { description: 'OK' } } }
		},
		'/api/auth/register': { post: { summary: 'Register (send OTP)', requestBody: { required: true, content: { 'application/json': {} } }, responses: { '200': { description: 'OTP sent' } } } },
		'/api/auth/otp/verify': { post: { summary: 'Verify OTP', requestBody: { required: true, content: { 'application/json': {} } }, responses: { '200': { description: 'JWT' }, '401': { description: 'Invalid' } } } }
	}
} as const;

const { describe, it, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const http = require('node:http');
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

process.env.JWT_SECRET = 'test_secret_key_for_delivery_planner_32chars';
process.env.JWT_EXPIRES_IN = '1h';
process.env.DISPATCHER_PASSKEY = 'TEST-DISPATCH-KEY';
process.env.RIDER_PASSKEY = 'TEST-RIDER-KEY';

const app = require('../app');
const User = require('../models/User');
const Rider = require('../models/Rider');
const Delivery = require('../models/Delivery');

let server;
let baseUrl;
const restores = [];

const stub = (obj, method, impl) => {
  const original = obj[method];
  obj[method] = impl;
  restores.push(() => {
    obj[method] = original;
  });
};

const request = (method, path, { body, token } = {}) =>
  new Promise((resolve, reject) => {
    const url = new URL(path, baseUrl);
    const headers = {};
    let payload;

    if (body !== undefined) {
      payload = JSON.stringify(body);
      headers['Content-Type'] = 'application/json';
      headers['Content-Length'] = Buffer.byteLength(payload);
    }
    if (token) {
      headers.Authorization = `Bearer ${token}`;
    }

    const req = http.request(url, { method, headers }, (res) => {
      let data = '';
      res.on('data', (chunk) => {
        data += chunk;
      });
      res.on('end', () => {
        try {
          resolve({ status: res.statusCode, body: JSON.parse(data) });
        } catch {
          resolve({ status: res.statusCode, body: data });
        }
      });
    });

    req.on('error', reject);
    if (payload) req.write(payload);
    req.end();
  });

const makeId = () => new mongoose.Types.ObjectId().toString();

const signToken = (id, role) =>
  jwt.sign({ id, role }, process.env.JWT_SECRET, { expiresIn: '1h' });

describe('Delivery Route Planner API', () => {
  before(async () => {
    await new Promise((resolve) => {
      server = app.listen(0, '127.0.0.1', () => {
        const { port } = server.address();
        baseUrl = `http://127.0.0.1:${port}`;
        resolve();
      });
    });
  });

  afterEach(() => {
    while (restores.length) {
      restores.pop()();
    }
  });

  after(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  it('GET / serves the web UI and GET /api returns API info', async () => {
    const uiRes = await request('GET', '/');
    assert.equal(uiRes.status, 200);
    assert.match(uiRes.body, /Delivery Route Planner/);

    const apiRes = await request('GET', '/api');
    assert.equal(apiRes.status, 200);
    assert.equal(apiRes.body.status, 'ok');
  });

  it('GET /health returns 200 ok', async () => {
    const res = await request('GET', '/health');
    assert.equal(res.status, 200);
    assert.equal(res.body.status, 'ok');
  });

  it('POST /api/auth/register hashes password with bcrypt and returns 201', async () => {
    let savedPayload;
    stub(User, 'findOne', async () => null);
    stub(User, 'create', async (doc) => {
      savedPayload = doc;
      return { _id: makeId(), ...doc };
    });

    const res = await request('POST', '/api/auth/register', {
      body: {
        name: 'Alex Dispatcher',
        email: 'Alex@Delivery.com',
        password: 'Password123',
        role: 'dispatcher',
        rolePasskey: process.env.DISPATCHER_PASSKEY,
      },
    });

    assert.equal(res.status, 201);
    assert.equal(res.body.user.email, 'alex@delivery.com');
    assert.equal(res.body.user.role, 'dispatcher');
    assert.equal(res.body.user.password, undefined);
    assert.match(savedPayload.password, /^\$2[aby]\$10\$/);
  });

  it('POST /api/auth/register rejects missing or wrong role passkey', async () => {
    const missingKeyRes = await request('POST', '/api/auth/register', {
      body: {
        name: 'Sam',
        email: 'sam@delivery.com',
        password: 'Password123',
        role: 'dispatcher',
      },
    });
    assert.equal(missingKeyRes.status, 400);

    let createCalled = false;
    stub(User, 'create', async () => {
      createCalled = true;
    });

    const wrongKeyRes = await request('POST', '/api/auth/register', {
      body: {
        name: 'Sam',
        email: 'sam@delivery.com',
        password: 'Password123',
        role: 'dispatcher',
        rolePasskey: process.env.RIDER_PASSKEY,
      },
    });
    assert.equal(wrongKeyRes.status, 403);
    assert.equal(createCalled, false);
  });

  it('POST /api/auth/register returns 409 on duplicate email and 400 on invalid input', async () => {
    const badRes = await request('POST', '/api/auth/register', {
      body: { name: '', email: 'bad', password: '12', role: 'superadmin' },
    });
    assert.equal(badRes.status, 400);
    assert.equal(badRes.body.success, false);

    stub(User, 'findOne', async () => ({ _id: makeId() }));
    const dupRes = await request('POST', '/api/auth/register', {
      body: {
        name: 'Alex',
        email: 'alex@delivery.com',
        password: 'Password123',
        role: 'rider',
        rolePasskey: process.env.RIDER_PASSKEY,
      },
    });
    assert.equal(dupRes.status, 409);
  });

  it('POST /api/auth/login returns JWT with id and role, and 401 with unified message on failure', async () => {
    const passwordHash = await bcrypt.hash('Secret123', 10);
    const userId = makeId();

    stub(User, 'findOne', ({ email }) => ({
      select: async (projection) => {
        assert.equal(projection, '+password');
        if (email !== 'dispatcher@delivery.com') return null;
        return {
          _id: userId,
          name: 'Alex',
          email,
          role: 'dispatcher',
          password: passwordHash,
        };
      },
    }));

    const okRes = await request('POST', '/api/auth/login', {
      body: { email: 'dispatcher@delivery.com', password: 'Secret123' },
    });
    assert.equal(okRes.status, 200);
    const decoded = jwt.verify(okRes.body.token, process.env.JWT_SECRET);
    assert.equal(decoded.id, userId);
    assert.equal(decoded.role, 'dispatcher');

    const wrongPass = await request('POST', '/api/auth/login', {
      body: { email: 'dispatcher@delivery.com', password: 'Wrong' },
    });
    const wrongEmail = await request('POST', '/api/auth/login', {
      body: { email: 'missing@delivery.com', password: 'Secret123' },
    });

    assert.equal(wrongPass.status, 401);
    assert.equal(wrongEmail.status, 401);
    assert.equal(wrongPass.body.message, wrongEmail.body.message);
  });

  it('Auth & Role middleware enforce 401 without token and 403 for rider on assign', async () => {
    const deliveryId = makeId();
    const riderId = makeId();

    const noTokenRes = await request('GET', '/api/deliveries');
    assert.equal(noTokenRes.status, 401);

    const badTokenRes = await request('GET', '/api/deliveries', {
      token: 'invalid.jwt.token',
    });
    assert.equal(badTokenRes.status, 401);

    const riderToken = signToken(makeId(), 'rider');
    const forbiddenRes = await request('PATCH', `/api/deliveries/${deliveryId}/assign`, {
      token: riderToken,
      body: { riderId },
    });
    assert.equal(forbiddenRes.status, 403);
  });

  it('GET /api/deliveries applies status filter, case-insensitive address search, and date sort', async () => {
    const token = signToken(makeId(), 'rider');
    let capturedFilter;
    let capturedSort;

    stub(Delivery, 'find', (filter) => {
      capturedFilter = filter;
      return {
        populate: () => ({
          sort: async (sortOpt) => {
            capturedSort = sortOpt;
            return [];
          },
        }),
      };
    });

    const res = await request(
      'GET',
      '/api/deliveries?status=pending&search=Koramangala&sort=deliveryDate',
      { token }
    );

    assert.equal(res.status, 200);
    assert.equal(capturedFilter.status, 'pending');
    assert.equal(capturedFilter.$or.length, 2);
    assert.equal(capturedFilter.$or[0].pickupAddress.$options, 'i');
    assert.deepEqual(capturedSort, { deliveryDate: 1 });
  });

  it('Riders CRUD validates input, handles 404, and returns expected statuses', async () => {
    const token = signToken(makeId(), 'dispatcher');
    const riderId = makeId();

    const invalidRes = await request('POST', '/api/riders', {
      token,
      body: { name: '' },
    });
    assert.equal(invalidRes.status, 400);

    stub(Rider, 'create', async (doc) => ({ _id: riderId, ...doc }));
    const createRes = await request('POST', '/api/riders', {
      token,
      body: { name: 'Arjun', phone: '9876543210', vehicle: 'Van' },
    });
    assert.equal(createRes.status, 201);
    assert.equal(createRes.body.data._id, riderId);

    stub(Rider, 'findById', async () => null);
    const notFoundRes = await request('GET', `/api/riders/${riderId}`, { token });
    assert.equal(notFoundRes.status, 404);

    const badIdRes = await request('GET', '/api/riders/not-an-object-id', { token });
    assert.equal(badIdRes.status, 400);
  });

  it('PATCH /api/deliveries/:id/assign enforces Limit rule (409 on delivered)', async () => {
    const token = signToken(makeId(), 'dispatcher');
    const deliveryId = makeId();
    const riderId = makeId();

    stub(Delivery, 'findById', async () => ({
      _id: deliveryId,
      status: 'delivered',
      deliveryDate: new Date('2026-12-15T10:00:00.000Z'),
    }));

    const res = await request('PATCH', `/api/deliveries/${deliveryId}/assign`, {
      token,
      body: { riderId },
    });

    assert.equal(res.status, 409);
    assert.match(res.body.message, /delivered/i);
  });

  it('PATCH /api/deliveries/:id/assign enforces Data rule (409 on 11th delivery on same day)', async () => {
    const token = signToken(makeId(), 'dispatcher');
    const deliveryId = makeId();
    const riderId = makeId();
    let capturedCountQuery;

    stub(Delivery, 'findById', async () => ({
      _id: deliveryId,
      status: 'pending',
      deliveryDate: new Date('2026-12-15T19:45:00.000Z'),
    }));
    stub(Rider, 'findById', async () => ({ _id: riderId, name: 'Arjun' }));
    stub(Delivery, 'countDocuments', async (query) => {
      capturedCountQuery = query;
      return 10;
    });

    const res = await request('PATCH', `/api/deliveries/${deliveryId}/assign`, {
      token,
      body: { riderId },
    });

    assert.equal(res.status, 409);
    assert.equal(
      capturedCountQuery.deliveryDate.$gte.toISOString(),
      '2026-12-15T00:00:00.000Z'
    );
    assert.equal(
      capturedCountQuery.deliveryDate.$lte.toISOString(),
      '2026-12-15T23:59:59.999Z'
    );
  });

  it('PATCH /api/deliveries/:id/assign succeeds (200) when rider has fewer than 10 deliveries', async () => {
    const token = signToken(makeId(), 'dispatcher');
    const deliveryId = makeId();
    const riderId = makeId();

    const deliveryDoc = {
      _id: deliveryId,
      pickupAddress: 'Hub A',
      dropAddress: 'Drop B',
      deliveryDate: new Date('2026-12-15T12:00:00.000Z'),
      status: 'pending',
      rider: null,
      save: async function () {
        return this;
      },
      populate: async function () {
        this.rider = { _id: riderId, name: 'Arjun' };
        return this;
      },
    };

    stub(Delivery, 'findById', async () => deliveryDoc);
    stub(Rider, 'findById', async () => ({ _id: riderId, name: 'Arjun' }));
    stub(Delivery, 'countDocuments', async () => 9);

    const res = await request('PATCH', `/api/deliveries/${deliveryId}/assign`, {
      token,
      body: { riderId },
    });

    assert.equal(res.status, 200);
    assert.equal(res.body.data.status, 'assigned');
    assert.equal(res.body.data.rider._id, riderId);
  });

  it('Error handler returns clean JSON without stack trace on unexpected errors', async () => {
    const token = signToken(makeId(), 'dispatcher');
    stub(Rider, 'find', () => {
      throw new Error('Sensitive DB internals should not leak');
    });

    const res = await request('GET', '/api/riders', { token });
    assert.equal(res.status, 500);
    assert.equal(res.body.success, false);
    assert.equal(res.body.message, 'Internal server error');
    assert.equal(res.body.stack, undefined);
  });

  it('POST /api/deliveries enforces dispatcher-only rider assignment and blocks creating delivered orders directly', async () => {
    const riderToken = signToken(makeId(), 'rider');
    const dispatcherToken = signToken(makeId(), 'dispatcher');
    const riderId = makeId();

    const forbiddenCreate = await request('POST', '/api/deliveries', {
      token: riderToken,
      body: {
        pickupAddress: 'Hub A',
        dropAddress: 'Drop B',
        deliveryDate: '2026-12-15T10:00:00.000Z',
        rider: riderId,
      },
    });
    assert.equal(forbiddenCreate.status, 403);

    const directDelivered = await request('POST', '/api/deliveries', {
      token: dispatcherToken,
      body: {
        pickupAddress: 'Hub A',
        dropAddress: 'Drop B',
        deliveryDate: '2026-12-15T10:00:00.000Z',
        status: 'delivered',
        rider: riderId,
      },
    });
    assert.equal(directDelivered.status, 400);

    let createdDoc;
    stub(Rider, 'findById', async () => ({
      _id: riderId,
      name: 'Priya Nair',
      phone: '+91-9876500002',
      vehicle: 'Electric Scooter',
    }));
    stub(Delivery, 'countDocuments', async () => 2);
    stub(Delivery, 'create', async (doc) => {
      createdDoc = doc;
      return { _id: makeId(), ...doc };
    });

    const okCreate = await request('POST', '/api/deliveries', {
      token: dispatcherToken,
      body: {
        pickupAddress: 'Hub A',
        dropAddress: 'Drop B',
        deliveryDate: '2026-12-15T10:00:00.000Z',
        status: 'assigned',
        rider: riderId,
      },
    });
    assert.equal(okCreate.status, 201);
    assert.equal(createdDoc.status, 'assigned');
    assert.equal(createdDoc.rider.toString(), riderId);
  });

  it('PUT /api/deliveries/:id requires a rider before delivering, records deliveredBy, and locks delivered orders', async () => {
    const dispatcherToken = signToken(makeId(), 'dispatcher');
    const riderToken = signToken(makeId(), 'rider');
    const deliveryId = makeId();
    const riderId = makeId();
    const otherRiderId = makeId();

    stub(Delivery, 'findById', async () => ({
      _id: deliveryId,
      status: 'pending',
      rider: null,
      deliveryDate: new Date('2026-12-15T10:00:00.000Z'),
    }));
    // Pending / unassigned order cannot be claimed as delivered even if rider is supplied in the same request
    const pendingWithRiderRes = await request('PUT', `/api/deliveries/${deliveryId}`, {
      token: dispatcherToken,
      body: { status: 'delivered', rider: riderId },
    });
    assert.equal(pendingWithRiderRes.status, 400);

    const noRiderRes = await request('PUT', `/api/deliveries/${deliveryId}`, {
      token: dispatcherToken,
      body: { status: 'delivered' },
    });
    assert.equal(noRiderRes.status, 400);

    // Rider role cannot change assigned rider via PUT
    const riderReassignRes = await request('PUT', `/api/deliveries/${deliveryId}`, {
      token: riderToken,
      body: { rider: otherRiderId },
    });
    assert.equal(riderReassignRes.status, 403);

    // Completing an assigned order captures deliveredBy snapshot and deliveredAt
    let capturedFilter;
    let capturedUpdates;
    stub(Delivery, 'findById', async () => ({
      _id: deliveryId,
      status: 'assigned',
      rider: riderId,
      deliveryDate: new Date('2026-12-15T10:00:00.000Z'),
    }));
    stub(Rider, 'findById', async () => ({
      _id: riderId,
      name: 'Arjun Mehta',
      phone: '+91-9876500001',
      vehicle: 'Tata Ace Van',
    }));
    stub(Delivery, 'findOneAndUpdate', (filter, updates) => {
      capturedFilter = filter;
      capturedUpdates = updates;
      return {
        populate: async () => ({
          _id: deliveryId,
          status: 'delivered',
          rider: { _id: riderId, name: 'Arjun Mehta', vehicle: 'Tata Ace Van' },
          deliveredBy: updates.deliveredBy,
          deliveredAt: updates.deliveredAt,
        }),
      };
    });

    const completeRes = await request('PUT', `/api/deliveries/${deliveryId}`, {
      token: dispatcherToken,
      body: { status: 'delivered' },
    });
    assert.equal(completeRes.status, 200);
    assert.deepEqual(capturedFilter.status, { $ne: 'delivered' });
    assert.equal(capturedUpdates.deliveredBy.name, 'Arjun Mehta');
    assert.ok(capturedUpdates.deliveredAt instanceof Date);

    // Once delivered, no edits, status changes, or reassignments are allowed
    stub(Delivery, 'findById', async () => ({
      _id: deliveryId,
      status: 'delivered',
      rider: riderId,
      deliveryDate: new Date('2026-12-15T10:00:00.000Z'),
    }));
    const lockedEditRes = await request('PUT', `/api/deliveries/${deliveryId}`, {
      token: dispatcherToken,
      body: { status: 'assigned', rider: otherRiderId },
    });
    assert.equal(lockedEditRes.status, 409);
  });

  it('DELETE blocks removing delivered orders and riders with completed deliveries', async () => {
    const dispatcherToken = signToken(makeId(), 'dispatcher');
    const deliveryId = makeId();
    const riderId = makeId();

    stub(Delivery, 'findById', async () => ({
      _id: deliveryId,
      status: 'delivered',
    }));
    const delOrderRes = await request('DELETE', `/api/deliveries/${deliveryId}`, {
      token: dispatcherToken,
    });
    assert.equal(delOrderRes.status, 409);

    stub(Delivery, 'exists', async () => ({ _id: deliveryId }));
    const delRiderRes = await request('DELETE', `/api/riders/${riderId}`, {
      token: dispatcherToken,
    });
    assert.equal(delRiderRes.status, 409);
  });
});

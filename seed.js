require('dotenv').config();

const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('./config/db');
const User = require('./models/User');
const Rider = require('./models/Rider');
const Delivery = require('./models/Delivery');

const SEED_DATE = '2026-12-15';

const seedDatabase = async () => {
  await connectDB();

  try {
    await Promise.all([
      User.deleteMany({}),
      Rider.deleteMany({}),
      Delivery.deleteMany({}),
    ]);

    const [dispatcherPassword, riderPassword] = await Promise.all([
      bcrypt.hash('Dispatch@123', 10),
      bcrypt.hash('Rider@123', 10),
    ]);

    const users = await User.insertMany([
      {
        name: 'Alex Dispatcher',
        email: 'dispatcher@delivery.com',
        password: dispatcherPassword,
        role: 'dispatcher',
      },
      {
        name: 'Sam Rider',
        email: 'rider@delivery.com',
        password: riderPassword,
        role: 'rider',
      },
    ]);

    const riders = await Rider.insertMany([
      {
        name: 'Arjun Mehta',
        phone: '+91-9876500001',
        vehicle: 'Tata Ace Van',
      },
      {
        name: 'Priya Nair',
        phone: '+91-9876500002',
        vehicle: 'Electric Scooter',
      },
    ]);

    const [riderOne] = riders;

    // 10 assigned deliveries for Rider 1 on SEED_DATE across different times of day
    const assignedDeliveries = Array.from({ length: 10 }, (_, idx) => {
      const hour = String(8 + idx).padStart(2, '0');
      return {
        pickupAddress: `Warehouse Hub ${idx + 1}, MG Road`,
        dropAddress: `Customer Zone ${idx + 1}, Indiranagar`,
        deliveryDate: new Date(`${SEED_DATE}T${hour}:30:00.000Z`),
        status: 'assigned',
        rider: riderOne._id,
      };
    });

    // 1 pending delivery on the same date (for testing 11th assignment -> 409 Data rule)
    // and 1 delivered order (for testing reassignment -> 409 Limit rule)
    const extraDeliveries = [
      {
        pickupAddress: 'Central Depot, Koramangala',
        dropAddress: 'Tech Park Gate 4, Whitefield',
        deliveryDate: new Date(`${SEED_DATE}T19:00:00.000Z`),
        status: 'pending',
        rider: null,
      },
      {
        pickupAddress: 'South Hub, Jayanagar',
        dropAddress: 'City Mall, Brigade Road',
        deliveryDate: new Date(`${SEED_DATE}T07:00:00.000Z`),
        status: 'delivered',
        rider: riderOne._id,
        deliveredBy: {
          name: riderOne.name,
          phone: riderOne.phone,
          vehicle: riderOne.vehicle,
        },
        deliveredAt: new Date(`${SEED_DATE}T07:45:00.000Z`),
      },
    ];

    const deliveries = await Delivery.insertMany([
      ...assignedDeliveries,
      ...extraDeliveries,
    ]);

    console.log('Seed completed successfully:');
    console.log(`- Users: ${users.length} (dispatcher@delivery.com / Dispatch@123, rider@delivery.com / Rider@123)`);
    console.log(`- Riders: ${riders.length} (Rider 1 ID: ${riderOne._id})`);
    console.log(`- Deliveries on ${SEED_DATE}: ${deliveries.length} (10 assigned to Rider 1, 1 pending, 1 delivered)`);
  } finally {
    await mongoose.disconnect();
  }
};

seedDatabase().catch((err) => {
  console.error('Seed failed:', err.message);
  process.exit(1);
});

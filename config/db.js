const dns = require('dns');
const mongoose = require('mongoose');

/**
 * On some Windows setups, Node's c-ares resolver defaults to loopback (127.0.0.1)
 * which causes mongodb+srv:// SRV lookups to fail with ECONNREFUSED.
 * Fall back to public DNS resolvers when only loopback DNS servers are configured.
 */
const ensureValidDnsServers = () => {
  const servers = dns.getServers();
  const hasOnlyLoopback =
    servers.length === 0 ||
    servers.every((addr) => addr === '127.0.0.1' || addr === '::1');

  if (hasOnlyLoopback) {
    dns.setServers(['8.8.8.8', '1.1.1.1']);
  }
};

/**
 * Connect to MongoDB using the MONGO_URI environment variable.
 * Exits the process with a non-zero code if connection fails.
 */
const connectDB = async () => {
  const uri = process.env.MONGO_URI;
  if (!uri) {
    console.error('MongoDB connection error: MONGO_URI is not defined in .env');
    process.exit(1);
  }

  ensureValidDnsServers();

  try {
    const conn = await mongoose.connect(uri);
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
  } catch (err) {
    console.error(`MongoDB connection failed: ${err.message}`);
    process.exit(1);
  }
};

module.exports = connectDB;

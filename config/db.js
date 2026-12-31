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

let connectionPromise = null;

/**
 * Connect to MongoDB using the MONGO_URI environment variable.
 * Reuses an existing connection or in-flight promise (safe for serverless).
 * Exits the process with a non-zero code when exitOnFailure is true.
 */
const connectDB = async ({ exitOnFailure = true } = {}) => {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  const uri = process.env.MONGO_URI;
  if (!uri) {
    const err = new Error('MONGO_URI is not defined in environment variables');
    console.error(`MongoDB connection error: ${err.message}`);
    if (exitOnFailure) {
      process.exit(1);
    }
    throw err;
  }

  ensureValidDnsServers();

  try {
    if (!connectionPromise) {
      connectionPromise = mongoose.connect(uri);
    }
    const conn = await connectionPromise;
    console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
    return conn;
  } catch (err) {
    connectionPromise = null;
    console.error(`MongoDB connection failed: ${err.message}`);
    if (exitOnFailure) {
      process.exit(1);
    }
    throw err;
  }
};

module.exports = connectDB;

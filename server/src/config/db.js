// Connects to MongoDB through Mongoose and reports the connection state.
import mongoose from 'mongoose';

// Reject query objects that contain operators like {"$gt": ""} coming from users
// (a common NoSQL-injection trick). Applies to every query in the app.
mongoose.set('sanitizeFilter', true);
mongoose.set('strictQuery', true);

export async function connectDB(uri) {
  if (!uri) throw new Error('MONGODB_URI is not set. Copy server/.env.example to server/.env.');
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 5000 });
  return mongoose.connection;
}

export async function disconnectDB() {
  await mongoose.disconnect();
}

// readyState: 0 = disconnected, 1 = connected, 2 = connecting, 3 = disconnecting
export function dbStatus() {
  const states = ['disconnected', 'connected', 'connecting', 'disconnecting'];
  return states[mongoose.connection.readyState] || 'unknown';
}

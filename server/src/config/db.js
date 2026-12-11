import mongoose from 'mongoose';

const PLACEHOLDER_TOKENS = [
  '<username>',
  '<password>',
  '<cluster>',
  'placeholder',
  'your_mongodb',
  'example.com',
];

function validateMongoUri(uri) {
  if (!uri || typeof uri !== 'string') {
    return 'MONGODB_URI is missing in server/.env.';
  }
  const trimmed = uri.trim();
  if (!trimmed.startsWith('mongodb://') && !trimmed.startsWith('mongodb+srv://')) {
    return 'MONGODB_URI must start with "mongodb://" or "mongodb+srv://".';
  }
  const lower = trimmed.toLowerCase();
  if (PLACEHOLDER_TOKENS.some((token) => lower.includes(token))) {
    return 'MONGODB_URI in server/.env is still set to a placeholder value.';
  }
  return null;
}

function hasExplicitDbPath(uri) {
  try {
    const afterHost = uri.split('://')[1]?.split('/')[1];
    const dbPart = afterHost ? afterHost.split('?')[0].trim() : '';
    return dbPart.length > 0;
  } catch {
    return false;
  }
}

export async function connectDB() {
  const uri = process.env.MONGODB_URI;
  const validationError = validateMongoUri(uri);

  if (validationError) {
    console.error(`\n[ShelfSync DB Error] ${validationError}`);
    console.error('Please paste a valid MongoDB connection string into server/.env (MONGODB_URI=...) and restart the server.\n');
    process.exit(1);
  }

  try {
    const options = hasExplicitDbPath(uri) ? {} : { dbName: 'shelfsync' };
    const conn = await mongoose.connect(uri, options);
    console.log(`[ShelfSync DB] Connected to MongoDB (${conn.connection.host}/${conn.connection.name})`);
    return conn;
  } catch (err) {
    console.error(`\n[ShelfSync DB Error] Could not connect to MongoDB: ${err.message}`);
    console.error('Verify your network access and MONGODB_URI in server/.env.\n');
    process.exit(1);
  }
}

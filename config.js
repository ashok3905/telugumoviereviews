// Database Configuration
// Supports both MySQL (local) and PostgreSQL (production)

module.exports = {
  database: {
    // PostgreSQL configuration for production (Render)
    connectionString: process.env.DATABASE_URL,
    
    // MySQL configuration for local development
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || 'Ashok3905@',
    database: process.env.DB_NAME || 'movie_review_db',
    port: process.env.DB_PORT || (process.env.NODE_ENV === 'production' ? 5432 : 3306),
    
    // Connection pool settings
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    
    // SSL configuration for production PostgreSQL
    ssl: process.env.NODE_ENV === 'production' ? {
      rejectUnauthorized: false  // Required for Render PostgreSQL
    } : false
  },

  session: {
    secret: process.env.SESSION_SECRET || 'movie-review-secret-key-2024',
    resave: false,
    saveUninitialized: false,
    cookie: {
      maxAge: 24 * 60 * 60 * 1000, // 24 hours
      secure: process.env.NODE_ENV === 'production', // HTTPS only in production
      httpOnly: true // Prevent XSS attacks
    }
  },

  server: {
    port: process.env.PORT || 3000
  },

  // Database type detection
  isDevelopment: process.env.NODE_ENV !== 'production',
  isProduction: process.env.NODE_ENV === 'production',
  
  // Database driver selection
  dbType: process.env.NODE_ENV === 'production' ? 'postgresql' : 'mysql'
};


// Load environment variables FIRST
require('dotenv').config();

const express = require('express');
const { Pool } = require('pg');
const bcrypt = require('bcrypt');
const session = require('express-session');
const multer = require('multer');
const path = require('path');
const fs = require('fs');

const app = express();

// ============ UPLOADS DIRECTORY (ROOT FOLDER) ============
// Changed from: path.join(__dirname, 'public', 'uploads')
const uploadsDir = path.join(__dirname, 'uploads');
if (!fs.existsSync(uploadsDir)) {
    fs.mkdirSync(uploadsDir, { recursive: true });
}

// ============ DATABASE CONNECTION (PostgreSQL) ============
let pool;

async function initDatabase() {
    try {
        // Create PostgreSQL connection pool
        pool = new Pool({
            connectionString: process.env.DATABASE_URL,
            ssl: {
                rejectUnauthorized: false
            }
        });

        // Test connection
        const result = await pool.query('SELECT NOW()');
        console.log('✅ Database connected successfully!', result.rows[0]);

        // Create tables if not exist
        await pool.query(`
            CREATE TABLE IF NOT EXISTS users (
                id SERIAL PRIMARY KEY,
                email VARCHAR(255) UNIQUE NOT NULL,
                password VARCHAR(255) NOT NULL,
                name VARCHAR(255) NOT NULL,
                is_admin BOOLEAN DEFAULT false,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS movies (
                id SERIAL PRIMARY KEY,
                title VARCHAR(255) NOT NULL,
                image VARCHAR(255),
                admin_review TEXT,
                actors_rating DECIMAL(3,2),
                production_rating DECIMAL(3,2),
                story_rating DECIMAL(3,2),
                music_rating DECIMAL(3,2),
                overall_rating DECIMAL(3,2),
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        await pool.query(`
            CREATE TABLE IF NOT EXISTS user_reviews (
                id SERIAL PRIMARY KEY,
                movie_id INTEGER REFERENCES movies(id) ON DELETE CASCADE,
                user_id INTEGER REFERENCES users(id) ON DELETE CASCADE,
                opinion TEXT NOT NULL,
                created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
            )
        `);

        // Create admin user if not exists
        const adminEmail = 'chagamreddyashokkumar@gmail.com';
        const adminPassword = 'Ashok3905@';
        const hashedPassword = await bcrypt.hash(adminPassword, 10);

        await pool.query(
            `INSERT INTO users (email, password, name, is_admin)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT (email) DO NOTHING`,
            [adminEmail, hashedPassword, 'Ashok Kumar', true]
        );
        console.log('✅ Admin user initialized');
        
    } catch (error) {
        console.error('❌ Database connection failed:', error);
        console.error('Connection string:', process.env.DATABASE_URL?.substring(0, 50) + '...');
        process.exit(1);
    }
}

// ============ MIDDLEWARE ============
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Serve static files from ROOT directory
app.use(express.static(__dirname));

// Serve uploads folder explicitly
app.use('/uploads', express.static(uploadsDir));

app.use(session({
    secret: process.env.SESSION_SECRET || 'movie-review-secret-key-2024',
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 24 * 60 * 60 * 1000, // 24 hours
        secure: process.env.NODE_ENV === 'production',
        httpOnly: true
    }
}));

// ============ MULTER CONFIGURATION ============
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, uploadsDir); // Saves to 'uploads' folder in root
    },
    filename: (req, file, cb) => {
        const uniqueName = Date.now() + '-' + Math.round(Math.random() * 1E9) + path.extname(file.originalname);
        cb(null, uniqueName);
    }
});

const upload = multer({
    storage: storage,
    limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
    fileFilter: (req, file, cb) => {
        const allowedMimes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/bmp'];
        const extname = path.extname(file.originalname).toLowerCase();
        const allowedExts = ['.jpg', '.jpeg', '.png', '.gif', '.webp', '.bmp'];
        
        const mimeValid = allowedMimes.includes(file.mimetype);
        const extValid = allowedExts.includes(extname);
        
        console.log('📁 File Upload Check:');
        console.log('  Filename:', file.originalname);
        console.log('  MIME:', file.mimetype, mimeValid ? '✓' : '✗');
        console.log('  Extension:', extname, extValid ? '✓' : '✗');
        
        if (mimeValid && extValid) {
            return cb(null, true);
        }
        
        const error = new Error(`Invalid file: ${file.originalname}. Only JPG, PNG, GIF, WEBP images allowed.`);
        cb(error);
    }
});

// ============ AUTHENTICATION MIDDLEWARE ============
const isAuthenticated = (req, res, next) => {
    if (req.session.userId) {
        next();
    } else {
        res.status(401).json({ error: 'Not authenticated' });
    }
};

const isAdmin = (req, res, next) => {
    if (req.session.userId && req.session.isAdmin) {
        next();
    } else {
        res.status(403).json({ error: 'Admin access required' });
    }
};

// ============ WEB PAGE ROUTES ============
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, 'index.html'));
});

app.get('/admin', (req, res) => {
    res.sendFile(path.join(__dirname, 'admin.html'));
});

app.get('/login', (req, res) => {
    res.sendFile(path.join(__dirname, 'login.html'));
});

app.get('/dashboard', (req, res) => {
    res.sendFile(path.join(__dirname, 'dashboard.html'));
});

// ============ AUTHENTICATION ROUTES ============
app.post('/api/register', async (req, res) => {
    try {
        const { email, password, name } = req.body;
        
        if (!email || !password || !name) {
            return res.status(400).json({ error: 'All fields are required' });
        }
        
        if (password.length < 6) {
            return res.status(400).json({ error: 'Password must be at least 6 characters' });
        }
        
        const hashedPassword = await bcrypt.hash(password, 10);
        
        await pool.query(
            'INSERT INTO users (email, password, name, is_admin) VALUES ($1, $2, $3, $4)',
            [email, hashedPassword, name, false]
        );
        
        console.log('✅ New user registered:', email);
        res.json({ message: 'Registration successful! Please login.' });
        
    } catch (error) {
        if (error.code === '23505') {
            res.status(400).json({ error: 'Email already exists' });
        } else {
            console.error('Registration error:', error);
            res.status(500).json({ error: 'Registration failed' });
        }
    }
});

app.post('/api/login', async (req, res) => {
    try {
        const { email, password } = req.body;
        
        if (!email || !password) {
            return res.status(400).json({
                error: 'Please fill in all fields',
                errorType: 'validation'
            });
        }
        
        const result = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
        
        if (result.rows.length === 0) {
            return res.status(404).json({
                error: 'You are a new user! Please create an account before logging in.',
                errorType: 'user_not_found',
                suggestion: 'Click on "Create Account" to register'
            });
        }
        
        const user = result.rows[0];
        const validPassword = await bcrypt.compare(password, user.password);
        
        if (!validPassword) {
            return res.status(401).json({
                error: 'Email is correct, but password is incorrect. Please try again.',
                errorType: 'wrong_password',
                suggestion: 'Forgot password? Contact admin'
            });
        }
        
        req.session.userId = user.id;
        req.session.userName = user.name;
        req.session.isAdmin = user.is_admin;
        
        console.log('✅ User logged in:', email, user.is_admin ? '(Admin)' : '(User)');
        
        res.json({
            success: true,
            message: 'Login successful! Redirecting...',
            user: {
                id: user.id,
                name: user.name,
                email: user.email,
                isAdmin: user.is_admin
            }
        });
        
    } catch (error) {
        console.error('Login error:', error);
        res.status(500).json({
            error: 'Something went wrong. Please try again later.',
            errorType: 'server_error'
        });
    }
});

app.post('/api/logout', (req, res) => {
    const userName = req.session.userName;
    req.session.destroy((err) => {
        if (err) {
            console.error('Logout error:', err);
            return res.status(500).json({ error: 'Logout failed' });
        }
        console.log('✅ User logged out:', userName);
        res.json({ message: 'Logged out successfully' });
    });
});

app.get('/api/auth/check', (req, res) => {
    if (req.session.userId) {
        res.json({
            authenticated: true,
            user: {
                id: req.session.userId,
                name: req.session.userName,
                isAdmin: req.session.isAdmin
            }
        });
    } else {
        res.json({ authenticated: false });
    }
});

// ============ MOVIE ROUTES ============
app.get('/api/movies', async (req, res) => {
    try {
        const result = await pool.query('SELECT * FROM movies ORDER BY created_at DESC');
        console.log(`📽️ Fetched ${result.rows.length} movies`);
        res.json(result.rows);
    } catch (error) {
        console.error('Get movies error:', error);
        res.status(500).json({ error: 'Failed to fetch movies' });
    }
});

app.get('/api/movies/:id', async (req, res) => {
    try {
        const movieResult = await pool.query('SELECT * FROM movies WHERE id = $1', [req.params.id]);
        
        if (movieResult.rows.length === 0) {
            return res.status(404).json({ error: 'Movie not found' });
        }
        
        const reviewsResult = await pool.query(
            `SELECT ur.*, u.name as user_name, ur.opinion
             FROM user_reviews ur
             JOIN users u ON ur.user_id = u.id
             WHERE ur.movie_id = $1
             ORDER BY ur.created_at DESC`,
            [req.params.id]
        );
        
        console.log(`📽️ Fetched movie: ${movieResult.rows[0].title} with ${reviewsResult.rows.length} reviews`);
        
        res.json({
            movie: movieResult.rows[0],
            reviews: reviewsResult.rows
        });
    } catch (error) {
        console.error('Get movie error:', error);
        res.status(500).json({ error: 'Failed to fetch movie' });
    }
});

app.post('/api/movies', isAdmin, upload.single('image'), async (req, res) => {
    try {
        const { title, review, actorsRating, productionRating, storyRating, musicRating } = req.body;
        
        if (!title || !review) {
            return res.status(400).json({ error: 'Title and review are required' });
        }
        
        if (!req.file) {
            return res.status(400).json({ error: 'Movie image is required' });
        }
        
        if (!actorsRating || !productionRating || !storyRating || !musicRating) {
            return res.status(400).json({ error: 'All ratings are required' });
        }
        
        // Store only filename, NOT full path
        const imagePath = req.file.filename;
        
        const overallRating = (
            parseFloat(actorsRating) +
            parseFloat(productionRating) +
            parseFloat(storyRating) +
            parseFloat(musicRating)
        ) / 4;
        
        const result = await pool.query(
            `INSERT INTO movies (title, image, admin_review, actors_rating, production_rating,
             story_rating, music_rating, overall_rating)
             VALUES ($1, $2, $3, $4, $5, $6, $7, $8) RETURNING id`,
            [title, imagePath, review, actorsRating, productionRating, storyRating, musicRating, overallRating]
        );
        
        console.log('✅ Movie added:', title, `(ID: ${result.rows[0].id})`);
        
        res.json({
            message: 'Movie added successfully',
            movieId: result.rows[0].id
        });
        
    } catch (error) {
        console.error('Add movie error:', error);
        
        // Delete uploaded file if database insert fails
        if (req.file) {
            const filePath = path.join(uploadsDir, req.file.filename);
            if (fs.existsSync(filePath)) {
                fs.unlinkSync(filePath);
                console.log('🗑️ Deleted orphaned file:', req.file.filename);
            }
        }
        
        res.status(500).json({
            error: 'Failed to add movie',
            details: error.message
        });
    }
});

app.put('/api/movies/:id', isAdmin, upload.single('image'), async (req, res) => {
    try {
        const { title, review, actorsRating, productionRating, storyRating, musicRating } = req.body;
        
        const overallRating = (
            parseFloat(actorsRating) +
            parseFloat(productionRating) +
            parseFloat(storyRating) +
            parseFloat(musicRating)
        ) / 4;
        
        let updateQuery = `UPDATE movies SET title = $1, admin_review = $2, actors_rating = $3,
                          production_rating = $4, story_rating = $5, music_rating = $6, overall_rating = $7`;
        let queryParams = [title, review, actorsRating, productionRating, storyRating, musicRating, overallRating];
        let paramCount = 7;
        
        if (req.file) {
            // Delete old image
            const oldMovieResult = await pool.query('SELECT image FROM movies WHERE id = $1', [req.params.id]);
            if (oldMovieResult.rows.length > 0 && oldMovieResult.rows[0].image) {
                const oldImagePath = path.join(uploadsDir, oldMovieResult.rows[0].image);
                if (fs.existsSync(oldImagePath)) {
                    fs.unlinkSync(oldImagePath);
                    console.log('🗑️ Deleted old image:', oldMovieResult.rows[0].image);
                }
            }
            
            paramCount++;
            updateQuery += `, image = $${paramCount}`;
            queryParams.push(req.file.filename);
        }
        
        paramCount++;
        updateQuery += ` WHERE id = $${paramCount}`;
        queryParams.push(req.params.id);
        
        await pool.query(updateQuery, queryParams);
        console.log('✅ Movie updated:', title, `(ID: ${req.params.id})`);
        
        res.json({ message: 'Movie updated successfully' });
        
    } catch (error) {
        console.error('Update movie error:', error);
        res.status(500).json({ error: 'Failed to update movie' });
    }
});

app.delete('/api/movies/:id', isAdmin, async (req, res) => {
    try {
        const movieResult = await pool.query('SELECT image, title FROM movies WHERE id = $1', [req.params.id]);
        
        if (movieResult.rows.length > 0) {
            // Delete image file
            const imagePath = path.join(uploadsDir, movieResult.rows[0].image);
            if (fs.existsSync(imagePath)) {
                fs.unlinkSync(imagePath);
                console.log('🗑️ Deleted image:', movieResult.rows[0].image);
            }
            
            // Delete from database
            await pool.query('DELETE FROM movies WHERE id = $1', [req.params.id]);
            console.log('✅ Movie deleted:', movieResult.rows[0].title, `(ID: ${req.params.id})`);
            
            res.json({ message: 'Movie deleted successfully' });
        } else {
            res.status(404).json({ error: 'Movie not found' });
        }
        
    } catch (error) {
        console.error('Delete movie error:', error);
        res.status(500).json({ error: 'Failed to delete movie' });
    }
});

// ============ REVIEW ROUTES ============
app.post('/api/reviews', isAuthenticated, async (req, res) => {
    try {
        const { movieId, opinion, reviewText } = req.body;
        const reviewContent = reviewText || opinion;
        
        if (!movieId) {
            return res.status(400).json({ error: 'Movie ID is required' });
        }
        
        if (!reviewContent || reviewContent.trim().length === 0) {
            return res.status(400).json({ error: 'Review cannot be empty' });
        }
        
        if (reviewContent.trim().length < 10) {
            return res.status(400).json({ error: 'Review must be at least 10 characters' });
        }
        
        await pool.query(
            'INSERT INTO user_reviews (movie_id, user_id, opinion) VALUES ($1, $2, $3)',
            [movieId, req.session.userId, reviewContent]
        );
        
        console.log('✅ Review posted by', req.session.userName, 'for movie ID:', movieId);
        res.json({ message: 'Review added successfully' });
        
    } catch (error) {
        console.error('Add review error:', error);
        res.status(500).json({
            error: 'Failed to add review',
            details: error.message
        });
    }
});

app.get('/api/reviews', async (req, res) => {
    try {
        const { movieId } = req.query;
        
        if (!movieId) {
            return res.status(400).json({ error: 'Movie ID is required' });
        }
        
        const result = await pool.query(
            `SELECT ur.*, u.name as user_name, ur.opinion
             FROM user_reviews ur
             JOIN users u ON ur.user_id = u.id
             WHERE ur.movie_id = $1
             ORDER BY ur.created_at DESC`,
            [movieId]
        );
        
        console.log(`💬 Fetched ${result.rows.length} reviews for movie ID: ${movieId}`);
        res.json({ reviews: result.rows });
        
    } catch (error) {
        console.error('Get reviews error:', error);
        res.status(500).json({ error: 'Failed to fetch reviews' });
    }
});

// ============ STATS ROUTES ============
app.get('/api/stats/users', async (req, res) => {
    try {
        const result = await pool.query('SELECT COUNT(*) as count FROM users WHERE is_admin = false');
        res.json({ count: parseInt(result.rows[0].count) });
    } catch (error) {
        console.error('Get users stats error:', error);
        res.json({ count: 0 });
    }
});

app.get('/api/stats/reviews', async (req, res) => {
    try {
        const result = await pool.query('SELECT COUNT(*) as count FROM user_reviews');
        res.json({ count: parseInt(result.rows[0].count) });
    } catch (error) {
        console.error('Get reviews stats error:', error);
        res.json({ count: 0 });
    }
});

// ============ ERROR HANDLING ============
app.use((error, req, res, next) => {
    if (error instanceof multer.MulterError) {
        if (error.code === 'LIMIT_FILE_SIZE') {
            return res.status(400).json({ error: 'File size too large. Maximum 10MB allowed.' });
        }
        return res.status(400).json({ error: error.message });
    } else if (error) {
        console.error('❌ Error:', error.message);
        return res.status(400).json({ error: error.message });
    }
    next();
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Route not found' });
});

// ============ START SERVER ============
initDatabase().then(() => {
    const PORT = process.env.PORT || 3000;
    app.listen(PORT, '0.0.0.0', () => {
        console.log('\n' + '='.repeat(60));
        console.log('🚀 Movie Review Server Started Successfully!');
        console.log('='.repeat(60));
        console.log(`🌐 Server running at: http://localhost:${PORT}`);
        console.log(`🏠 Homepage: http://localhost:${PORT}`);
        console.log(`👨‍💼 Admin Panel: http://localhost:${PORT}/admin`);
        console.log(`🔐 Login Page: http://localhost:${PORT}/login`);
        console.log(`📊 Dashboard: http://localhost:${PORT}/dashboard`);
        console.log('='.repeat(60));
        console.log('📁 Uploads directory:', uploadsDir);
        console.log('✅ Ready to accept requests!\n');
    });
});

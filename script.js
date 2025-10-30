// ===== GLOBAL VARIABLES =====
let currentUser = null;
let allMovies = [];

// ===== NOTIFICATION SYSTEM =====
function showNotification(message, type = 'info') {
    const existing = document.querySelector('.notification');
    if (existing) {
        existing.remove();
    }

    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    
    let icon = '';
    switch(type) {
        case 'success':
            icon = '✓';
            break;
        case 'error':
            icon = '✕';
            break;
        case 'warning':
            icon = '⚠';
            break;
        case 'info':
            icon = 'ℹ';
            break;
    }
    
    notification.innerHTML = `
        <span class="notification-icon">${icon}</span>
        <span>${message}</span>
    `;
    
    document.body.appendChild(notification);
    
    setTimeout(() => {
        notification.remove();
    }, 3000);
}

// ===== CHECK AUTHENTICATION =====
async function checkAuth() {
    try {
        const response = await fetch('/api/auth/check');
        const data = await response.json();
        
        if (data.authenticated) {
            currentUser = data.user;
            updateNavbar();
            return true;
        } else {
            currentUser = null;
            updateNavbar();
            return false;
        }
    } catch (error) {
        console.error('Auth check failed:', error);
        return false;
    }
}

// ===== CHECK ADMIN AUTHENTICATION =====
async function checkAdminAuth() {
    const isAuth = await checkAuth();
    
    if (!isAuth || !currentUser.isAdmin) {
        showNotification('Access denied. Admin only!', 'error');
        setTimeout(() => {
            window.location.href = 'login.html';
        }, 1500);
        return false;
    }
    
    const adminNameEl = document.getElementById('adminName');
    if (adminNameEl) {
        adminNameEl.textContent = currentUser.name;
    }
    
    return true;
}

// ===== UPDATE NAVBAR =====
function updateNavbar() {
    const userNameEl = document.getElementById('userName');
    const loginBtn = document.getElementById('loginBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    const adminBtn = document.getElementById('adminBtn');
    
    if (currentUser) {
        if (userNameEl) userNameEl.textContent = `Hello, ${currentUser.name}`;
        if (userNameEl) userNameEl.style.display = 'inline-block';
        if (loginBtn) loginBtn.style.display = 'none';
        if (logoutBtn) logoutBtn.style.display = 'inline-block';
        
        if (adminBtn) {
            adminBtn.style.display = currentUser.isAdmin ? 'inline-block' : 'none';
        }
    } else {
        if (userNameEl) userNameEl.style.display = 'none';
        if (loginBtn) loginBtn.style.display = 'inline-block';
        if (logoutBtn) logoutBtn.style.display = 'none';
        if (adminBtn) adminBtn.style.display = 'none';
    }
}

// ===== LOGOUT FUNCTION =====
async function logout() {
    try {
        const response = await fetch('/api/logout', {
            method: 'POST'
        });
        
        if (response.ok) {
            currentUser = null;
            showNotification('Logged out successfully!', 'success');
            setTimeout(() => {
                window.location.href = 'index.html';
            }, 1000);
        }
    } catch (error) {
        showNotification('Logout failed', 'error');
    }
}

// ===== LOAD MOVIES =====
async function loadMovies() {
    const moviesGrid = document.getElementById('moviesGrid');
    const loadingState = document.getElementById('loadingState');
    const emptyState = document.getElementById('emptyState');
    
    if (!moviesGrid) return;
    
    if (loadingState) loadingState.style.display = 'block';
    if (emptyState) emptyState.style.display = 'none';
    moviesGrid.style.display = 'none';
    
    try {
        const response = await fetch('/api/movies');
        const movies = await response.json();
        
        if (loadingState) loadingState.style.display = 'none';
        
        if (movies && movies.length > 0) {
            allMovies = movies;
            displayMovies(movies);
            moviesGrid.style.display = 'grid';
        } else {
            if (emptyState) emptyState.style.display = 'block';
        }
    } catch (error) {
        console.error('Failed to load movies:', error);
        if (loadingState) loadingState.style.display = 'none';
        if (emptyState) emptyState.style.display = 'block';
        showNotification('Failed to load movies', 'error');
    }
}

// ===== DISPLAY MOVIES =====
function displayMovies(movies) {
    const moviesGrid = document.getElementById('moviesGrid');
    if (!moviesGrid) return;
    
    moviesGrid.innerHTML = '';
    
    movies.forEach((movie, index) => {
        const overallRating = calculateOverallRating(movie);
        
        const movieCard = document.createElement('div');
        movieCard.className = 'movie-card';
        movieCard.style.animationDelay = `${index * 0.1}s`;
        movieCard.onclick = () => openMovieModal(movie);
        
        // Fix image path
        const imagePath = movie.image.startsWith('/uploads/') ? movie.image : `/uploads/${movie.image}`;
        
        movieCard.innerHTML = `
            <div class="movie-image">
                <img src="${imagePath}" alt="${movie.title}">
                <div class="movie-rating">
                    <span class="rating-star">⭐</span>
                    <span class="rating-value">${overallRating}</span>
                </div>
            </div>
            <div class="movie-info">
                <h3 class="movie-title">${movie.title}</h3>
                <div class="movie-ratings">
                    <div class="rating-item">
                        <span class="rating-label">🎭 Actors</span>
                        <span class="rating-score">${movie.actors_rating}/10</span>
                    </div>
                    <div class="rating-item">
                        <span class="rating-label">🎬 Production</span>
                        <span class="rating-score">${movie.production_rating}/10</span>
                    </div>
                    <div class="rating-item">
                        <span class="rating-label">📖 Story</span>
                        <span class="rating-score">${movie.story_rating}/10</span>
                    </div>
                    <div class="rating-item">
                        <span class="rating-label">🎵 Music</span>
                        <span class="rating-score">${movie.music_rating}/10</span>
                    </div>
                </div>
            </div>
        `;
        
        moviesGrid.appendChild(movieCard);
    });
}

// ===== CALCULATE OVERALL RATING =====
function calculateOverallRating(movie) {
    const avg = (
        parseFloat(movie.actors_rating) +
        parseFloat(movie.production_rating) +
        parseFloat(movie.story_rating) +
        parseFloat(movie.music_rating)
    ) / 4;
    return avg.toFixed(1);
}

// ===== OPEN MOVIE MODAL =====
async function openMovieModal(movie) {
    const modal = document.getElementById('movieModal');
    if (!modal) return;
    
    const overallRating = calculateOverallRating(movie);
    
    // Load reviews for this movie
    let reviews = [];
    try {
        const response = await fetch(`/api/reviews?movieId=${movie.id}`);
        const data = await response.json();
        reviews = data.reviews || [];
    } catch (error) {
        console.error('Failed to load reviews:', error);
    }
    
    // Build reviews HTML
    let reviewsHTML = '';
    if (reviews.length > 0) {
        reviews.forEach(review => {
            const reviewDate = new Date(review.created_at).toLocaleDateString();
            // Use review_text column
            const reviewText = review.review_text || review.opinion || '';
            reviewsHTML += `
                <div class="user-review-card">
                    <div class="review-header">
                        <span class="review-author">${review.user_name}</span>
                        <span class="review-date">${reviewDate}</span>
                    </div>
                    <p class="review-text">${reviewText}</p>
                </div>
            `;
        });
    } else {
        reviewsHTML = '<p style="text-align: center; color: rgba(255,255,255,0.5);">No reviews yet. Be the first to share your opinion!</p>';
    }
    
    // Fix image path
    const imagePath = movie.image.startsWith('/uploads/') ? movie.image : `/uploads/${movie.image}`;
    
    modal.innerHTML = `
        <div class="modal-content">
            <span class="modal-close" onclick="closeMovieModal()">×</span>
            
            <div class="movie-detail-header">
                <img src="${imagePath}" alt="${movie.title}" class="detail-image">
                <div class="detail-info">
                    <h2>${movie.title}</h2>
                    <div class="overall-rating">
                        <span class="rating-star">⭐</span>
                        <span class="rating-value">${overallRating}</span>
                        <span style="margin-left: 10px; color: rgba(255,255,255,0.7);">/10</span>
                    </div>
                </div>
            </div>
            
            <div class="rating-breakdown">
                <h3>Rating Breakdown</h3>
                <div class="rating-bar">
                    <span class="bar-label">🎭 Actors</span>
                    <div class="bar">
                        <div class="bar-fill" style="width: ${movie.actors_rating * 10}%"></div>
                    </div>
                    <span class="bar-value">${movie.actors_rating}/10</span>
                </div>
                <div class="rating-bar">
                    <span class="bar-label">🎬 Production</span>
                    <div class="bar">
                        <div class="bar-fill" style="width: ${movie.production_rating * 10}%"></div>
                    </div>
                    <span class="bar-value">${movie.production_rating}/10</span>
                </div>
                <div class="rating-bar">
                    <span class="bar-label">📖 Story</span>
                    <div class="bar">
                        <div class="bar-fill" style="width: ${movie.story_rating * 10}%"></div>
                    </div>
                    <span class="bar-value">${movie.story_rating}/10</span>
                </div>
                <div class="rating-bar">
                    <span class="bar-label">🎵 Music</span>
                    <div class="bar">
                        <div class="bar-fill" style="width: ${movie.music_rating * 10}%"></div>
                    </div>
                    <span class="bar-value">${movie.music_rating}/10</span>
                </div>
            </div>
            
            <div class="admin-review">
                <h3>Admin Review</h3>
                <p>${movie.admin_review || movie.review}</p>
            </div>
            
            <div class="review-section">
                <h3>Share Your Opinion</h3>
                ${currentUser ? `
                    <textarea id="userReviewInput" placeholder="What did you think about this movie?" rows="4"></textarea>
                    <button class="btn btn-primary" onclick="submitReview(${movie.id})">Post Review</button>
                ` : `
                    <p style="text-align: center; padding: 20px;">
                        <a href="login.html" class="btn btn-primary">Login to share your opinion</a>
                    </p>
                `}
            </div>
            
            <div class="user-reviews">
                <h3>User Reviews (${reviews.length})</h3>
                ${reviewsHTML}
            </div>
        </div>
    `;
    
    modal.style.display = 'flex';
    
    modal.onclick = function(event) {
        if (event.target === modal) {
            closeMovieModal();
        }
    };
}

// ===== CLOSE MOVIE MODAL =====
function closeMovieModal() {
    const modal = document.getElementById('movieModal');
    if (modal) {
        modal.style.display = 'none';
    }
}

// ===== SUBMIT REVIEW =====
// 🔧 CRITICAL FIX: Use 'reviewText' to match server expectation
async function submitReview(movieId) {
    const reviewInput = document.getElementById('userReviewInput');
    const reviewText = reviewInput.value.trim();
    
    if (!reviewText) {
        showNotification('Please write a review', 'warning');
        return;
    }
    
    if (!currentUser) {
        showNotification('Please login first', 'error');
        return;
    }
    
    try {
        const response = await fetch('/api/reviews', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            body: JSON.stringify({
                movieId: movieId,
                reviewText: reviewText  // Server now accepts this
            })
        });
        
        const data = await response.json();
        
        if (response.ok) {
            showNotification('Review posted successfully!', 'success');
            reviewInput.value = '';
            
            // Reload the movie modal to show new review
            const movie = allMovies.find(m => m.id === movieId);
            if (movie) {
                setTimeout(() => {
                    openMovieModal(movie);
                }, 500);
            }
        } else {
            showNotification(data.error || 'Failed to post review', 'error');
        }
    } catch (error) {
        console.error('Submit review error:', error);
        showNotification('Failed to post review', 'error');
    }
}

// ===== LOGOUT BUTTON EVENT =====
document.addEventListener('DOMContentLoaded', () => {
    // Attach logout button handler
    const logoutBtn = document.getElementById('logoutBtn');
    if (logoutBtn) {
        logoutBtn.addEventListener('click', logout);
    }
    
    // Check authentication and load movies on home page
    const moviesGrid = document.getElementById('moviesGrid');
    if (moviesGrid) {
        checkAuth().then(() => {
            loadMovies();
        });
    }
    
    // Close modal with Escape key
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            closeMovieModal();
        }
    });
});

// ===== PREVENT BACK BUTTON AFTER LOGOUT =====
window.addEventListener('pageshow', function(event) {
    if (event.persisted) {
        window.location.reload();
    }
});
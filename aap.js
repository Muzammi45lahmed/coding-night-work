  // ========== STATE MANAGEMENT ==========
        let currentUser = JSON.parse(localStorage.getItem('ms_currentUser')) || null;
        let users = JSON.parse(localStorage.getItem('ms_users')) || [];
        let posts = JSON.parse(localStorage.getItem('ms_posts')) || [];
        let currentTheme = localStorage.getItem('ms_theme') || 'light';

        let searchTerm = '';
        let sortBy = 'latest';

        // ========== DOM ELEMENTS ==========
        const authSection = document.getElementById('auth-section');
        const appSection = document.getElementById('app-section');
        const mainHeader = document.getElementById('main-header');
        const loginFormBox = document.getElementById('login-form-box');
        const signupFormBox = document.getElementById('signup-form-box');
        const welcomeMsg = document.getElementById('welcome-msg');
        const postsFeed = document.getElementById('posts-feed');
        const searchInput = document.getElementById('search-bar');
        const sortSelect = document.getElementById('sort-select');
        const toastContainer = document.getElementById('toast-container');

        // ========== INITIALIZATION ==========
        function init() {
            applyTheme(currentTheme);
            checkLoginStatus();
            if (currentUser) {
                renderFeed();
            }
            setupEventListeners();
        }

        // ========== TOAST NOTIFICATION ==========
        function showToast(message, isError = false) {
            const toast = document.createElement('div');
            toast.className = 'toast';
            toast.innerHTML = `${isError ? '⚠️' : '✅'} <span>${message}</span>`;
            toastContainer.appendChild(toast);
            
            // Trigger reflow for transition
            void toast.offsetWidth; 
            toast.classList.add('show');

            setTimeout(() => {
                toast.classList.remove('show');
                setTimeout(() => {
                    toastContainer.removeChild(toast);
                }, 300);
            }, 3000);
        }


        // ========== AUTHENTICATION ==========
        function checkLoginStatus() {
            if (currentUser) {
                authSection.classList.add('hidden');
                appSection.classList.remove('hidden');
                mainHeader.classList.remove('hidden');
                welcomeMsg.textContent = currentUser.name;
            } else {
                authSection.classList.remove('hidden');
                appSection.classList.add('hidden');
                mainHeader.classList.add('hidden');
                toggleAuthMode('login');
            }
        }

        function toggleAuthMode(mode) {
            loginFormBox.classList.add('hidden');
            signupFormBox.classList.add('hidden');
            if (mode === 'signup') {
                signupFormBox.classList.remove('hidden');
            } else {
                loginFormBox.classList.remove('hidden');
            }
        }

        function handleSignup(e) {
            e.preventDefault();
            const name = document.getElementById('signup-name').value.trim();
            const email = document.getElementById('signup-email').value.trim().toLowerCase();
            const pass = document.getElementById('signup-pass').value;

            if (!name || !email || !pass) return showToast("All fields required", true);

            if (users.find(u => u.email === email)) {
                showToast('Email already exists!', true);
                return;
            }

            const newUser = { name, email, pass };
            users.push(newUser);
            localStorage.setItem('ms_users', JSON.stringify(users));
            
            currentUser = newUser;
            localStorage.setItem('ms_currentUser', JSON.stringify(currentUser));
            document.getElementById('signup-form').reset();
            checkLoginStatus();
            renderFeed();
            showToast(`Welcome, ${name}!`);
        }

        function handleLogin(e) {
            e.preventDefault();
            const email = document.getElementById('login-email').value.trim().toLowerCase();
            const pass = document.getElementById('login-pass').value;

            const user = users.find(u => u.email === email && u.pass === pass);

            if (user) {
                currentUser = user;
                localStorage.setItem('ms_currentUser', JSON.stringify(currentUser));
                document.getElementById('login-form').reset();
                checkLoginStatus();
                renderFeed();
                showToast("Welcome back!");
            } else {
                showToast('Invalid credentials', true);
            }
        }

        function handleLogout() {
            currentUser = null;
            localStorage.removeItem('ms_currentUser');
            checkLoginStatus();
            showToast("Logged out successfully");
        }


        // ========== POSTS FUNCTIONALITY ==========
        function createPost() {
            const textInput = document.getElementById('create-post-textarea');
            const imageInput = document.getElementById('create-post-image');
            const text = textInput.value.trim();
            const imageUrl = imageInput.value.trim();

            if (!text && !imageUrl) {
                showToast("Cannot post empty content", true);
                textInput.focus();
                return;
            }

            const newPost = {
                id: Date.now().toString(),
                authorName: currentUser.name,
                authorEmail: currentUser.email,
                text: text,
                imageUrl: imageUrl,
                timestamp: new Date().toISOString(),
                likedBy: []
            };

            posts.unshift(newPost);
            savePosts();
            renderFeed();
            showToast("Post created!");

            textInput.value = '';
            imageInput.value = '';
        }

        function deletePost(postId) {
            if(confirm("Permanently delete this post?")) {
                posts = posts.filter(post => post.id !== postId);
                savePosts();
                renderFeed();
                showToast("Post deleted.");
            }
        }

        function toggleLike(postId) {
            const post = posts.find(p => p.id === postId);
            if (!post) return;

            const userIndex = post.likedBy.indexOf(currentUser.email);
            if (userIndex === -1) {
                post.likedBy.push(currentUser.email);
            } else {
                post.likedBy.splice(userIndex, 1);
            }
            savePosts();
            renderFeed(); 
        }

        // --- NEW SHARE FUNCTIONALITY ---
        async function sharePost(postId) {
            const post = posts.find(p => p.id === postId);
            if (!post) return;

            const shareData = {
                title: `Post by ${post.authorName}`,
                text: `${post.text || 'Check out this post!'} \n\n(Shared via SocialPro)`,
                url: window.location.href // In a real app, this would be the specific post URL
            };

            // Try native share API first (works well on mobile)
            if (navigator.share && navigator.canShare(shareData)) {
                try {
                    await navigator.share(shareData);
                    showToast("Thanks for sharing!");
                } catch (err) {
                    console.log('Share dialog closed or failed');
                }
            } else {
                // Fallback: Copy text to clipboard for desktop
                try {
                    await navigator.clipboard.writeText(shareData.text + (post.imageUrl ? `\nImage: ${post.imageUrl}` : ''));
                    showToast("Post text copied to clipboard! 📋");
                } catch (err) {
                    showToast("Failed to copy to clipboard", true);
                }
            }
        }

        // ========== FEED & RENDERING ==========
        function getInitials(name) {
            return name.split(' ').map(word => word[0]).join('').toUpperCase().substring(0, 2);
        }

        function timeAgo(date) {
            const seconds = Math.floor((new Date() - date) / 1000);
            let interval = seconds / 31536000;
            if (interval > 1) return Math.floor(interval) + "y";
            interval = seconds / 2592000;
            if (interval > 1) return Math.floor(interval) + "mo";
            interval = seconds / 86400;
            if (interval > 1) return Math.floor(interval) + "d";
            interval = seconds / 3600;
            if (interval > 1) return Math.floor(interval) + "h";
            interval = seconds / 60;
            if (interval > 1) return Math.floor(interval) + "m";
            return "just now";
        }

        function renderFeed() {
            postsFeed.innerHTML = '';

            let filteredPosts = posts.filter(post => 
                post.text.toLowerCase().includes(searchTerm.toLowerCase()) || 
                post.authorName.toLowerCase().includes(searchTerm.toLowerCase())
            );

            filteredPosts.sort((a, b) => {
                if (sortBy === 'latest') return new Date(b.timestamp) - new Date(a.timestamp);
                if (sortBy === 'oldest') return new Date(a.timestamp) - new Date(b.timestamp);
                if (sortBy === 'most-liked') return b.likedBy.length - a.likedBy.length;
            });
            
            if (filteredPosts.length === 0) {
                postsFeed.innerHTML = `
                    <div class="card" style="text-align:center; color: var(--text-muted); padding: 48px 20px; border-style: dashed;">
                        <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1" stroke-linecap="round" stroke-linejoin="round" style="margin-bottom: 16px; opacity: 0.5;"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"></path></svg>
                        <p style="font-weight: 600; font-size: 1.1rem;">No posts yet</p>
                        <p style="font-size: 0.9rem;">Be the first to share something!</p>
                    </div>`;
                return;
            }

            // SVG Icons
            const icons = {
                heart: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z"></path></svg>',
                share: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"></path><polyline points="16 6 12 2 8 6"></polyline><line x1="12" y1="2" x2="12" y2="15"></line></svg>',
                trash: '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>'
            };

            filteredPosts.forEach(post => {
                const isLikedByMe = post.likedBy.includes(currentUser.email);
                const isMyPost = post.authorEmail === currentUser.email;
                const dateObj = new Date(post.timestamp);
                const relativeTime = timeAgo(dateObj);
                const initials = getInitials(post.authorName);

                const postEl = document.createElement('div');
                postEl.className = 'card post-card';
                // Using onclick handlers directly for simplicity in this single-file demo
                postEl.innerHTML = `
                    <div class="post-header">
                        <div class="avatar">${initials}</div>
                        <div class="post-meta">
                            <span class="post-author">${escapeHtml(post.authorName)}</span>
                            <span class="post-time" title="${dateObj.toLocaleString()}">${relativeTime} ago</span>
                        </div>
                    </div>
                    <div class="post-content">
                        ${post.text ? `<p>${escapeHtml(post.text)}</p>` : ''}
                    </div>
                    ${post.imageUrl ? `<div class="post-image-container"><img src="${escapeHtml(post.imageUrl)}" class="post-image" onerror="this.style.display='none'" alt="Post image"></div>` : ''}
                    
                    <div class="post-actions">
                        <button class="action-btn ${isLikedByMe ? 'liked' : ''}" onclick="toggleLike('${post.id}')">
                            ${icons.heart}
                            <span>${post.likedBy.length > 0 ? post.likedBy.length : 'Like'}</span>
                        </button>
                        
                        <button class="action-btn share-btn" onclick="sharePost('${post.id}')">
                            ${icons.share}
                            <span>Share</span>
                        </button>

                        ${isMyPost ? `
                        <button class="action-btn delete-btn" onclick="deletePost('${post.id}')" title="Delete Post">
                             ${icons.trash}
                        </button>` : ''}
                    </div>
                `;
                postsFeed.appendChild(postEl);
            });
        }


        // ========== HELPERS & THEME ==========
        function savePosts() {
            localStorage.setItem('ms_posts', JSON.stringify(posts));
        }

        function escapeHtml(unsafe) {
            return unsafe.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#039;");
         }

         function toggleTheme() {
            currentTheme = currentTheme === 'light' ? 'dark' : 'light';
            localStorage.setItem('ms_theme', currentTheme);
            applyTheme(currentTheme);
        }

        function applyTheme(theme) {
            document.documentElement.setAttribute('data-theme', theme);
            const themeIcon = document.getElementById('theme-toggle').querySelector('svg');
            if(theme === 'dark') {
                themeIcon.innerHTML = '<path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"></path>'; // Moon icon
            } else {
                themeIcon.innerHTML = '<circle cx="12" cy="12" r="5"></circle><line x1="12" y1="1" x2="12" y2="3"></line><line x1="12" y1="21" x2="12" y2="23"></line><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"></line><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"></line><line x1="1" y1="12" x2="3" y2="12"></line><line x1="21" y1="12" x2="23" y2="12"></line><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"></line><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"></line>'; // Sun icon
            }
        }

        // ========== EVENT LISTENERS SETUP ==========
        function setupEventListeners() {
            document.getElementById('signup-form').addEventListener('submit', handleSignup);
            document.getElementById('login-form').addEventListener('submit', handleLogin);
            document.getElementById('logout-btn').addEventListener('click', handleLogout);
            document.getElementById('post-btn').addEventListener('click', createPost);
            document.getElementById('theme-toggle').addEventListener('click', toggleTheme);

            searchInput.addEventListener('input', (e) => { searchTerm = e.target.value; renderFeed(); });
            sortSelect.addEventListener('change', (e) => { sortBy = e.target.value; renderFeed(); });
        }

        // Start app
        init();

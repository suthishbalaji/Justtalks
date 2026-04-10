import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import axios from 'axios';
import styles from '../styles/community.module.css';

function Community() {
  const [posts, setPosts] = useState([]);
  const [newPost, setNewPost] = useState({ content: '', image: null, author: '' });
  const [imagePreview, setImagePreview] = useState(null);
  const [loading, setLoading] = useState(false);
  const [username, setUsername] = useState('');
  const [isUsernameSet, setIsUsernameSet] = useState(false);

  useEffect(() => {
    fetchPosts();
    // Check if username is stored in localStorage
    const storedUsername = localStorage.getItem('communityUsername');
    if (storedUsername) {
      setUsername(storedUsername);
      setIsUsernameSet(true);
    }
  }, []);

  const fetchPosts = async () => {
    try {
      const res = await axios.get('http://localhost:5000/api/community');
      setPosts(res.data);
    } catch (err) {
      console.error('Error fetching posts:', err);
    }
  };

  const handleUsernameSubmit = () => {
    if (username.trim()) {
      localStorage.setItem('communityUsername', username.trim());
      setIsUsernameSet(true);
    }
  };

  const handleUsernameChange = () => {
    setIsUsernameSet(false);
  };

  const handleImageChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      setNewPost({ ...newPost, image: file });
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleSubmit = async () => {
    if (!newPost.content.trim() && !newPost.image) return;

    setLoading(true);
    const formData = new FormData();
    formData.append('content', newPost.content);
    formData.append('author', username);
    if (newPost.image) {
      formData.append('image', newPost.image);
    }

    try {
      const res = await axios.post(
        'http://localhost:5000/api/community',
        formData,
        {
          headers: {
            'Content-Type': 'multipart/form-data',
          },
        }
      );
      
      if (res.status === 200 || res.status === 201) {
        setNewPost({ content: '', image: null, author: '' });
        setImagePreview(null);
        fetchPosts();
      }
    } catch (err) {
      console.error('Error creating post:', err);
    } finally {
      setLoading(false);
    }
  };

  const handleLike = async (postId) => {
    try {
      const res = await axios.post(
        `http://localhost:5000/api/community/${postId}/like`
      );
      if (res.status === 200) {
        fetchPosts();
      }
    } catch (err) {
      console.error('Error liking post:', err);
    }
  };

  const handleComment = async (postId, commentText) => {
    if (!commentText.trim()) return;

    try {
      const res = await axios.post(
        `http://localhost:5000/api/community/${postId}/comment`,
        { text: commentText, author: username },
        {
          headers: { 'Content-Type': 'application/json' },
        }
      );
      if (res.status === 200) {
        fetchPosts();
      }
    } catch (err) {
      console.error('Error commenting:', err);
    }
  };

  // If username is not set, show username input screen
  if (!isUsernameSet) {
    return (
      <div className={styles.container}>
        <div className={styles.usernameSetup}>
          <h1>Welcome to Community</h1>
          <p>Please enter your name to continue</p>
          <div className={styles.usernameForm}>
            <input
              type="text"
              placeholder="Enter your name"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleUsernameSubmit()}
              className={styles.usernameInput}
            />
            <button 
              onClick={handleUsernameSubmit}
              className={styles.usernameBtn}
              disabled={!username.trim()}
            >
              Continue
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <div>
          <h1>Community</h1>
          <p>Share your thoughts and connect with others</p>
        </div>
        <div className={styles.userInfo}>
          <Link to="/" className={styles.homeBtn}>
            🏠 Home
          </Link>
          <span className={styles.currentUser}>👤 {username}</span>
          <button 
            onClick={handleUsernameChange}
            className={styles.changeUserBtn}
          >
            Change Name
          </button>
        </div>
      </div>

      <div className={styles.createPost}>
        <h2>Create a Post</h2>
        <div>
          <textarea
            className={styles.textarea}
            placeholder="What's on your mind?"
            value={newPost.content}
            onChange={(e) => setNewPost({ ...newPost, content: e.target.value })}
            rows="4"
          />
          
          <div className={styles.imageUpload}>
            <label htmlFor="imageInput" className={styles.imageLabel}>
              📷 Add Image
            </label>
            <input
              id="imageInput"
              type="file"
              accept="image/*"
              onChange={handleImageChange}
              className={styles.fileInput}
            />
          </div>

          {imagePreview && (
            <div className={styles.imagePreview}>
              <img src={imagePreview} alt="Preview" />
              <button
                type="button"
                onClick={() => {
                  setImagePreview(null);
                  setNewPost({ ...newPost, image: null });
                }}
                className={styles.removeImage}
              >
                ✕
              </button>
            </div>
          )}

          <button 
            onClick={handleSubmit}
            className={styles.submitBtn}
            disabled={loading || (!newPost.content.trim() && !newPost.image)}
          >
            {loading ? 'Posting...' : 'Share Post'}
          </button>
        </div>
      </div>

      <div className={styles.posts}>
        <h2>Recent Posts</h2>
        {posts.length === 0 ? (
          <p className={styles.noPosts}>No posts yet. Be the first to share!</p>
        ) : (
          posts.map((post) => (
            <Post 
              key={post._id} 
              post={post} 
              onLike={handleLike}
              onComment={handleComment}
              currentUsername={username}
            />
          ))
        )}
      </div>
    </div>
  );
}

function Post({ post, onLike, onComment, currentUsername }) {
  const [showComments, setShowComments] = useState(false);
  const [commentText, setCommentText] = useState('');

  const handleCommentSubmit = () => {
    onComment(post._id, commentText);
    setCommentText('');
  };

  return (
    <div className={styles.post}>
      <div className={styles.postHeader}>
        <div className={styles.avatar}>
          {post.author?.charAt(0).toUpperCase() || 'U'}
        </div>
        <div className={styles.postInfo}>
          <h3>{post.author || 'Anonymous'}</h3>
          <span className={styles.postDate}>
            {new Date(post.createdAt).toLocaleDateString()}
          </span>
        </div>
      </div>

      <div className={styles.postContent}>
        <p>{post.content}</p>
        {post.imageUrl && (
          <img src={post.imageUrl} alt="Post" className={styles.postImage} />
        )}
      </div>

      <div className={styles.postActions}>
        <button 
          onClick={() => onLike(post._id)}
          className={styles.actionBtn}
        >
          ❤️ {post.likes || 0} Likes
        </button>
        <button 
          onClick={() => setShowComments(!showComments)}
          className={styles.actionBtn}
        >
          💬 {post.comments?.length || 0} Comments
        </button>
      </div>

      {showComments && (
        <div className={styles.commentsSection}>
          <div className={styles.commentForm}>
            <input
              type="text"
              placeholder="Write a comment..."
              value={commentText}
              onChange={(e) => setCommentText(e.target.value)}
              onKeyPress={(e) => e.key === 'Enter' && handleCommentSubmit()}
              className={styles.commentInput}
            />
            <button onClick={handleCommentSubmit} className={styles.commentBtn}>Send</button>
          </div>

          <div className={styles.comments}>
            {post.comments?.map((comment, idx) => (
              <div key={idx} className={styles.comment}>
                <strong>{comment.author || 'Anonymous'}</strong>
                <p>{comment.text}</p>
                <span className={styles.commentDate}>
                  {new Date(comment.createdAt).toLocaleDateString()}
                </span>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

export default Community;
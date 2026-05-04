import React from 'react'
import './App.css'

function App() {
  return (
    <div className="landing-page">
      <nav>
        <div className="container nav-content">
          <div className="logo">Serena</div>
          <div className="nav-links">
            <a href="#features">Features</a>
            <a href="#security">Security</a>
            <a href="#download" className="btn btn-primary">Get App</a>
          </div>
        </div>
      </nav>

      <section className="hero">
        <div className="container hero-content">
          <h1 className="grad-text">Connect Beyond <br/>Every Limit</h1>
          <p>Experience the next generation of messaging. Real-time, secure, and beautiful. Join Serena today.</p>
          <div className="hero-btns">
            <a href="#download" className="btn btn-primary">Download Serena</a>
            <a href="#features" className="btn btn-secondary">Explore Features</a>
          </div>
          
          <div className="hero-visual">
             <div className="app-mockup-container">
                <img src="/mockup.png" alt="Serena App" className="app-mockup-img" />
             </div>
          </div>
        </div>
      </section>

      <section id="features" className="features">
        <div className="container">
          <div className="section-header">
            <h2 className="grad-text">Engineered for Excellence</h2>
            <p>Everything you need for seamless communication.</p>
          </div>
          
          <div className="features-grid">
            <div className="feature-card glass-card">
              <div className="feature-icon">💬</div>
              <h3>Real-Time Chat</h3>
              <p>Instant messaging with global low-latency. Feel the speed in every word.</p>
            </div>
            <div className="feature-card glass-card">
              <div className="feature-icon">📞</div>
              <h3>HD Voice & Video</h3>
              <p>Crystal clear calls that bring you closer to the people who matter.</p>
            </div>
            <div className="feature-card glass-card">
              <div className="feature-icon">🔒</div>
              <h3>End-to-End Privacy</h3>
              <p>Military-grade encryption for all your conversations and media.</p>
            </div>
          </div>
        </div>
      </section>

      <footer>
        <div className="container footer-content">
          <div className="footer-left">
            <div className="logo">Serena</div>
            <p>© 2026 Serena Messenger. All rights reserved.</p>
          </div>
          <div className="footer-right">
            <div className="social-links">
              <span>Twitter</span>
              <span>GitHub</span>
              <span>Discord</span>
            </div>
          </div>
        </div>
      </footer>
    </div>
  )
}

export default App
